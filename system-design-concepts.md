<a id="top"></a>

<div align="center">

<sub>CORE CONCEPTS</sub>

# System Design Concepts — Quick Reference with Basic Examples

<sub>75 NUMBERED SECTIONS + 13 EXTENDED ALGORITHMS · 64 MIN READ · 6 DIAGRAMS</sub>

</div>

> [!TIP]
> **THE GUIDE** — The foundational concepts behind every distributed system — each with a definition, a tiny example, and the failure it prevents.

The foundational concepts behind every distributed system, each explained in a few lines with a tiny, concrete example: **sharding, consistent hashing, CAP, ACID vs BASE, SOLID, CQRS, event sourcing, saga, outbox, idempotency, circuit breaker, rate limiting, load balancing, leader election, replication, caching, bloom filters, gossip, vector clocks, Merkle trees, consensus (Raft/Paxos), two-phase commit, CRDTs, event-driven architecture, DLQs, backpressure, quorum reads & writes, consistency models, PACELC, write-ahead logs, B-tree vs LSM storage engines, checksums, distributed locking, service discovery, API gateways vs service meshes, CDNs, distributed tracing, retries & backoff, timeouts & hedging, logical clocks, fan-out, hot keys, optimistic concurrency, SLIs/SLOs, multi-region disaster recovery, deployment strategies, load shedding & graceful degradation, geospatial indexing, data models vs access patterns, indexing fundamentals (leftmost prefix, clustered vs secondary), monolith vs microservices & service decomposition, back-of-the-envelope estimation, DNS, security & auth (OAuth2/JWT/mTLS), API styles (REST/gRPC/GraphQL) and performance vs scalability.**

**Part II adds 17 classic algorithms** — Luhn's (credit card validation), Dijkstra, A*, BFS/DFS, topological sort, union-find, trie, LRU cache, external sort, reservoir sampling, count-min sketch, HyperLogLog, Levenshtein, KMP/Rabin-Karp, haversine, Base62/Snowflake IDs, sliding window — each with a runnable JavaScript implementation and where it's used in system design. **Part II-B adds 9 extended algorithms** — LFU, leaky bucket, cuckoo filter, skip list, MinHash, t-digest, BM25, cosine/IVF, and PageRank — for the gaps that show up in LLD and infrastructure interviews. **Part II-C adds 4 operations algorithms** — Top-K heap, Quickselect, Aho-Corasick, and Bellman-Ford — for streaming, percentile, multi-pattern, and routing problems.

---

## On this page

<details open>
<summary><b>75 numbered sections + 13 extended algorithms</b></summary>

