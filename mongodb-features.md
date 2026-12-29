<a id="top"></a>

<div align="center">

<sub>MONGODB GUIDE</sub>

# MongoDB — Features Guide with Basic Examples

<sub>18 SECTIONS · 7 MIN READ · 1 DIAGRAM · 15 EXAMPLES</sub>

</div>

> [!TIP]
> **THE GUIDE** — A quick-reference catalog of MongoDB features used in everyday backends — documents, indexes, aggregation, transactions, change streams, replication and sharding, each with a small example.

A quick-reference catalog of MongoDB features used in document-oriented backends: documents & collections, CRUD, indexes, the aggregation pipeline, schema design (embedding vs referencing), multi-document transactions, change streams, replication, sharding, time-series collections, and performance fundamentals — each with a small, concrete example.

**MongoDB in one line:** a distributed **document database** — you store JSON-like BSON documents, query them with a rich expression language, and scale horizontally with built-in sharding and replica sets. It trades relational joins for flexible schemas and locality.
> **Latest stable (verified 20 Dec 2026): MongoDB 9.0.9** (8 Dec). MongoDB 9.0 adds a configurable per-operation memory limit, caps concurrently open multi-document transactions, and extends Queryable Encryption to prefix, suffix, and substring queries; 9.0.9 contains security and reliability fixes. Treat patch releases as important operational updates, not feature versions; see the [official 9.0 release notes](https://www.mongodb.com/docs/manual/release-notes/9.0/) and [current stable-release page](https://www.mongodb.com/docs/manual/release-notes/).


### Document database at a glance

![MongoDB at a Glance](diagrams/features/mongodb-at-a-glance.svg)

**Interactive:** [Open diagram](diagrams/features/mongodb-at-a-glance.architecture.html) · pan/zoom · search · dark/light · export
*Solid = query/mutation flow. Router §10, replica sets §9, shards §10, change streams §8, transactions §7.

---

## On this page

<details open>
<summary><b>19 sections</b></summary>

1. [Documents & Collections](#1-documents--collections)
2. [CRUD — Insert, Find, Update, Delete](#2-crud--insert-find-update-delete)
3. [Query Operators & Projections](#3-query-operators--projections)
4. [Indexes](#4-indexes)
5. [Aggregation Framework](#5-aggregation-framework)
6. [Schema Design — Embedding vs Referencing](#6-schema-design--embedding-vs-referencing)
7. [Transactions (Multi-Document)](#7-transactions-multi-document)
8. [Change Streams (Reactive Apps)](#8-change-streams-reactive-apps)
9. [Replication — Replica Sets & Read Preference](#9-replication--replica-sets--read-preference)
10. [Sharding — Horizontal Scale-Out](#10-sharding--horizontal-scale-out)
11. [Time-Series Collections](#11-time-series-collections)
12. [GridFS — Large Files](#12-gridfs--large-files)
13. [Performance — Explain Plans & Covered Queries](#13-performance--explain-plans--covered-queries)
14. [Security](#14-security)
15. [MongoDB in This Repo's Designs](#15-mongodb-in-this-repos-designs)
16. [Production Tool Stack & Basic-to-Advanced Ladder](#16-production-tool-stack--basic-to-advanced-ladder)
17. [Key Takeaways](#17-key-takeaways)
18. [Hidden Tips & Tricks](#18-hidden-tips--tricks)
19. [Do's & Don'ts](#19-dos--donts)

</details>

---

## 1. Documents & Collections

MongoDB stores **BSON documents** (binary JSON) in **collections** — schema-flexible groups of documents. Documents in one collection *can* differ in shape, but disciplined designs keep a consistent core schema plus optional fields.

```javascript
// mongosh
db.users.insertOne({
  _id: ObjectId("66f1a2b3c4d5e6f7a8b9c0d1"),
  name: "Ada Lovelace",
  email: "ada@example.com",
  address: { city: "London", geo: { lat: 51.5, lng: -0.12 } },  // nested doc
  tags: ["admin", "beta"],                                       // array
  created_at: ISODate("2026-09-20T10:00:00Z")
})
```

| Feature | Notes |
| :--- | :--- |
| `_id` primary key | auto `ObjectId` (12-byte: ts + machine + counter) or custom |
| 16MB doc limit | big payloads → GridFS (§12) or object storage |
| Schema validation | `validator` with JSON Schema keeps flexibility honest |

---

## 2. CRUD — Insert, Find, Update, Delete

```javascript
// CREATE
db.products.insertMany([{ sku: "A1", price: 9.99 }, { sku: "B2", price: 19.99 }]);

// READ
db.products.find({ price: { $lt: 15 } }, { sku: 1, price: 1, _id: 0 }); // projection
db.products.findOne({ sku: "A1" });

// UPDATE (atomic per document)
db.products.updateOne({ sku: "A1" }, { $set: { price: 8.99 }, $inc: { version: 1 } });
db.products.updateOne({ sku: "A1" }, { $push: { priceHistory: { p: 8.99, at: new Date() } } });

// DELETE
db.products.deleteMany({ price: null });
```

**Upsert** — insert-or-update in one atomic call (used by cart/counter patterns):

```javascript
db.carts.updateOne(
  { user_id: 42, sku: "A1" },
  { $inc: { qty: 1 } },
  { upsert: true }
);
```

---

## 3. Query Operators & Projections

```javascript
db.events.find({
  status: { $in: ["open", "pending"] },
  created_at: { $gte: ISODate("2026-09-01") },
  $or: [{ priority: "high" }, { sla_hours: { $lt: 4 } }],
  "address.city": "London"                       // dot-path into nested docs
}).sort({ created_at: -1 }).limit(20).skip(40);  // pagination (range-based preferred)
```

| Operator family | Examples |
| :--- | :--- |
| Comparison | `$eq $ne $gt $gte $lt $lte $in $nin` |
| Logical | `$and $or $not $nor` |
| Element | `$exists`, `$type` |
| Array | `$elemMatch`, `$size`, `$all`, array filters in updates |
| Evaluation | `$regex`, `$expr` (joins fields in one doc) |

---

## 4. Indexes

Indexes are B-trees like any relational DB — and the #1 performance lever.

```javascript
db.products.createIndex({ sku: 1 }, { unique: true });            // unique
db.orders.createIndex({ user_id: 1, created_at: -1 });            // compound (ESR: Equality, Sort, Range)
db.posts.createIndex({ title: "text", body: "text" });            // text search
db.places.createIndex({ location: "2dsphere" });                  // geospatial
db.sessions.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }); // TTL index
db.events.createIndex({ user_id: 1 }, { partialFilterExpression: { archived: false } }); // partial
db.products.createIndex({ "attributes.$**": 1 });                 // wildcard (schema-flexible)
```

| Index type | Use case |
| :--- | :--- |
| Single / compound | the workhorses; order fields by ESR rule |
| TTL | auto-expiring sessions, carts, one-time tokens |
| Partial | index only hot subset (e.g., unarchived rows) |
| 2dsphere | proximity queries (see `system-design-proximity-service.md`) |
| Wildcard | unknown attribute keys — use sparingly |

---

## 5. Aggregation Framework

A pipeline of stages transforming documents — group-bys, joins, and analytics inside the DB.

```javascript
db.orders.aggregate([
  { $match: { status: "delivered", created_at: { $gte: startOfMonth } } }, // use the index
  { $group: {
      _id: { user: "$user_id", day: { $dateTrunc: { date: "$created_at", unit: "day" } } },
      revenue: { $sum: "$total" }, orders: { $sum: 1 }
  }},
  { $sort: { revenue: -1 } },
  { $limit: 100 },
  { $lookup: {                       // join to users (same-shard or unsharded)
      from: "users", localField: "_id.user", foreignField: "_id", as: "user"
  }},
  { $facet: {                        // multi-branch in one pass
      top: [{ $limit: 10 }],
      histogram: [{ $bucketAuto: { groupBy: "$revenue", buckets: 5 } }]
  }}
]);
```

**Rule:** `$match` and `$sort` early (index-backed); `$lookup` late; `$facet` for dashboards.

---

## 6. Schema Design — Embedding vs Referencing

The MongoDB design decision — everything else follows from it.

| Model | When | Example |
| :--- | :--- | :--- |
| **Embed** | data accessed together, bounded size, owned 1:1 or 1:few | order + line items |
| **Reference** | data accessed independently, unbounded, shared many:many | user ↔ reviews |
| **Subset** | hot fields embedded, full doc elsewhere | product + top 5 reviews |
| **Bucket** | time-series-style grouping | sensor readings per hour |

```javascript
// Embed (bounded): order with line items — one read, one write, atomic
const orderDoc = {
  _id: "order-1001", user_id: 42, total: 89.97,
  items: [{ sku: "A1", qty: 2, price: 8.99 }, { sku: "B2", qty: 1, price: 19.99 }],
};

// Reference (unbounded): product reviews live in their own collection
db.reviews.createIndex({ product_id: 1, created_at: -1 });
```

**Anti-patterns:** unbounded arrays (16MB wall), massive "everything" docs, joining everything client-side.

---

## 7. Transactions (Multi-Document)

Single-document writes are always atomic. Multi-document ACID needs a session — use it for true invariants (ledgers, stock reservation), and design schemas to avoid needing it everywhere.

```javascript
const session = db.getMongo().startSession();
session.startTransaction();
try {
  const accounts = session.getDatabase("shop").accounts;
  accounts.updateOne({ _id: "a" }, { $inc: { balance: -100 } }, { session });
  accounts.updateOne({ _id: "b" }, { $inc: { balance: 100 } }, { session });
  session.commitTransaction();
} catch (e) { session.abortTransaction(); }
```

Requires a replica set (§9) or sharded cluster; watch for `TransientTransactionError` retries (the saga/outbox patterns in `system-design-concepts.md` §8/§9 often replace transactions entirely).

---

## 8. Change Streams (Reactive Apps)

Subscribe to data changes — the outbox-free version of event-driven design for MongoDB-backed systems.

```javascript
const stream = db.orders.watch(
  [{ $match: { "fullDocument.status": "paid" } }],
  { fullDocument: "updateLookup" }
);
while (stream.hasNext()) {
  const ev = stream.next();
  console.log("order paid:", ev.fullDocument._id, ev.operationType); // insert/update/delete
}
```

Uses the oplog under the hood; resumable via `resumeToken` (survives consumer restarts). Powers cache invalidation, search indexing, and notifications (see `system-design-notification-system.md` patterns).

---

## 9. Replication — Replica Sets & Read Preference

A **replica set** = 1 primary + N secondaries with automatic failover (Raft-like election).

```javascript
// Writes go to primary by default. Reads can be steered:
db.orders.find({ user_id: 42 }).readPref("secondaryPreferred"); // scale reads, tolerate staleness
db.ledger.find({ _id: x }).readConcern("majority");             // never read rolled-back data
```

| Read preference | Use |
| :--- | :--- |
| [`primary`](https://www.mongodb.com/docs/manual/reference/read-preference/#mongodb-readpref-primary) | Reads from the primary (default); not by itself a guarantee of linearizable or majority-committed reads |
| `primaryPreferred` | primary if alive |
| `secondary` | analytics / caches (may be stale) |
| `secondaryPreferred` | read-heavy apps across regions |
| `nearest` | geo-latency-sensitive reads |

**Write concern:** `w: "majority"` waits for acknowledgement from a voting majority, protecting acknowledged writes from ordinary primary failover. Crash durability also depends on journaling and deployment settings; use the documented `j` behavior for your version. Combine majority read and write concerns in a causally consistent session when that guarantee is required.

---

## 10. Sharding — Horizontal Scale-Out

| Component | Role |
| :--- | :--- |
| Clients | connect to a `mongos` router, not directly to a shard |
| `mongos` | stateless query router; selects shards from the shard key |
| Config servers | replica set that stores cluster metadata and chunk ranges |
| Shards | each shard is itself a replica set holding a subset of the data |

```javascript
sh.enableSharding("shop");
sh.shardCollection("shop.orders", { user_id: "hashed" });      // even write spread
sh.shardCollection("shop.events", { tenant_id: 1, ts: 1 });    // range + locality
```

**Shard-key rules:** high cardinality, monotonic-ish distribution, present in every query — changing it later is a full re-write. Hot-spotting on monotonic keys (`ts` alone) is the classic mistake — prefix with something uncorrelated (tenant, user) or hash it. Zones route data by region (data residency).

---

## 11. Time-Series Collections

First-class collections for metrics/IoT — automatic bucketing per source + time window (10×–50× storage win vs raw docs).

```javascript
db.createCollection("device_metrics", {
  timeseries: { timeField: "ts", metaField: "device_id", granularity: "minutes" },
  expireAfterSeconds: 60 * 60 * 24 * 90   // 90-day retention
});
db.device_metrics.insertMany([
  { device_id: "d1", ts: new Date(), temp: 22.4, humidity: 41 },
  { device_id: "d1", ts: new Date(Date.now() + 60000), temp: 22.6, humidity: 40 },
]);
// Downsampling: nightly aggregation into a coarser-grained collection
```

Related: tiered retention design in `system-design-alerting.md` (raw → 1m → 1h rollups).

---

## 12. GridFS — Large Files

Splits files >16MB into chunks across two collections (`fs.files` metadata, `fs.chunks` 255KB pieces) — range reads and partial retrieval included.

```javascript
// mongosh / drivers
const bucket = new GridFSBucket(db);
fs.createReadStream("video.mp4").pipe(bucket.openUploadStream("video.mp4"));
bucket.openDownloadStreamByName("video.mp4").pipe(fs.createWriteStream("copy.mp4"));
```

**Rule of thumb:** object storage (S3) beats GridFS for new designs; GridFS shines when files must live transactionally *inside* the database.

---

## 13. Performance — Explain Plans & Covered Queries

```javascript
db.orders.find({ user_id: 42, status: "paid" })
         .sort({ created_at: -1 }).explain("executionStats");
// Good:  IXSCAN on {user_id:1, status:1, created_at:-1}, totalKeysExamined ≈ nReturned
// Bad:   COLLSCAN, or totalDocsExamined >> nReturned (fetch-heavy)
```

Checklist: every query has a supporting index (ESR order) → `PROJECTION_COVERED` where possible → no `$where`/unindexed `$regex` prefix scans → `allowDiskUse` only for real analytics. Watch `working set in RAM` — cache misses show as p99 latency cliffs (see cache patterns in `system-design-distributed-cache.md`).

---

## 14. Security

```javascript
// auth + roles
db.createUser({ user: "app", pwd: "...", roles: [{ role: "readWrite", db: "shop" }] });
// field-level redaction via views
db.createView("orders_public", "orders", [
  { $unset: ["card_pan", "internal_notes"] }
]);
```

| Layer | Feature |
| :--- | :--- |
| Authentication | SCRAM, x.509, LDAP/OIDC |
| Authorization | role-based, per-collection/custom roles |
| Network | TLS everywhere, IP allowlists, VPC peering |
| At rest | encrypted storage engine, key management (KMS) |
| Fields | client-side field-level encryption (CSFLE) |

---

## 15. MongoDB in This Repo's Designs

| Design | Why MongoDB fits |
| :--- | :--- |
| `system-design-ecommerce.md` | product catalog (flexible attributes), carts |
| `system-design-instagram.md` | post/comment documents, timeline metadata |
| `system-design-twitter.md` | tweet documents with denormalized counters |
| `system-design-linkedinf.md` → `system-design-linkedin.md` | profile documents, activity streams |
| `system-design-file-storage.md` | GridFS-style chunking concepts |
| `system-design-online-judge.md` | submission metadata (flexible per-language fields) |

See also: document-vs-relational trade-off tables in those docs' **Trade-off Analysis** sections.

---

## 16. Production Tool Stack & Basic-to-Advanced Ladder

**Ladder — from first document to production**

| Level | What you should be able to do | Start with |
| :--- | :--- | :--- |
| **Basic** | Model documents, run CRUD, project fields and add indexes | §1–§4 |
| **Intermediate** | Write aggregation pipelines, choose embedding vs referencing and read explain output | §5–§6, §13 |
| **Advanced** | Use transactions, change streams, replica sets, sharding, time series and GridFS | §7–§12 |
| **Production** | Add schema validation, TTL retention, backups, monitoring, connection pooling and safe migrations | §4, §13–§14 |

**Production tool stack**

| Layer | Tools | Use it for |
| :--- | :--- | :--- |
| **Shell and GUI** | mongosh, Compass, Atlas UI, Studio 3T, NoSQLBooster | Data browsing, indexes and plans |
| **Drivers and ODMs** | MongoDB Node driver, PyMongo/Motor, Mongoose, Spring Data MongoDB, .NET driver | App access and schema mapping |
| **Validation and migrations** | JSON Schema validators, Mongoose validators, migrate-mongo, Mongock | Enforce fields and version data changes |
| **Backup and restore** | mongodump/mongorestore, Atlas Backup, Ops Manager/Cloud Manager snapshots, Percona Backup for MongoDB | Tested restore and point-in-time recovery |
| **Monitoring** | mongostat, mongotop, `db.serverStatus()`, `db.currentOp()`, profiler, Atlas monitoring, mongodb_exporter + Prometheus/Grafana | Slow queries, replication lag, connections, disk and cache |
| **Deployment and ops** | Replica sets, Atlas, Ops Manager, Cloud Manager, MongoDB Kubernetes Operator, managed cloud MongoDB | HA, rolling upgrades and scaling |
| **Search and AI** | Atlas Search, Atlas Vector Search, Atlas SQL/BI Connector | Hybrid search, RAG and analytics |
| **Security** | SCRAM, x.509, LDAP/OIDC, role-based auth, CSFLE, Queryable Encryption, TLS, KMS | Least privilege and field-level privacy |
| **Testing** | Testcontainers, mongodb-memory-server, replica set fixtures | Integration and upgrade checks |

**Production checks:** `w: "majority"` on important writes; indexes match ESR and `explain`; schema validators on critical collections; TTL, text, geo and partial indexes used where needed; backups restored on schedule; connection pool and `maxTimeMS` set; shard key chosen from real queries; alerts on lag, page faults, query targeting and slow operations.

---

## 17. Key Takeaways

1. **Schema design is the design** — embedding vs referencing decides everything downstream
2. Index with the **ESR rule** (Equality, Sort, Range) and verify with `explain`
3. Single-document atomicity is free; multi-document transactions are a deliberate choice
4. Change streams make MongoDB systems reactive without an outbox
5. Replica sets give HA; sharding gives scale — shard keys are forever, choose carefully
6. Time-series collections + TTL indexes handle retention natively
7. Related guides: `postgresql-features.md` (relational alternative), `redis-features.md` (hot-path cache in front), `kafka-features.md` (event backbone)

## Related System Design Documents

- [Messaging App (WhatsApp)](system-design-messaging-app.md) — per-chat document storage, change streams for receipts
- [Tinder](system-design-tinder.md) — 2dsphere geo indexes and location-based match queries
- [E-Commerce (Amazon)](system-design-ecommerce.md) — polymorphic catalog documents and multi-document transaction boundaries
- [Airbnb](system-design-airbnb.md) — listings + bookings, where a flexible document model earns its keep
- [Discord](system-design-discord.md) — high-volume message buckets and sharded collections
- [Fraud Detection](system-design-fraud-detection.md) — the streaming event store behind the ring detector
- [Notification System](system-design-notification-system.md) — per-user inbox documents and TTL cleanup
- [Distributed Key-Value Store (Dynamo-style)](system-design-key-value-store.md) — what you give up when you drop the document model

## 18. Hidden Tips & Tricks

**1. Compound index order follows ESR: Equality → Sort → Range.** `{user_id: 1, created_at: -1, status: 1}` vs `{status: 1, user_id: 1, created_at: -1}` are completely different indexes. Wrong order = index used, query still slow (in-memory sort).

**2. Unbounded arrays are a time bomb.** Embedding `comments: []` on a hot post grows toward the **16 MB document limit** — writes start failing at the worst moment. Embed bounded data; reference anything that grows with popularity.

**3. `updateOne` with no match is a silent no-op.** No error, `matchedCount: 0` — check the result or use `upsert: true` deliberately (and know that upsert races need a unique index to be safe).

**4. `find().toArray()` loads everything.** Cursors batch (default ~101 docs) — a 1M-doc export via `toArray` is a RAM incident. Iterate the cursor; it streams batches.

**5. The shard key is forever.** Pick it once, live with it: hashed user-id keys spread writes but kill range queries; range keys do the opposite. "We'll re-shard later" = a migration project with a live database.

**6. Default write concern can acknowledge lost writes.** `w:1` confirms on the primary *before* replication — a primary failover can roll back writes the app believes committed. Money paths: `writeConcern: { w: "majority" }`.

## 19. Do's & Don'ts

| ✅ Do | ❌ Don't |
| :--- | :--- |
| Design indexes ESR (Equality → Sort → Range) and verify with `explain` | Don't index every field — every index taxes every write |
| Use `w: "majority"` on money paths | Don't trust `w:1` acks where failover rollbacks cost real money |
| Embed bounded, read-together data; reference anything unbounded | Don't let arrays grow toward 16 MB on popular documents |
| Iterate cursors with batch sizing you chose | Don't `toArray()` a million-document result into RAM |
| Choose the shard key with query patterns in front of you | Don't pick a shard key by gut feel — it's effectively forever |

---

<p align="right"><a href="#top">↑ Back to top</a></p>
