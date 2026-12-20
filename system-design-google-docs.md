<a id="top"></a>

<div align="center">

<sub>COLLABORATIVE & PRODUCTIVITY</sub>

# System Design: Google Docs

<sub>16 SECTIONS · 5 MIN READ · 2 DIAGRAMS · 2 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — Real-time collaborative document editor with OT/CRDT conflict resolution.

## Start here (plain English)

**What it does.** Lets many people edit the same document at once, with sub-100 ms sync and conflict resolution.

**Think of it like.** Several people writing on the same whiteboard through a video feed: each stroke must land in the same place for everyone, even if two people draw at once.

**Why it's hard.** Concurrent edits arrive out of order, and every client must converge to the same document without losing intent.

**The core idea.** Transform each operation against concurrent operations (OT), or make the operations mergeable by construction (CRDT), then broadcast the result.

**Watch out for.** Last-write-wins silently deletes one person's sentence. Collaborative editing needs intention-preserving merge, not a timestamp compare.

**Before this doc.** [CRDTs](system-design-concepts.md#25-crdts--conflict-free-replicated-data-types) · [Vector clocks](system-design-concepts.md#19-vector-clocks--conflict-resolution)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [File storage](system-design-file-storage.md) · [Discord](system-design-discord.md)

**Terms.** [CRDT](GLOSSARY.md#crdt) · [vector clock](GLOSSARY.md#vector-clock) · [idempotency](GLOSSARY.md#idempotency) · [consensus](GLOSSARY.md#consensus)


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

Real-time collaborative document editor with OT/CRDT conflict resolution.

### Key Numbers

- 1B+ users, 500M+ docs/day, <100ms sync, 50+ concurrent editors

---

## Requirements

### Functional Requirements

- Create/edit rich-text documents with formatting
- Real-time collaboration with multiple cursors
- Offline editing with sync on reconnect
- Comments, suggestions, track changes
- Version history and rollback
- Export to PDF, DOCX, HTML

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Sync latency <** | 100ms, doc open < 500ms |
| **concurrent documents, 99.99% availability** | 10M+ |

---

## High-Level Architecture

### Architecture Diagram

![Google Docs — System Architecture](diagrams/system-design/google-docs.svg)

**Interactive:** [Open diagram](diagrams/system-design/google-docs.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. User opens document - Document Service loads from Spanner
2. WebSocket Gateway connects the client to the Sync Service (Collaboration Service, OT/CRDT engine)
3. User types operation - OT transforms against concurrent ops
4. Server applies operation, broadcasts to all connected users
5. Presence Service tracks cursors, selections in real-time
6. Version history stored as operation log (append-only)
7. Kafka events: edit, share, comment - Analytics + indexing

### Two Inserts at the Same Index

Both editors insert at index 5 against revision 41. In this illustrative server-authoritative OT protocol, the server orders operations, transforms a stale operation against intervening revisions, validates the base revision, and then commits/broadcasts it. Correct convergence depends on the transform functions and protocol invariants; a reconnecting client must resync if the required operation history has been compacted. A sequence CRDT can instead merge concurrent operations under its own identity/order rules, but convergence is not a guarantee that arbitrary edits are lossless or that every transport/protocol is correct. Google Docs' public API documents revision-aware batch updates; it does not establish which internal OT/CRDT algorithm its product currently uses. (See [Google Docs batchUpdate revisions](https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/batchUpdate), [OT convergence conditions](https://arxiv.org/html/1007.5093v1), and [Yjs networking assumptions](https://docs.yjs.dev/).)

![Concurrent Edits — Why Two Inserts at Index 5 Need Transformation](diagrams/system-design/doc-merge.sequence.svg)

**Interactive:** [Open diagram](diagrams/system-design/doc-merge.sequence.html) · pan/zoom · search · dark/light · export

## Microservices
How the system is decomposed into independently deployed services:

| Service | Responsibility | Tech Stack | Pattern |
| --------- | --------------- | ------------ | --------- |
| Document Service | CRUD, version history | Node.js, PostgreSQL | Event Sourcing |
| Sync Service | Real-time OT/CRDT sync | Go, WebSocket | Operational Transform |
| Presence Service | Cursors, online users | Redis, WebSocket | Pub/Sub |
| Comment Service | Threaded comments | Node.js, PostgreSQL | CQRS |
| Export Service | PDF, DOCX, HTML export | Python, Puppeteer | Worker Queue |
| Storage Service | Document blob storage | GCS, CDN | Object Storage |

---

## Database Design
The data stores, schemas, and access patterns behind each service:

```sql
CREATE TABLE documents (
    doc_id UUID PRIMARY KEY, owner_id BIGINT NOT NULL,
    title VARCHAR(500), content JSONB, version BIGINT DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE operations (
    op_id BIGSERIAL PRIMARY KEY, doc_id UUID REFERENCES documents(doc_id),
    user_id BIGINT NOT NULL, op_type VARCHAR(20), position INT,
    content TEXT, version BIGINT, created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE comments (
    comment_id UUID PRIMARY KEY, doc_id UUID REFERENCES documents(doc_id),
    user_id BIGINT NOT NULL, parent_id UUID, content TEXT,
    resolved BOOLEAN DEFAULT FALSE, created_at TIMESTAMP DEFAULT NOW()
);
```

---

## Scaling Tiers

### 1K - 10K Users ($500/mo)

- Single PostgreSQL, 2 Redis, GCS for storage, single sync server

### 10K - 1M Users ($20K/mo)

- PostgreSQL read replicas, Redis cluster, OT sharded by doc, CDN

### 1M - 10M+ Users ($800K/mo)

- PG cluster sharded, 100+ Redis, multi-region OT servers, GCS multi-region

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Single document service with PostgreSQL and one WebSocket process, in-memory OT, periodic snapshots. | ~$200 |
| **1,001 – 100,000 req/s** | WebSocket gateways, Sync Service with OT/CRDT, presence on Redis pub/sub, operation log, Kafka analytics/index, export workers. | ~$5K |
| **100,001 – 1,000,000 req/s** | Sharded documents by doc id, regional WebSocket gateways, presence clusters, operation log compaction, snapshot storage, indexing workers. | ~$55K |
| **1,000,000+ req/s** | Cell-based document routing, global presence with regional fan-out, CRDT fallback, offline merge, cold snapshot archive. | ~$300K |

### Optimize Further

- Send operations over persistent WebSockets and compact the operation log into snapshots.
- Keep presence state in ephemeral Redis with TTL.
- Debounce analytics and indexing events per document.

## Key Design Decisions
The choices that shape this architecture, and why each was made:

| Decision | Choice | Why |
| ---------- | -------- | ----- |
| Conflict Resolution | One specified OT or CRDT protocol | Correctness depends on algorithm invariants, operation identity/order, revision retention and reconnect behavior |
| Storage Format | JSON operations log | Enables version history and undo |
| Sync Protocol | WebSocket + heartbeat | Bidirectional real-time sync |
| Offline Support | Local op queue + merge | Survives disconnects; merging offline edits is best-effort and depends on retained history, not a no-loss guarantee |
| Cursor Presence | Redis pub/sub | Low-latency cursor sharing |

---

## Failure Modes & Recovery
What can go wrong in production, and how the system detects and recovers:

| Failure | Impact | Recovery |
| --------- | -------- | ---------- |
| OT Server crash | Sync stops | Save-only mode, queue locally |
| Database failure | State lost | Restore from op log replay |
| Redis failure | Presence lost | Rebuild from client heartbeats |
| Network partition / stale client | Edits cannot be transformed with missing history | Buffer locally; resync a snapshot plus revision, then transform/merge with the chosen protocol; do not claim convergence from OT alone |
| Op log overflow | Slow lookups | Archive old ops to cold storage |

---

## Cost Estimation (1M Users)
Rough monthly cost of running this design for one million users:

| Component | Monthly Cost |
| ----------- | ------------- |
| Compute (OT + Doc servers) | $8,000 |
| PostgreSQL cluster | $3,000 |
| Redis cluster (50GB) | $2,500 |
| GCS (10TB) + CDN | $285 |
| Monitoring | $1,500 |
| Total | ~$15,285 |

---

## Trade-off Analysis
The alternatives considered, and which one won and why:

| Trade-off | Option A | Option B | Winner | Why |
| ----------- | ---------- | ---------- | -------- | ----- |
| Conflict Resolution | OT | CRDT | OT | Proven for text editing |
| Storage Model | Snapshot | Op Log | Op Log | Version history + undo |
| Sync Protocol | WebSocket | SSE | WebSocket | Bidirectional, lower latency |
| Offline Strategy | Conflict-free | LWW | Conflict-free | Preserves concurrent inserts where the protocol is conflict-free; LWW silently discards one edit |

---

## Key Metrics to Monitor
The metrics that signal system health, with alert thresholds:

| Metric | Target | Alert Threshold |
| -------- | -------- | ----------------- |
| Sync Latency P99 | < 100ms | > 200ms |
| Document Open Time | < 500ms | > 2s |
| Conflict Resolution Rate | < 0.1% | > 1% |
| Offline Sync Success | > 99.9% | < 99% |

---

## Deep Dive Prompts

1. **How does OT handle 50 concurrent editors on the same line?**
2. **Explain OT vs CRDTs for collaborative editing.**
3. **How to implement offline editing with sync on reconnect?**
4. **Design version history and rollback system.**
5. **How to handle large documents without perf degradation?**
6. **Explain cursor presence system for showing other users cursors.**

---

## Key Techniques & Patterns
The recurring techniques and patterns this design applies, mapped to where they are used:

| Technique | Description | Used In |
| ----------- | ------------- | ---------- |
| Operational Transformation (OT) | A server-authoritative protocol transforms concurrent ops; convergence requires correct transforms and valid base revisions/history | Sync |
| CRDT for Offline | A sequence CRDT can merge concurrent edits when its protocol assumptions hold; the product must still define identity, ordering, deletion, metadata compaction and resync | Offline |
| WebSocket for Real-time Sync | One persistent socket per document carrying ops and presence together | Transport |
| Version History (Op Log) | Append-only op log plus periodic snapshots; restore is a new op, never a truncation of history | History |
| Cursor Presence | Ephemeral and lossy by design; presence is dropped first when the fan-out tier saturates | Presence |
| Conflict Resolution | OT needs a central transform authority; CRDT trades server simplicity for per-character metadata | Correctness |

## Common Interview Follow-ups

**Q: How does OT handle conflicting edits on the same position?**
A: The server accepts an operation against a base revision, transforms it against every intervening operation, then commits it at the next revision. Convergence follows only if the chosen transform functions satisfy the protocol's required properties and the necessary history is available; otherwise reject and resync rather than silently apply a stale edit.

**Q: How do you handle offline editing?**
A: Persist a local operation queue and the last acknowledged revision. On reconnect, request changes since that revision; if retained, transform/rebase pending operations, otherwise fetch a snapshot and use the protocol's recovery path. Deduplicate operation IDs and make acknowledgements resumable.

**Q: How do you prevent edit conflicts in formatting?**
A: Formatting operations are represented as spans with start/end positions. Concurrent overlapping spans are merged, and both formats are applied.

---

## Low-Level Design (LLD)

### 1. Operational Transformation Engine

```js
class OTEngine {
  constructor(docId) {
    this.docId = docId;
    this.version = 0;
    this.operations = [];
  }

  apply(operation) {
    let transformed = { ...operation };

    for (const prev of this.operations) {
      if (prev.version >= (transformed.baseVersion ?? 0)) {
        transformed = this.transform(transformed, prev);
      }
    }

    transformed.version = ++this.version;
    this.operations.push(transformed);
    return transformed;
  }

  transform(op1, op2) {
    if (op1.type === "insert" && op2.type === "insert") {
      if (op1.position <= op2.position) return { ...op1 };
      return { ...op1, position: op1.position + op2.content.length };
    }

    if (op1.type === "delete" && op2.type === "insert") {
      if (op1.position < op2.position) return { ...op1 };
      return { ...op1, position: op1.position + op2.content.length };
    }

    return { ...op1 };
  }
}
```

### 2. Document Sync Manager

```js
class SyncManager {
  constructor(ws, docId, userId) {
    this.ws = ws;
    this.docId = docId;
    this.userId = userId;
    this.pendingOps = [];
    this.version = 0;
    this.doc = [];
  }

  sendOperation(op) {
    const operation = {
      ...op,
      baseVersion: this.version,
      userId: this.userId,
    };

    this.pendingOps.push(operation);
    this.ws.send(JSON.stringify({ type: "op", operation }));
  }

  receiveOperation(op) {
    let transformed = { ...op };

    for (const pending of this.pendingOps) {
      transformed = this.transform(transformed, pending);
    }

    this.version = Math.max(this.version, transformed.version ?? this.version + 1);
    this.applyToDocument(transformed);
    this.pendingOps = this.pendingOps.filter((pending) => pending.id !== transformed.id);
  }

  transform(op1, op2) {
    if (op1.type === "insert" && op2.type === "insert") {
      if (op1.position <= op2.position) return { ...op1 };
      return { ...op1, position: op1.position + op2.content.length };
    }

    if (op1.type === "delete" && op2.type === "insert") {
      if (op1.position < op2.position) return { ...op1 };
      return { ...op1, position: op1.position + op2.content.length };
    }

    return { ...op1 };
  }

  applyToDocument(op) {
    if (op.type === "insert") {
      this.doc.splice(op.position, 0, ...op.content.split(""));
    } else if (op.type === "delete") {
      this.doc.splice(op.position, op.length);
    }
  }
}

const ws = {
  send(payload) {
    console.log("Sent:", payload);
  },
};

const sync = new SyncManager(ws, "doc-42", "user-7");
sync.sendOperation({ id: "op-1", type: "insert", position: 0, content: "Hello" });
console.log("Document sync ready");
```

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — google docs lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [google calendar](system-design-google-calendar.md) · [All guides](README.md) · [google maps](system-design-google-maps.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