1. [Sharding (Data Partitioning)](#1-sharding-data-partitioning)
2. [Consistent Hashing](#2-consistent-hashing)
3. [CAP Theorem](#3-cap-theorem)
4. [ACID vs BASE](#4-acid-vs-base)
5. [SOLID Principles](#5-solid-principles)
6. [CQRS (Command Query Responsibility Segregation)](#6-cqrs-command-query-responsibility-segregation)
7. [Event Sourcing](#7-event-sourcing)
8. [Saga Pattern](#8-saga-pattern)
9. [Outbox Pattern](#9-outbox-pattern)
10. [Idempotency](#10-idempotency)
11. [Circuit Breaker](#11-circuit-breaker)
12. [Rate Limiting](#12-rate-limiting)
13. [Load Balancing](#13-load-balancing)
14. [Leader Election](#14-leader-election)
15. [Replication Topologies](#15-replication-topologies)
16. [Caching Strategies](#16-caching-strategies)
17. [Bloom Filter](#17-bloom-filter)
18. [Gossip Protocol](#18-gossip-protocol)
19. [Vector Clocks & Conflict Resolution](#19-vector-clocks--conflict-resolution)
20. [Dead Letter Queue](#20-dead-letter-queue)
21. [Backpressure](#21-backpressure)
22. [Merkle Trees (Anti-Entropy)](#22-merkle-trees-anti-entropy)
23. [Consensus Algorithms (Raft & Paxos)](#23-consensus-algorithms-raft--paxos)
24. [Two-Phase Commit (2PC) vs Saga](#24-two-phase-commit-2pc-vs-saga)
25. [CRDTs — Conflict-Free Replicated Data Types](#25-crdts--conflict-free-replicated-data-types)
26. [Event-Driven Architecture](#26-event-driven-architecture)
27. [Load Shedding & Graceful Degradation](#27-load-shedding--graceful-degradation)
28. [Quorum Reads & Writes](#28-quorum-reads--writes)
29. [Consistency Models](#29-consistency-models)
30. [PACELC Theorem](#30-pacelc-theorem)
31. [Write-Ahead Log (WAL) & Durability](#31-write-ahead-log-wal--durability)
32. [Storage Engines: B-Trees vs LSM Trees](#32-storage-engines-b-trees-vs-lsm-trees)
33. [Checksums & Data Integrity](#33-checksums--data-integrity)
34. [Distributed Locking & Fencing](#34-distributed-locking--fencing)
35. [Service Discovery & Registry](#35-service-discovery--registry)
36. [API Gateway vs Service Mesh](#36-api-gateway-vs-service-mesh)
37. [CDN & Edge Caching](#37-cdn--edge-caching)
38. [Distributed Tracing](#38-distributed-tracing)
39. [Retries, Backoff & Jitter](#39-retries-backoff--jitter)
40. [Timeouts & Hedging](#40-timeouts--hedging)
41. [Logical Clocks (Lamport & HLC)](#41-logical-clocks-lamport--hlc)
42. [Fan-out & Push vs Pull](#42-fan-out--push-vs-pull)
43. [Hot Keys & Thundering Herd](#43-hot-keys--thundering-herd)
44. [Optimistic Concurrency & Versioning](#44-optimistic-concurrency--versioning)
45. [SLIs, SLOs & Error Budgets](#45-slis-slos--error-budgets)
46. [Multi-Region & Disaster Recovery](#46-multi-region--disaster-recovery)
47. [Deployment Strategies](#47-deployment-strategies)
48. [Geospatial Indexing (Geohash & S2)](#48-geospatial-indexing-geohash--s2)
49. [Data Models vs Access Patterns](#49-data-models-vs-access-patterns)
50. [Indexing Fundamentals & Selection Strategy](#50-indexing-fundamentals--selection-strategy)
51. [Monolith vs Microservices & Service Decomposition](#51-monolith-vs-microservices--service-decomposition)
52. [Back-of-the-Envelope Estimation](#52-back-of-the-envelope-estimation)
53. [DNS — The Internet's Directory](#53-dns--the-internets-directory)
54. [Security & AuthN/AuthZ (OAuth2, JWT, mTLS)](#54-security--authnauthz-oauth2-jwt-mtls)
55. [API Styles — REST vs gRPC vs GraphQL](#55-api-styles--rest-vs-grpc-vs-graphql)
56. [Performance vs Scalability (and Latency vs Throughput)](#56-performance-vs-scalability-and-latency-vs-throughput)
57. [Quick Map: Concept → Problem Solved](#57-quick-map-concept--problem-solved)

</details>

**Part II — Classic Algorithms & Data Structures (LLD)**
58. [Luhn's Algorithm (Credit Card Validation)](#58-luhns-algorithm-credit-card-validation)
59. [Dijkstra's Shortest Path](#59-dijkstras-shortest-path)
60. [A* Search](#60-a-search)
61. [BFS & DFS Graph Traversal](#61-bfs--dfs-graph-traversal)
62. [Topological Sort (Kahn's Algorithm)](#62-topological-sort-kahns-algorithm)
63. [Union-Find (Disjoint Set)](#63-union-find-disjoint-set)
64. [Trie (Prefix Tree)](#64-trie-prefix-tree)
65. [LRU Cache](#65-lru-cache)
66. [External Sort & K-Way Merge](#66-external-sort--k-way-merge)
67. [Reservoir Sampling](#67-reservoir-sampling)
68. [Count-Min Sketch](#68-count-min-sketch)
69. [HyperLogLog (Cardinality Estimation)](#69-hyperloglog-cardinality-estimation)
70. [Levenshtein Distance (Edit Distance)](#70-levenshtein-distance-edit-distance)
71. [String Matching (KMP & Rabin-Karp)](#71-string-matching-kmp--rabin-karp)
72. [Haversine Distance](#72-haversine-distance)
73. [Base62 Encoding & Snowflake IDs](#73-base62-encoding--snowflake-ids)
74. [Sliding Window & Two Pointers](#74-sliding-window--two-pointers)

**Part II-B — Extended Algorithms (unnumbered)**
- [LFU Cache](#extended-lfu-cache)
- [Leaky Bucket](#extended-leaky-bucket)
- [Cuckoo Filter](#extended-cuckoo-filter)
- [Skip List](#extended-skip-list)
- [MinHash](#extended-minhash)
- [t-digest Quantile Sketch](#extended-t-digest-quantile-sketch)
- [BM25](#extended-bm25)
- [Cosine Similarity + IVF](#extended-cosine-similarity--ivf)
- [PageRank](#extended-pagerank)

**Part II-C — Operations Algorithms (unnumbered)**
- [Top-K Heap](#extended-top-k-heap)
- [Quickselect](#extended-quickselect)
- [Aho-Corasick](#extended-aho-corasick)
- [Bellman-Ford](#extended-bellman-ford)

**Part III — Tricky "Magic" Questions (How Does It Even Work?)**
75. [The "Magic" Questions — With Answers](#75-the-magic-questions--with-answers)

---

## 1. Sharding (Data Partitioning)

**Problem:** one database can't hold the writes/reads of a billion users.
**Idea:** split the data horizontally across many database nodes; each node ("shard") owns a disjoint subset of rows. Together they serve the whole dataset.

![Sharding — Data Partitioning](diagrams/concepts/concept-sharding.svg)

**Interactive:** [Open diagram](diagrams/concepts/concept-sharding.architecture.html) · pan/zoom · search · dark/light · export


*Every query must carry the shard key so the router stays stateless; config service supports directory-based sharding and re-sharding (see below).*

Three common strategies:

| Strategy | Rule for choosing a shard | Strength | Weakness |
| -------- | ------------------------- | -------- | -------- |
| **Hash-based** | `shard = hash(shard_key) % N` | even distribution | range queries hit all shards; re-sharding moves almost everything |
| **Range-based** | shard owns `id 1..1M`, next owns `1M..2M`, ... | great for range scans (time series, id ranges) | hot shard for new data (e.g. latest ids) |
| **Directory-based** | lookup table: `key → shard` | full control, easy migration | the directory is a single point / extra hop |

```text
// Hash sharding
shardId = hash(userId) % 4        // user 99 → shard 3
// DB shards
users_0   users_1   users_2   users_3

// Query must ALWAYS carry the shard key
SELECT * FROM users_3 WHERE id = 99        // knows the shard from the key

// Range sharding (time-series)
events_2026_Q1   events_2026_Q2   events_2026_Q3
```

```sql
-- Real example: shard orders by tenant/user so one user's rows stay together
CREATE TABLE orders_0 (LIKE orders INCLUDING ALL);  -- schema copy per shard
CREATE TABLE orders_1 (LIKE orders INCLUDING ALL);
-- app: shard = user_id % 2  →  route the query to orders_0 or orders_1
```

**Costs & rules of thumb:**

- Pick a **shard key with high cardinality and even access** (user_id good; country bad — a few giant countries overheat).
- **Secondary indexes don't span shards** — index by non-shard-key = query every shard (scatter-gather).
- **Joins & transactions across shards are painful** — shard by the entity that must stay together (a user and all their data).
- Re-sharding (adding shards) with `% N` moves ~all keys — that's exactly why **consistent hashing** (§2) exists.

### Virtual shards — decouple logical partitions from physical nodes

**Problem:** `hash(key) % N` bakes the node count into every client; growing from 8 to 9 nodes rewrites ~89% of the keyspace, usually while serving traffic.

**Idea:** insert one stable layer. A fixed number of **logical shards** (slots, buckets, partitions) is created up front; a small control plane maps `slot → node`. Keys hash to a slot, never to a node. Scaling means **moving whole slots**, and no key is ever re-hashed.

```text
key ──hash──▶ slot (0..16383) ──directory──▶ physical node
                    │                            │
             stable forever            changes on scale-out
```

| System | Logical unit | Movement mechanism |
| :--- | :--- | :--- |
| **Redis Cluster** | 16,384 hash slots (`CRC16(key) mod 16384`) | slots reassigned one by one, keys migrate |
| **Kafka** | partitions per topic, fixed at creation | the *assignment* moves between consumers; partition data stays |
| **Citus** | 32 shards per distributed table by default | shard mover copies a shard to a new worker |
| **Vitess / TiDB** | keyspace shards, split further | split-and-copy with a binlog/CDC catch-up tail |
| **Tarantool vshard** | thousands of buckets per replica set | rebalancer moves buckets until balance |
| **DynamoDB** | internal partitions | splits a hot partition and moves one half |

```javascript
// Slot routing: the map is control-plane state, not arithmetic on the node count
const SLOT_COUNT = 16;                                  // production: 1024-16384, 10-100x node count
const slotOf = key => {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % SLOT_COUNT;
};
const slotToNode = new Map();                           // versioned; clients cache with a TTL
const nodes = ["n1", "n2", "n3", "n4"];
for (let s = 0; s < SLOT_COUNT; s++) slotToNode.set(s, nodes[s % nodes.length]);

const nodeFor = key => slotToNode.get(slotOf(key));
console.log(nodeFor("user:42"), nodeFor("user:43"));    // stable while the map is unchanged

// Scale out: assign whole slots to the new node - no key re-hashed
for (const s of [0, 4, 8, 12]) slotToNode.set(s, "n5");  // 4 of 16 slots (25% of data) move
console.log(nodeFor("user:42"), nodeFor("user:43"));    // only keys in moved slots change owner
```

**Why it wins:** the shard count is chosen once, generously; adding a machine is an assignment change, not a rehash; slot size is a knob (small slots = smooth balancing, more metadata and migration tasks); recovery after a node loss redistributes many small units instead of one huge range.

**Rules of thumb:**

- **Over-provision slots** — 10-100× the initial node count, so you can grow without re-hashing. Too few slots and you are back to `% N` with extra steps; too many and routing metadata and migrations dominate.
- **Keep the map small and versioned.** Clients cache `slot → node` with a version/TTL; on a `MOVED`-style redirect, refresh the map and retry once rather than looping.
- **One assignment authority.** The map is written by a single coordinator with an epoch/fencing token (§34), never by nodes deciding among themselves.
- **Migrate with a tail.** Copy the slot, dual-read/dual-write or tail the replication log, verify, flip the map, then delete the source. A blind copy under write traffic loses updates.
- **Beware the hot slot.** If one tenant's key maps to a slot, slots cannot split it — shard *within* the slot (sub-sharding) or pick a finer key.

**Failure modes:** stale client map after failover (retry with refresh, bounded); a slot pinned to a dead node (needs the epoch check, or the move stalls); rebalance storms when many slots move at once (throttle concurrent migrations); slot-count too small to grow (the original sin, unfixable without a full rewrite).

**Related — shuffle sharding:** give each tenant a pseudorandom *subset* of `k` workers out of `n` instead of all of them. Two tenants then rarely share more than one worker, so a poisoned request or a worker failure hits a small slice of customers rather than everyone. It is isolation engineering, not capacity engineering — used for queue and shard assignment at scale.

> **Interview soundbite:** *"Shard the keyspace into fixed logical slots and keep a versioned slot-to-node directory; scaling moves slots, not keys — that is how Redis Cluster, Citus and Vitess grow without a rehash."*

---

## 2. Consistent Hashing

**Problem:** with `hash(key) % N`, adding or removing one node remaps almost every key → mass cache misses / data migration.
**Idea:** put both nodes and keys on a hash **ring** (0..2³²); each key goes clockwise to the *first* node it meets. When a node joins/leaves, **only the keys between it and its clockwise neighbor move**.

```text
       node C ◄─────────────── key 5, key 9, key 1
      /
  ring (hash space 0..2^32)
      \
       node A ◄── key 3, key 8        ← key 3 lands on A
```

```js
// Minimal consistent-hash ring
const ring = new Map();            // position -> node
const NODE_COUNT = 3;

function hash(x) {                 // pretend: uniform in [0, 360)
  let h = 0;
  for (const c of String(x)) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

function addNode(node)  { ring.set(hash(node), node); }
function removeNode(node){ ring.delete(hash(node)); }

function findNode(key) {
  const pos = hash(key);
  // first node clockwise (wrap around); keys() sorted ascending
  for (const [p, node] of ring) if (p >= pos) return node;
  return ring.values().next().value;   // wrapped past 360
}

addNode("A"); addNode("B"); addNode("C");

// Adding node D moves only the keys between D and its clockwise neighbor
console.log(findNode("user:42"));   // always the SAME node while ring is unchanged
```

**Virtual nodes** fix the balance problem: each physical node occupies *many* ring positions (e.g. `A-0..A-199`), so hash randomness evens out and removals redistribute smoothly. When one node dies, its keys spread across *all* remaining nodes (not just one neighbor).

Used in: DynamoDB/Cassandra, Memcached/Redis client-side sharding, CDN edge caches, load balancers that need sticky routing.

**Rendezvous hashing (HRW — highest random weight).** Skip the ring. For each key, compute a score with every node (`hash(key, node)`) and pick the highest score. Adding or removing a node moves about `1/N` of keys and leaves the rest in place. Every client gets the same answer with no shared ring state; it is easy to implement for small-to-medium pools and multi-site replication. The cost is O(N) hashes per lookup, so consistent hashing with virtual nodes is still the default for very large pools. Weighted rendezvous lets a larger node take more keys.

---

## 3. CAP Theorem

**Problem:** in a distributed system, a network partition (P) is not a matter of *if* but *when*.
**Idea:** during a partition you must choose between **Consistency** (all nodes return the latest write or an error) and **Availability** (every request gets a response, possibly stale). You can't have all three simultaneously — pick **CP** or **AP** per system.

```
        Consistency
            ▲
           / \
          /   \
         /  CA  \     ← impossible during a real partition
        /  (rare) \
       ▼───────────▶ Availability
      CP            AP
   (ZooKeeper,  (Cassandra, DynamoDB,
    HBase,       Redis Cluster AP mode,
    Postgres     most caches)
    single-node)
```

```text
// Network partition between replica R1 and R2. Client asks R2:
//   "what is the balance of account 42?"
CP answer  → "error: can't confirm with majority"   (correct, but unavailable)
AP answer  → "here's my copy: $100"                  (available, may be stale)
```

**Trade-off in practice:** banks & payment systems → CP (never double-spend). Feeds, likes, leaderboards → AP (eventual consistency is fine). Databases are usually CP (or CA within one node); caches lean AP.

---

## 4. ACID vs BASE

Two philosophies for how a data store behaves under concurrency and failure.

| | ACID (relational) | BASE (distributed NoSQL / caches) |
| -- | ----------------- | --------------------------------- |
| A | **Atomicity** — all-or-nothing | **Basically Available** — system stays up |
| C | **Consistency** — constraints hold after every tx | **Soft state** — data may drift between nodes |
| I | **Isolation** — concurrent txs don't interfere | **Eventually consistent** — converges over time |
| D | **Durability** — committed = survives crash | (still want replication for durability) |
| Example | PostgreSQL, MySQL | Cassandra, DynamoDB, Redis-as-cache |

```sql
-- ACID example (Postgres): transfer is atomic — both updates or neither
BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 1;
UPDATE accounts SET balance = balance + 100 WHERE id = 2;
COMMIT;
```

```text
-- BASE example: a "like counter" propagated via async events
like-service increments → publishes to Kafka → followers apply it.
Read your own like a moment later? It may not be reflected yet (soft state).
Read it 500 ms later? Consistent (eventually).
```

Rule of thumb: start ACID for anything involving money/truth; add BASE components (caches, analytics, feeds) around it deliberately.

**Isolation levels decide what concurrent transactions may see.** Read uncommitted sees dirty data. Read committed stops dirty reads but allows a row to change between two reads (non-repeatable read) and new rows to appear (phantom). Snapshot isolation (MVCC) gives each transaction a stable snapshot but can allow write skew. Serializable is the strongest and prevents all of these, at a cost in concurrency. Most databases default to read committed or snapshot isolation, not serializable — so use explicit locks, `SELECT ... FOR UPDATE`, a unique constraint or a version check for invariants that span rows. See `postgresql-features.md` §12 for MVCC, locks and the anomaly table.

---

## 5. SOLID Principles

Five object-oriented design rules that keep code maintainable. Each one with a tiny before/after.

### S — Single Responsibility

A class should have **one reason to change**.

```js
// ✗ BAD: this class changes when reporting, storage, OR user rules change
class UserService {
  saveUser(u) { /* db */ }
  sendWelcomeEmail(u) { /* smtp */ }
  buildUserReport() { /* csv */ }
}

// ✓ GOOD: three classes, each with one job
class UserRepository { saveUser(u) { /* db */ } }
class WelcomeMailer   { send(u) { /* smtp */ } }
class UserReporter    { buildReport() { /* csv */ } }
```

### O — Open/Closed

Open for **extension**, closed for **modification**: add behavior by adding code, not editing existing code.

```js
// ✗ BAD: adding a new payment type means editing this method
class PaymentProcessor {
  charge(type, amount) {
    if (type === 'card') { /* card logic */ }
    else if (type === 'upi') { /* upi logic */ }   // ← edit here each time
  }
}

// ✓ GOOD: extend by adding a strategy
const strategies = {
  card: { charge: (a) => { /* card */ } },
  upi:  { charge: (a) => { /* upi */ } },
};
function charge(type, amount) { return strategies[type].charge(amount); }
// new type → new entry in `strategies`, existing code untouched
```

### L — Liskov Substitution

Subtypes must be usable wherever their base type is expected, **without breaking behavior**.

```text
// ✗ BAD: a Square is-a Rectangle, but breaks setWidth's contract
class Rectangle { setWidth(w) { this.w = w; } }
class Square extends Rectangle {
  setWidth(w) { this.w = w; this.h = w; }   // breaks callers that set w then read h
}

// ✓ GOOD: don't force inheritance; separate shape
class Square { constructor(side) { this.side = side; } }
```

### I — Interface Segregation

Don't force clients to depend on methods they don't use — split fat interfaces.

```text
// ✗ BAD: an InkjetPrinter must implement scan(), which it can't do
class Printer { print(); scan(); fax(); }

// ✓ GOOD: small, focused interfaces the client chooses from
class Printer { print(); }
class Scanner { scan(); }
class MultiFunctionPrinter extends Printer, Scanner { /* has both */ }
```

### D — Dependency Inversion

Depend on **abstractions**, not concrete details.

```text
// ✗ BAD: NotificationService is welded to the concrete email sender
class NotificationService {
  constructor() { this.sender = new EmailSender(); }  // hard to test / swap
}

// ✓ GOOD: depend on the abstraction; inject the implementation
class MessageSender { send(msg) {} }                 // the abstraction (interface)
class EmailSender extends MessageSender { send(m) { /* SMTP */ } }
class SmsSender   extends MessageSender { send(m) { /* SMS */ } }
class FakeSender  extends MessageSender { send(m) { /* tests */ } }
class NotificationService {
  constructor(sender) { this.sender = sender; }      // any MessageSender works
}
new NotificationService(new EmailSender());          // prod
new NotificationService(new SmsSender());            // added later — no edit to service
new NotificationService(new FakeSender());           // tests
```

---

## 6. CQRS (Command Query Responsibility Segregation)

**Problem:** the same model can't be optimal for both *writes* (normalized, transactional) and *reads* (denormalized, aggregated, searchable).
**Idea:** split the model — **commands** (writes) go to one store, **queries** (reads) go to a separate read-optimized store. A projection keeps the read model in sync (sync call, CDC, or events).

| Path | Entry | Store | How it stays current |
| :--- | :--- | :--- | :--- |
| Write (command) | `POST` → `CommandService` | PostgreSQL (source of truth) | validates and writes transactionally |
| Read (query) | `GET` → `QueryService` | Elasticsearch / read replica | projection from events or CDC |

The read model is disposable: rebuild it from the write model when the projection logic changes.

```text
// Example: order service
// WRITE (command): validate stock, insert order row in Postgres  → status 'created'
// READ (query):    dashboard shows pre-joined "orders + products + customer"
//                  served from a denormalized projection in Elasticsearch
// Sync: the order insert publishes an event; a projection worker updates the read model.
```

**When:** read-heavy apps with complex queries, event-sourced systems, reporting. **When not:** CRUD apps where reads are simple — CQRS is extra machinery.

---

## 7. Event Sourcing

**Problem:** storing only the current state loses *why* it became that state (audit, replay, debugging, rebuilding projections).
**Idea:** instead of (or alongside) the current state, store the **append-only sequence of events** that changed it. Current state = fold/replay the events.

```
Bank account 42 — events (append-only, immutable):
  AccountOpened        { amount: 0    }
  MoneyDeposited       { amount: +500 }
  MoneyWithdrawn       { amount: -100 }
  MoneyDeposited       { amount: +25  }

balance now = 0 + 500 - 100 + 25 = $425     ← derived by replay
```

```js
// The event log (append-only) — in production this lives in Kafka or a DB
const events = [
  { accountId: 42, type: 'AccountOpened',  amount:   0 },
  { accountId: 42, type: 'MoneyDeposited', amount: 500 },
  { accountId: 42, type: 'MoneyWithdrawn', amount: 100 },
  { accountId: 42, type: 'MoneyDeposited', amount:  25 },
];

// Replay = reduce over events → current balance ($425)
const balance = events
  .filter(e => e.accountId === 42)
  .reduce((bal, e) =>
    e.type === 'MoneyDeposited'  ? bal + e.amount :
    e.type === 'MoneyWithdrawn'  ? bal - e.amount : bal, 0);

// A NEW projection (e.g. "monthly statement") can be built from history
// without re-running the business logic that produced today's rows.
```

**Rules:** events are immutable (never edit history — append corrections); event schema evolves (versioning); snapshot every N events to avoid replaying forever. Kafka is the natural event log (see `kafka-features.md`); CQRS usually pairs with it (write events, project read models).

---

## 8. Saga Pattern

**Problem:** a business flow spans several services, each with its own DB — there is no cross-service transaction.
**Idea:** split the flow into local transactions; if one fails, run **compensating actions** for the already-completed steps. Two flavors:

| | Choreography | Orchestration |
| -- | ------------ | ------------- |
| Coordination | each service listens for events and acts | a central orchestrator calls each service |
| Example | order → event → inventory → event → payment | OrderSaga service drives step by step |
| Pro | no central point, simple | easy to see/control the flow |
| Con | flow is implicit, hard to debug | orchestrator is a single point |

```
Orchestrated "place order" saga:

  OrderSaga: 1) OrderService.createOrder ───────────────► OK
             2) InventoryService.reserve(id) ───────────► OK
             3) PaymentService.charge(card) ────────────► FAIL ❌
  compensation: 2b) InventoryService.release(id)         ← undo step 2
                1b) OrderService.cancelOrder(id)         ← undo step 1
  final state: order cancelled, stock released, no money moved
```

```text
// Choreography version — each service reacts to events and emits the next:
OrderService  creates order          → publishes OrderCreated
InventorySvc  OrderCreated → reserve → publishes StockReserved   (or StockFailed)
PaymentSvc    StockReserved → charge → publishes PaymentCharged (or PaymentFailed → StockReleased)
ShippingSvc   PaymentCharged → ship → publishes OrderShipped
```

**Key:** compensations must be *idempotent* (re-running them is safe) — that's why §10 matters.

---

## 9. Outbox Pattern

**Problem:** "write to my DB **and** publish to Kafka" in two steps can half-fail (DB committed, event lost → other services never hear about it).
**Idea:** write the entity **and** the event row in the **same DB transaction**. A separate **relay/outbox publisher** reads committed outbox rows and publishes them to Kafka, deleting/marking them after. If the publish fails, the row is still there to retry.

```sql
-- 1) app code: ONE transaction does both
BEGIN;
INSERT INTO orders (id, user_id, total) VALUES (1001, 42, 99.50);
INSERT INTO outbox (event_id, topic, payload, created_at)
VALUES ('evt_1', 'order-created', '{"orderId":1001,"userId":42}', now());
COMMIT;                       -- both or neither — no half state

-- 2) outbox relay worker (separate process):
--    SELECT * FROM outbox ORDER BY created_at LIMIT 100
--    → publish each row to Kafka → DELETE row (or mark published)
--    retries forever on Kafka failure; exactly-once-ish via idempotent consumers
```

**Why it exists:** dual-write (call DB, then call Kafka from the app) has a race — DB commit succeeds, process crashes before Kafka call → event permanently lost. The outbox makes the DB the single source of truth for both data *and* events. (Debezium CDC on the outbox table is an even more decoupled variant — see `kafka-features.md`.)

**Inbox pattern (the other half).** The consumer stores each processed `event_id` in an inbox table in the same transaction as its side effect. If the same message arrives again, the insert fails and the handler skips it. This turns at-least-once delivery into effectively-once processing without relying on the broker.

---

## 10. Idempotency

**Problem:** retries (timeouts, at-least-once delivery, double-clicks) cause duplicate charges/orders/emails.
**Idea:** make an operation safe to repeat — the **first** attempt has an effect; repeats return the same result. Enforce at the API (idempotency key), at the store (unique constraint), and at the worker (dedupe).

```text
// API level: client sends an idempotency key on retries
POST /payments        { amount: 100, idempotencyKey: "abc-123" }
   → server: if key "abc-123" seen before, return the SAME stored response
   → else process and cache response under the key for ~24h

// Store level: a unique constraint makes double-insert impossible
```

```sql
CREATE TABLE payment_attempts (
  idempotency_key TEXT PRIMARY KEY,   -- duplicate insert fails with a unique violation
  order_id BIGINT NOT NULL,
  status   TEXT NOT NULL DEFAULT 'processing'
);

INSERT INTO payment_attempts (idempotency_key, order_id)
VALUES ('abc-123', 1001)
ON CONFLICT (idempotency_key) DO NOTHING;   -- second attempt: no-op, not a double charge
```

**Where to enforce:** 1) API with `Idempotency-Key` headers; 2) DB with unique constraints / `ON CONFLICT`; 3) consumers by tracking processed event ids (`processed_events` table or a Redis `SET`). Do at least two layers for payments.

---

## 11. Circuit Breaker

**Problem:** when a downstream service is failing, every caller retrying synchronously makes it worse (retry storm, thread exhaustion) and calls fail slowly.
**Idea:** wrap calls in a breaker with three states — **closed** (normal), **open** (fail fast, don't call), **half-open** (probe with a few requests to see if it recovered).

```
  closed ──(failure rate > threshold, e.g. 50% of last 20 calls)──► open
     ▲                                                              │
     │                 (after 30s cool-down → a few trial requests) │
     └────────────── success ───────────── half-open ◄──────────────┘
                            (failure → back to open)
```

```js
// Concept — the state machine behind libraries (resilience4j, Hystrix, Polly)
const breaker = { state: 'CLOSED', failures: 0, openedAt: null };

function callService() {
  if (breaker.state === 'OPEN') {
    if (Date.now() - breaker.openedAt > 30_000) breaker.state = 'HALF_OPEN';
    else return fallback();                      // fail fast
  }
  try {
    const result = downstream.call();
    breaker.failures = 0;                        // success resets
    if (breaker.state === 'HALF_OPEN') breaker.state = 'CLOSED';
    return result;
  } catch (e) {
    if (++breaker.failures >= 10) {              // 10 in a row → open
      breaker.state = 'OPEN';
      breaker.openedAt = Date.now();
    }
    return fallback();
  }
}
```

Always pair with a **fallback** (cached value, default, error) and stream **metrics** — a breaker is only useful if you can see it tripping. Compare: *retry* (with backoff) for transient errors, *circuit breaker* for sustained outages, *rate limiter* for protecting yourself, *bulkhead* for isolating failures per dependency.

---

## 12. Rate Limiting

**Problem:** one abusive client (or a buggy loop) can take down the whole service.
**Idea:** cap requests per key (user/IP/token) over a time window. The `TokenBucket` below is the canonical generic implementation; [`system-design-rate-limiter.md`](system-design-rate-limiter.md) owns the design-specific policies, Redis placement, and failure modes:

| Algorithm | Behavior | Analogy |
| --------- | -------- | ------- |
| Fixed window | N requests per minute (per calendar minute) | cheap; boundary bursts (59→00 resets) |
| Sliding window log | exact count over last N seconds | precise, memory heavy |
| Sliding window counter | weighted previous + current window | good accuracy, low memory |
| Token bucket | refill r tokens/sec, burst up to capacity b | allows bursts, smooths average |
| Leaky bucket | fixed output rate, drops overflow | shapes traffic to a constant rate |

```js
// Token bucket — cost can be one request (RPM) or many tokens (TPM).
class TokenBucket {
  constructor(capacity, refillPerSec) {
    this.capacity = capacity;
    this.tokens = capacity;
    this.rate = refillPerSec;
    this.last = Date.now();
  }
  refill(now = Date.now()) {
    const elapsed = Math.max(0, (now - this.last) / 1000);
    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.rate);
    this.last = now;
  }
  consume(cost = 1, now = Date.now()) {
    this.refill(now);
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return { allowed: true, remaining: Math.floor(this.tokens), retryAfterMs: 0 };
    }
    const deficit = cost - this.tokens;
    return { allowed: false, remaining: 0,
             retryAfterMs: Math.ceil((deficit / this.rate) * 1000) };
  }
  allow(now = Date.now()) { return this.consume(1, now).allowed; }
}
```

Distributed rate limiting needs a shared atomic store — Redis `INCR`/Lua (see `redis-features.md` §4). Always answer: *what happens when the limiter itself is down?* (fail-open vs fail-closed).

---

## 13. Load Balancing

**Problem:** many servers, one entry point — who gets each request?
**Idea:** a load balancer (LB) distributes traffic across healthy backends and removes unhealthy ones (health checks).

| Strategy | How it picks | Use when |
| -------- | ------------ | -------- |
| Round robin | server 1, 2, 3, ... | uniform servers, uniform work |
| Weighted round robin | bigger servers get more | heterogeneous hardware |
| Least connections | fewest active requests | uneven request durations |
| Least response time | fastest recent p99 | latency-sensitive |
| IP hash / consistent hashing | same client → same server | sticky sessions, cache locality |
| Random | uniform random pick | simplicity |

```nginx
# nginx: round robin + health check (concept)
upstream api_servers {
    server 10.0.0.1:8080 weight=3;   # faster box gets 3x traffic
    server 10.0.0.2:8080;
    server 10.0.0.3:8080;
}
server { location / { proxy_pass http://api_servers; } }
```

Two layers: **L4** (TCP — fast, no content awareness) and **L7** (HTTP — path/host/cookie routing, used by API gateways). DNS round robin is the poor-man's LB (no health checking).

---

## 14. Leader Election

**Problem:** for many tasks exactly **one** replica must act (single writer, scheduler, coordinator) — and if it dies, another must take over.
**Idea:** replicas race to acquire a lock/lease with a **TTL (heartbeat)**; the holder renews periodically. When it stops renewing (crash, network split), the lease expires and another replica wins. Systems: ZooKeeper (ephemeral sequential znodes), etcd (leases), Redis (`SET NX PX`), or Postgres advisory locks.

```text
Replica A  → acquires lease: SET leader_lock "A" NX PX 10000   → A is leader
Replica B  → SET leader_lock ... → (nil)                       → A holds it; B is standby
A          → renews every ~3s (PX 10000)                        → stays leader
A crashes  → no renewals → after 10s the key expires
Replica B  → SET leader_lock "B" NX PX 10000 → OK               → B is the new leader
```

```js
// Pseudocode: the standby loop
while (true) {
  if (acquireLock('leader_lock', 'B', ttlMs)) {   // SET NX PX
    runAsLeader();                                 // heartbeat + work
  } else {
    await sleep(1000);                             // wait and retry
  }
}
```

**Danger — split brain:** with slow networks, the old leader may still think it's leader while the new one takes over (clock/latency). **Fencing tokens** fix it: each lease has an increasing token, and the resource (DB row, filesystem) rejects writes with a stale token. Async replica promotion has the same hazard — see §15.

---

## 15. Replication Topologies

**Problem:** one server = single point of failure + limited read throughput.
**Idea:** keep copies of data on multiple nodes and keep them in sync.

![Replication Topologies](diagrams/concepts/concept-replication.svg)

**Interactive:** [Open diagram](diagrams/concepts/concept-replication.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data path, dashed = control. Async replicas serve reads and are promoted on failure; fencing tokens stop the old leader from writing after promotion (§14).*

| Topology | Writes | Reads | Example |
| -------- | ------ | ----- | ------- |
| **Single-leader** | all to the leader, followers replicate | followers (may lag) | PostgreSQL streaming, MySQL |
| **Multi-leader** | any leader (conflicts!) | any node | cross-region, collaborative editing |
| **Leaderless** | quorum `W + R > N` | any node | Cassandra, Riak |

```text
Single-leader:
   app ──WRITE──► leader ──replicate──► follower1 ──READ──► app
                                   └──► follower2
   • async replication = fast, but a crash can lose the last writes + stale reads
   • sync = no loss, but a slow follower slows every write
   • promotion: follower → leader. If the old leader rejoins, it must not accept
     writes anymore (split brain!) — same fencing problem as §14

Leaderless quorum (N=3, W=2, R=2):
   write to 2 of 3, read from 2 of 3 → at least one node overlaps → strong-ish
   but concurrent writes need conflict handling → vector clocks (§19)
```

**Replication lag** causes: reading your own write (fix: read-your-writes routing), monotonic reads (fix: read from same replica per user), and lagged analytics (usually fine). Don't assume replicas are current — know your target staleness.

---

## 16. Caching Strategies

**Problem:** the DB can't serve every read; latency matters.
**Idea:** keep hot data in a faster layer (Redis, CDN, in-memory) close to the request.

| Pattern | Behavior | Notes |
| ------- | -------- | ----- |
| **Cache-aside** | app checks cache → miss → reads DB → fills cache | standard; cache holds only what's asked |
| **Read-through** | cache library loads from DB on miss | app code simpler |
| **Write-through** | writes go to cache AND DB | always fresh, write latency ↑ |
| **Write-back / behind** | write cache now, flush to DB later | fast writes, risk of loss |
| **Tiered** | L1 in-process → L2 Redis → DB | hot + shared |

```js
// Cache-aside (see redis-features.md §2 for the full example)
function getUser(id) {
  const hit = redis.get(`user:${id}`);
  if (hit) return JSON.parse(hit);                 // HIT
  const row = db.findUser(id);                     // MISS → fall through
  redis.set(`user:${id}`, JSON.stringify(row), 'EX', 300);
  return row;
}
// On update: db.updateUser(...); redis.del(`user:${id}`);   // invalidate, don't write-through
```

**Eviction** when full: LRU (recency), LFU (frequency), TTL (age) — Redis `allkeys-lru` etc. **Invalidation is the hard problem**: delete-on-write + short TTL backstop; PostgreSQL `LISTEN/NOTIFY` for cross-service invalidation (`postgresql-features.md` §5).

Cache failure modes — stampede, avalanche, penetration, hot key and big key — are in `interview-qa.md` §76; a full design is in `system-design-distributed-cache.md`. Check coherence: after a write, all readers must see the same value, or a short TTL must bound the stale window.

---

## 17. Bloom Filter

This is the canonical implementation; design docs link here instead of redefining it.

**Problem:** "have we seen this before?" checks (dedupe URL, cache-miss guard, DB lookup guard) over billions of items — a real set won't fit in memory.
**Idea:** a compact **bit array + k hash functions**. Insert = set k bits; membership = all k bits set. Answer is **"definitely not in set"** (no false negatives) or **"probably in set"** (small false-positive rate ε).

```js
// Bloom filter — double hashing derives k positions from two 32-bit hashes.
class BloomFilter {
  constructor(bitCount = 1 << 20, hashCount = 7) {
    this.bits = new Uint8Array(bitCount);
    this.size = bitCount;
    this.k = hashCount;
  }
  positions(value) {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < value.length; i++) {
      const c = value.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0;
    }
    const out = [];
    for (let i = 0; i < this.k; i++) out.push(((h1 + i * h2) >>> 0) % this.size);
    return out;
  }
  add(value) { for (const i of this.positions(value)) this.bits[i] = 1; }
  maybeHas(value) { return this.positions(value).every(i => this.bits[i] === 1); }
}

const bf = new BloomFilter(1000, 7);
bf.add("https://a.com/page");
bf.maybeHas("https://a.com/page");   // true
bf.maybeHas("https://b.com/other");  // false — guaranteed correct ("definitely not seen")
// occasionally a non-member returns true ("probably seen") — that's the price of 1 KB
```

**Where:** Cassandra/DynamoDB avoid disk reads for missing keys (before a read, check bloom — miss means skip the read), web crawlers dedupe URLs, CDNs decide "do we even have this cache key?", BigTable, Ethereum light clients, databases (RocksDB). Redis has it as `BF.*` (RedisBloom) — see `redis-features.md` §14.

---

## 18. Gossip Protocol

**Problem:** in a large cluster there's no central registry — how do nodes learn who's alive, who's new, and what data they hold?
**Idea:** each node periodically picks a random peer and **exchanges state** (membership + failure info + data summaries). Information spreads exponentially — like a rumor — and the cluster converges without a coordinator.

```text
  Node A: "I know: A(up), B(up), C(suspect)"  ──► B
  Node B merges: "A told me C looks suspect; D is new since last time"
  B ──► D ──► A ...  within a few rounds, every node knows C is down and D joined
```

- Membership: heartbeat counters; if no heartbeat for X rounds → mark suspect → after Y → dead.
- Used by: Cassandra/DynamoDB (no single point of failure), Redis Cluster, Consul, ScyllaDB.
- Failure detection is **probabilistic and eventually consistent** — a node partitioned off may be declared dead then rejoin; data must handle it (hinted handoff, read repair).
- Contrast: ZooKeeper/Raft use a *centralized quorum* — stronger guarantees, more coordination.

---

## 19. Vector Clocks & Conflict Resolution

**Problem:** with leaderless/multi-leader replication, two nodes can accept writes for the same key concurrently (no single "latest" — wall-clock timestamps lie under clock skew). Which value wins?
**Idea:** each node keeps a **version counter per node** — a vector clock. Comparing two clocks tells you if one write *happened-before* the other (causal) or if they're **concurrent** (conflict to resolve).

```text
key "cart" — vector clock = {A:0, B:0}

A accepts write w1        → clock {A:1, B:0}
B accepts write w2        → clock {A:0, B:1}
A and B replicate to each other:
  compare {A:1,B:0} vs {A:0,B:1} → neither dominates ⇒ CONCURRENT ⇒ keep both, resolve
A writes after seeing w1+w2 → {A:2,B:1}  → dominates both → the latest value
```

```js
// Comparison rule: clock X dominates Y if every entry of X >= Y and at least one is >
//   dominates → X happened after Y → X wins
//   incomparable → concurrent → surface both (or merge, e.g. union of cart items)
function dominates(x, y) {
  const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
  let strictlyGreater = false;
  for (const k of keys) {
    if ((x[k] ?? 0) < (y[k] ?? 0)) return false;
    if ((x[k] ?? 0) > (y[k] ?? 0)) strictlyGreater = true;
  }
  return strictlyGreater;
}
```

Resolution strategies: last-writer-wins (LWW — simple but can lose data), merge (CRDTs, e.g. set union), or ask the user ("this document was edited in two places — keep both"). Dynamo (2007) and Riak use vector clocks with LWW or merge on top; [Cassandra](https://cassandra.apache.org/doc/latest/architecture/dynamo.html) resolves with per-mutation timestamps (LWW), and DynamoDB uses a leader per partition with LWW.

---

## 20. Dead Letter Queue

**Problem:** a poison message (malformed payload, bug, schema mismatch) makes a consumer crash-loop; retrying forever blocks the queue and stalls healthy messages behind it.
**Idea:** after N failed attempts, move the message to a **dead letter queue** — inspected/alerted on, replayed later after a fix — and keep the main queue flowing.

```text
orders-queue ──► worker: process(order)
                   │ ok ────────────────────────► done
                   │ fail ×3 (with backoff)
                   ▼
              orders-dlq ──► alert on-call / dashboard
                              │ (after fix) replay back to orders-queue
```

```text
// Every broker has a flavor:
// RabbitMQ:   x-dead-letter-exchange → dlq + requeue rules
// SQS:        RedrivePolicy → DLQ (maxReceiveCount = 3)
// Kafka:      consumer catches poison record → publishes to orders-dlq topic (manual)
//             (see kafka-features.md §13)
```

Design decisions: max retries, backoff policy, DLQ retention, alerting on DLQ depth, and *who* replays (tooling) — otherwise a DLQ is just a quieter place for messages to die.

---

## 21. Backpressure

**Problem:** a fast producer can overwhelm a slow consumer (or an overloaded server can be buried by in-flight requests) until buffers explode and everything crashes.
**Idea:** slow down the *source* explicitly instead of letting queues/threads grow unbounded. Strategies, strongest first:

| Strategy | Mechanism | Example |
| -------- | --------- | ------- |
| **Load shedding / fail fast** | reject excess work early | return 503 when queue > X |
| **Bounded queues** | cap the buffer; block/reject when full | `ArrayBlockingQueue(1000)` |
| **Throttling / rate limiting** | limit how fast you accept | token bucket (§12) |
| **Window / credit based** | consumer tells producer how much it can send | TCP flow control, gRPC flow control |
| **Buffering to disk** | spill, don't drop | Kafka (durable log) is *the* backpressure tool: consumers lag instead of crashing |

```java
// Bounded queue + fail fast (concept) — Java's ArrayBlockingQueue
BlockingQueue<Task> queue = new ArrayBlockingQueue<>(1000);
if (!queue.offer(task)) {           // offer() returns false when full
  return 503;                       // shed load NOW instead of queueing forever
}
workerLoop(queue);                  // single consumer drains at its own pace
```

In stream processing, Kafka/Kinesis *are* the backpressure buffer — a slow consumer lags rather than losing data; monitor consumer lag (see `kafka-features.md` §5) and alert before lag turns into data loss at retention time.

---

## 22. Merkle Trees (Anti-Entropy)

**Problem:** two replicas hold terabytes of the same data, and somewhere they differ (bit rot, missed update) — comparing everything to find it is too expensive.
**Idea:** build a hash tree: leaf = hash of one data block; every internal node = hash of its children. Equal roots ⇒ identical data. Different roots ⇒ descend both trees to isolate exactly the divergent blocks and sync only those.

```text
root = H( H(a) || H(b) )
        /          \
      H12          H34
     /  \         /  \
   H1   H2      H3   H4      leaf Hn = hash(block n)
   a    b       c    d

replica1 root == replica2 root  → identical, stop
roots differ                     → compare children recursively
                                 → H3 differs → only block c needs syncing
```

- DynamoDB/Cassandra keep a Merkle tree per key range; background anti-entropy compares ranges and repairs the exact divergent blocks.
- Bitcoin hashes blocks into a Merkle tree; git's object model is Merkle-ish; ZFS/restic verify backups with them.

## 23. Consensus Algorithms (Raft & Paxos)

**Problem:** replicas must agree on the same value / log order / leader without a coordinator — even when servers crash or the network partitions, and never with two leaders (split brain).
**Idea:** majority quorum — a cluster of `2f + 1` nodes tolerates `f` failures because a majority must ack every decision. **Paxos** proved agreement is possible; **Raft** made it practical (leader election by term, log replication, commit on majority). Used by ZooKeeper (Zab), etcd & Consul (Raft), Kubernetes (etcd).

```text
3 nodes → quorum = 2 → tolerates 1 failure
leader appends entry → followers ack → 2 acks → committed → state machine applies
leader dies → followers vote → new leader (highest term wins)
old leader wakes up with a stale term → rejected (fencing token protects the system)
```

Strong and linearizable, but every write costs a quorum round trip. When latency matters more than strict agreement, gossip (§18) trades guarantees for speed.

## 24. Two-Phase Commit (2PC) vs Saga

**Problem:** one transaction touches two databases that don't coordinate (microservices with private DBs). SQL-style cross-DB atomicity is **2PC**; the distributed-systems answer is **Saga** (§8).
**Idea (2PC):** a coordinator asks every participant to *prepare* (phase 1 — write and hold locks, vote). All vote yes → *commit* (phase 2). Any no → *abort*. Participants hold locks until the decision arrives.

```sql
-- participant side (Postgres)
PREPARE TRANSACTION 'global-order-1';     -- phase 1: durable and ready
-- coordinator decides: all prepared → tell everyone to commit
COMMIT PREPARED 'global-order-1';
-- any NO, or coordinator timeout → ROLLBACK PREPARED 'global-order-1';
```

**The catch:** if the coordinator crashes *after* prepare, participants block holding locks — they cannot decide alone. 2PC works inside one database system (XA) but is avoided across microservices. Three-phase commit (3PC) adds a pre-commit phase and a timeout rule to reduce blocking, but it still cannot make a safe decision under a network partition and is rarely used.

| | 2PC | Saga |
| -- | --- | ---- |
| Guarantee | atomic (all or nothing), blocking | eventually consistent, non-blocking |
| On failure | abort; wait for the coordinator | run compensating actions |
| Used for | single DB cluster / XA transactions | distributed business flows |
| Danger | coordinator crash → stuck locks | partial states visible between steps |

Rule of thumb: within one database → transaction. Across services → saga + idempotency + outbox.

## 25. CRDTs — Conflict-Free Replicated Data Types

**Problem:** replicas (offline devices, multi-region) accept writes with no coordinator; concurrent edits must converge to the *same* state everywhere without a merge server.
**Idea:** design the data type so its operations *commute* — order doesn't matter, so any replica that applied the same operations reaches the same state (strong eventual consistency). Vector clocks (§19) *detect* conflicts; CRDTs *eliminate* them by construction.

```js
// G-Counter: each replica only increments its own entry; merge = max per entry
const count = c => Object.values(c).reduce((s, n) => s + n, 0);
const a = { r1: 5, r2: 0 };          // replica A saw 5 local increments
const b = { r1: 2, r2: 7 };          // replica B saw 7 local increments
const merged = { r1: Math.max(a.r1, b.r1), r2: Math.max(a.r2, b.r2) };
count(merged);                        // 12 on EVERY replica — no increments lost
```

| CRDT | How it converges |
| ---- | ---------------- |
| G-Counter / PN-Counter | per-replica counts (max / signed) |
| G-Set / OR-Set | set union (add-wins) |
| LWW-Register | last-writer-wins per replica clock |
| RGA / YATA (text) | concurrent text edits merge — Automerge & Yjs power collaborative editing |

CRDTs cost extra metadata per replica and constrain the API (a G-Counter can't just decrement) — in exchange you get coordinator-free convergence.

## 26. Event-Driven Architecture

**Problem:** synchronous service-to-service calls couple deployments and amplify failures (A down → B retries → B down); adding a new consumer means editing the producer.
**Idea:** services communicate through **events** on a broker (Kafka) — producers publish facts and never call consumers directly, so consumers scale, fail, and deploy independently.

```text
OrderService ──OrderCreated──► Kafka topic "orders"
                                 ├─► EmailService      (receipt)
                                 ├─► InventoryService  (reserve stock)
                                 ├─► FraudService      (score risk)
                                 └─► AnalyticsService  (dashboard)
   each consumer subscribes independently; new consumers just join the group
```

| Benefit | Cost |
| ------- | ---- |
| decoupled, independently scalable services | eventual consistency between services |
| replayable history (audit, backfill) | harder to trace one flow end-to-end |
| new consumers without touching producers | needs schema governance (Schema Registry) |
| natural backpressure: consumers lag, nothing crashes | must handle duplicates (idempotency) & poison messages (DLQ) |

**Queue vs log.** A queue is a work distributor; a log is a replayable fact stream. Pick the model before the product.

| Model | Examples | Ack / retention | Ordering | Replay | Best for |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Queue | SQS, RabbitMQ | ack deletes; retention until ack/DLX | best-effort; FIFO only on a FIFO queue | no | tasks, background jobs, work distribution |
| Log | Kafka, Kinesis, Pulsar | offset commit; retention by time/size | per partition | yes | event backbone, CDC, multiple consumers, backfills |

**Delivery semantics.** At-most-once can lose a message; at-least-once can duplicate it; exactly-once is a property of a *pipeline*, not a broker slogan. Kafka transactions can make consume→produce atomic inside Kafka, but an external side effect (charge a card, send an email) still needs an idempotency key (§10). Design every consumer to be idempotent; treat the broker guarantee as an optimization.

**Ordering and consumer groups.** Ordering is per partition/key, never per topic. Pick a key that matches the invariant (order id, user id); a hot key becomes a hot partition. A consumer group assigns each partition to at most one consumer, so parallelism is capped by partition count; adding consumers beyond that leaves them idle.

**Batch vs stream vs CDC.** Batch reads a bounded input and writes a bounded output (Spark, nightly reconciliation); stream reads an unbounded input and maintains state over windows/watermarks (Flink, Kafka Streams); CDC tails the database log and publishes row changes so downstreams see committed state without dual writes (Debezium, Postgres logical replication). Start with batch; move the hot path to stream only when freshness changes a decision.

**Durable workflows.** A queue retries a message; a workflow remembers where it was. Temporal/Step Functions model multi-step processes with timers, retries, compensation, and human approvals. If the process can run for hours or must resume after a crash, use a workflow engine instead of chaining queues and cron.

Pairs with: outbox (§9) for reliable publishing, event sourcing (§7) when the log is the source of truth, and Kafka as the durable backbone (`kafka-features.md`).

## 27. Load Shedding & Graceful Degradation

**Problem:** when load exceeds capacity (flash sale, viral moment, dependency outage), queues grow and latency explodes everywhere — a totally overloaded service is *less* useful than a partially available one, and unbounded queues just delay the failure.
**Idea:** measure saturation (queue depth, concurrency, CPU), and when above a threshold **reject excess work early** with a clear signal (`503` + `Retry-After`), dropping the cheapest requests first — shed reads before writes, unauthenticated traffic before logged-in users, background jobs before interactive requests. Combine with **graceful degradation**: pre-planned reduced-quality modes (skip recommendations, drop images, serve cached pages, disable non-critical features) so the core flow survives.

| Saturation (`queue_depth / queue_capacity`) | Admission policy |
| :--- | :--- |
| Below 70% | admit all requests |
| 70–90% | admit priority users; shed the rest |
| Above 90% | admit writes/critical traffic only; return `503` for the rest |

Degraded mode: serve cached HTML for the homepage and keep checkout available.

| Mechanism | What it does | Cost |
| --------- | ------------ | ---- |
| Load shedding | reject excess requests at the door | callers see errors instead of timeouts |
| Priority classes | VIP/paid/interactive traffic survives | fairness rules must be defined up front |
| Feature flags | turn off non-critical features under load | product must accept reduced functionality |
| Static fallback | serve last-known-good cached content | data may be stale |

**Admission control** is the front-door version: cap the work that enters, not just reject it after it queues. Pair it with timeouts and a retry budget so clients do not amplify the overload.

**Bulkhead isolation.** A bulkhead partitions resources so one slow dependency or tenant cannot exhaust the whole service. Give each dependency its own bounded pool (threads, connections, in-flight requests) and reject when that pool is full; a shared pool lets one 30-second downstream turn every endpoint into a timeout. Per-tenant concurrency caps are the same pattern at the customer boundary. Size each pool from the dependency's own limit — the sum of all pools must fit the backend's connection budget — and monitor queue depth per pool, not just globally.

Pairs with: backpressure (§21) to slow producers before shedding, rate limiting (§12) to cap per-client load, circuit breaker (§11) so downstream failures trigger degradation, and timeouts & hedging (§40) so rejected requests fail fast elsewhere.

## 28. Quorum Reads & Writes

**Problem:** replicas can lag or be unavailable, so a read may miss a completed write unless the replication protocol and read policy are chosen deliberately.
**Idea:** for a fixed set of **N** replicas, if **W** replicas acknowledge each write and a read consults **R** replicas, then **`W + R > N`** guarantees the two replica *sets intersect*. This is a set-intersection fact—not by itself a strong-consistency or linearizability guarantee. That stronger conclusion also depends on which replicas may acknowledge, how reads choose among versions, concurrent-write resolution, membership changes, and whether the read protocol returns the newest acknowledged version. In Dynamo-style systems, concurrent versions may be returned for application reconciliation; consensus systems such as Raft use a different leader/log protocol (§23). With N=3, W=2, R=2 can tolerate one unavailable replica only if the required acknowledgements and a suitable read quorum remain reachable.

![Quorum Reads & Writes](diagrams/concepts/concept-quorum.svg)

**Interactive:** [Open diagram](diagrams/concepts/concept-quorum.architecture.html) · pan/zoom · search · dark/light · export


| N | W | R | W + R > N? | Behavior |
| - | - | - | ---------- | -------- |
| 3 | 2 | 2 | ✓ | quorum sets intersect; freshness depends on the read/version protocol |
| 3 | 3 | 1 | ✓ | quorum sets intersect; a single-replica read still needs a version/freshness rule |
| 3 | 1 | 3 | ✓ | quorum sets intersect; read all replicas and resolve versions/concurrency |
| 3 | 1 | 1 | ✗ | overlap NOT guaranteed — reads can be stale |

**Repair and availability mechanisms (not substitutes for consistency semantics):**
- **Read repair:** a read that returns a stale value also fetches the fresh one from the overlapping node and writes it back.
- **Hinted handoff:** a node that was down during a write gets the write stored ("hinted") on a live neighbor and delivered when it returns.
- **Anti-entropy:** background comparison with Merkle trees (§22) finds and fixes the rest.
- **Sloppy quorum:** during a partition Cassandra accepts the write from *any* W reachable nodes (even non-owners) and replays later — writes stay available, guarantees weaken.

**The limits:** quorum intersection is not a complete consistency protocol. It does not order concurrent writes, ensure linearizability, or guarantee that a read returns the newest version. Two clients can write different values to intersecting quorums; use causal versioning (for example, vector clocks §19) and an explicit conflict policy, or a consensus/transaction protocol when the contract requires a single linearizable order.

```js
// Quorum intersection only (N=3, W=2, R=2); it does not prove linearizability.
const intersects = 2 + 2 > 3;                  // true → read and write sets overlap

const replicas = [
  { id: "A", up: true,  acked: true  },       // acked the last write
  { id: "B", up: true,  acked: true  },
  { id: "C", up: true,  acked: false },       // missed it (was down → hinted handoff)
];
const answers = replicas.filter(r => r.up).slice(0, 2);   // pick R of the up nodes
const fresh = answers.filter(r => r.acked).length;
// Intersection means at least one read replica acknowledged the write,
// assuming the same replica set and protocol. Version selection/conflicts
// still determine what the application may safely return.
if (fresh < answers.length) repairStale(answers);         // illustrative read repair
```

---

## 29. Consistency Models

**Problem:** "eventual consistency" is a spectrum, not a point — an app must know exactly what it may observe after a write (its own write? never going backwards?) before it can be correct.
**Idea:** pick the model that matches the user-visible contract, strongest → weakest:

```text
Linearizable      reads see the latest completed write — like a single CPU
                  (Raft §23, Spanner, etcd, ZooKeeper)
Sequential        a global order exists; each client's ops stay in order
Causal            causally related ops are ordered; unrelated ops may reorder
Read-your-writes  a client sees its own writes (no "where did my post go?")
Monotonic reads   reads never move backwards (no flip-flopping values)
Eventual          replicas converge if writes stop; reads may be stale (DNS, search)
```

| Model | What it guarantees | Typical cost | Where you meet it |
| ----- | ------------------ | ------------ | ----------------- |
| Linearizable | single point-in-time global order | quorum / leader round trip per op | etcd, ZooKeeper, Spanner |
| Causal consistency | causally related ops stay ordered; concurrent ops may differ | track dependencies with vector clocks or session tokens | collaborative apps, feeds |
| Read-your-writes | own writes visible | route user to leader / a replica with their writes | most user-facing APIs |
| Monotonic reads | no going backwards | pin a user to one replica | session reads |
| Eventual | convergence when writes stop | nothing | DNS, search, analytics |

Replication lag (§15) is where these break: without read-your-writes a user sees a 404 right after creating a page; without monotonic reads a refresh can show an older value than the previous one. Choose the weakest model that doesn't confuse users — every step up costs a round trip.

---

## 30. PACELC Theorem

**Problem:** CAP (§3) only describes behavior *during a partition* — but most of the time the network is fine, and systems still make a choice: be fast or be strongly consistent?
**Idea:** **P**artition → **A**vailability vs **C**onsistency (CAP); **E**lse → **L**atency vs **C**onsistency. PACELC is the "rest of the time" half of CAP.

| System | During partition (P) | Otherwise (E) |
| ------ | -------------------- | ------------- |
| Cassandra (default ONE/LOCAL_ONE) | Availability | Latency (async reads) |
| Cassandra (serial / LWT) | Consistency | Consistency |
| DynamoDB (default) | Availability | Latency |
| DynamoDB (strongly consistent reads) | Availability | Consistency |
| Spanner / CockroachDB | Consistency | Consistency — pays the latency |
| MongoDB (replica read preference) | Availability | Latency (or consistency if primary-only) |
| Redis Cluster | Availability | Latency |

Practical takeaway: most systems run **PA/EL** — available under partitions, fast when healthy — and pay with weaker guarantees; only money- or correctness-critical paths (ledgers, IDs, leases) choose consistency on both axes.

---

## 31. Write-Ahead Log (WAL) & Durability

**Problem:** a database that only updates in-memory tables loses everything on crash; a database that only updates data files needs slow random I/O and can leave *torn* (half-written) pages.
**Idea:** before touching data, **append the change to a sequential log on disk** (the write-ahead log) and fsync it — then apply to memory / pages at leisure. On crash, replay the log from the last checkpoint: no committed write is ever lost, no partial page is ever trusted.

```text
write ──► append + fsync to WAL ──► apply to in-memory / page cache ──► later: checkpoint to table
                                        │ crash here?
                                        ▼
                              replay WAL from last checkpoint → committed writes restored
```

- **Group commit:** batch several commits into one fsync — hundreds of thousands of small commits/sec.
- **The WAL doubles as the replication stream:** followers replay the same log (PostgreSQL streaming, MySQL, Kafka's partition log, etcd's raft log).
- Durability vs latency knob: `synchronous_commit = off` skips the fsync (fast; RPO = a few ms of log).

```text
-- PostgreSQL: COMMIT is durable in pg_wal before the client is told "committed"
BEGIN; UPDATE accounts SET balance = balance - 10 WHERE id = 42; COMMIT;
-- power loss 1 ms later → recovery replays pg_wal → the -10 is there
-- without the WAL the update might live only in a dirty page that never hit disk
```

| | WAL-first | Write data file directly |
| -- | --------- | ----------------------- |
| I/O pattern | sequential append (fast) | random page writes (slow) |
| Crash safety | replay log; atomic by design | torn pages, lost commits |
| Cost | extra write (log) + checkpointing | simplicity for tiny datasets |

---

## 32. Storage Engines: B-Trees vs LSM Trees

**Problem:** the same data can be stored in two very different ways, and the choice decides whether your workload is fast — read-heavy or write-heavy.
**Idea:** **B-trees** update pages *in place* (sorted tree on disk, read-optimized); **LSM trees** (log-structured merge) never touch old data — they append writes to a sorted in-memory **memtable**, flush immutable sorted **SSTables** to disk, and merge them in the background.

```text
LSM write path:
  write ──► memtable (sorted, in memory) ──flush when full──► SSTable 0 (immutable)
                                                                  │ background compaction
                                                                  ▼
                                          SSTable 0 ──merge──► SSTable 1 ──► fewer, bigger files
  point read: memtable → bloom filter (§17) → newest SSTable → older SSTables (one has the key)
```

| | B-Tree | LSM (RocksDB, Cassandra, HBase, ScyllaDB) |
| -- | ------ | ------------------------------------------ |
| Writes | in-place page update: random I/O, write amplification | append-only: sequential, very fast |
| Point reads | O(log n) tree walk, predictable | memtable → bloom (§17) → SSTables, still fast |
| Range scans | excellent (leaf-level linked list) | good (SSTables sorted, but spans many files) |
| Compaction | none | background merges — CPU + space amplification |
| Latency tails | steady | compaction bursts spike p99 |
| Durability | WAL (§31) in front | WAL in front; memtable is ephemeral |

Rule of thumb: heavy inserts / logs / time-series → LSM; read-mostly with range queries and predictable latency → B-tree. PostgreSQL and MySQL InnoDB are B-tree; RocksDB (used inside Kafka tiered storage and many other systems) is LSM.

**OLTP vs OLAP — do not run dashboards on the write primary.**

| Workload | Access shape | Physical layout | Examples |
| :--- | :--- | :--- | :--- |
| OLTP | point reads/writes, short transactions, high concurrency | row store + B-tree indexes | PostgreSQL, MySQL, DynamoDB |
| OLAP | large scans, few columns, aggregations | columnar + compression + vectorized execution | ClickHouse, BigQuery, Snowflake, Redshift |
| HTAP | mixed, usually with separate engines/replicas | row + column replicas | TiDB, SingleStore |

A row store keeps a record together (good for "fetch order 42"); a columnar store keeps a column together (good for "sum revenue by region over 1B rows"), compresses better, and reads less. Replicate/CDC into a warehouse or lakehouse for analytics; an analytical query on the OLTP primary competes with checkout for buffer pool and I/O. **Time-series** is a third shape: append-only points, time-partitioned, with rollups/downsampling (Prometheus, TimescaleDB, InfluxDB) rather than updates in place.

---

## 33. Checksums & Data Integrity

**Problem:** disks, RAM, and networks silently flip bits (bit rot, bad sectors, cosmic rays) — no crash, no error message, just wrong data. Silent corruption is worse than a crash because nobody notices.
**Idea:** store a **checksum with every block/value** (CRC32C is cheap, SHA-256 is stronger); verify on every read; on mismatch, treat the block as corrupt — repair from a replica (or re-fetch) instead of returning garbage.

- PostgreSQL `data_checksums`, ZFS / btrfs scrub, S3 per-part checksums, Kafka per-record-batch checksums, git object hashes.
- Merkle trees (§22) extend the idea to *ranges*: compare roots, descend only where hashes differ — a plain checksum can't say *which* block differs without reading everything.

```js
// CRC32 (table-free version) — store on write, verify on read
function crc32(str) {
  let crc = 0xffffffff;
  for (let i = 0; i < str.length; i++) {
    let c = (crc ^ str.charCodeAt(i)) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
const block = "balance=1000";
const stored = crc32(block);            // write path: store (block, stored)
const ok = crc32(block) === stored;     // read path: mismatch ⇒ corrupted ⇒ repair from replica
```

---

## 34. Distributed Locking & Fencing

**Problem:** "only one worker may run this job / write this key" across machines — an in-process mutex doesn't span processes, and a lock that never expires deadlocks forever when its holder crashes.
**Idea:** a **lease-based lock** in a consensus-backed store (etcd, ZooKeeper, Redis): acquire with a TTL, renew by heartbeat, release on delete; a crashed holder's lease simply expires. The safety net for "holder paused longer than its lease" (GC pause, slow network) is a **fencing token**: an increasing token issued at acquire time; the *resource* rejects any write carrying a stale token.

```text
t1: acquire (token 41) ──► works ──► GC pause 30 s (> lease) ──► resumes, writes "balance=0" with token 41
t2: acquire (token 42) ──► works while t1 is paused ──► writes "balance=100" with token 42

without fencing:  t1's stale write clobbers t2's — silent corruption
with fencing:     storage checks token: 41 < 42 → REJECT t1's write
```

- Same machinery as leader election (§14): a leader *is* a lock holder — fencing tokens are exactly the split-brain protection Raft (etcd, ZooKeeper) and Patroni provide.
- **Redlock caveat:** Redis-based Redlock can't detect a holder paused past its lease (unbounded pause ⇒ two "holders"), so it's only a soft guarantee — pair it with fencing tokens, or use etcd/ZooKeeper when correctness matters.

```text
// etcd / ZooKeeper pattern (concept)
lease = store.lock("job:nightly-report", ttl: 30s, token: ++sequence)   // token increases per acquire
heartbeat loop renews the lease every 10 s
on work: storage.apply(write, token)   // storage rejects if token < last accepted (fencing)
```

---

## 35. Service Discovery & Registry

**Problem:** in a dynamic cluster (autoscaling, rolling deploys, crashes) an instance's address is temporary — hardcoded IPs break, and clients must only talk to *healthy* instances.
**Idea:** a **registry** (etcd, Consul, Kubernetes, ZooKeeper) holds `service → [healthy instances]`; each instance **self-registers** with a lease and renews a heartbeat; clients resolve through DNS or a client-side load balancer that watches the registry.

```text
Service A ──"where is B?"──► DNS / registry (etcd, Consul, K8s)
                                 │ B1, B2 self-register + heartbeat
                                 ▼
                    B1 (healthy)  B2 (healthy)  B3 (draining — unregistered)
Service A round-robins over B1/B2; unhealthy or slow B3 is removed automatically
```

| Approach | How it resolves | Failover speed | Notes |
| -------- | --------------- | -------------- | ----- |
| DNS round-robin | DNS name → several A records | slow (DNS TTL caching) | simplest; the *client* doesn't know health |
| Client-side LB | watch registry directly (gRPC resolver, Finagle) | instant | health-aware; more client complexity |
| Sidecar / proxy | local proxy resolves on behalf (§36) | instant | mesh territory — mTLS + retries bundled |

Health checks matter more than the registry: a "healthy" instance serving errors is worse than a down one. Distinguish **readiness** (can take traffic) from **liveness** (process alive). Gossip (§18) is the *decentralized* alternative — no registry to fail, weaker consistency.

---

## 36. API Gateway vs Service Mesh

**Problem:** clients shouldn't each know and authenticate against a dozen services, and intra-cluster traffic (service → service) needs mTLS, retries, and tracing without rewriting every service.
**Idea:** an **API gateway** (north-south) is the single edge L7 proxy: authN/authZ, TLS termination, rate limiting, routing, response caching, WAF. A **service mesh** (east-west) injects a **sidecar proxy** next to every instance: mTLS between services, retries, timeouts, circuit breaking, tracing, policy — application code stays unaware.

`clients → API gateway → svcA → svcB → svcC → db`

| Path | Component | Responsibility |
| :--- | :--- | :--- |
| North–south | API gateway | authN/authZ, TLS termination, rate limiting, routing, WAF |
| East–west | Sidecar per service | mTLS, retries, timeouts, circuit breaking, tracing |

Application code stays unaware of the east–west policy; the sidecar enforces it. The same proxy idea has a few names: **sidecar** (one proxy per instance), **ambassador** (a proxy that fronts one external dependency), and **adapter** (a proxy that translates one interface to another).

| | API Gateway | Service Mesh |
| -- | ----------- | ------------ |
| Where | the edge, one hop before services | next to every instance (sidecar) |
| Typical job | auth, TLS, rate limit, routing, aggregation | mTLS, retries, circuit breaking, observability |
| Examples | Kong, APISIX, Traefik, AWS API Gateway | Envoy, Istio, Linkerd, Consul Connect |
| Cost | one more hop at the edge | CPU/RAM per instance + control plane |

Both are proxies with overlapping features (Traefik does both) — the question is *where* the traffic flows: external clients → gateway; internal calls → mesh.

---

## 37. CDN & Edge Caching

**Problem:** a user in Mumbai should not wait for a round trip to us-east for every image / JS / video byte, and the origin shouldn't serve the same popular object a million times.
**Idea:** cache content at **edge PoPs** near users. **Pull CDN** (CloudFront, Fastly): the edge fetches from origin on first miss, then serves locally until the TTL expires. **Push CDN**: the origin uploads to edges (rare; full control).

```text
user (Mumbai) ──► PoP Mumbai ── cache hit? ──yes──► serve from edge (5 ms)
                            │ miss
                            ▼
                     origin (us-east) ── fetch once ──► cache at edge with TTL
```

| Problem | Standard fix |
| ------- | ------------ |
| Stale objects | versioned URLs (`app.js?v=42`), short TTL for mutable content, cache-busting on deploy |
| Forced update | purge API (`/*` invalidate), or write-through edge cache |
| Private content | signed URLs / cookies (CloudFront signed URLs, S3 presigned) |
| Dynamic API responses | edge functions (CloudFront Functions / Lambda@Edge) for geo-routing, A/B, token checks |

Rule of thumb: static + globally popular → CDN; user-specific → cache *behind* auth at the app layer (§16). CDNs also absorb DDoS by spreading load across PoPs — put the WAF at the edge, not just at the origin.

---

## 38. Distributed Tracing

**Problem:** one request fans out across 10 services; when it's slow, *which hop* is guilty? Per-service logs can't stitch the path together.
**Idea:** a **trace ID** propagates in headers (`traceparent`, W3C) from the edge through every call; each service records a **span** (name, start, duration, tags, parent span ID); the collector (Jaeger, Zipkin, Tempo, Datadog) joins spans into one tree per trace.

```text
GET /feed  ──► trace id = 0a1b2c ──►
  api-gateway    [span: gateway   12 ms ]
  feed-svc       [span: feed      80 ms ]  parent = gateway
  timeline-svc   [span: timeline 200 ms ]  parent = feed     ← the slow one
  redis          [span: cache      3 ms ]  parent = timeline
```

- **Sampling:** head-based (decide at entry: keep 1%) or tail-based (keep only slow/error traces) — sampled traces are cheap, unsampled spans are not.
- **Correlation:** put `trace_id` in log lines and turn span durations into metric histograms — logs answer "what", metrics "how many", traces "where".
- Make it zero-effort per service: propagate the header in your HTTP client wrapper; never fork or retry without passing the span context.

```js
// concept: propagate and record one hop
async function handle(req, res) {
  const traceparent = req.headers["traceparent"] ?? `00-${randId()}-${randId()}-01`;
  const start = Date.now();
  try { await downstream.call({ traceparent }); }        // pass it on
  finally { reportSpan(traceparent, "handle", Date.now() - start); }
}
```

**Observability is three signals, not one.**

| Signal | Answers | Cost control |
| :--- | :--- | :--- |
| Metrics | how many / how fast, trends, alerts | cardinality caps; pre-aggregate; never put `user_id` in a label |
| Logs | what exactly happened to this request | structured JSON, sampling, retention tiers |
| Traces | where the time went across services | head/tail sampling, span limits |

Use **RED** for services (rate, errors, duration) and **USE** for resources (utilization, saturation, errors). Put `trace_id`/`request_id` in structured logs and use exemplars to jump from a latency histogram to a slow trace. **Cardinality** is the budget: one label with 1M user IDs creates 1M series and kills the metrics store. OpenTelemetry is the vendor-neutral SDK/collector; instrument once and export to Jaeger/Tempo/Datadog rather than running three agents.

---

## 39. Retries, Backoff & Jitter

**Problem:** transient failures (timeouts, 503s, resets) are common — but retrying *immediately and identically* from thousands of clients turns one blip into a self-inflicted outage (retry storm, thundering herd §43).
**Idea:** retry with **exponential backoff + jitter**, cap the attempts, and only retry operations that are safe to repeat (idempotent, or with an idempotency key §10).

```js
// exponential backoff with full jitter — breaks client synchronization
function backoff(attempt, baseMs = 100, capMs = 10_000) {
  const exp = Math.min(capMs, baseMs * 2 ** attempt);    // 100, 200, 400, 800, … capped
  return Math.random() * exp;                            // random in [0, exp)
}
// use: for (let a = 0; a < 5; a++) { try { return await call(); } catch { await sleep(backoff(a)); } }
```

- **Why jitter:** without it every client retries at the same +1 s / +2 s / +4 s marks, recreating the exact load spike that caused the failure.
- **What to retry:** reads, and writes with idempotency keys — never blindly retry a mutating call (double-charge, double-spend).
- **When to stop:** cap attempts (e.g. 5), then fail fast; if errors persist, trip a circuit breaker (§11) instead of hammering.

---

## 40. Timeouts & Hedging

**Problem:** a request's latency = its slowest subcall; one outlier (GC pause, noisy neighbor) drags the p99 of the whole system, and waiting forever for it is worse than failing fast.
**Idea:** **timeouts** bound every call, **deadlines** bound the *total* budget (propagate remaining time down the call graph), **hedging** duplicates slow calls to another replica and takes the first answer. Hedged requests are **speculative execution** for RPCs: run a copy only after a delay or on a p99 signal, cancel the loser and cap the extra load.

| Tool | What it does | Example |
| ---- | ------------ | ------- |
| Timeout | bounds a single call | 100 ms per hop |
| Deadline | total budget, propagated | "2 s left", not "retry forever" |
| Hedging | after a delay (e.g. 95th %ile), fire a duplicate elsewhere; first success wins | Google: ~half the long tails gone for ~14% extra requests |
| Bounded concurrency | cap in-flight work; reject or queue the rest (§21) | queues are where latency goes to die |

Classic failure mode: retry logic that resets the clock per attempt — the *deadline* (total) must stay fixed even as individual *timeouts* shrink. Hedging pairs with idempotency (§10): the duplicate read is free; the duplicate write is only safe if the operation is idempotent or keyed.

---

## 41. Logical Clocks (Lamport & HLC)

**Problem:** wall-clock timestamps from different machines can't order events — NTP skew means A's "12:00:01" can be earlier than B's "12:00:00". Multi-machine causality needs a *logical* clock.
**Idea (Lamport):** every node keeps a counter; local event → `L++`; send → attach `L`; receive → `L = max(L, msg.L) + 1`. If event `a` causally precedes `b`, then `L(a) < L(b)` — a total order exists, but concurrent events get arbitrary order.

```text
A: L=1 ──send──► B: L = max(0, 1)+1 = 2   (happened-before is preserved)
B: L=2 ──send──► C: L = max(0, 2)+1 = 3
two nodes with no communication: both at L=1 — same timestamp, no causality — arbitrary tiebreak
```

| Clock | Ordering guarantee | Detects concurrency? | Used by |
| ----- | ------------------ | -------------------- | ------- |
| Wall clock (NTP) | none under skew | no | logs only |
| Lamport | causal order | no | distributed algorithms |
| Vector clocks (§19) | causal order | **yes** | Dynamo (2007), Riak |
| HLC (hybrid) | causal + near-wall-clock | no | CockroachDB, MongoDB |

**HLC (hybrid logical clock)** = physical ms + a logical counter: timestamps that *look* like wall clock (good for UX, logs) but stay safe under skew. For conflict *detection* (two replicas wrote the same key), only vector clocks suffice — see §19.

Use a **monotonic clock** for elapsed time and timeouts, not wall time; NTP can step the clock and a **leap second** can make wall time repeat or jump. Log wall time for humans, but compute durations with a clock that never goes backwards.

---

## 42. Fan-out & Push vs Pull

**Problem:** one user's action must reach thousands or millions of others (a post → followers' feeds; an event → subscribers), and client devices need updates without polling themselves into a DoS.
**Idea:** **fan-out** spreads the single write. **Write fan-out**: on publish, copy the post into every follower's timeline (fast reads, expensive writes). **Read fan-out**: assemble the timeline at read time by querying followed users (cheap writes, slow reads). **Hybrid** (Twitter/Instagram): regular users write-fanout; celebrities' posts merge at read time.

```text
user posts ──► post-svc ──► fanout worker (async, batches) ──► insert into 1M followers' feed caches
timeline read ──► cached feed (fan-out part) + celebrity posts fetched live and merged
```

**Push vs pull to clients:**

| Mechanism | Direction | Use for | Cost |
| --------- | --------- | ------- | ---- |
| Polling | client pulls on a timer | cheap, low-frequency sync | wasteful at scale (constant empty requests) |
| Long-poll | client holds the request until data arrives | near-real-time without sockets | one open connection per client |
| SSE | server → client stream (HTTP) | notifications, live scores | one-way only; auto-reconnect |
| WebSockets | bidirectional | chat, collaborative editing, live cursors | connection state + backpressure burden |
| Webhooks | server → server (event-driven) | payments, CI, external systems | needs retries + idempotency (§10, §39) |

Same shape as event-driven architecture (§26): fan-out is the *delivery* pattern; a broker (Kafka) is the durable backbone — see the Twitter, Instagram, and Notification System docs for full designs.

---

## 43. Hot Keys & Thundering Herd

**Problem:** two skew problems: (1) a **hot key** — one key gets a disproportionate share of traffic (viral tweet, trending product), saturating its shard while the rest idle; (2) a **thundering herd** — a cache entry expires and *all* concurrent requests miss at once, stampeding the database.
**Idea:** for hot keys: split or replicate the key across shards (`video:42:a/b/c`), keep hot data in a local in-process cache, detect skewed shards adaptively. For stampedes: **TTL jitter**, **single-flight** (one in-flight loader; everyone else awaits the same promise), stale-while-revalidate, or warm the key on write.

```js
// Single-flight: concurrent callers share ONE loader — the DB sees 1 query, not 10k
const inflight = new Map();
function singleFlight(key, load) {
  if (!inflight.has(key)) {
    inflight.set(key, load().finally(() => inflight.delete(key)));
  }
  return inflight.get(key);
}
// cache fill: singleFlight("feed:42", () => db.query(...))
```

```text
without single-flight: 10 000 requests miss "feed:42" → 10 000 DB queries → DB melts → retries (§39) melt it more
with single-flight:    10 000 await one promise → 1 DB query → everyone served the same fresh value
```

Same physics as retry storms (§39): synchronized load is the enemy — jitter, batching, and a single authoritative filler break the synchronization. Redis `SETNX` implements the same idea across processes (see the distributed-cache doc).

---

## 44. Optimistic Concurrency & Versioning

**Problem:** two writers update the same row at the same time; last-writer-wins silently drops one user's edit.
**Idea:** assume conflicts are rare — no locks — but make them *detectable*: each write carries a **version** (or the read's value); the update only succeeds if the version hasn't changed. A failed compare-and-swap (CAS) means retry or surface the conflict.

```sql
-- version column: exactly one writer wins
UPDATE users SET name = 'Alice', version = version + 1
WHERE id = 42 AND version = 5;
-- 1 row updated → you won. 0 rows → someone else wrote first → retry with the new value, or 409
```

| Mechanism | Where you see it |
| --------- | ---------------- |
| Version column / CAS (`WHERE version = ?`) | SQL apps, DynamoDB conditional writes |
| ETag + `If-Match` | HTTP: PUT only if the client's ETag still matches |
| `WATCH`/`MULTI` + Lua compare-and-set | Redis optimistic CAS |
| Tombstones | deletes as markers so a stale replica can't resurrect a key (LSM §32, multi-leader) |

Without versioning a concurrent write is silently lost (LWW); with it you choose: retry (low contention) or show the user both versions (Google Docs-style merge — vector clocks §19, CRDTs §25).

---

## 45. SLIs, SLOs & Error Budgets

**Problem:** "make it reliable" is unmeasurable — you can't discuss whether to ship, buy capacity, or stop deploys without numbers; and 100% uptime is both impossible and pointless.
**Idea:** pick a **signal** (SLI), set a **target** (SLO) over a window, and treat the leftover as a **budget** you may deliberately spend — on deploys, experiments, or repairs.

| Term | Meaning | Example |
| ---- | ------- | ------- |
| SLI | the measured signal | p99 latency ≤ 250 ms; error rate ≤ 0.1%; availability |
| SLO | the target for the SLI | 99.9% availability over a 30-day window |
| SLA | contractual commitment (usually weaker) | 99.95% with refunds |
| Error budget | 100% − SLO | 0.1% ≈ 43 minutes/month of *allowed* failures |

- **Burn-rate alerting:** if the budget burns at 14.4× (would exhaust in ~2 days), page now — not when the budget is already gone.
- The budget makes trade-offs discussable: "we've used 10% of the month's budget — we can afford this rollout," or "deploys are frozen until the budget recovers."
- Choose SLIs that match user pain (latency/errors on *user-visible* paths), not internal niceties.

---

## 46. Multi-Region & Disaster Recovery

**Problem:** one region is a single point of failure (outage, disaster) and far-away users suffer latency; being multi-region means trading consistency and money for resilience.
**Idea:** **RPO** (how much data you may lose) and **RTO** (how long you may be down) set the bar; then pick a topology:

| | Active-Passive | Active-Active |
| -- | -------------- | ------------- |
| Writes | primary region only; async replicate to DR | both regions (conflicts possible!) |
| Reads | primary + DR can both serve reads | both regions |
| Failover | promote DR (RTO = minutes with automation, else hours) | none needed — clients just reroute |
| Data loss | RPO = replication lag (async) or ~0 (sync, slower writes) | conflict resolution (§19, §25) |
| Example | PostgreSQL streaming + PITR backups, Redis replicas | Spanner, multi-region Cassandra |

```text
us-east (primary) ──async replication──► us-west (DR)          active-passive
  app writes → us-east only; us-east dies → promote us-west (RTO), accept losing < 1 s (RPO)
geo-routing: latency-based DNS / anycast steers users to the nearest healthy region
```

- Never trust replication alone: restore-from-backup drills (PITR) are the only proof the DR story works.
- Cross-region is where consistency models (§29) bite hardest: async replication + active-active = eventual across regions; strong consistency (Spanner) costs the latency CAP/PACELC (§30) predicts.

### Cell-based architecture (blast-radius design)

Multi-region answers "what if a region dies?" A **cell** answers "what if this deploy, tenant, or query is the bomb?" A cell is a complete, independent copy of the workload — application, data, and dependencies — that serves a subset of traffic and shares no state with other cells.

```text
client ──► cell router ──► cell A (tenant 1..N)
                         ├─► cell B (tenant N+1..M)
                         └─► cell C (tenant M+1..K)
```

- **Cell router:** a thin, highly available mapping from partition key (tenant ID, user ID, resource ID) to a cell. It must not become the shared dependency the cells were meant to avoid.
- **Partition key:** choose the natural grain of the service. Customer ID is common; a key that forces cross-cell joins or chatty calls defeats the isolation.
- **Cell size:** small enough that one failure is tolerable, large enough that fixed capacity and operational cost do not dominate. Cap cell growth; a cell that can grow without bounds eventually contains everyone.
- **Deploy one cell at a time:** a bad release or migration hits a fraction of traffic, and the canary is a real cell rather than a percentage of shared infrastructure.
- **Observe per cell:** error rate, saturation, and latency by cell; a global average hides the cell that is failing.
- **Migration:** moving a tenant is a data-copy plus cutover problem, so design export/import and routing changes before the first customer needs it.

| Pattern | Scope of isolation | Typical use |
| :--- | :--- | :--- |
| **Bulkhead** | One dependency or resource pool inside a service | Stop one slow downstream from exhausting all workers |
| **Cell** | A complete workload slice, often with its own data | Limit blast radius of bad deploys, overload, and tenant-specific failures |
| **Multi-region** | Geographic region | Survive a regional outage and reduce distance to users |

Cells are not free: duplicate capacity, routing complexity, cross-cell data movement, and per-cell operational tooling. Use them when the cost of a global outage or a poisoned deploy is large enough to justify that duplication. Primary source: [AWS Well-Architected — Reducing the Scope of Impact with Cell-Based Architecture](https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/).

---

## 47. Deployment Strategies

**Problem:** shipping new code is the most common way to break production; a bad release should fail loudly, affect few users, and roll back in seconds — not hours.
**Idea:** control *how* new versions meet traffic:

| Strategy | How it works | Rollback | Risk profile |
| -------- | ------------ | -------- | ------------ |
| Rolling | replace instances gradually (K8s default) | redeploy previous version | both versions live together — schema must be backward-compatible |
| Blue-green | two full environments; switch the router | instant: flip back | 2× infra; DB still shared — schema must be compatible |
| Canary | 1–5% of traffic to the new version; watch SLOs (§45); ramp up | route 100% back | small blast radius; needs metrics + alerts |
| Shadow / traffic mirroring | copy live requests to the new version; compare responses, show nothing to users | discard the shadow path | extra load; side effects must be blocked or sandboxed |
| Feature flags | ship code hidden; toggle per user/group | flip a flag — no deploy | flag sprawl; flags must be cleaned up |

```text
traffic ──► canary 2% ──► watch error budget / latency ──► ramp 10% → 50% → 100% ──► done
            errors or budget burn? ──► route 100% back to the old version, investigate
```

Best practice is a stack: **canary + feature flags + error-budget monitoring + automated rollback**, with migrations designed backward-compatible (additive columns, dual writes) so old and new code can coexist during any of these.

For readiness gating, graceful connection draining and rolling-update mechanics, see `system-design-code-deployment.md`; for chaos experiments and runbooks, see `devops-features.md` §12. A backup is not tested until a restore has run.

### Feature flags: the operational half of deployment

A flag is a runtime decision, not a deploy. Treat its lifecycle as a product surface:

| Stage | What it means | Guardrail |
| :--- | :--- | :--- |
| **Create** | Owner, purpose, expiry date, default value | No permanent flags; every flag has an owner |
| **Release** | Off by default, then internal users, then a percentage | Ramp only while the guardrail metric is healthy |
| **Kill switch** | Disable a risky path instantly, without a deploy | The flag service must be independent of the app deploy |
| **Cleanup** | Remove the flag and the dead branch | A flag older than its expiry fails CI |

**Evaluation consistency** is the subtle part. If the same user hits two services and one evaluates the flag differently, the experience fractures. Hash a stable unit key (user ID or tenant ID) with a per-flag salt, and keep the definition in one service that both callers read. Cache the definition locally with a short TTL, and version it so a stale cache is detectable.

```text
unitKey = user:42
bucket  = hash(flagSalt + ":" + unitKey) % 10000
enabled = bucket < rolloutPercent * 100      // 5% -> bucket < 500
```

Do not evaluate a percentage flag with `Math.random()` per request: the user flips between variants. Do not put the flag service on the critical path without a local cache; a flag outage must not take the product down.

**Kill switches are not ordinary flags.** They must be readable when the rest of the system is degraded, so keep a small, replicated snapshot on the edge or in the service process. A kill switch that depends on the service it is trying to kill is not a switch.

---

## 48. Geospatial Indexing (Geohash & S2)

**Problem:** "venues within 5 km of me" — scanning every point is too slow, and (lat, lng) pairs don't sort into one key that supports range queries.
**Idea:** **geohash**: encode (lat, lng) into a base32 string where *longer prefixes = smaller boxes* and nearby points share prefixes — a normal string index (B-tree §32) now serves "near me". **Quadtrees** split space into 4 recursively; **S2/H3** (Google/Uber) use spherical cells; PostGIS uses R-tree (GiST). Geohash is one example of a **space-filling curve**: it maps 2-D space onto a 1-D key. Morton (Z-order) and Hilbert curves do the same; Hilbert keeps neighbours closer in key order, which reduces false neighbours.

| Point | Geohash prefix | What it tells you |
| --- | --- | --- |
| Mumbai (19.07, 72.87) | `te7u...` | shared prefix → same ~1.2 km box |
| Mumbai (19.07, 72.87) | `te7um...` | longer prefix → smaller box |
| Nearby venue | `te7um9...` | longer again → smaller box |
| Delhi (28.61, 77.20) | `ttd...` | different prefix → different region |

"near me" query: prefix match, then filter exact distance (haversine).

```text
┌───┬───┐   4-way split (quadtree):
│ X │   │   recurse only into the
├───┼───┤   cell that contains points
│   │   │
└───┴───┘
```

```js
// Bounding-box prefilter — cheap with a normal index, then refine with exact distance
function bboxQuery(lat, lng, radiusKm) {
  const dLat = radiusKm / 111;                        // 1° latitude ≈ 111 km
  const dLng = radiusKm / (111 * Math.cos(lat * Math.PI / 180));
  return { minLat: lat - dLat, maxLat: lat + dLat,
           minLng: lng - dLng, maxLng: lng + dLng };
}
// SELECT * FROM venues WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?  →  haversine filter
```

Two-tier pattern everywhere: coarse index (geohash prefix / bbox / S2 cell) gets candidates, an exact haversine filter confirms — see `system-design-proximity-service.md` for the full design. For the deepest treatment of location-native storage (Google's S2 geometry library — how the Earth is cut into cells so "people near you" becomes a fast index lookup), see the S2 Geometry deep dive in that doc.

---

## 49. Data Models vs Access Patterns

**Problem:** teams design the schema first ("users, orders, products — normalize it") and only later discover the queries: the dashboards need joins across three tables, the product page needs six lookups, and the leaderboard needs a sorted set SQL can't serve in one digit.
**Idea:** invert the order — **start from the queries** your product needs, then shape the data model so each one is a single cheap operation. A relational schema is one choice; a KV/document/wide-column model is another; the same data often lives several times, shaped differently per query path (that's CQRS §6 and read replicas §15 in disguise).

Access-pattern taxonomy — name the shape of every query before modeling:

| Pattern | Example query | Natural store |
| --- | --- | --- |
| Point lookup | `"get user 42"` | KV store / indexed PK (DynamoDB, Redis, Postgres PK) |
| Equality multi-get | `"all orders for user 42"` | index on user_id (B-tree §50) or partition key |
| Range / time-window | `"events between T1 and T2"` | time-partitioned table, sorted log, TSDB (alerting doc) |
| Top-K / ranked | `"top 100 scores"` | sorted set (Redis ZSET), precomputed board (leaderboard doc) |
| Aggregation | `"revenue by day by region"` | pre-rolled rollup table, OLAP store, Elastic aggregations |
| Full-text / fuzzy | `"products matching 'shose'"` | inverted index (Elasticsearch §50) |
| Relationship / graph | `"friends of friends who like X"` | graph store or recursive CTE / BFS §58 |
| Geo | `"venues within 5 km"` | geohash / S2 (§48) |

Single-table design (DynamoDB style): one table, multiple "views" via composite keys.

| Partition key (PK) | Sort key (SK) | View |
| --- | --- | --- |
| `USER#<id>` | `PROFILE` | user profile |
| `USER#<id>` | `ORDER#<ts>#<id>` | that user's orders (newest first) |
| `ORDER#<id>` | `ITEMS` | order detail |
| `GSI1PK = TS#<day>` | `GSI1SK = TS#<ts>` | GSI: all orders that day, time-sorted |

One table serves every access pattern because each query maps to one key shape — no joins, no scans. The cost: denormalization is mandatory, and you maintain the copies yourself (or via streams — see outbox §9, CDC in the Postgres guide).

**Why it matters:** in DynamoDB/Cassandra, a scan is the sound of a wrong data model; in SQL, every N+1 is an access pattern nobody named. Write down each query with its QPS before writing the first `CREATE TABLE` — the doc template's "Database Design" section is exactly this exercise per system.

![Single-Table Design — One Table, Many Access Patterns](diagrams/concepts/concept-single-table.svg)

**Interactive:** [Open diagram](diagrams/concepts/concept-single-table.architecture.html) · pan/zoom · search · dark/light · export

*Every client query maps to one key shape in the same table (or a GSI for the inverse lookup); a stream projects changes into read models for the shapes a KV store can't serve (solid = query paths, dashed = change sync).*

**SQL vs NoSQL is a data-shape decision, not a maturity badge.**

| Store | Model | Strong at | Weak at | Choose when |
| :--- | :--- | :--- | :--- | :--- |
| Relational | rows, joins, transactions | constraints, multi-row ACID, ad-hoc queries | horizontal write scale, sparse/evolving shape | money, inventory, anything with invariants |
| Document | JSON documents | flexible shape, aggregate reads | cross-document joins/transactions | catalog, profile, CMS |
| Key-value | key → value | O(1) lookup, massive scale | range/query without a key | session, cache, feature store |
| Wide-column | partitioned rows | write-heavy, huge tables, multi-region | ad-hoc joins | messages, activity, time-series |
| Graph | nodes/edges | multi-hop relationships | bulk scans | social graph, fraud rings |
| Search | inverted index | relevance, fuzzy, facets | source-of-truth transactions | product/search |
| Time-series | timestamped points | range scans + rollups | arbitrary updates | metrics, IoT |
| Vector | embeddings + ANN | semantic similarity | exact filters/transactions | RAG, recommendations |

**Default:** PostgreSQL until a measured constraint forces a split. "NoSQL" does not mean "no schema"; schema-on-read moves validation into every producer and consumer. Polyglot persistence is a consistency project: each extra store needs an outbox/CDC path (§9, §26) and a reconciliation job.

**Pairs with:** indexing (§50) is how a relational DB claims a query shape; CQRS (§6) is what happens when one model can't serve both read and write shapes; sharding (§1) picks partition keys *from* access patterns; the Dynamo-style design lives in `system-design-key-value-store.md`.

---

## 50. Indexing Fundamentals & Selection Strategy

**Problem:** queries scan millions of rows to answer a 10-row question — or, the other failure, every column gets an index and every write pays for all of them.
**Idea:** an index is a **second sorted copy of part of the data**, built to answer one query shape without touching the whole table. Choosing them is a four-step decision: which query shapes matter, which structure answers each, which column order for composites, and what write-amplification you accept.

**Primary vs secondary, clustered vs non-clustered.** The **primary key index** (usually B-tree) sorts the table's rows themselves by the key — Postgres calls this the heap with a PK index; MySQL InnoDB stores rows *inside* the B-tree (clustered). A **secondary index** is a separate structure holding `(indexed-cols → PK)`; a hit then does a second lookup ("bookmark lookup") to fetch full rows — which is why a covering index (below) can skip it.

```text
clustered (InnoDB):     secondary (everywhere):
  B-tree of the table      B-tree of (user_id → PK)
  leaf = whole row         hit → fetch row by PK (2nd lookup)
  range scans read once    unless the index covers the query
```

**Composite indexes & the leftmost-prefix principle.** A composite index `(a, b, c)` is sorted by `a`, then `b` within equal `a`, then `c`. Queries can use it only when they constrain a **leftmost prefix** of the columns:

| Query | Uses index `(a, b, c)`? | How |
| ----- | ----------------------- | --- |
| `WHERE a = ?` | ✅ | prefix `(a)` |
| `WHERE a = ? AND b = ?` | ✅ | prefix `(a, b)` |
| `WHERE a = ? AND b = ? AND c = ?` | ✅ | full key |
| `WHERE a = ? AND c = ?` | ⚠️ | `(a)` only; `c` filtered after the fetch |
| `WHERE b = ?` | ❌ | not leftmost — full scan |
| `WHERE b = ? AND c = ?` | ❌ | full scan |
| `WHERE a = ? ORDER BY b` | ✅ | index order serves the sort |
| `WHERE a > ? AND b = ?` | ⚠️ | range on `a` ends usable prefix; `b` not seekable |

Column order rule: **equality columns first, then the range/sort column** — `(user_id, status, created_at)` serves "user's recent orders by status" perfectly.

![Leftmost Prefix — Which Queries Can Use the Index](diagrams/concepts/concept-leftmost-prefix.svg)

**Interactive:** [Open diagram](diagrams/concepts/concept-leftmost-prefix.architecture.html) · pan/zoom · search · dark/light · export

*Three query shapes seek into the composite index by a leftmost prefix; two shapes that skip the first column fall through to a full scan — the index is useless to them no matter how many columns they mention.*

**Which index structure for which shape:**

| Query shape | Structure | Notes |
| ----------- | --------- | ----- |
| equality + range + sort | **B-tree** (default) | the 90% answer (Postgres §3 of the guide) |
| pure equality, huge keys | Hash | no range support; rarely beats B-tree |
| prefix match / autocomplete | Trie-ish (trie §61), ES completion, pg_trgm | see search-autocomplete doc |
| full-text / relevance | **Inverted index** | Elasticsearch, Postgres tsvector |
| JSON containment / arrays | GIN | Postgres |
| geo "near me" | Geohash / S2 / GiST R-tree | §48 |
| time-series huge tables | BRIN (tiny) | Postgres; LSM TSDB (alerting doc) |
| vector similarity | HNSW / IVF | pgvector, Elasticsearch dense_vector |

**Covering indexes** add the selected columns to the index (`INCLUDE`) so the query is answered from the index alone — no second lookup. **When NOT to index:** low-selectivity columns (gender, boolean), tiny tables (planner ignores it anyway), and write-heavy paths — every index is an extra structure updated per insert/update, the same write amplification §32 warns about. Index the query shapes you run at high QPS; measure with `EXPLAIN` (Postgres guide §19, Mongo explain §13) before and after.

**Inverted index: the data structure behind search.** An analyzer turns text into normalized tokens; the index stores a **postings list** per token (document IDs, positions, term frequencies). A query intersects/union postings, then ranks. **BM25** is the default ranking function: term-frequency saturation (the 10th occurrence matters less than the 2nd), inverse document frequency (rare terms are informative), and document-length normalization (long docs do not win by length alone).

Facets are separate doc-value columns; prefix/fuzzy queries use automata or tries; Elasticsearch/Lucene keeps immutable segments, refreshes for NRT visibility, merges in the background, and marks deletes until merge. For semantic search, embeddings + **ANN** (HNSW/IVF) trade exact recall for latency and memory; hybrid search combines keyword BM25 with vector recall and a reranker. Search is a read model, not the source of truth — index from CDC/outbox, and make reindexing a first-class operation.

**Pairs with:** B-tree vs LSM (§32) for the storage-engine side; data models vs access patterns (§49) for where the shapes come from; Postgres guide §3 for concrete DDL; `mongodb-features.md` (ESR rule) and `elasticsearch-features.md` for the non-relational side.

---

## 51. Monolith vs Microservices & Service Decomposition

**Problem:** every new hire asks "why is this one app?" — and two years later asks the opposite: "why are there 40 services for 4 engineers?"
**Idea:** a **monolith** (one deployable, one DB) is the correct *start*: simplest to build, test, debug, and deploy; it scales further than folklore suggests (single machine → read replicas → vertical + caching → *then* split). Split into **microservices** only when a forcing function appears: independent scaling needs, independent deploy cadence per team, different storage engines per domain, or org size where team ownership boundaries must be enforced by the network. The split decision is about **organizational scaling** more than technical scaling — Conway's law made executable.

```text
Forcing functions (any ONE justifies splitting a piece out):
  · load: one domain needs 10× the servers of the rest (scale it alone)
  · cadence: team A ships hourly, team B quarterly (deploys couple them today)
  · storage: search needs Elasticsearch, media needs object storage
  · availability: payment must survive a feed-service outage

Decomposition heuristics (how to draw the lines):
  · split by business capability (orders, inventory, payments) — not by
    technical layers ("a service for controllers, one for DB access")
  · one database per service — shared tables are a shared mutex
  · service owns its data; others read via API/events, never direct DB queries
  · data duplicated across services is normal; sync via events (EDA §26)
  · if two services always deploy together, they are one service
```

**Sync vs async communication.** Synchronous (REST/gRPC §55) couples availability: service A's p99 inherits B's p99, so timeouts (§40), retries with backoff (§39), and circuit breakers (§11) are mandatory on every hop. Asynchronous (events via Kafka/RabbitMQ — §26) decouples it: the producer moves on once the event is durable; consumers process at their own pace, with DLQs (§20) and idempotency (§10) for the failure cases. The production default: **sync for queries that need an answer now** ("is this card stolen?"), **async for everything that can be a fact later** ("order was placed").

**Strangler pattern** (the safe migration): the monolith keeps running; a **facade** routes traffic at the edge. New functionality is built as services; a route at a time is moved behind the facade; each moved route removes monolith code. Feature flags (§47) make each flip instant to revert. Named for vines that slowly replace a tree — never a big-bang rewrite.

```text
Phase 0:  [ facade ]──►[ monolith (all routes) ]
Phase 1:  [ facade ]──►[ orders-svc ] / [ monolith (rest) ]   ← orders moved
Phase 2:  [ facade ]──►[ orders-svc ] / [ inventory-svc ] / [ monolith ]
Phase N:  monolith shrinks until only trivial routes remain (or dies)
```

![Strangler Pattern — Monolith to Microservices Migration](diagrams/concepts/concept-strangler.svg)

**Interactive:** [Open diagram](diagrams/concepts/concept-strangler.architecture.html) · pan/zoom · search · dark/light · export

*The facade routes `/orders` to the new service while everything else still lands on the monolith; a CDC/event path keeps data in sync while both write paths coexist (solid = traffic, dashed = event sync).*

**When NOT to split:** small team + unclear domain + early product = premature microservices, distributed spaghetti with network bills and no business win. The scaling-tier sections in every design doc start at Tier 1 "MVP" for exactly this reason — see `system-design-netflix.md` (started as a monolith, split over a decade) and `devops-features.md` for the deployment machinery the split adds (service discovery §35, gateway vs mesh §36).

**Multi-tenancy: silo, pool, or bridge.**

| Model | Isolation | Cost | Choose when |
| :--- | :--- | :--- | :--- |
| Silo | one stack/database per tenant | highest | regulated, enterprise, noisy tenants |
| Pool | shared database, `tenant_id` on every row | lowest | SMB/consumer, many small tenants |
| Bridge | shared database, schema/partition per tenant | middle | mid-market, per-tenant restore matters |

The tenant ID must come from the authenticated token, never from a client-supplied query parameter; enforce it in the data layer (row-level security or a mandatory repository filter), not only in the controller. Pooled tenants need per-tenant quotas and concurrency caps (§27) so one tenant cannot starve the rest. Plan per-tenant migrations, export, and deletion (GDPR) before the first enterprise contract; "just add a WHERE clause" is how cross-tenant leaks happen.

**Pairs with:** CQRS (§6), saga (§8) and outbox (§9) — the transaction patterns split services force; event-driven architecture (§26); service discovery (§35) and API gateway vs mesh (§36) for the runtime plumbing; `interview-qa.md` §79–80 for the failure vocabulary the split adds.

---

## 52. Back-of-the-Envelope Estimation

**Problem:** interviews and design reviews start with "can this even work?" — you need order-of-magnitude answers from first principles, fast.
**Idea:** memorize a small table of powers and latency numbers, express a workload in one line (users → QPS → bytes/day), and do arithmetic in your head. Precision is pointless; magnitude is everything.

```text
Powers of two & decimal
  2^10 ≈ 1K      2^20 ≈ 1M      2^30 ≈ 1G      2^40 ≈ 1T
  1 day   ≈ 86,400s  ≈ 100Ks       1M QPS-day writes = 1M rows × 1KB = 1GB/day

Latency numbers every programmer should know (2026 hardware)
  L1 cache      0.5ns      |  SSD random read  100µs (16µs NVMe)
  Branch mispredict 3ns    |  1Gbps network     ~8ms/MB
  L2 cache      7ns        |  HDD seek          10ms
  Mutex lock    25ns       |  CA→NL RTT         ~70ms
  Main memory   100ns      |  TLS handshake     ~50ms (0 with resumption)
  SSD seq read  4µs        |  LLM TTFT          300–800ms
```

| Step | Question | Example (Twitter-scale) |
| :--- | :--- | :--- |
| 1 | users → DAU | 300M DAU |
| 2 | DAU → actions | each posts 2×, reads 100× |
| 3 | actions → QPS | 600M posts/day ≈ 7K write QPS avg, 35K peak (5×) |
| 4 | QPS → storage | 7K/s × 1KB × 86,400s ≈ 600GB/day ≈ 200TB/yr |
| 5 | storage → servers | 7K QPS at 1K/instance = 7 + replicas; feed reads 100× that → cache-heavy |

**Little's law and the queue cliff.** For a stable system, `L = λW`: the average number of items in the system equals arrival rate times average time in system. Rearranged, concurrency needed to sustain throughput is `λ × W`; if each request takes 200 ms and you need 5,000 RPS, you need about 1,000 in flight, not 50. Utilization `ρ = λ/μ` (arrival rate / service rate) predicts the queue: latency grows slowly until about 70%, then explodes near 100%. This is why "add more threads" past the bottleneck makes tail latency worse. The formula is exact for averages; M/M/1 gives the shape, not the production number — measure with a load test and leave headroom for bursts.

Pairs with: every design doc's **Key Numbers** table is a worked example; sharding math (§1), cache sizing (§16), and cost tiers in each doc all fall out of this arithmetic.

---

## 53. DNS — The Internet's Directory

**Problem:** clients need IPs, but IPs change (failover, autoscaling, multi-region) and humans need names.
**Idea:** a hierarchical, globally cached lookup system: **client → resolver → root → TLD (.com) → authoritative nameserver** — with TTLs at every hop so the world doesn't query roots constantly.

```text
api.example.com  →  CNAME  →  edge.example-cdn.net
                 →  A      →  151.101.1.10    (TTL 300s)
Record types: A/AAAA (IP), CNAME (alias), NS (delegation), MX (mail), TXT (proof/SPF/DNS-01)
```

| Record choice | Design impact |
| :--- | :--- |
| Low TTL (30–300s) | fast failover — but resolver-cache load |
| Weighted / latency routing | traffic shifting for canaries (§47) |
| Health checks + failover records | region down → DNS stops answering with it |
| TXT DNS-01 | TLS wildcard certs without opening ports |

Pairs with: multi-region DR (§46) uses DNS failover as the last switch; CDN & edge caching (§37) starts at the CNAME; Route 53/Cloud DNS/Azure DNS in `cloud.md` §10.

---

## 54. Security & AuthN/AuthZ (OAuth2, JWT, mTLS)

**Problem:** every request needs two answers — **who are you** (authentication) and **what may you do** (authorization) — across services, browsers, and mobile apps, without shipping passwords around.
**Idea:** standard tokens and trust chains: **JWT** for self-contained claims, **OAuth2/OIDC** flows for delegated access, **mTLS** for service-to-service identity, plus TLS everywhere.

```text
JWT = header.payload.signature (base64url, signed — not encrypted)
  header  {alg: RS256}          payload {sub: user42, scope: "orders:read", exp: +15m}
OAuth2 flows: authorization-code (+PKCE for SPA/mobile) · client-credentials (service→service)
mTLS: both sides present certs; mesh sidecars (§36) handle it per-hop
```

| Mechanism | Use | Pitfall it avoids |
| :--- | :--- | :--- |
| Short-lived JWT (5–15m) + refresh | stateless API auth | revocation pain of forever tokens |
| OIDC on top of OAuth2 | identity (who), not just access | ad-hoc login protocols |
| Client-credentials + mTLS | service-to-service | shared secrets in config |
| Per-service scopes | least privilege | one god-token |

### SSO, OIDC and SAML in one picture

Enterprise customers do not want another password. They want their identity provider (Okta, Entra ID, Google Workspace) to authenticate the user, and your app to trust the result.

```text
Browser ──► App ──► IdP /authorize (client_id, redirect_uri, state, PKCE)
                ◄── authorization code
App ──► IdP /token (code + verifier) ◄── ID token (JWT) + access token
App verifies signature, issuer, audience, expiry, nonce → session
```

- **OIDC** is the modern default: JSON/JWT, works for SPAs and mobile with authorization code + PKCE.
- **SAML** is the enterprise legacy: XML assertions, still required by many large customers. Support it as a connector, not as your primary protocol.
- **SSO** is the product feature; OIDC and SAML are the protocols underneath it.

The security-critical checks are boring and mandatory: validate the signature against the provider's published keys, check `iss`, `aud`, `exp` and `nonce`, and never accept an unsigned or `alg: none` token.

### Passkeys and WebAuthn

A **passkey** is a discoverable WebAuthn credential: the authenticator holds the private key, and the server stores only the public key and credential metadata. Login becomes a public-key challenge instead of a shared password, so there is no password database to leak and no code to phish. [WebAuthn Level 3](https://www.w3.org/TR/webauthn-3) became a W3C Recommendation on **25 August 2026**; [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html) (July 2025) treats syncable authenticators as a valid AAL2 option.

```text
Registration: server challenge ──► navigator.credentials.create()
  ──► authenticator creates key pair ──► server stores credential ID + public key
Login: server challenge ──► navigator.credentials.get()
  ──► verify clientDataJSON origin, rpIdHash, challenge, signature, UV/UP flags
```

| | Password | Passkey |
| :--- | :--- | :--- |
| **Shared secret** | Server stores a hash; users reuse it | Private key never leaves the authenticator |
| **Phishing** | A lookalike domain can collect it | Credential is scoped to the RP ID and origin |
| **Recovery** | Reset link/email | The hard part: synced passkey, backup key, or a recovery flow that does not reintroduce SMS |
| **UX** | Works everywhere, familiar | Best on platform authenticators; fallback and cross-device flows still matter |

The implementation rules: bind the credential to the **RP ID**, validate the **origin** and **challenge** server-side, never accept a client-supplied `user.id` as proof, treat attestation as optional policy rather than a requirement, and support both synced (iCloud/Google Password Manager) and device-bound security keys. Account recovery is the weakest link — design it explicitly.

### OAuth 2.1, DPoP and SCIM

- **OAuth 2.1 is not an RFC yet.** It is [`draft-ietf-oauth-v2-1-18`](https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1) (11 December 2026). Do not call a deployment "OAuth 2.1 certified." The current normative baseline is [**RFC 9700**](https://www.rfc-editor.org/rfc/rfc9700.html) (OAuth 2.0 Security Best Current Practice, BCP 240) plus [**RFC 10017**](https://www.rfc-editor.org/rfc/rfc10017.html) (browser-based applications, BCP 212). The draft consolidates PKCE for every client, removes implicit and resource-owner-password flows, forbids bearer tokens in query strings, and prohibits `PKCE plain`.
- **DPoP** ([RFC 9449](https://datatracker.ietf.org/doc/html/rfc9449)) makes an access token sender-constrained: the client proves possession of a private key on every request, so a stolen bearer token is not enough. Use it for public clients and high-value APIs where token replay is a real threat.
- **Token exchange** (RFC 8693) lets a gateway or service exchange one audience-scoped token for another instead of forwarding a god-token across every hop.
- **SCIM 2.0** ([RFC 7643/7644](https://scim.cloud/specs/), updated by RFC 9865, 9944 and 9967) is the enterprise provisioning protocol: create, update, deactivate, and group users from Okta/Entra ID. It complements OIDC/SAML — those authenticate a login; SCIM manages the account lifecycle.

**Browser rule: use a backend-for-frontend (BFF).** Keep access and refresh tokens on the server, give the browser an `HttpOnly`, `Secure`, `SameSite` session cookie, and let the BFF attach tokens to upstream calls. Do not put long-lived tokens in `localStorage` or `sessionStorage`; any XSS becomes token theft. A SPA that talks directly to an API should use authorization code + PKCE with short-lived tokens, not the implicit flow.

### Sessions vs JWTs

| | Server session | JWT |
| :--- | :--- | :--- |
| **State** | Stored server-side; the cookie carries an opaque ID | Self-contained claims in the token |
| **Revocation** | Immediate: delete the session | Hard: wait for expiry or keep a deny-list |
| **Scale** | Needs a shared session store | Stateless verification |
| **Best use** | Browser apps that need instant logout | Service-to-service, short-lived API access |

The practical pattern is a **short-lived access JWT (5–15 min) plus a refresh token** backed by a server-side session record. The access token stays stateless; the refresh token can be revoked. Do not put secrets in the JWT payload: it is signed, not encrypted, and anyone can read it.

### Authorization: RBAC, ABAC and the policy boundary

- **RBAC** is the default: roles → permissions, users → roles. Easy to reason about and audit.
- **ABAC** is for rules a role cannot express: "a support agent may read a customer record only for their region and only during an open ticket".
- **ReBAC** (relationship-based access control) stores relationships as tuples, such as `doc:42#viewer@user:7` or "member of team X can view folder Y". It handles sharing and hierarchy questions that roles and attributes handle badly and is the model behind Google Zanzibar-style systems. Check the relationship through one policy service and cache the decision only briefly.
- Keep authorization decisions in one policy service or library, not scattered `if (user.role === 'admin')` checks. The decision should be testable, versioned and logged.

A useful test: name the principal, the resource, the action and the context for every rule. If a check cannot name all four, it is probably an authentication check wearing an authorization costume.

### Secrets and rotation

Never bake a secret into an image or a repository. Load it from a secret manager at runtime, scope it to one service, and rotate it on a schedule with an overlap window: issue the new version, deploy consumers that accept both, switch the producer, then revoke the old version. A rotation that breaks a live consumer is an outage with a security justification.

**Encryption and keys.** Encrypt data in transit (TLS, mTLS inside the network) and at rest. **Envelope encryption** encrypts data with a per-object data key, then wraps that key with a KMS master key (**key management** system); the app never exports the master key. **Certificate rotation** uses short-lived certificates and the same overlap rule; see `networking.md` §5. Back up keys and test the restore; losing a key is losing the data.

**Web, API and data safety.** Encode output to stop **XSS**; use `SameSite` cookies, CSRF tokens or an `Origin` check for **CSRF**; use parameterised queries for **SQL injection**; allowlist outbound hosts for **SSRF**; allow **CORS** only for known origins. Classify **PII**, collect the minimum, redact it in logs and traces, and enforce **data residency** (where data is stored and processed) with region-pinned storage. **Zero trust** means every request is authenticated and authorised, even inside the network.

**Webhook signatures** (HMAC of body + timestamp) and **idempotency keys** (§10) complete the money-flow story (`system-design-payment-system.md`). Security review should also cover the LLM surface — see `agentic-ai-features.md` §9.

---

## 55. API Styles — REST vs gRPC vs GraphQL

**Problem:** the wire contract shapes latency, cacheability, and team autonomy — picking wrong costs months.
**Idea:** match the style to the caller and the workload.

| Style | Sweet spot | Trade-off |
| :--- | :--- | :--- |
| **REST/JSON** | public APIs, browsers, cacheability (HTTP verbs + status codes) | chatty for fine-grained needs; versioning discipline needed |
| **gRPC** | internal service-to-service, streaming, polyglot contracts (proto) | binary (harder browser/CDN story); requires proto discipline |
| **GraphQL** | mobile/web aggregating many resources in one round trip | server complexity; query-cost limits; caching is harder |
| **WebSockets/SSE** | server-push (feeds, chat, docs) | stateful connections (sticky LB / gateway) |

```text
Public:      REST + JSON + OAuth2 (cacheable, boring, universal)
Internal:    gRPC + mTLS (typed, fast, contracts in git)
Mobile BFF:  GraphQL gateway over domain REST/gRPC (one round trip)
Realtime:    WebSocket gateway → fan-out (messaging-app, discord docs)
```

**The contract is more than the verb.**

| Concern | Default | Why |
| :--- | :--- | :--- |
| Pagination | cursor (opaque) | stable under inserts; offset drifts and gets slower deep |
| Versioning | additive fields + `/v1` major | never break a field; deprecate with headers and metrics |
| Errors | Problem Details (RFC 9457, `application/problem+json`) | stable `type`/`code`, human message, `trace_id` |
| Idempotency | `Idempotency-Key` on POST | store key → response hash for 24h; retries replay |
| Concurrency | `ETag` + `If-Match` | optimistic; 412 on stale write |
| Long-running | `202` + job ID + poll/webhook | do not hold a request open for minutes |
| Rate limits | `429` + `Retry-After` + `RateLimit`/quota headers | clients can back off instead of hammering |
| Serialization | JSON public, Protobuf internal, Avro events | schema evolution and performance |

**Schema evolution:** add optional fields, never reuse field numbers/tags, and declare compatibility (backward, forward, full) in a schema registry. Use expand/contract migrations: add the new column/field, dual-write/backfill, switch reads, then remove the old one. A breaking change is a new major version or a new event type, not a silent type change.

**Contracts and tests.** Publish an OpenAPI document for REST and a `.proto` schema for gRPC. Use **contract testing** (for example Pact) so the consumer and provider agree on fields, status codes and types before deploy; a mock server alone does not prove the real provider matches. **GraphQL federation** splits one graph across teams: each subgraph owns its types and a router composes them into one schema. Version the schema and check breaking changes in CI.

Pairs with: API gateway vs mesh (§36) — the gateway terminates the public style, the mesh carries the internal one; JSON is the interoperability baseline covered in `mongodb-features.md`.

---

## 56. Performance vs Scalability (and Latency vs Throughput)

**Problem:** "it's fast" and "it scales" are different properties — teams optimize the wrong one and get paged anyway.
**Idea:** a service is **scalable** if adding resources improves performance proportionally; it is **performant** if it meets latency targets for the current load. **Latency** = time per request; **throughput** = requests per second. They trade off until you attack the bottleneck class itself.

**Scale up vs scale out.** **Vertical scaling** (scale up) gives one machine more CPU, memory or disk — simple, but capped and a single point of failure. **Horizontal scaling** (scale out) adds more machines behind a load balancer — near-unlimited and fault tolerant, but the service must be stateless or share state in a store, and data needs partitioning (§1). Start with the simplest vertical step, then scale out the stateless tier; databases usually scale out through replicas and shards.

```text
Load test: 1 node serves 1K QPS @ 20ms.
  Throughput problem: 5K QPS arrives → add nodes → 5K QPS @ 20ms  (scaled!)
  Latency problem:    1K QPS now takes 200ms → more nodes DON'T fix it
                      → fix the query, the lock, the GC, the chatty loop
```

| Signal | Diagnosis | Lever |
| :--- | :--- | :--- |
| p50 fine, p99 awful | tail latency (GC, retries, hot keys §43) | hedging (§40), caching, sharding |
| CPU < 30%, latency high | lock contention / IO wait | concurrency redesign, async |
| Latency rises with fleet size | coordination overhead | shard further, remove consensus from hot path |
| Throughput fine at 2× cost | throwing hardware at a bad algorithm | fix the O(n²) |

Pairs with: back-of-the-envelope (§52) sets the targets; SLIs/SLOs (§45) measure them; load shedding (§27) protects them under overload.

---

## 57. Quick Map: Concept → Problem Solved
Lost? Start here - find the concept that matches the problem you are solving:

**Basic to advanced path:** start with §1–§16 (sharding, CAP, caching, queues, load balancing, replication), then §17–§34 (bloom, gossip, quorum, consistency, WAL, storage engines, locking), then §35–§56 (service discovery, tracing, SLOs, multi-region, security and API styles), and finish with this map and Part II for interview drills.

| Concept | Solves | See also |
| ------- | ------ | -------- |
| Sharding | one DB can't scale | — |
| Consistent hashing | cheap node add/remove in sharded caches | system-design-distributed-cache.md |
| CAP | consistency vs availability choice | system-design-key-value-store.md |
| ACID vs BASE | durability/consistency philosophy | — |
| SOLID | maintainable code | — |
| CQRS | read/write models optimized separately | google-docs, netflix, linkedin docs |
| Event sourcing | audit + replay of state changes | irctc, google-docs docs |
| Saga | transactions across services | ecommerce, payment docs |
| Outbox | reliable DB → Kafka publishing | kafka-features.md |
| Idempotency | safe retries / no duplicates | payment-system.md |
| Circuit breaker | graceful degradation | all systems |
| Rate limiting | protect against abuse | system-design-rate-limiter.md |
| Load balancing | spread traffic across servers | — |
| Leader election | one active coordinator | — |
| Replication | availability + read scaling | — |
| Caching | latency reduction | redis-features.md |
| Bloom filter | memory-cheap membership | key-value-store, web-crawler docs |
| Gossip | decentralized membership | key-value-store.md |
| Vector clocks | concurrent-write ordering | key-value-store.md |
| DLQ | poison messages don't stall queues | kafka-features.md |
| Backpressure | fast producer / slow consumer | kafka-features.md |
| Merkle trees | detect divergence between replicas cheaply | key-value-store.md |
| Consensus (Raft/Paxos) | crash-safe agreement, one leader | ZooKeeper / etcd topics |
| 2PC vs Saga | blocking 2-phase commit vs compensating saga | saga row above |
| CRDTs | coordinator-free convergence | google-docs (editing) |
| Event-driven architecture | decouple services via an event bus | kafka-features.md |
| Quorum | never read stale data; survive node loss | system-design-key-value-store.md |
| Consistency models | which read guarantees your app needs | — |
| PACELC | the no-partition half of CAP | — |
| WAL | durability + cheap crash recovery | postgresql-features.md |
| B-tree vs LSM | storage engine choice (reads vs writes) | — |
| Checksums | silent data corruption | system-design-key-value-store.md |
| Distributed locking | exactly one worker, safely | system-design-distributed-cache.md |
| Service discovery | find healthy instances dynamically | — |
| Gateway vs mesh | edge auth/routing vs intra-cluster mTLS | — |
| CDN | low-latency global content | system-design-file-storage.md |
| Distributed tracing | find the slow hop across services | — |
| Retries & backoff | survive transient failures without storms | system-design-payment-system.md |
| Timeouts & hedging | kill tail latency | — |
| Logical clocks | order events without trusting wall clocks | — |
| Fan-out | one write → many readers | twitter, instagram docs |
| Hot keys & stampede | skewed load; cache-miss herds | system-design-distributed-cache.md |
| Optimistic concurrency | lost updates without locks | system-design-google-docs.md |
| SLI/SLO/SLA | reliability you can measure and budget | — |
| Multi-region & DR | survive a region outage | — |
| Deployment strategies | ship safely, roll back fast | — |
| Geospatial indexing | "near me" at scale | system-design-proximity-service.md |
| Data models vs access patterns | schema shaped by queries, not the other way | system-design-key-value-store.md |
| Indexing & leftmost prefix | queries hit an index instead of scanning | postgresql-features.md §3 |
| Monolith vs microservices | when (and how) to split services safely | system-design-netflix.md |
| SQL vs NoSQL | choose the data model from the access pattern | system-design-key-value-store.md |
| Queue vs log | work distribution vs replayable event history | kafka-features.md, rabbitmq-features.md |
| Batch vs stream vs CDC | bounded vs unbounded processing; change capture | system-design-data-pipeline.md |
| OLTP vs OLAP | transactions vs scans; row vs columnar | cloud.md §8 |
| Observability signals | metrics, logs, traces, RED/USE | system-design-observability-pipeline.md |
| API contract | pagination, versioning, errors, idempotency | networking.md |
| Multi-tenancy | silo, pool, bridge; tenant isolation | §51 above |
| Bulkhead isolation | one dependency cannot exhaust the service | §27 above |
| Little's law | concurrency and queue sizing | §52 above |
| Extended algorithms | LFU, cuckoo, skip list, MinHash, BM25, ANN, PageRank, top-K heap, quickselect, Aho-Corasick, Bellman-Ford | Part II-B/C below |
| Classic LLD problems | parking, elevator, vending, library, ATM | lld-problems.md |
| Tool selection | which database, queue, CDN or observability tool | tools.md |
| Algorithms (Luhn, Dijkstra, LRU, …) | classic LLD interview tools, JS included | Part II — §58–§74 |

---

## Part II — Classic Algorithms & Data Structures (LLD)

## 58. Luhn's Algorithm (Credit Card Validation)

**Problem:** a user typos a 16-digit card number — you want to reject it before it reaches the payment provider, without a database lookup.
**Idea:** a checksum-style format check: from the rightmost (check) digit, double every second digit; any doubled digit > 9 subtracts 9; the total must be divisible by 10. Catches every single-digit error and ~90% of adjacent-transposition errors.

```js
function luhnValid(card) {
  const d = String(card).replace(/\D/g, "");
  if (d.length < 13) return false;
  let sum = 0, double = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let v = +d[i];
    if (double) { v *= 2; if (v > 9) v -= 9; }
    sum += v; double = !double;
  }
  return sum % 10 === 0;
}
luhnValid("4532015112830366");  // true — Visa test number
luhnValid("4532015112830367");  // false — last digit flipped

function generateCheckDigit(partialCard) {
  for (let digit = 0; digit <= 9; digit++) {
    if (luhnValid(partialCard + digit)) return digit;
  }
  return -1;
}
```

Luhn is a *format* check, not security: still verify with the issuer, tokenize (never store PANs), and keep PCI scope minimal — see `system-design-payment-system.md`.

---

## 59. Dijkstra's Shortest Path

**Problem:** cheapest route from A to B on a weighted graph (roads with travel times, network hops with latency) — exploring every path is exponential.
**Idea:** expand nodes in order of current best known distance: pop the closest unsettled node, relax its neighbors, stop when the destination is popped. O((V + E) log V) with a min-heap.

```js
// adjacency list graph: { A: [["B", 4], ["C", 2]], B: [["C", 1], ["D", 5]], ... }
function dijkstra(graph, start, goal) {
  const dist = Object.fromEntries(Object.keys(graph).map(k => [k, Infinity]));
  dist[start] = 0;
  const pq = [[0, start]];                        // [distance, node] — real prod code uses a heap
  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [d, u] = pq.shift();
    if (u === goal) return d;
    if (d > dist[u]) continue;                    // stale entry
    for (const [v, w] of graph[u]) {
      if (d + w < dist[v]) { dist[v] = d + w; pq.push([d + w, v]); }
    }
  }
  return Infinity;                                // unreachable
}
```

Where: route engines (Google Maps), network routing (OSPF), P2P overlays. Positive weights only — with negative edges use Bellman-Ford. See `system-design-google-maps.md`.

---

## 60. A* Search

**Problem:** Dijkstra expands in all directions; with an estimate of where the goal is, you can skip most of the map.
**Idea:** score every node f(n) = g(n) + h(n): known cost so far + an **admissible heuristic** (straight-line / haversine §72 distance). Expand lowest f first — optimal whenever h never overestimates.

```js
// grid: 2D array of walkable cells; h: heuristic (e.g. straight-line distance to goal)
function astar(grid, start, goal, h) {
  const key = ([r, c]) => r + "," + c;
  const open = [[h(start), 0, start]];            // [f, g, cell]
  const gScore = { [key(start)]: 0 }, came = {};
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [, g, cur] = open.shift();
    if (key(cur) === key(goal)) return g;         // (reconstruct path via `came`)
    for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const nb = [cur[0] + dr, cur[1] + dc];
      if (!grid[nb[0]]?.[nb[1]]) continue;
      const ng = g + 1;
      if (ng < (gScore[key(nb)] ?? Infinity)) {
        gScore[key(nb)] = ng; came[key(nb)] = cur;
        open.push([ng + h(nb), ng, nb]);
      }
    }
  }
  return Infinity;
}
```

Where: navigation, delivery routing, games — the heuristic is what turns Dijkstra into a focused search.

---

## 61. BFS & DFS Graph Traversal

**Problem:** explore a graph: shortest number of hops (BFS) or deep traversal / cycle detection (DFS).
**Idea:** BFS = queue, visits by layers — the first time you see a node is the fewest-edge path (unweighted graphs). DFS = stack / recursion — finds cycles, connected components, and post-order.

```js
function bfs(graph, start) {                      // shortest hop count, unweighted
  const seen = new Set([start]), q = [start], hops = { [start]: 0 };
  while (q.length) {
    const u = q.shift();
    for (const v of graph[u]) if (!seen.has(v)) { seen.add(v); hops[v] = hops[u] + 1; q.push(v); }
  }
  return hops;
}

function hasCycle(graph) {                        // DFS with a recursion stack
  const state = {};                               // 0 = visiting, 1 = done
  const visit = u => {
    if (state[u] === 1) return false;
    if (state[u] === 0) return true;              // back-edge → cycle
    state[u] = 0;
    for (const v of graph[u]) if (visit(v)) return true;
    state[u] = 1; return false;
  };
  return Object.keys(graph).some(visit);
}
```

Where: web-crawler.md (BFS frontier), social graphs (friends-of-friends), metro hop queries — see `system-design-web-crawler.md` and `system-design-metro-ticketing.md`.

---

## 62. Topological Sort (Kahn's Algorithm)

**Problem:** order tasks where some depend on others — build pipelines, DB migrations, stream-processing DAGs, Spark stages — and detect circular dependencies.
**Idea (Kahn):** repeatedly remove nodes with in-degree 0; the removal order is a valid order; if nodes remain, there's a cycle.

```js
function topoSort(n, edges) {                     // n nodes, edges [[a, b]] = a before b
  const adj = Array.from({ length: n }, () => []);
  const indeg = new Array(n).fill(0);
  for (const [a, b] of edges) { adj[a].push(b); indeg[b]++; }
  const q = [], order = [];
  for (let i = 0; i < n; i++) if (indeg[i] === 0) q.push(i);
  while (q.length) {
    const u = q.shift(); order.push(u);
    for (const v of adj[u]) if (--indeg[v] === 0) q.push(v);
  }
  return order.length === n ? order : null;       // null ⇒ cycle — no valid order
}
```

Where: delayed-job-scheduler.md (job DAGs), schema migrations, Airflow/DAG orchestration, Kafka Streams topology validation.

---

## 63. Union-Find (Disjoint Set)

**Problem:** maintain connected components dynamically — friend circles, fraud-related accounts, dedupe clusters — with near-constant-time operations.
**Idea:** parent pointers + **union by rank** + **path compression** → amortized α(n), practically O(1).

```js
class UnionFind {
  constructor(n) { this.p = [...Array(n).keys()]; this.r = new Array(n).fill(0); }
  find(x) { return this.p[x] === x ? x : (this.p[x] = this.find(this.p[x])); }  // path compression
  union(a, b) {
    a = this.find(a); b = this.find(b);
    if (a === b) return false;
    if (this.r[a] < this.r[b]) [a, b] = [b, a];   // union by rank
    this.p[b] = a; if (this.r[a] === this.r[b]) this.r[a]++;
    return true;
  }
}
const uf = new UnionFind(6);
uf.union(0, 1); uf.union(1, 2); uf.union(3, 4);
uf.find(0) === uf.find(2);   // true  — same friend circle
uf.find(0) === uf.find(4);   // false — different circle
```

Where: social networks (mutual friends), fraud detection (linked accounts), crawler URL clustering.

---

## 64. Trie (Prefix Tree)

This is the canonical implementation; design docs link here instead of redefining it.

**Problem:** prefix queries at scale — autocomplete, dictionary lookup, IP routing — where comparing full strings repeatedly is wasteful.
**Idea:** a tree where each edge is one character and every node is a prefix. Insert / search / prefix-walk cost O(key length), independent of dictionary size.

```js
class Trie {
  constructor() { this.root = { kids: {} }; }
  insert(word) {
    let n = this.root;
    for (const c of word) n = (n.kids[c] ??= { kids: {} });
    n.end = true;
  }
  search(word) {
    let n = this.root;
    for (const c of word) if (!(n = n.kids[c])) return false;
    return !!n.end;
  }
  startsWith(prefix) {
    let n = this.root;
    for (const c of prefix) if (!(n = n.kids[c])) return false;
    return true;
  }
}
```

Where: search-autocomplete.md (prefix → top-k suggestions; each node holds a ranked list), load-balancer URL routing (longest-prefix match), spell-check dictionaries.

---

## 65. LRU Cache

**Problem:** a bounded cache must evict the least-recently-used entry, and both get and put must be O(1).
**Idea:** hash map for O(1) lookup + recency tracking; get touches the entry, put evicts the least-recent one when full. (Interview version: doubly-linked list + hash map — same complexity, no reliance on Map ordering.)

```js
class LRU {
  constructor(cap) { this.cap = cap; this.m = new Map(); }   // Map preserves insertion order
  get(k) {
    if (!this.m.has(k)) return -1;
    const v = this.m.get(k); this.m.delete(k); this.m.set(k, v);   // touch → move to front
    return v;
  }
  put(k, v) {
    if (this.m.has(k)) this.m.delete(k);
    this.m.set(k, v);
    if (this.m.size > this.cap) this.m.delete(this.m.keys().next().value);  // evict LRU
  }
}
```

Where: system-design-distributed-cache.md, Redis `allkeys-lru`, CDN edge caches, in-process caches (§16).

---

## 66. External Sort & K-Way Merge

**Problem:** sorting 1 TB of URLs on a machine with 8 GB RAM (crawler dedupe, index building) — the data never fits in memory.
**Idea:** split into chunks that fit in RAM → sort each in memory → write sorted runs to disk → **k-way merge** with a heap, streaming the output.

```js
// k-way merge: repeatedly take the smallest head across k sorted runs
function kWayMerge(runs) {                        // runs: array of sorted arrays
  const heap = runs.map((r, i) => r.length ? [r[0], i, 0] : null).filter(Boolean);
  const out = [];
  while (heap.length) {
    heap.sort((a, b) => a[0] - b[0]);
    const [v, run, idx] = heap.shift();
    out.push(v);
    const next = runs[run][idx + 1];
    if (next !== undefined) heap.push([next, run, idx + 1]);
  }
  return out;
}
```

Where: web-crawler.md URL dedupe, search index building, MapReduce shuffle phase, database sort-merge joins.

---

## 67. Reservoir Sampling

**Problem:** pick k uniform-random items from a stream of unknown (or unbounded) size — without storing the stream.
**Idea:** keep the first k items; for item i ≥ k, replace a random slot with probability k/i. Every item ends up selected with equal probability k/n.

```js
function reservoir(stream, k) {
  const keep = [];
  for (let i = 0; i < stream.length; i++) {
    if (i < k) keep.push(stream[i]);
    else {
      const j = Math.floor(Math.random() * (i + 1));   // uniform in [0, i]
      if (j < k) keep[j] = stream[i];
    }
  }
  return keep;
}
```

Where: canary selection (§47), A/B test assignment, metrics/tracing sampling (§38), random playlist generation (netflix / spotify docs).

---

## 68. Count-Min Sketch

**Problem:** track frequencies of top items in a stream (trending topics, hot keys §43, per-key rate limiting) with bounded memory — exact counts for every key don't fit.
**Idea:** d rows of counters, each row hashed by a different hash function; estimate = **min** across rows. Never undercounts; may overcount (hash collisions).

```js
class CountMinSketch {
  constructor(w = 1000, d = 5) {
    this.w = w; this.d = d;
    this.t = Array.from({ length: d }, () => new Array(w).fill(0));
  }
  _h(i, x) {
    let h = 2166136261;
    for (const c of x) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return Math.abs(h + i * 0x9e3779b9) % this.w;
  }
  add(x) { for (let i = 0; i < this.d; i++) this.t[i][this._h(i, x)]++; }
  count(x) {
    let m = Infinity;
    for (let i = 0; i < this.d; i++) m = Math.min(m, this.t[i][this._h(i, x)]);
    return m;
  }
}
const cms = new CountMinSketch();
["video:42", "video:42", "video:7"].forEach(x => cms.add(x));
cms.count("video:42");   // ≥ 2 — exact or overcount, never under
```

Where: hot-key detection (§43), trending hashtags, heavy hitters — pairs with bloom filter (§17, membership) and HLL (§69, distinct counts).

---

## 69. HyperLogLog (Cardinality Estimation)

**Problem:** "how many distinct visitors today?" on a stream of billions — exact counting needs memory proportional to the set size.
**Idea:** hash each element; keep the maximum run of leading zeros per register bucket; estimate ≈ 2^maxZeros averaged across registers. Redis PFADD/PFCOUNT: ~12 KB regardless of cardinality, ~0.8% error.

```js
// simplified HLL (single pass, m registers; real HLL adds bias correction)
function hllEstimate(items, m = 1024) {
  const regs = new Array(m).fill(0);
  for (const it of items) {
    let h = 0;
    for (const c of it) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
    const idx = h % m, w = h >>> 10;
    regs[idx] = Math.max(regs[idx], Math.clz32(w) + 1);   // leading zeros
  }
  const alpha = 0.7213 / (1 + 1.079 / m);
  return alpha * m * m / regs.reduce((s, r) => s + 2 ** -r, 0);
}
```

Where: redis-features.md (HLL data type), analytics dashboards, ad-tech reach counts, dedupe at the edge.

---

## 70. Levenshtein Distance (Edit Distance)

**Problem:** fuzzy match — "did the user mean 'resturant'?" — or dedupe similar records (addresses, names) where exact equality fails.
**Idea:** dynamic programming: edit distance between prefixes; cost 1 per insert / delete / substitute. O(m·n) time; O(n) space with two rows.

```js
function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}
levenshtein("kitten", "sitting");   // 3
```

Where: search "did you mean", contact/address dedupe, OCR correction. O(n·m) is too slow for huge dictionaries → prefilter with trigrams / BK-trees, then exact DP on the candidates.

---

## 71. String Matching (KMP & Rabin-Karp)

**Problem:** find a pattern in text (fraud-pattern scan, log search, content fingerprinting) without re-scanning matched characters on every mismatch.
**Idea:** **KMP** precomputes the longest-prefix-suffix (LPS) table and never backtracks — O(n + m). **Rabin-Karp** hashes a sliding window and compares hashes — O(n) average, and one pass can check *many* patterns simultaneously (verify on hash match).

```js
function kmp(text, pat) {
  const lps = new Array(pat.length).fill(0);            // longest proper prefix = suffix
  for (let i = 1, j = 0; i < pat.length; i++) {
    while (j > 0 && pat[i] !== pat[j]) j = lps[j - 1];
    if (pat[i] === pat[j]) lps[i] = ++j;
  }
  const found = [];
  for (let i = 0, j = 0; i < text.length; i++) {
    while (j > 0 && text[i] !== pat[j]) j = lps[j - 1];
    if (text[i] === pat[j]) j++;
    if (j === pat.length) { found.push(i - j + 1); j = lps[j - 1]; }
  }
  return found;
}
```

Where: intrusion/abuse pattern scanning, streaming content fingerprinting (rolling hash), plagiarism checks.

---

## 72. Haversine Distance

**Problem:** exact distance between two (lat, lng) points — courier ETAs, "within 5 km", driver matching.
**Idea:** spherical-law formula (haversine) over Earth's radius R ≈ 6371 km. Below ~1 km a flat-earth approximation is fine.

```js
function haversineKm(a, b) {
  const R = 6371, toRad = x => x * Math.PI / 180;
  const dLat = toRad(b[0] - a[0]), dLng = toRad(b[1] - a[1]);
  const s = Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
haversineKm([19.076, 72.8777], [19.1176, 72.9061]);   // ≈ 5.6 km — Mumbai
```

Where: proximity-service.md, uber.md, food-delivery.md — always as the *final filter* after a cheap geohash / bbox prefilter (§48), never as a full-table scan.

---

## 73. Base62 Encoding & Snowflake IDs

**Problem:** URL-shortener keys must be short and URL-safe; globally unique IDs must be generated without a central sequence and ideally sort by time.
**Idea:** **Base62** (0-9a-zA-Z) shrinks IDs: 7 characters encode ~3.5×10^12 values. **Snowflake** packs 41-bit ms timestamp + 10-bit machine + 12-bit sequence → 4096 IDs/ms/machine, ~69 years, time-ordered, zero coordination.

```js
const B62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
function toBase62(n) {
  let s = "";
  do { s = B62[n % 62] + s; n = Math.floor(n / 62); } while (n > 0);
  return s;
}
// Snowflake (concept): (timestamp - epoch) << 22 | machineId << 12 | sequence
function snowflake(ms, machineId, seq) {
  return ((BigInt(ms) - 1288834974657n) << 22n) | (BigInt(machineId) << 12n) | BigInt(seq);
}
```

Where: url-shortener.md (Base62 keys), payment-system.md and messaging-app.md (time-ordered IDs), distributed logs (IDs sort by creation time).

---

## 74. Sliding Window & Two Pointers

**Problem:** windowed stats over streams — per-second rate limits, moving averages, anomaly detection — needing O(1) amortized add/evict, not a full recount.
**Idea:** keep a queue (or circular buffer) of events; on each event, append and drop everything outside the window. Sliding-window *log* (exact), fixed-window *counter* (cheap, bursty), or sliding-window *counter* (buckets, approximate).

```js
class SlidingWindowRateLimiter {
  constructor(limit, windowMs) { this.limit = limit; this.windowMs = windowMs; this.events = []; }
  allow(now = Date.now()) {
    while (this.events.length && this.events[0] <= now - this.windowMs) this.events.shift();
    if (this.events.length >= this.limit) return false;
    this.events.push(now);
    return true;
  }
}
```

Where: rate-limiter.md (token bucket vs sliding window trade-offs), metrics aggregation, session windows — see `system-design-rate-limiter.md`.

---

<a id="part-iib--extended-algorithms"></a>

## Part II-B — Extended Algorithms

The nine algorithms below cover the gaps that show up in LLD and infrastructure interviews but are not in the numbered set: caches, rate limits, approximate membership, ordered maps, similarity, quantiles, ranking, vector retrieval, and graph importance.

## Extended: LFU Cache

**Problem:** LRU evicts the item that was used least *recently*, which is wrong for a scan-heavy workload or a small hot set that is accessed constantly but not recently.
**Idea:** track a frequency per key and evict the lowest-frequency key; break ties by least-recently-used within that frequency. A frequency bucket plus a min pointer gives O(1) average operations.

```js
class LFUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.nodes = new Map();
    this.frequencies = new Map();
    this.minFrequency = 0;
  }
  _bucket(frequency) {
    if (!this.frequencies.has(frequency)) this.frequencies.set(frequency, new Set());
    return this.frequencies.get(frequency);
  }
  _recomputeMin() {
    let min = Infinity;
    for (const [frequency, bucket] of this.frequencies) {
      if (bucket.size > 0) min = Math.min(min, frequency);
    }
    this.minFrequency = min === Infinity ? 0 : min;
  }
  _touch(node) {
    const oldBucket = this.frequencies.get(node.frequency);
    oldBucket.delete(node.key);
    if (oldBucket.size === 0 && this.minFrequency === node.frequency) this._recomputeMin();
    node.frequency += 1;
    this._bucket(node.frequency).add(node.key);
  }
  get(key) {
    const node = this.nodes.get(key);
    if (!node) return -1;
    this._touch(node);
    return node.value;
  }
  put(key, value) {
    if (this.capacity === 0) return;
    const existing = this.nodes.get(key);
    if (existing) { existing.value = value; this._touch(existing); return; }
    if (this.nodes.size >= this.capacity) {
      const bucket = this.frequencies.get(this.minFrequency);
      const victim = bucket.values().next().value;
      bucket.delete(victim);
      this.nodes.delete(victim);
      if (bucket.size === 0) this._recomputeMin();
    }
    const node = { key, value, frequency: 1 };
    this.nodes.set(key, node);
    this._bucket(1).add(key);
    this.minFrequency = 1;
  }
}

const lfu = new LFUCache(2);
lfu.put('a', 1); lfu.put('b', 2); lfu.get('a'); lfu.put('c', 3);
console.log(lfu.get('b'), lfu.get('a'), lfu.get('c')); // -1 1 3
```

**Cost:** O(1) average `get`/`put`; O(number of frequency buckets) only when the minimum bucket empties.
**Use it:** cache admission/eviction (Redis `allkeys-lfu`, Caffeine's TinyLFU inspiration), CDN hot-object retention.
**Limit:** frequency is not value; a once-hot item can crowd out a newly hot one. Add aging (decay counts periodically) or use TinyLFU's window.

## Extended: Leaky Bucket

This is the canonical implementation; the rate-limiter design shows a FIFO queue variant.

**Problem:** token bucket allows a burst up to the bucket size; some downstreams need a strictly smooth output rate.
**Idea:** requests enter a fixed-capacity bucket and leak out at a constant rate. If the bucket is full, the request is rejected (or queued). It is the dual of token bucket: token bucket controls *admission*, leaky bucket controls *drain*.

```js
class LeakyBucket {
  constructor(capacity, leakPerSecond) {
    this.capacity = capacity;
    this.leakPerSecond = leakPerSecond;
    this.water = 0;
    this.last = null;
  }
  _leak(now) {
    if (this.last === null) { this.last = now; return; }
    const elapsed = Math.max(0, (now - this.last) / 1000);
    this.water = Math.max(0, this.water - elapsed * this.leakPerSecond);
    this.last = now;
  }
  allow(now = Date.now(), cost = 1) {
    this._leak(now);
    if (this.water + cost > this.capacity) return false;
    this.water += cost;
    return true;
  }
}

const bucket = new LeakyBucket(2, 1);
console.log(bucket.allow(0), bucket.allow(0), bucket.allow(0)); // true true false
console.log(bucket.allow(1000), bucket.allow(1500));           // true false
```

**Cost:** O(1) time and O(1) space.
**Use it:** traffic shaping, smoothing writes to a database, per-tenant egress limits.
**Limit:** it adds latency if you queue instead of reject; a strict constant drain can underutilize a bursty backend.

## Extended: Cuckoo Filter

**Problem:** Bloom filters cannot delete safely and saturate as the set grows; you need approximate membership with deletion and a bounded false-positive rate.
**Idea:** store a short fingerprint in one of two candidate buckets. Insert relocates an existing fingerprint (cuckoo hashing) to make room. Lookup checks both buckets; deletion removes the fingerprint.

```js
class CuckooFilter {
  constructor(size = 64, bucketSize = 2, maxKicks = 16) {
    if ((size & (size - 1)) !== 0) throw new Error('size must be a power of two');
    this.size = size; this.bucketSize = bucketSize; this.maxKicks = maxKicks;
    this.buckets = Array.from({ length: size }, () => []);
  }
  _hash(value, seed = 0) {
    let hash = 2166136261 ^ seed;
    for (const character of String(value)) {
      hash ^= character.charCodeAt(0);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }
  _fingerprint(value) { return (this._hash(value, 0x9e3779b9) % 255) + 1; }
  _i1(value) { return this._hash(value) % this.size; }
  _i2(index, fingerprint) { return ((index ^ this._hash(fingerprint, 0x85ebca6b)) >>> 0) % this.size; }
  insert(value) {
    const fingerprint = this._fingerprint(value);
    const i1 = this._i1(value);
    const i2 = this._i2(i1, fingerprint);
    for (const index of [i1, i2]) {
      if (this.buckets[index].length < this.bucketSize) {
        this.buckets[index].push(fingerprint);
        return true;
      }
    }
    let index = i1;
    let carry = fingerprint;
    for (let kick = 0; kick < this.maxKicks; kick++) {
      const bucket = this.buckets[index];
      const slot = carry % bucket.length;
      const displaced = bucket[slot];
      bucket[slot] = carry;
      carry = displaced;
      index = this._i2(index, carry);
      if (this.buckets[index].length < this.bucketSize) {
        this.buckets[index].push(carry);
        return true;
      }
    }
    return false;
  }
  has(value) {
    const fingerprint = this._fingerprint(value);
    const i1 = this._i1(value);
    return this.buckets[i1].includes(fingerprint) ||
      this.buckets[this._i2(i1, fingerprint)].includes(fingerprint);
  }
  delete(value) {
    const fingerprint = this._fingerprint(value);
    const i1 = this._i1(value);
    for (const index of [i1, this._i2(i1, fingerprint)]) {
      const at = this.buckets[index].indexOf(fingerprint);
      if (at >= 0) { this.buckets[index].splice(at, 1); return true; }
    }
    return false;
  }
}

const filter = new CuckooFilter();
filter.insert('alpha'); filter.insert('beta');
console.log(filter.has('alpha'), filter.has('gamma')); // true false
filter.delete('alpha');
console.log(filter.has('alpha')); // false
```

**Cost:** O(1) average lookup/insert/delete; O(1) space per item plus fingerprint overhead.
**Use it:** cache admission, deduplication, “have I seen this?” sets where deletion matters.
**Limit:** false positives are possible, but a successful insert should not create false negatives. Deletion is fingerprint-based, so a collision can remove another key's fingerprint. Insertion can fail under a high load factor; rebuild the table, because a failed insertion may leave it partially rearranged.

## Extended: Skip List

**Problem:** a balanced tree gives O(log n) search but is hard to implement lock-free; a sorted linked list is simple but O(n).
**Idea:** add express lanes. Each node promotes to a random number of levels; search descends from the top, dropping a level when the next key is too large. Expected O(log n), and range scans are linked-list easy.

```js
class SkipNode {
  constructor(key, value, level) {
    this.key = key; this.value = value;
    this.next = Array(level).fill(null);
  }
}

class SkipList {
  constructor(maxLevel = 16, probability = 0.5) {
    this.maxLevel = maxLevel; this.probability = probability;
    this.head = new SkipNode(-Infinity, null, maxLevel);
    this.level = 1; this.size = 0;
  }
  _randomLevel() {
    let level = 1;
    while (Math.random() < this.probability && level < this.maxLevel) level += 1;
    return level;
  }
  _predecessors(key) {
    const update = Array(this.level).fill(this.head);
    let node = this.head;
    for (let level = this.level - 1; level >= 0; level--) {
      while (node.next[level] && node.next[level].key < key) node = node.next[level];
      update[level] = node;
    }
    return update;
  }
  find(key) {
    let node = this.head;
    for (let level = this.level - 1; level >= 0; level--) {
      while (node.next[level] && node.next[level].key < key) node = node.next[level];
    }
    node = node.next[0];
    return node && node.key === key ? node.value : undefined;
  }
  insert(key, value) {
    const update = this._predecessors(key);
    const found = update[0].next[0];
    if (found && found.key === key) { found.value = value; return; }
    const level = this._randomLevel();
    if (level > this.level) {
      for (let i = this.level; i < level; i++) update[i] = this.head;
      this.level = level;
    }
    const node = new SkipNode(key, value, level);
    for (let i = 0; i < level; i++) {
      node.next[i] = update[i].next[i];
      update[i].next[i] = node;
    }
    this.size += 1;
  }
  delete(key) {
    const update = this._predecessors(key);
    const target = update[0].next[0];
    if (!target || target.key !== key) return false;
    for (let level = 0; level < this.level; level++) {
      if (update[level].next[level] === target) update[level].next[level] = target.next[level];
    }
    while (this.level > 1 && !this.head.next[this.level - 1]) this.level -= 1;
    this.size -= 1;
    return true;
  }
}

const skip = new SkipList();
skip.insert('b', 2); skip.insert('a', 1); skip.insert('c', 3);
console.log(skip.find('b'), skip.delete('b'), skip.find('b')); // 2 true undefined
```

**Cost:** O(log n) expected search/insert/delete; O(n) space with ~2 pointers per node on average.
**Use it:** Redis sorted sets (when not using a balanced tree), in-memory ordered maps, lock-free indexes.
**Limit:** probabilistic balance; a bad random sequence degrades toward O(n). Determinism is hard to test.

## Extended: MinHash

**Problem:** comparing the Jaccard similarity of two huge sets (documents, shingles, users) is expensive; you need a small signature that preserves the estimate.
**Idea:** hash every element with K independent hash functions and keep the minimum hash per function. The fraction of positions where two signatures agree is a practical estimate of Jaccard similarity; with independent hash functions it is unbiased in expectation.

```js
function hash32(value, seed = 0) {
  let hash = 2166136261 ^ seed;
  for (const character of String(value)) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function shingles(text, size = 3) {
  const normalized = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const set = new Set();
  for (let i = 0; i + size <= normalized.length; i++) set.add(normalized.slice(i, i + size));
  return set;
}

class MinHash {
  constructor(numHashes = 128) {
    this.seeds = Array.from({ length: numHashes }, (_, index) =>
      Math.imul(index + 1, 2654435761) >>> 0);
  }
  signature(set) {
    return this.seeds.map(seed => {
      let minimum = Infinity;
      for (const item of set) minimum = Math.min(minimum, hash32(item, seed));
      return minimum === Infinity ? 0 : minimum;
    });
  }
  static similarity(a, b) {
    let same = 0;
    for (let i = 0; i < a.length; i++) if (a[i] === b[i]) same += 1;
    return same / a.length;
  }
  static jaccard(a, b) {
    let intersection = 0;
    for (const item of a) if (b.has(item)) intersection += 1;
    return intersection / (a.size + b.size - intersection);
  }
}

const minhash = new MinHash(128);
const left = shingles('the quick brown fox jumps over the lazy dog');
const right = shingles('the quick brown fox leaps over a lazy dog');
console.log(MinHash.jaccard(left, right).toFixed(3));
console.log(MinHash.similarity(minhash.signature(left), minhash.signature(right)).toFixed(3));
```

**Cost:** O(K × set size) to build, O(K) storage; K = 128 is usually within a few percent.
**Use it:** near-duplicate documents, plagiarism detection, recommendation candidate sets, large-scale clustering.
**Limit:** it estimates set similarity, not semantic similarity; shingling choice and hash quality dominate the result.

## Extended: t-digest Quantile Sketch

**Problem:** exact p99 latency or median over billions of values needs retaining every value; a histogram with fixed buckets loses tail accuracy.
**Idea:** keep a small set of weighted centroids, merging nearby points as the sketch fills. A production t-digest uses a scale function that keeps tail centroids small, so p99 stays accurate; the code below is a simplified uniform-centroid sketch that demonstrates the merge/query mechanics, not a full t-digest.

```js
class QuantileSketch {
  constructor(compression = 100) {
    this.compression = compression;
    this.centroids = [];
    this.count = 0;
  }
  add(value) {
    this.centroids.push({ mean: value, count: 1 });
    this.count += 1;
    if (this.centroids.length > this.compression) this._compress();
  }
  _compress() {
    this.centroids.sort((a, b) => a.mean - b.mean);
    const merged = [];
    const maxCount = Math.max(1, Math.ceil(this.count / this.compression));
    for (const centroid of this.centroids) {
      const last = merged[merged.length - 1];
      if (last && last.count + centroid.count <= maxCount) {
        const total = last.count + centroid.count;
        last.mean = (last.mean * last.count + centroid.mean * centroid.count) / total;
        last.count = total;
      } else {
        merged.push({ ...centroid });
      }
    }
    this.centroids = merged;
  }
  quantile(q) {
    if (this.centroids.length === 0) return NaN;
    this.centroids.sort((a, b) => a.mean - b.mean);
    const target = Math.min(1, Math.max(0, q)) * this.count;
    let seen = 0;
    for (const centroid of this.centroids) {
      seen += centroid.count;
      if (seen >= target) return centroid.mean;
    }
    return this.centroids[this.centroids.length - 1].mean;
  }
  percentile(p) { return this.quantile(p / 100); }
}

const sketch = new QuantileSketch(100);
for (let value = 1; value <= 1000; value++) sketch.add(value);
console.log(Math.round(sketch.percentile(50)), Math.round(sketch.percentile(99))); // 500 990
```

**Cost:** O(compression) memory, O(compression log compression) per periodic merge, O(compression) quantile query.
**Use it:** latency percentiles, Prometheus histograms/native histograms, Elasticsearch `percentiles`, streaming SLO dashboards.
**Limit:** this simplified version caps every centroid at the same size, so it does not reproduce t-digest's tail guarantee; it is approximate and order-dependent. Use a maintained library when error bounds matter.

## Extended: BM25

**Problem:** raw term-frequency ranking lets a long document win by repeating a word; Boolean matching ignores relevance entirely.
**Idea:** score each query term with saturating term frequency, inverse document frequency, and document-length normalization. BM25 is the default lexical ranking function behind Lucene/Elasticsearch.

```js
function tokenize(text) {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

class BM25 {
  constructor(k1 = 1.5, b = 0.75) {
    this.k1 = k1; this.b = b;
    this.documents = []; this.documentFrequency = new Map();
    this.averageLength = 0;
  }
  add(text) {
    const tokens = tokenize(text);
    const termFrequency = new Map();
    for (const term of tokens) termFrequency.set(term, (termFrequency.get(term) ?? 0) + 1);
    this.documents.push({ tokens, termFrequency });
    for (const term of termFrequency.keys()) {
      this.documentFrequency.set(term, (this.documentFrequency.get(term) ?? 0) + 1);
    }
    this.averageLength = this.documents.reduce((sum, doc) => sum + doc.tokens.length, 0) /
      this.documents.length;
  }
  score(query, index) {
    const document = this.documents[index];
    const total = this.documents.length;
    let score = 0;
    for (const term of tokenize(query)) {
      const frequency = document.termFrequency.get(term) ?? 0;
      if (frequency === 0) continue;
      const matching = this.documentFrequency.get(term) ?? 0;
      const idf = Math.log(1 + (total - matching + 0.5) / (matching + 0.5));
      const denominator = frequency + this.k1 *
        (1 - this.b + this.b * document.tokens.length / this.averageLength);
      score += idf * (frequency * (this.k1 + 1)) / denominator;
    }
    return score;
  }
  search(query) {
    return this.documents
      .map((_, index) => [index, this.score(query, index)])
      .filter(([, score]) => score > 0)
      .sort((a, b) => b[1] - a[1]);
  }
}

const bm25 = new BM25();
bm25.add('the quick brown fox');
bm25.add('the lazy dog sleeps');
bm25.add('quick quick quick fox');
console.log(bm25.search('quick fox').map(([index]) => index));
```

**Cost:** O(query terms × postings) per search; O(total tokens) index memory.
**Use it:** search engines, Elasticsearch/OpenSearch, hybrid retrieval candidate generation, log search.
**Limit:** lexical only — synonyms and semantics need embeddings/query expansion; tuning `k1`/`b` changes the ranking.

## Extended: Cosine Similarity + IVF

**Problem:** semantic search compares a query embedding to millions of document embeddings; brute force is O(N × dimensions) per query.
**Idea:** cosine similarity measures the angle between vectors. **IVF** (inverted file) clusters vectors around centroids, then searches only the nearest `nprobe` lists. **HNSW** goes further, building a navigable multi-layer graph; both trade exact recall for latency.

```js
function cosine(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
}

class IVFIndex {
  constructor(dimension, lists = 2) {
    this.dimension = dimension;
    this.lists = Array.from({ length: lists }, () => []);
    this.centroids = [];
  }
  train(vectors) {
    this.centroids = vectors.slice(0, this.lists.length).map(vector => vector.slice());
    for (let iteration = 0; iteration < 5; iteration++) {
      const groups = this.lists.map(() => []);
      for (const vector of vectors) {
        let best = 0, bestScore = -Infinity;
        for (let i = 0; i < this.centroids.length; i++) {
          const score = cosine(vector, this.centroids[i]);
          if (score > bestScore) { bestScore = score; best = i; }
        }
        groups[best].push(vector);
      }
      this.centroids = groups.map((group, index) => group.length === 0
        ? this.centroids[index]
        : group[0].map((_, dimension) =>
          group.reduce((sum, vector) => sum + vector[dimension], 0) / group.length));
    }
  }
  add(id, vector) { this.lists[this._nearest(vector)].push({ id, vector }); }
  _nearest(vector) {
    let best = 0, bestScore = -Infinity;
    for (let i = 0; i < this.centroids.length; i++) {
      const score = cosine(vector, this.centroids[i]);
      if (score > bestScore) { bestScore = score; best = i; }
    }
    return best;
  }
  search(query, k = 3, nprobe = 1) {
    const probes = this.centroids
      .map((centroid, index) => [index, cosine(query, centroid)])
      .sort((a, b) => b[1] - a[1])
      .slice(0, nprobe)
      .map(([index]) => index);
    return probes
      .flatMap(index => this.lists[index])
      .map(item => [item.id, cosine(query, item.vector)])
      .sort((a, b) => b[1] - a[1])
      .slice(0, k);
  }
}

const vectors = [[1, 0], [0.9, 0.1], [0, 1], [0.1, 0.9]];
const ivf = new IVFIndex(2, 2);
ivf.train(vectors);
vectors.forEach((vector, index) => ivf.add(`doc-${index}`, vector));
console.log(ivf.search([1, 0], 2)); // doc-0, doc-1
```

**Cost:** cosine O(d); IVF query O(nprobe × list size × d) plus centroid scan; HNSW is O(log N) expected with more memory.
**Use it:** RAG retrieval, recommendations, image/audio similarity, deduplication.
**Limit:** ANN can miss the true nearest neighbor; recall depends on `nprobe`/graph quality. Filters and updates need careful handling.

## Extended: PageRank

**Problem:** “most important node” in a directed graph is not the same as “most incoming links”; a link from a spammy node should not count like a link from a trusted hub.
**Idea:** importance flows along edges. Each node distributes its rank across its outlinks; a damping factor models random jumps. Power iteration converges to the principal eigenvector.

```js
function pageRank(graph, damping = 0.85, iterations = 50) {
  const nodes = Object.keys(graph);
  const total = nodes.length;
  let ranks = Object.fromEntries(nodes.map(node => [node, 1 / total]));
  for (let iteration = 0; iteration < iterations; iteration++) {
    const next = Object.fromEntries(nodes.map(node => [node, (1 - damping) / total]));
    for (const node of nodes) {
      const outgoing = graph[node] ?? [];
      if (outgoing.length === 0) {
        for (const target of nodes) next[target] += damping * ranks[node] / total;
      } else {
        for (const target of outgoing) next[target] += damping * ranks[node] / outgoing.length;
      }
    }
    ranks = next;
  }
  const sum = Object.values(ranks).reduce((acc, value) => acc + value, 0);
  for (const node of nodes) ranks[node] /= sum;
  return ranks;
}

const ranks = pageRank({ A: ['B', 'C'], B: ['C'], C: ['A'], D: ['C'] });
console.log(Object.entries(ranks).sort((a, b) => b[1] - a[1])[0][0]); // C
```

**Cost:** O(iterations × (nodes + edges)); sparse graphs are cheap; convergence slows near the damping limit.
**Use it:** web search authority, social influence, fraud-ring centrality, recommendation graphs.
**Limit:** dangling nodes and disconnected components need handling; personalized/temporal graphs need variants. It measures link structure, not user satisfaction.

<a id="part-iic--operations-algorithms"></a>

## Part II-C — Operations Algorithms

These four algorithms show up in streaming, search, content safety, and routing. They are unnumbered for the same reason as Part II-B: the existing §76–§85 numbering in `interview-qa.md` stays stable.

## Extended: Top-K Heap

This is the canonical numeric `MinHeap`; the notification design uses a `dueAt`-ordered specialization.

**Problem:** a stream has millions of values and you need the largest K at any moment; sorting the whole stream is O(n log n) and storing it is wasteful.
**Idea:** keep a **min-heap of size K**. The heap root is the smallest value currently in the top K; a new value replaces it only if it is larger. This is the streaming top-K pattern behind leaderboards and heavy-hitter dashboards.

```js
class MinHeap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }
  peek() { return this.items[0]; }
  push(value) {
    this.items.push(value);
    let index = this.items.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.items[parent] <= this.items[index]) break;
      [this.items[parent], this.items[index]] = [this.items[index], this.items[parent]];
      index = parent;
    }
  }
  pop() {
    if (this.items.length === 0) return undefined;
    const root = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = last;
      let index = 0;
      while (true) {
        const left = index * 2 + 1, right = left + 1;
        let smallest = index;
        if (left < this.items.length && this.items[left] < this.items[smallest]) smallest = left;
        if (right < this.items.length && this.items[right] < this.items[smallest]) smallest = right;
        if (smallest === index) break;
        [this.items[index], this.items[smallest]] = [this.items[smallest], this.items[index]];
        index = smallest;
      }
    }
    return root;
  }
  values() { return [...this.items]; }
}

function topK(values, k) {
  const heap = new MinHeap();
  for (const value of values) {
    if (heap.size < k) heap.push(value);
    else if (value > heap.peek()) { heap.pop(); heap.push(value); }
  }
  return heap.values().sort((a, b) => b - a);
}

console.log(topK([5, 1, 9, 3, 7, 2, 8], 3)); // [9, 8, 7]
```

**Cost:** O(n log k) time, O(k) space; each insert/pop is O(log k).
**Use it:** leaderboard top-K, trending hashtags, heavy hitters, “top N slowest queries”, streaming anomaly candidates.
**Limit:** it returns exact top-K for a single stream; merging sharded top-K needs a second heap, and ties need a deterministic rule.

## Extended: Quickselect

**Problem:** you need the median or the k-th largest value, but sorting the whole array is more work than necessary.
**Idea:** partition around a pivot like quicksort, then recurse only into the side that contains the target index. Average O(n); worst O(n²) with bad pivots, so randomize or use median-of-medians for a guarantee.

```js
function quickselect(values, k) {
  const array = values.slice();
  const target = k - 1;
  let left = 0, right = array.length - 1;
  while (left <= right) {
    const pivot = array[Math.floor((left + right) / 2)];
    let i = left, j = right;
    while (i <= j) {
      while (array[i] < pivot) i++;
      while (array[j] > pivot) j--;
      if (i <= j) {
        [array[i], array[j]] = [array[j], array[i]];
        i++; j--;
      }
    }
    if (target <= j) right = j;
    else if (target >= i) left = i;
    else return array[target];
  }
  return array[target];
}

console.log(quickselect([7, 1, 5, 3, 9, 2], 3)); // 3
```

**Cost:** O(n) average, O(n²) worst; O(1) extra space if partitioning in place.
**Use it:** p50/p95 latency from a sample, k-th largest score, top-K when you can mutate a copy, percentile dashboards.
**Limit:** the worst case is adversarial; production systems prefer a heap for streaming or a sketch (t-digest) for distributed quantiles.

## Extended: Aho-Corasick

**Problem:** matching thousands of keywords against a stream with a separate regex or `includes` call per keyword is O(patterns × text).
**Idea:** build a trie of all patterns, add failure links (the longest proper suffix that is also a prefix), and scan the text once. Every match is reported in O(text length + matches).

```js
class AhoCorasick {
  constructor(patterns) {
    this.next = [new Map()];
    this.fail = [0];
    this.output = [[]];
    for (const pattern of patterns) this.add(pattern);
    this.build();
  }
  add(pattern) {
    let node = 0;
    for (const character of pattern) {
      if (!this.next[node].has(character)) {
        const child = this.next.length;
        this.next[node].set(character, child);
        this.next.push(new Map());
        this.fail.push(0);
        this.output.push([]);
      }
      node = this.next[node].get(character);
    }
    this.output[node].push(pattern);
  }
  build() {
    const queue = [];
    for (const child of this.next[0].values()) { this.fail[child] = 0; queue.push(child); }
    while (queue.length > 0) {
      const node = queue.shift();
      for (const [character, child] of this.next[node]) {
        let fallback = this.fail[node];
        while (fallback !== 0 && !this.next[fallback].has(character)) fallback = this.fail[fallback];
        if (this.next[fallback].has(character) && this.next[fallback].get(character) !== child) {
          fallback = this.next[fallback].get(character);
        }
        this.fail[child] = fallback;
        this.output[child].push(...this.output[fallback]);
        queue.push(child);
      }
    }
  }
  search(text) {
    let node = 0;
    const hits = [];
    for (let index = 0; index < text.length; index++) {
      const character = text[index];
      while (node !== 0 && !this.next[node].has(character)) node = this.fail[node];
      if (this.next[node].has(character)) node = this.next[node].get(character);
      for (const pattern of this.output[node]) {
        hits.push({ pattern, index: index - pattern.length + 1 });
      }
    }
    return hits;
  }
}

const matcher = new AhoCorasick(['he', 'she', 'his', 'hers']);
console.log(matcher.search('ushers').map(hit => hit.pattern)); // [ 'she', 'he', 'hers' ]
```

**Cost:** O(total pattern length) to build, O(text length + matches) to scan, O(total pattern length) memory.
**Use it:** content moderation/keyword blocking, intrusion detection, log redaction, search highlighting, bioinformatics motif matching.
**Limit:** it matches exact strings; Unicode normalization, case folding, and token boundaries are your responsibility. Very large dictionaries need memory planning.

## Extended: Bellman-Ford

**Problem:** Dijkstra assumes non-negative edge weights. Routing, currency exchange, and dependency graphs can have negative edges — and can contain negative cycles.
**Idea:** relax every edge V−1 times. If an edge can still be relaxed on the V-th pass, a negative cycle exists and the shortest path is undefined. This is the algorithm behind distance-vector routing.

```js
function bellmanFord(nodes, edges, source) {
  const distance = Object.fromEntries(nodes.map(node => [node, Infinity]));
  distance[source] = 0;
  for (let pass = 0; pass < nodes.length - 1; pass++) {
    let changed = false;
    for (const [from, to, weight] of edges) {
      if (distance[from] !== Infinity && distance[from] + weight < distance[to]) {
        distance[to] = distance[from] + weight;
        changed = true;
      }
    }
    if (!changed) break;
  }
  for (const [from, to, weight] of edges) {
    if (distance[from] !== Infinity && distance[from] + weight < distance[to]) {
      return { distance, negativeCycle: true };
    }
  }
  return { distance, negativeCycle: false };
}

const result = bellmanFord(
  ['A', 'B', 'C'],
  [['A', 'B', 4], ['A', 'C', 5], ['B', 'C', -2]],
  'A',
);
console.log(result); // { distance: { A: 0, B: 4, C: 2 }, negativeCycle: false }
```

**Cost:** O(V × E) time, O(V) space; slower than Dijkstra but handles negative edges and detects negative cycles.
**Use it:** distance-vector routing, currency-arbitrage detection, dependency constraints, graphs where edge weights can be negative.
**Limit:** it does not produce a usable shortest path when a negative cycle is reachable; use Johnson's algorithm for all-pairs with negative edges.

---

<a id="72-the-magic-questions--with-answers"></a>

## Part III — Tricky "Magic" Questions (How Does It Even Work?)

The interview questions that sound impossible — *how does Shazam identify a song from two seconds of noisy audio?* Each answer below shows the magic is a real system built from the concepts in Parts I and II.

## 75. The "Magic" Questions — With Answers

**Q1. How does Shazam identify a song from just 2 seconds of noisy audio?**

It matches on frequencies, never on audio. The clip is sampled at 44.1 kHz and run through a sliding **FFT** — 4096-sample windows, 50% overlap, one spectrum frame every ~46 ms. Most of each frame is thrown away: only local energy **peaks** survive, restricted to six log-spaced frequency bands (~40–80, 80–160, 160–320, 320–640, 640–1320, 1320–5512 Hz) because phone speakers and AAC codecs destroy everything outside that range. Each peak is a `(time, frequency)` point; pairs of peaks within a ~100 ms target zone are comb-hashed into one 32-bit integer — `(f1, f2, Δt)` — the **constellation hash**. Offline, every catalog track is fingerprinted into a giant map `hash → [(track_id, t_anchor)]`: an 8M-track catalog yields ~10¹¹ entries (~1 TB at 10 B/entry), sharded by hash across a KV store. At query time the noisy clip produces the same hashes — noise moves amplitudes but rarely *moves peaks*, so most query hashes still hit. Each hit votes for `(track_id, t_db − t_query)`; the true song's votes pile up at one consistent offset while every other track scatters single-digit votes. 2 s of audio ≈ 500–1,000 hashes → one MGET round-trip → histogram. Total match latency ~200 ms, O(1) lookups instead of any audio comparison.

**Q2. How does Google Maps know there's a traffic jam right now?**

Phones (with consent) emit anonymized pings every few seconds. **Map-matching** snaps each noisy GPS fix onto road segments with a Hidden Markov Model solved by Viterbi: emission probability = distance from the point to candidate segments, transition probability = implausibility of jumping across the road graph. Per-segment speed is then a streaming, outlier-trimmed **median over a sliding window** of probe updates (§74) — 1–2% probe coverage suffices for a segment carrying dozens of vehicles. Sparse segments fall back to a historical model keyed `(segment, weekday, minute)`. Privacy is structural, not policy: pings are k-anonymized (aggregated only once ≥ k devices share a segment-window) and only segment-level aggregates are persisted — no individual traces survive. Incidents arrive from authorities and user reports; ETAs fold years of per-segment speed profiles with today's live deviations.

**Q3. How does YouTube's Content ID flag a re-uploaded movie clip?**

Two fingerprint pipelines run on every upload and every rights-holder reference. **Audio**: the Q1 FFT-peak → pair-hash pipeline. **Video**: keyframes sampled at ~1–2 fps are hashed with **perceptual hashes** — 64-bit DCT/block-mean signatures that quantize low frequencies only, so re-encoding, scaling, and mild crops leave them intact. Matching is an inverted-index similarity join: each upload hash fetches candidate references (multi-index hashing over the pHash space), candidates are verified by **Hamming distance ≤ 10**, then the audio hashes confirm the exact time alignment. On a confirmed match the *policy* engine executes the rights holder's rule — block, track views, or redirect monetization — keyed on match percentage and overlap duration. Because everything matches on fingerprints, per-upload cost is independent of video length or resolution.

**Q4. How does face unlock work with no internet connection?**

It's a 1:1 vector match that never leaves the phone. **Enrollment**: the camera frame passes through an on-device CNN (MobileNet-class, trained with triplet loss) that outputs a **128-dimensional embedding** — geometry such that "same face" lands within a small L2 ball. The embedding is stored inside the secure enclave; the image is discarded. **Unlock**: the same network embeds the presented face, and the entire match is one L2 distance computation against the stored template(s), thresholded (~0.6 in FaceNet-style systems). No network, no index — the "database" is 1–5 vectors. Liveness comes from the IR/depth camera (a printed photo has no depth map) plus randomized challenges (blink, turn), and the enclave **signs the verdict** so the OS kernel trusts the result without trusting the camera stack.

**Q5. How does your keyboard predict the next word before you type it?**

A tiny language model with a hard latency budget (< 20 ms per keystroke, so it runs locally). **Next-word**: a quantized n-gram trie — backoff bigram/trigram counts over a ~50K-word vocabulary, a few MB of RAM — scores `P(w | last 2 words)` and returns top-k; a personal model (contacts, slang, recent words) is unioned and re-ranks the suggestions. Modern keyboards swap the trie for a distilled transformer of a few MB, quantized to INT8 for the phone NPU. **Swipe**: the touched-key sequence is scored as a geometric path — every dictionary word has an ideal x-y trace, and a dynamic-programming alignment (Levenshtein-like, §70) over per-key Gaussian hit costs picks the best word. Keystrokes never leave the phone for latency reasons; personalization syncs via **federated learning** — model deltas, not keystrokes, are what gets uploaded.

**Q6. How do speed cameras read a plate on a car moving at 100 km/h?**

Inference happens at the edge. An induction loop or radar fires the capture; a frame burst goes straight into the camera's NPU pipeline: an object detector localizes the plate, a **homography** rectifies the perspective, characters are segmented and classified by a small CNN — all within one frame interval at 30 fps. Before anything is transmitted, the plate string is **validated structurally**: every jurisdiction encodes region/vehicle-age in the plate format (regex) and many include check digits, so OCR noise is rejected locally. Only high-confidence events — plate text, cropped image, timestamp, lane, speed — are uploaded (kilobytes per car, not video): the uplink, not compute, is the scarce resource. Watchlist matching runs server-side; the camera is a filter that turns 30 fps of traffic into a few KB of events.

**Q7. How does Google search the entire web in under 200 ms?**

The work happened before your query. The crawler builds an **inverted index**: per term, a sorted posting list of doc-IDs with positions and weights. Query execution is a DAAT/**WAND** traversal — intersect posting lists by doc-ID using skip pointers, and prune any document whose *maximum possible* score can't beat the current top-k heap (WAND skips 90%+ of scoring work). Ranking is two-phase: a cheap scorer over hundreds of precomputed signals (static quality, anchor text, freshness) picks ~1,000 survivors from millions of candidates, then a heavier model re-ranks only those. The index is **tiered** — the hot top-of-web tier sits in RAM, the long tail on disk — and popular queries hit a result cache. <200 ms is: intersect a few short in-RAM lists, prune, re-rank 1K, render.

**Q8. How does WhatsApp deliver messages to someone who's offline?**

Store-and-forward over ciphertext. Each recipient *device* owns a server-side queue; the Signal protocol's double ratchet means the server stores encrypted blobs it cannot read — it manages ordering and TTLs, nothing else. Every message carries a monotonic ID per conversation: one grey tick = queued at the server; on reconnect the device drains its queue and acks a **watermark** (highest contiguous ID delivered), turning ticks blue. Multi-device works because each device has its own queue and watermark. Transport is at-least-once; clients **dedup by message ID** (§10) so redelivery is invisible. Queues carry a TTL (~30 days) — after that the server drops, the sender sees explicit failure rather than silent loss, and the queue can't grow unbounded.

> 💡 The recurring pattern behind every "magic" system: **convert the hard real-world signal into a small, robust fingerprint, index the fingerprints, and let lookups vote.** Shazam (audio peaks), Content ID (keyframe hashes), face unlock (embeddings), search (inverted index), ANPR (checksummed plate text) — the same shape at different scales. Cousins that fingerprint *streams* instead of songs: Bloom filters (§17), Count-Min Sketch (§68), HyperLogLog (§69).

### Fingerprint Matching Demo (Shazam-style)

```javascript
// Shazam-style song matching: spectrogram peaks -> constellation hashes -> offset voting.
const mulberry32 = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Synthetic "spectrogram": 32 frequency bands x 400 frames; one dominant band per song.
function makeSong(seed, leadBand, frames = 400, bands = 32) {
  const r = mulberry32(seed), spec = [];
  for (let t = 0; t < frames; t++) {
    const row = [];
    for (let b = 0; b < bands; b++) row.push(b === leadBand ? 0.9 + 0.1 * r() : 0.1 + 0.25 * r());
    spec.push(row);
  }
  return spec;
}

function peaksOf(spec, dropSeed) {   // 2 strongest bands per frame; 5% peak dropout = noise
  const r = mulberry32(dropSeed), pts = [];
  spec.forEach((row, t) => {
    row.map((e, b) => [e, b]).sort((x, y) => y[0] - x[0]).slice(0, 2)
      .forEach(([, b]) => { if (r() > 0.05) pts.push([t, b]); });
  });
  return pts;
}

function constellationHashes(pts) {  // anchor -> target pairs inside a 10-frame target zone
  const out = [];
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) {
      const dt = pts[j][0] - pts[i][0];
      if (dt < 1) continue;
      if (dt > 10) break;
      out.push({ t: pts[i][0], h: (pts[i][1] << 10) | (pts[j][1] << 5) | dt });
    }
  return out;
}

// Fingerprint DB: hash -> [(songId, anchorTime)]
const db = new Map();
const songs = [["Song A", 1], ["Song B", 3], ["Song C", 5]];
songs.forEach(([name, lead], id) => {
  constellationHashes(peaksOf(makeSong(id * 7 + 11, lead), id * 3 + 5)).forEach(({ t, h }) => {
    if (!db.has(h)) db.set(h, []);
    db.get(h).push([id, t]);
  });
});

// Query: 60-frame noisy excerpt of Song B starting at frame 120 (re-fingerprinted independently)
const qHashes = constellationHashes(peaksOf(makeSong(18, 3).slice(120, 180), 99));
const votes = new Map();
qHashes.forEach(({ t, h }) =>
  (db.get(h) || []).forEach(([id, dbT]) => {
    const key = `${id}|${dbT - t}`;            // vote for (song, estimated start)
    votes.set(key, (votes.get(key) || 0) + 1);
  }));
const top = [...votes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
  .map(([k, v]) => { const [id, off] = k.split("|"); return { song: songs[+id][0], start: +off, votes: v }; });
console.log("top matches:", JSON.stringify(top));
console.log("winner:", top[0].song, "starts at frame", top[0].start, "-", top[0].votes, "votes");
```

Expected: `winner: Song B starts at frame 120` by a landslide — the true (song, offset) key collects orders of magnitude more votes than any scatter key, even though the query was re-fingerprinted with independent 5% peak dropout. Exact counts are deterministic for these seeds.

---

## Related System Design Documents

- [Distributed Cache (Redis)](system-design-distributed-cache.md) — consistent hashing, LRU, bloom, gossip in practice
- [Distributed Key-Value Store (Dynamo-style)](system-design-key-value-store.md) — vector clocks, quorum, gossip
- [Rate Limiter](system-design-rate-limiter.md) — token bucket, sliding window implementations
- [Payment System (Stripe)](system-design-payment-system.md) — idempotency, saga
- [E-Commerce (Amazon)](system-design-ecommerce.md) — sharding, caching, outbox
- [Proximity Service](system-design-proximity-service.md) — geohash, spatial indexes, "near me" queries
- [PostgreSQL Features Guide](postgresql-features.md) · [Redis Features Guide](redis-features.md) · [Kafka Features Guide](kafka-features.md)

## Hidden Tips & Tricks

1. **Learn each concept with its failure attached.** "Consistent hashing" is worth little alone; "consistent hashing plus virtual nodes, because a naive ring leaves hot spots and reshuffles 1/N of keys" is worth the interview.
2. **One diagram per concept beats rereading the prose.** Redraw quorum (R + W > N) and the strangler migration from memory before trusting that you know them.
3. **Anchor every concept to a number.** Cache hit ratio, cross-AZ RTT, p99, replication lag, rebalance duration — magnitudes turn vocabulary into engineering.
4. **State the consistency requirement per read path, not per system.** "Feed reads: eventual; wallet reads: linearizable" is a design; "strong consistency" is a slogan.
5. **Prefer mechanisms you can operate.** A pattern you cannot monitor (e.g. a saga without a compensating-action log) is a future incident, not an architecture.
6. **Chain concepts rather than memorising 75 of them.** Sharding → consistent hashing → hot keys → load shedding is one story; CQRS → event sourcing → outbox → sagas is another.
7. **Re-derive §52 estimation every time.** If the numbers don't force the design, the design is over-engineered.
8. **Use §57 (concept → problem solved) as an index.** Search by symptom ("writes are hot", "reads are stale") rather than by pattern name.

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pick the access pattern first, then the data model (§49, §50) | Don't choose a database before writing down the queries |
| State the consistency level each read path needs (§29, §30) | Don't demand strong consistency everywhere — that's PACELC blindness |
| Plan for sharding with virtual nodes and rehearse rebalancing (§1, §2) | Don't assume adding a node is free — resharding is a migration project |
| Give every distributed write an idempotency key and a dedupe window (§10, §34) | Don't rely on exactly-once delivery anywhere in the system |
| Put a timeout, retry budget, and breaker on every remote hop (§11, §39, §40) | Don't retry without jitter — synchronized retries are a second outage |
| Choose quorum sizes deliberately so R + W > N (§28) | Don't split a quorum across regions and expect single-digit-ms latency |
| Know one latency number per layer and quote it (§52) | Don't hand-wave capacity — the estimate comes before the architecture |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [code deployment](system-design-code-deployment.md) · [All guides](README.md) · [delayed job scheduler](system-design-delayed-job-scheduler.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
