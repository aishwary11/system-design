<a id="top"></a>

<div align="center">

<sub>CORE PRIMITIVES & PLATFORM</sub>

# System Design: Unique ID Generator (Snowflake-style)

<sub>16 SECTIONS · 6 MIN READ · 2 DIAGRAMS · 2 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — Generate ~64-bit, roughly sorted, globally unique IDs at scale without a coordinating database sequence — the primitive behind order IDs, tweet IDs, and every primary key that must be minted thousands of times per second.

## Start here (plain English)

**What it does.** Mints roughly sortable 64-bit IDs at high volume without a central database sequence.

**Think of it like.** A ticket dispenser at each gate, each with its own roll: the numbers never collide because every gate has a different prefix.

**Why it's hard.** Clock skew, machine restarts, and multi-region deployment can all produce duplicates or go backwards.

**The core idea.** Compose the ID from timestamp + machine ID + sequence, and on clock regression either wait or borrow from the future.

**Watch out for.** Random UUIDs are fine for uniqueness but fragment B-tree indexes and do not sort; Snowflake-style IDs trade coordination for locality.

**Before this doc.** [Back-of-the-envelope estimation](system-design-concepts.md#52-back-of-the-envelope-estimation) · [Consensus](system-design-concepts.md#23-consensus-algorithms-raft--paxos)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [URL shortener](system-design-url-shortener.md) · [Key-value store](system-design-key-value-store.md)

**Terms.** [shard](GLOSSARY.md#shard) · [lease](GLOSSARY.md#lease) · [idempotency](GLOSSARY.md#idempotency) · [WAL](GLOSSARY.md#wal)


---

## On this page

<details open>
<summary><b>16 sections</b></summary>

1. [Overview](#overview)
2. [Requirements](#requirements)
3. [High-Level Architecture](#high-level-architecture)
4. [Microservices](#microservices)
5. [Database Design](#database-design)
6. [Scaling Tiers](#scaling-tiers)
7. [Key Techniques & Patterns](#key-techniques--patterns)
8. [Key Design Decisions](#key-design-decisions)
9. [Failure Modes & Recovery](#failure-modes--recovery)
10. [Cost Estimation (1M Users)](#cost-estimation-1m-users)
11. [Trade-off Analysis](#trade-off-analysis)
12. [Key Metrics to Monitor](#key-metrics-to-monitor)
13. [Deep Dive Prompts](#deep-dive-prompts)
14. [Common Interview Follow-ups](#common-interview-follow-ups)
15. [Low-Level Design (LLD) - Algorithms & Data Structures](#low-level-design-lld---algorithms--data-structures)
16. [Do's & Don'ts](#dos--donts)

</details>

---


## Overview

A service that hands out unique 64-bit IDs to any caller (services, edge nodes) at very high rates. Twitter's Snowflake is the canonical design: timestamp + machine ID + per-machine sequence, so thousands of nodes mint IDs independently with no coordination.

The 128-bit alternative is standardised in **RFC 9562** (which obsoletes RFC 4122): UUIDv7 places a Unix-millisecond timestamp first, so values sort by creation time, but the format alone does not promise a single strictly increasing sequence across generators — that extra monotonicity needs a counter or a leased node id.

### Key Numbers

| Metric | Value |
| :--- | :--- |
| **IDs generated** | 10K–100K per second, per cluster |
| **Per node** | 4,096 IDs/ms (12-bit sequence) |
| **ID width** | 64 bits (fits BIGINT) |
| **Ordering** | k-monotonic (roughly time-sorted) |

---

## Requirements

### Functional Requirements

- Issue globally unique 64-bit IDs
- IDs roughly sort by creation time (so B-tree inserts stay append-mostly)
- Support many independent issuing nodes
- Optional: reserved bits for shard/route hints

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | < 1ms per ID (no network hop in the happy path) |
| **Availability** | 100% for issuance — ID generation must never be the bottleneck |
| **Uniqueness** | Absolute: a duplicate ID breaks every downstream FK |
| **Lifetime** | ~69 years of timestamps before bit exhaustion |

---

## High-Level Architecture

### Architecture Diagram

![Unique ID Generator — System Architecture](diagrams/system-design/unique-id-generator.svg)

**Interactive:** [Open diagram](diagrams/system-design/unique-id-generator.architecture.html) · pan/zoom · search · dark/light · export


### Data Flow

1. Each ID node boots with a unique `machine_id` (assigned by a coordinator or derived from instance metadata)
2. Node reads its wall clock; if it equals the last millisecond, increment the 12-bit sequence
3. If sequence overflows (4,096 IDs in one ms), spin/stall until the next ms
4. If clock moves **backwards** (NTP correction), refuse to mint until it catches up — or hand out from a pre-generated buffer
5. Assemble: `(timestamp << 22) | (machine_id << 12) | sequence`
6. Caller gets the ID inline — no DB, no lock, no network

### The 64 Bits, Field by Field

The layout *is* the design: every guarantee below is arithmetic on a field width. 41 bits of milliseconds at a custom epoch buys ~69 years, so the epoch is chosen deliberately rather than left as 1970; 10 bits of machine id caps you at 1,024 generators, which is why larger fleets either borrow bits from the sequence or run a lease-based mid-tier; 12 bits of sequence gives 4,096 IDs per millisecond per node, i.e. 4.096M/s. Because the timestamp is the high-order field, ids sort chronologically within a machine — across machines they only sort roughly, which is exactly why you must not use them as a transactional ordering guarantee.

![Snowflake ID layout — sign, 41-bit timestamp, 10-bit machine, 12-bit sequence](diagrams/system-design/snowflake-layout.svg)

*ULID trades the machine/sequence split for 80 bits of randomness: lexicographically sortable by the same 48-bit millisecond prefix, but not compact enough to fit the 12-bit sequence budget and not directly routable to a node.*

## Microservices

| Service | Tech Stack | Database | Pattern |
| --------- | ------------ | ---------- | ---------- |
| ID Service | Go / Rust (no GC pauses) | none (stateless) | Snowflake |
| Coordinator (machine-ID lease) | Java | ZooKeeper / etcd | Leases |
| Range Allocator (UUIDv7 / DB option) | Java | PostgreSQL (ranges) | Segment allocation |

---

## Database Design

### No database for minting (that's the point)

```
Snowflake 64-bit layout
  1 bit  sign (always 0)
  41 bit timestamp_ms since custom epoch   (~69 years)
  10 bit machine_id                        (1024 nodes)
  12 bit sequence per ms                   (4096 IDs/ms/node)
```

### Coordinator store (only for machine-ID assignment)

```
znode: /ids/nodes/node-<instance-id>  -> ephemeral lease with machine_id
table: id_ranges (only for the range-based variant)
  allocator | range_start | range_end | assigned_at
```

---

## Scaling Tiers

| Tier | Users | Infrastructure | Monthly Cost |
| ------ | ------- | --------------- | ------------- |
| 1K-10K | 10K | UUIDv4/UUIDv7 in app code, no service | $0 |
| 10K-1M | 1M | 2 ID nodes + one-time coordinator | $50 |
| 1M-10M+ | 10M+ | 32 ID nodes + 3-node etcd for leases | $500 |

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Single process minting 64-bit Snowflake-style IDs with one machine id, no coordinator or database. | ~$30 |
| **1,001 – 100,000 req/s** | Small ID-node fleet with coordinator-assigned machine ids, clock rollback guard, pre-generated buffer for bursts. | ~$800 |
| **100,001 – 1,000,000 req/s** | Per-zone machine-id ranges, clock sync monitoring, buffer pools, metrics for clock drift and sequence exhaustion. | ~$8K |
| **1,000,000+ req/s** | Region-scoped bit layouts, two-phase clock safety, ID validation SLOs, multi-cluster coordination and drift alarms. | ~$40K |

### Optimize Further

- Derive machine bits from instance metadata and keep a local sequence buffer.
- Fail closed on clock rollback instead of retrying repeatedly.
- Batch IDs per request when callers need ranges.

## Key Techniques & Patterns

- **Snowflake bit-packing**: timestamp + machine + sequence in one 64-bit word
- **Machine-ID leases**: ephemeral znodes/etcd leases guarantee node uniqueness
- **Clock-skew guard**: refuse/stall on backwards clock; NTP in "slew" mode
- **Pre-generated buffers**: each node pre-mints a block on startup to absorb spikes
- **Base62/Snowflake IDs**: encoding for URLs (`concepts` §73)
- **Optimistic Concurrency**: range allocator hands out segments without 2PC

---

- **ULID / KSUID / Sonyflake**: ULID is lexicographically sortable base32; KSUID is 20 bytes (4-byte timestamp in seconds from a custom epoch + 16-byte random payload) encoded in base62; Sonyflake trades bits for a longer lifetime

## Key Design Decisions

1. **No coordination in minting path**: uniqueness from bit layout, not from a lock
2. **41-bit timestamp**: 69-year lifetime beats 64-bit microseconds (294K years but harder to sort)
3. **10-bit machine ID**: 1,024 nodes is plenty; re-leasing after recycling needs care (IDs from a restarted node with stale clock must be rejected)
4. **Roughly-sorted IDs**: B-tree inserts stay right-most, avoiding page splits and write amplification
5. **Stateless nodes**: scale issuance by adding nodes, never shard data

---

## Failure Modes & Recovery

| Failure | Impact | Mitigation |
| --------- | -------- | ----------- |
| Clock skew backwards | Duplicate/unordered risk | Refuse to mint until catch-up; alert |
| Machine-ID lease expires | Two nodes mint same machine_id | Fencing token; coordinator double-checks |
| Coordinator down | No NEW nodes can join | Existing nodes unaffected; run 3-node quorum |
| Node crash mid-ms | Lost IDs (gaps) — fine | Gaps are harmless; no caller retries by ID |
| NTP step after drift | Sequence gaps | Accept monotonic-with-gaps guarantee |

---

## Cost Estimation (1M Users)

| Component | Configuration | Monthly Cost |
| ----------- | -------------- | ------------- |
| ID Nodes (2) | t4g.nano | $10 |
| etcd (3) | t4g.micro | $45 |
| Monitoring | Prometheus | $20 |
| **Total** | | **~$75** |

---

## Trade-off Analysis

| Decision | Option A | Option B | Choice | Why |
| ---------- | ---------- | ---------- | -------- | ----- |
| Uniqueness source | Central sequence (DB) | Bit-packing (Snowflake) | Snowflake | No coordination, no hotspot |
| Ordering | Strictly monotonic | Roughly monotonic | Roughly | Strict needs consensus per ID |
| Node identity | Static config | Coordinator lease | Lease | Autoscaling-safe |
| Overflow policy | Wait next ms | Steal bits from timestamp | Wait | Simpler; bursts < 1ms are rare |
| 128-bit option | UUIDv7 | Snowflake 64 | Snowflake | Fits BIGINT indexes |

---

## Key Metrics to Monitor

1. IDs minted / second per node
2. Sequence overflow events per ms (capacity alarm)
3. Clock skew events (any occurrence is an incident)
4. Machine-ID lease renewal failures
5. Mint latency P99 (< 1ms)
6. Gap density in minted IDs (should be tiny)
7. Coordinator availability

---

## Deep Dive Prompts

1. How would you guarantee *strictly* increasing IDs across nodes? (Vector-clock / consensus trade-off)
2. How would you migrate 10B existing auto-increment rows to Snowflake IDs?
3. Design an ID scheme that encodes the shard number for routing-free lookups.
4. What breaks if two datacenters mint IDs independently? (machine-id partitioning per region)
5. How do you handle the 2038/2069 bit exhaustion — rolling epochs?

---

## Common Interview Follow-ups

1. Why not just use UUIDv4? (128 bits, unsortable, wrecks B-tree locality)
2. What happens during a leap second or NTP step?
3. How many IDs can 1,024 nodes mint before the 41-bit epoch runs out?
4. How do you prevent ID prediction/enumeration for public URLs? (Blow off low bits, or use a separate secret-mixed variant)
5. Compare with Firestore-style push IDs and ULIDs.

---

## Low-Level Design (LLD) - Algorithms & Data Structures

### Snowflake ID Minting with Clock-Skew Guard

```js
class Snowflake {
  constructor(machineId, epoch = 1704067200000) { // 2024-01-01
    this.machineId = BigInt(machineId) & 1023n;   // 10 bits
    this.epoch = BigInt(epoch);
    this.lastMs = 0n;
    this.seq = 0n;
  }

  next() {
    let now = BigInt(Date.now()) - this.epoch;
    if (now < this.lastMs) throw new Error("clock went backwards by " + (this.lastMs - now) + "ms");
    if (now === this.lastMs) {
      this.seq = (this.seq + 1n) & 4095n;         // 12-bit sequence
      if (this.seq === 0n) {                       // overflow: busy-wait next ms
        while (BigInt(Date.now()) - this.epoch <= this.lastMs) {}
        now = BigInt(Date.now()) - this.epoch;
      }
    } else this.seq = 0n;
    this.lastMs = now;
    return (now << 22n) | (this.machineId << 12n) | this.seq;
  }
}

const sf = new Snowflake(7);
const a = sf.next(), b = sf.next();
console.log("IDs:", a.toString(), b.toString(), "sorted:", a < b);
```

### Clock-Drift Guard (production Snowflake hardening)

A real Snowflake deployment sits on NTP-synced VMs, and clocks **do** step backwards (leap smears, VM migration, bad NTP peer). An ID minted *before* an earlier ID breaks the monotonic guarantee every sort-by-id depends on.

```js
class DriftGuardedIdMinter {
  constructor(workerId, epoch = 1288834974657) {
    this.workerId = workerId;        // 10 bits
    this.epoch = epoch;
    this.lastTs = -1;
    this.seq = 0;                    // 12 bits
  }
  next() {
    let ts = Date.now();
    if (ts < this.lastTs) {
      // clock stepped back: refuse to go backwards — stall until we re-reach lastTs
      // real deployments also ALERT here (NTP jumped) and stop the mint loop
      const drift = this.lastTs - ts;
      if (drift > 50) throw new Error(`clock drift ${drift}ms — halting mint (check NTP)`);
      ts = this.lastTs;
    }
    if (ts === this.lastTs) {
      this.seq = (this.seq + 1) & 0xFFF;          // 4096 ids per ms per worker
      if (this.seq === 0) {                        // rollover: busy-wait the remainder ms
        while (Date.now() <= this.lastTs) { /* spin <= 1ms */ }
        ts = Date.now();
      }
    } else {
      this.seq = 0;
    }
    this.lastTs = ts;
    return ((ts - this.epoch) << 22) | (this.workerId << 12) | this.seq;
  }
}
const m = new DriftGuardedIdMinter(7);
const ids = Array.from({ length: 5000 }, () => m.next());
console.log(ids.every((v, i) => i === 0 || v > ids[i - 1])); // true — strictly monotonic
```

The guard converts "clock went backwards" from silent duplicate/unordered IDs into an explicit, alertable stall — the difference between a *weird bug* and an *incident with a dashboard*.

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — unique id generator lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [uber](system-design-uber.md) · [All guides](README.md) · [url shortener](system-design-url-shortener.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
