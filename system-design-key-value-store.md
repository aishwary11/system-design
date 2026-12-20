<a id="top"></a>

<div align="center">

<sub>INFRASTRUCTURE</sub>

# System Design: Distributed Key-Value Store (Dynamo-style)

<sub>16 SECTIONS · 5 MIN READ · 3 DIAGRAMS · 2 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — A Dynamo-paper-style distributed key-value store with tunable replication and conflict handling. This design is not a description of DynamoDB's internal implementation.

## Start here (plain English)

**What it does.** A distributed map from key to value that stays available across node and network failures.

**Think of it like.** A fleet of librarians, each owning a slice of the card catalog; if one is out, a neighbour covers, and the catalog converges later.

**Why it's hard.** Favoring availability during a network partition can allow concurrent versions; they must not silently overwrite each other.

**The core idea.** Consistent-hash the keyspace, replicate each key N times, require R/W quorums, and resolve conflicts with vector clocks or a read-repair path.

**Watch out for.** Quorum overlap does not prove linearizability or read-your-writes. `R+W>N` makes the sets intersect under a fixed membership, but the read/version protocol and concurrent-write policy determine what value is returned.

**Before this doc.** [Quorum reads & writes](system-design-concepts.md#28-quorum-reads--writes) · [Consistent hashing](system-design-concepts.md#2-consistent-hashing) · [Virtual shards](system-design-concepts.md#1-sharding-data-partitioning)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [Distributed cache](system-design-distributed-cache.md) · [Distributed lock manager](system-design-distributed-lock-manager.md)

**Terms.** [consistent hashing](GLOSSARY.md#consistent-hashing) · [virtual shard](GLOSSARY.md#virtual-shard) · [quorum](GLOSSARY.md#quorum) · [vector clock](GLOSSARY.md#vector-clock) · [read repair](GLOSSARY.md#read-repair) · [hinted handoff](GLOSSARY.md#hinted-handoff)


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
7. [Key Design Decisions](#key-design-decisions)
8. [Failure Modes & Recovery](#failure-modes--recovery)
9. [Cost Estimation (1M Users)](#cost-estimation-1m-users)
10. [Trade-off Analysis](#trade-off-analysis)
11. [Key Metrics to Monitor](#key-metrics-to-monitor)
12. [Deep Dive Prompts](#deep-dive-prompts)
13. [Key Techniques & Patterns](#key-techniques--patterns)
14. [Common Interview Follow-ups](#common-interview-follow-ups)
15. [Low-Level Design (LLD)](#low-level-design-lld)
16. [Do's & Don'ts](#dos--donts)

</details>

---


## Overview

Distributed key-value store with tunable consistency and an explicit conflict-resolution policy.

### Key Numbers

- 10M+ ops/sec
- < 10ms P99 latency
- 99.99% availability
- Multi-region replication

---

## Requirements

### Functional Requirements

- put(key, value) - Store value with key
- get(key) - Retrieve value by key
- delete(key) - Remove key-value pair
- Support TTL for automatic expiration

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | < 10ms P99 |
| **Throughput** | 10M+ ops/sec |
| **Availability** | 99.99% (AP system) |
| **Consistency** | Tunable quorum visibility; conflicts may require reconciliation |

**Consistency is per operation, not per product.** In DynamoDB, for example, table and LSI reads accept an optional strongly-consistent read, while GSI and stream reads are eventually consistent; TTL deletion is asynchronous and may take a few days, so treat an expired item as logically expired at read time rather than assuming the row is already gone. Judge each service, index and region on its documented contract instead of labelling "the key-value store" eventually consistent ([read consistency](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html) · [TTL](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html)).

---

## High-Level Architecture

### Architecture Diagram

![Key Value Store — System Architecture](diagrams/system-design/key-value-store.svg)

**Interactive:** [Open diagram](diagrams/system-design/key-value-store.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. Client puts/gets key - Partition Service hashes to node
2. Consistent hashing determines shard placement
3. Write: replicate to N nodes, wait for W acknowledgments
4. Read: query R nodes, merge causal versions; apply an explicit conflict policy (quorum overlap alone does not guarantee linearizability)
5. Conflict resolution: vector clocks detect concurrent writes
6. Anti-entropy: Merkle trees sync replicas in background
7. Compaction: merge SSTables to reclaim space

### Quorum Read and Write, Traced

With `N=3`, `W=2`, `R=2`, the acknowledged write set and read set intersect (`W + R > N`) if both use the same replica set. In this trace, the read sees `v3` because the read protocol collects versions and selects the latest version under the stated single-write assumption—not because overlap alone implies strong consistency. Concurrent writes still need causal versioning and an explicit resolver. Hinted handoff can improve availability when a replica is unavailable, but does not make the system linearizable; sloppy-quorum behavior may further weaken ownership assumptions.

![Quorum Write (W=2) then Quorum Read (R=2), with Hinted Handoff](diagrams/system-design/quorum-rw.sequence.svg)

**Interactive:** [Open diagram](diagrams/system-design/quorum-rw.sequence.html) · pan/zoom · search · dark/light · export

### Raft, for Contrast

Dynamo-style quorums can let coordinators accept writes on both sides of a partition when configured to favor availability; concurrent versions then need reconciliation. With Raft, the minority cannot commit, so there is no conflicting committed log; the price is reduced write availability until a majority is reachable. Leader-election time depends on configured timeouts and failure detection, and log replication alone is not a storage-durability guarantee unless the implementation persists entries before acknowledging them.

![Raft — Replicate, Commit on Quorum, Re-Elect, Repair a Divergent Log](diagrams/system-design/raft-replication.sequence.svg)

**Interactive:** [Open diagram](diagrams/system-design/raft-replication.sequence.html) · pan/zoom · search · dark/light · export

## Microservices
How the system is decomposed into independently deployed services:

| Service | Responsibility | Tech Stack | Pattern |
| --------- | --------------- | ------------ | --------- |
| Coordinator | Request routing, quorum logic | Go | Consistent Hashing |
| Storage Engine | LSM Tree / B-Tree persistence | C++ | Write-Ahead Log |
| Replication Mgr | Replicate writes across nodes | Go | Quorum Consensus |
| Failure Detector | Detect node failures | Go | Phi Accrual |
| Anti-Entropy | Repair inconsistencies | Go | Merkle Tree Diff |
| Membership Service | Cluster membership, gossip | Go | Gossip Protocol |

---

## Database Design
The data stores, schemas, and access patterns behind each service:

```sql
CREATE TABLE nodes (
    node_id VARCHAR(50) PRIMARY KEY, datacenter VARCHAR(50),
    rack VARCHAR(50), status VARCHAR(20) DEFAULT active,
    joined_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE key_ranges (
    range_id BIGSERIAL PRIMARY KEY, start_hash BIGINT NOT NULL,
    end_hash BIGINT NOT NULL, owner_node VARCHAR(50),
    replica_nodes TEXT[]
);
```

---

## Scaling Tiers

### 1K - 10K Users ($500/mo)

- Single node, replication factor 1, SSD storage

### 10K - 1M Users ($20K/mo)

- 3-node cluster, replication factor 3, Quorum W=2 R=2

### 1M - 10M+ Users ($800K/mo)

- Multi-datacenter cluster (9+ nodes), Merkle tree anti-entropy

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Single-node store with local LSM/WAL and a simple API, no replication, manual backup. | ~$100 |
| **1,001 – 100,000 req/s** | Three-node replication ring, consistent hashing, hinted handoff, vector clocks, tunable quorum reads/writes, anti-entropy. | ~$3K |
| **100,001 – 1,000,000 req/s** | Multi-region rings, Merkle-tree repair, sloppy quorum, compaction tuning, gossip membership, per-node disk isolation. | ~$35K |
| **1,000,000+ req/s** | Cell-based rings with tunable consistency, cross-region replication, local read caches, automated rebalancing and restore. | ~$200K |

### Optimize Further

- Keep hinted handoff brief and repair lazily on read.
- Bound per-node compaction concurrency and use local SSD for WAL.
- Tune replication factor and quorum per tenant instead of globally.

## Key Design Decisions
The choices that shape this architecture, and why each was made:

| Decision | Choice | Why |
| ---------- | -------- | ----- |
| Consistency | Eventual (AP) | High availability for reads/writes |
| Replication | Quorum (W+R > N) | Tunable consistency levels |
| Failure Detection | Phi Accrual | Adaptive thresholds, fewer false positives |
| Anti-Entropy | Merkle Trees | Efficient inconsistency detection |
| Storage | LSM Tree | Optimized for write-heavy workloads |

---

## Failure Modes & Recovery
What can go wrong in production, and how the system detects and recovers:

| Failure | Impact | Recovery |
| --------- | -------- | ---------- |
| Node failure | Partial unavailability | Gossip detects, hint-handed-off writes |
| Network partition | Split-brain writes | Vector clocks detect conflicts |
| Datacenter failure | Regional outage | Cross-datacenter replication continues |
| Hot partition | Single node overload | Range splitting, virtual nodes |

---

## Cost Estimation (1M Users)
Rough monthly cost of running this design for one million users:

| Component | Monthly Cost |
| ----------- | ------------- |
| Storage nodes (9x) | $6,000 |
| Coordinator nodes (3x) | $2,000 |
| Cross-DC bandwidth | $1,000 |
| Monitoring | $500 |
| Total | ~$9,500 |

---

## Trade-off Analysis
The alternatives considered, and which one won and why:

| Trade-off | Option A | Option B | Winner | Why |
| ----------- | ---------- | ---------- | -------- | ----- |
| Consistency | Strong (CP) | Eventual (AP) | AP | Higher availability |
| Replication | Sync | Quorum | Quorum | Tunable consistency |
| Conflict Resolution | Vector Clocks | LWW | Vector Clocks | Detect true conflicts |
| Storage | LSM Tree | B-Tree | LSM Tree | Better write throughput |

---

## Key Metrics to Monitor
The metrics that signal system health, with alert thresholds:

| Metric | Target | Alert Threshold |
| -------- | -------- | ----------------- |
| Read Latency P99 | < 10ms | > 50ms |
| Write Latency P99 | < 15ms | > 50ms |
| Replication Lag | < 100ms | > 1s |
| Anti-Entropy Rate | > 99% | < 95% |
| Node Availability | > 99.9% | < 99% |

---

## Deep Dive Prompts

1. **How does consistent hashing handle node failures?**
2. **Explain quorum reads/writes and tunable consistency.**
3. **How do vector clocks detect causal conflicts?**
4. **Design the Merkle tree anti-entropy process.**
5. **How does gossip protocol propagate membership?**
6. **Explain CAP theorem trade-offs in a KV store.**

---

## Key Techniques & Patterns
The recurring techniques and patterns this design applies, mapped to where they are used:

| Technique | Description | Used In |
| ----------- | ------------- | ---------- |
| Consistent Hash Ring | Ring plus virtual nodes; replication walks the ring N times from the key position | Partitioning |
| Vector Clocks | Causal versioning to detect concurrent writes, as in Dynamo, with last-writer-wins applied as policy on top | Consistency |
| Quorum overlap | R + W > N ensures set intersection for a fixed replica set; visibility and conflict behavior depend on the read/write protocol | Reads/writes |
| Merkle Tree Anti-Entropy | Compare hashes level by level to find divergent key ranges, then repair only those ranges | Repair |
| Gossip Protocol | SWIM-style membership and failure detection converging in O(log N) rounds | Cluster |
| LSM Tree Storage | Memtable plus immutable SSTables with compaction; RocksDB and LevelDB are the reference implementations | Storage |

## Common Interview Follow-ups

**Q: How do you handle concurrent write conflicts?**
A: Use vector clocks to track causal ordering. When two versions are concurrent, return both to the client for resolution. For simpler cases, use last-writer-wins.

**Q: How does quorum consensus work?**
A: With N replicas, choose W and R with the required failure and latency budget. If W + R > N for a fixed replica set, every read quorum intersects every write quorum, but that fact alone does not guarantee linearizability or strong consistency; version selection, concurrent writes, membership, and durability rules matter. Use a consensus/transaction protocol when the contract needs a single linearizable history.

---

## Low-Level Design (LLD)

### 1. Consistent Hash Ring

```js
class ConsistentHashRing {
  constructor() {
    this.ring = new Map();
    this.sortedKeys = [];
  }

  addNode(node, vnodes = 150) {
    for (let i = 0; i < vnodes; i++) {
      const hash = this.hash(node + ":" + i);
      this.ring.set(hash, node);
      this.sortedKeys.push(hash);
    }
    this.sortedKeys.sort((a, b) => a - b);
  }

  getNode(key) {
    const hash = this.hash(key);
    for (const k of this.sortedKeys) {
      if (k >= hash) return this.ring.get(k);
    }
    return this.ring.get(this.sortedKeys[0]);
  }

  hash(key) {
    let h = 0;
    for (let i = 0; i < key.length; i++) {
      h = (h * 31 + key.charCodeAt(i)) & 0xffffffff;
    }
    return h;
  }
}
```

### 2. Vector Clock

```js
class VectorClock {
  constructor() {
    this.clock = new Map();
  }

  increment(nodeId) {
    this.clock.set(nodeId, (this.clock.get(nodeId) || 0) + 1);
  }

  merge(other) {
    for (const [node, time] of other.clock) {
      this.clock.set(node, Math.max(this.clock.get(node) || 0, time));
    }
  }

  happensBefore(other) {
    let dominated = false;
    for (const [node, time] of this.clock) {
      if (time > (other.clock.get(node) || 0)) return false;
      if (time < (other.clock.get(node) || 0)) dominated = true;
    }
    return dominated;
  }

  isConcurrent(other) {
    return !this.happensBefore(other) && !other.happensBefore(this);
  }
}

const kv = new KeyValueStore(); console.log("KV store ready");
```

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — key value store lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [irctc](system-design-irctc.md) · [All guides](README.md) · [leaderboard](system-design-leaderboard.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
