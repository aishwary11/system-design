<a id="top"></a>

<div align="center">

<sub>INFRASTRUCTURE</sub>

# System Design: Email Service (Gmail-style)

<sub>16 SECTIONS · 6 MIN READ · 1 DIAGRAM · 3 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — A hosted email service: receive and send mail over SMTP, store mailboxes and threads, search every message in milliseconds, filter spam, send attachments, retry failed deliveries, and keep every device in sync.

## Start here (plain English)

**What it does.** Receives mail from the internet, puts it in the right person's mailbox, lets them read and search it, and sends their outgoing mail to other mail servers.

**Think of it like.** A post office plus a filing cabinet. The post office checks each parcel, sorts it, and retries delivery when the other office is closed. The filing cabinet stores each letter in the right folder and keeps an index so you can find it later.

**Why it's hard.** Mail is at-least-once by nature: senders retry, duplicates arrive, and delivery can fail hours later. Storage is large (bodies and attachments), search must be fast over years of mail, and spam must be filtered before it reaches the inbox.

**The core idea.** Accept mail through one gateway, check authentication and spam, then write metadata to PostgreSQL and bodies to an object store in one idempotent flow. Publish events through an outbox to Kafka. Delivery and search consume those events asynchronously; Elasticsearch serves search.

**Watch out for.** SMTP retries can duplicate a message. Deduplicate on the recipient plus the `Message-ID` header, and make every write idempotent. Never store large attachments in PostgreSQL rows.

**Before this doc.** [Idempotency](system-design-concepts.md#10-idempotency) · [Outbox](GLOSSARY.md#outbox)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [Notification system](system-design-notification-system.md) · [Messaging app](system-design-messaging-app.md)

**Terms.** [idempotency](GLOSSARY.md#idempotency) · [outbox](GLOSSARY.md#outbox) · [shard](GLOSSARY.md#shard) · [cache-aside](GLOSSARY.md#cache-aside)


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
15. [Low-Level Design (LLD)](#low-level-design-lld)
16. [Do's & Don'ts](#dos--donts)

</details>

---


## Overview

A hosted email service like Gmail: SMTP servers receive mail from other domains, store each message in the recipient's mailbox, group replies into threads, index the text for search, and let clients send, read, label and search mail. The hard parts are correctness (no lost mail, no duplicate inbox rows), scale (billions of stored messages and large attachments), abuse (spam, phishing, spoofing) and asynchronous delivery with retries and bounces.

### Key Numbers

> Planning assumptions for the exercise, not measured production figures.

| Metric | Value |
| :--- | :--- |
| **registered users** | 50M |
| **messages received per day** | 200M |
| **messages sent per day** | 50M |
| **stored messages** | 1B+ |
| **attachments share** | ~30% of messages, up to 25MB each |
| **inbox write latency target** | < 500ms p99 after SMTP accept |
| **search latency target** | < 300ms p99 |

---

## Requirements

### Functional Requirements

- Receive mail over SMTP on port 25 (MX records point to the service), accept client submission on port 587/465, and send mail over SMTP
- Send mail from web, mobile and API clients (with authentication)
- Mailboxes, folders, labels, threads/conversations, read/unread state
- Search by sender, recipient, subject, body text, date, labels and attachments
- Attachments: store, scan and download with signed URLs
- Spam and phishing filtering; sender authentication checks (SPF, DKIM, DMARC)
- Delivery retries with backoff; bounce and complaint handling
- Multi-device sync (IMAP / HTTPS sync API); filters and rules

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Durability** | No accepted message is lost; replicated storage |
| **Availability** | 99.99% read; 99.9% send/receive path |
| **Consistency** | Strong per mailbox: message appears once, thread order is stable |
| **Latency** | Inbox write < 500ms p99; search < 300ms p99 |
| **Scale** | 50M users, 250M messages/day, 1B+ stored messages |
| **Security** | TLS in transit, encryption at rest, signed attachment URLs, spam/abuse controls |
| **Deliverability** | Retry with backoff; never silently drop a queued message |

---

## High-Level Architecture

### Architecture Diagram

![Email Service — System Architecture](diagrams/system-design/email-service.svg)

**Interactive:** [Open diagram](diagrams/system-design/email-service.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. **Mail Clients** connect to the **Mail Gateway** over SMTP, HTTPS or IMAP; the gateway terminates TLS, authenticates the user or sending domain, and applies rate limits
2. Inbound mail goes to **Spam & Auth**, which checks SPF, DKIM and DMARC and looks up sender reputation counters in **Redis**; obvious spam is rejected or quarantined
3. Accepted mail goes to **Mailbox Service**, which resolves recipients, deduplicates by recipient + `Message-ID`, and writes the message metadata, thread, labels and an outbox row in one **PostgreSQL** transaction
4. **Mailbox Service** stores the body and attachments in the **Object Store** (content-addressed by hash) and asks **Search Service** to index the message; **Search Service** writes the document to **Elasticsearch**
5. **PostgreSQL** outbox rows are relayed to **Kafka** (`mail.received`, `mail.sent`, `delivery.outbound`)
6. **Delivery Agent** consumes outbound events, reads the body and attachments from the **Object Store**, signs the message with DKIM, and delivers it to the recipient's MX server over SMTP
7. Failed deliveries stay queued in **Kafka** and are retried with exponential backoff; permanent failures produce a bounce message that re-enters through the **Mail Gateway**
8. Clients read mailboxes through **Mailbox Service** and search through **Search Service**; clients sync across devices with an incremental cursor or IMAP

---

## Microservices

| Service | Responsibility | Tech Stack | Database |
| :--- | :--- | :--- | :--- |
| Mail Gateway | TLS, SMTP (25 inbound, 587/465 submission), HTTPS and IMAP (993) ingress, auth, rate limits | Go / Envoy | Redis (rate) |
| Spam & Auth Service | SPF/DKIM/DMARC checks, reputation, spam score | Go + rules/ML | Redis |
| Mailbox Service | Mailboxes, threads, labels, message write path, outbox | Go | PostgreSQL + Object Store |
| Search Service | Index messages and serve search queries | Java / Go | Elasticsearch |
| Delivery Agent | Outbound SMTP delivery, DKIM signing, retries, bounces | Go | Kafka + Object Store |

---

## Database Design

### PostgreSQL (Metadata and Mailboxes)

```sql
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE mailboxes (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,                        -- inbox, sent, archive, custom label
  system BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (user_id, name)
);

CREATE TABLE messages (
  id BIGSERIAL PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES users(id),   -- shard key candidate
  message_id TEXT NOT NULL,                        -- RFC 5322 Message-ID header
  thread_id BIGINT NOT NULL,
  mailbox_id BIGINT NOT NULL REFERENCES mailboxes(id),
  from_addr TEXT NOT NULL,
  to_addrs JSONB NOT NULL,
  subject TEXT NOT NULL,
  snippet TEXT NOT NULL,
  body_key TEXT NOT NULL,                          -- object store key for MIME body
  size_bytes BIGINT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  UNIQUE (owner_id, message_id)                    -- dedupe SMTP retries per mailbox
);
CREATE INDEX idx_messages_thread ON messages (owner_id, thread_id, received_at DESC);
CREATE INDEX idx_messages_mailbox ON messages (owner_id, mailbox_id, received_at DESC)
  WHERE deleted_at IS NULL;

CREATE TABLE threads (
  id BIGSERIAL PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES users(id),
  subject_norm TEXT NOT NULL,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  message_count INT NOT NULL DEFAULT 1
);

CREATE TABLE attachments (
  id BIGSERIAL PRIMARY KEY,
  message_pk BIGINT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  sha256 CHAR(64) NOT NULL,
  object_key TEXT NOT NULL
);

CREATE TABLE outbox (
  id BIGSERIAL PRIMARY KEY,
  aggregate_type TEXT NOT NULL,
  aggregate_id BIGINT NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ
);
CREATE INDEX idx_outbox_unpublished ON outbox (id) WHERE published_at IS NULL;
```

### Object Store (Bodies and Attachments)

```
mail/bodies/<sha256>.eml
mail/attachments/<sha256>
```

Objects are content-addressed by SHA-256, so forwarding or retrying the same attachment does not store it twice. Clients download attachments through short-lived signed URLs.

### Elasticsearch (Search Index)

```json
{
  "mappings": {
    "properties": {
      "owner_id":   { "type": "keyword" },
      "thread_id":  { "type": "keyword" },
      "from_addr":  { "type": "keyword" },
      "to_addrs":   { "type": "keyword" },
      "subject":    { "type": "text" },
      "body_text":  { "type": "text" },
      "labels":     { "type": "keyword" },
      "received_at":{ "type": "date" }
    }
  }
}
```

### Redis (Rate Limits and Reputation)

```
INCR email:ratelimit:user:42:min      # with EX 60
ZADD spam:reputation:ip:203.0.113.7 <ts> <event>
SET  mail:session:<token> <user> EX 86400
```

---

## Scaling Tiers

### 1K - 10K Users

- 2 gateway instances, 1 PostgreSQL primary, 1 Redis, 1 object store
- One Delivery Agent worker and one Search Service instance
- Estimated cost: ~$400/month

### 10K - 1M Users

- 6-10 gateway instances behind a load balancer
- PostgreSQL primary + 2 read replicas, partitioned by `owner_id`
- Redis for rate limits and reputation; S3 for bodies and attachments
- Kafka (3 brokers) with outbox relay workers; Elasticsearch (3 nodes)
- Delivery Agent fleet with per-domain retry queues
- Estimated cost: ~$8,000/month

### 1M - 10M+ Users

- 50+ gateway instances across regions; multiple MX hosts with anycast and failover
- PostgreSQL sharded by `owner_id` hash; read replicas per shard
- Object Store with cross-region replication and signed download URLs
- Elasticsearch clusters per region, index lifecycle by age
- Kafka partitioned by mailbox/user id to preserve per-user order
- Separate Delivery Agent pools by destination domain; reputation-based throttling
- Estimated cost: ~$85,000/month

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Single mail gateway, PostgreSQL mailbox, one delivery worker, inline spam/auth checks, S3 for attachments. | ~$400 |
| **1,001 – 100,000 req/s** | Multiple gateway/MX instances, PostgreSQL primary and replicas partitioned by owner, Redis rate limits, Kafka outbox, Elasticsearch, delivery agent fleet by domain. | ~$8K |
| **100,001 – 1,000,000 req/s** | Sharded mailbox clusters by owner hash, regional MX hosts, object-store bodies, per-domain reputation queues, regional Elasticsearch. | ~$85K |
| **1,000,000+ req/s** | Multi-region mailbox cells, dedicated delivery IP pools by reputation, edge spam filtering, event-sourced mailbox changes, cold storage tiering. | ~$400K |

### Optimize Further

- Store message bodies once in object storage and keep only metadata in PostgreSQL.
- Deduplicate inbound attachments by content hash before writing.
- Index search asynchronously from Kafka instead of in the SMTP path.

## Key Techniques & Patterns

| Technique | Description | Used In |
| :--- | :--- | :--- |
| Transactional outbox | Message row and event row commit in one PostgreSQL transaction; relay publishes after commit | Mailbox Service -> Kafka |
| Idempotent ingest | Unique `(owner_id, message_id)` makes SMTP retries a no-op | Mailbox Service |
| Content-addressed blob store | Object key = SHA-256 of body/attachment | Object Store |
| SPF / DKIM / DMARC | Verify sender domain, sign outbound mail, enforce domain policy | Spam & Auth, Delivery Agent |
| Inverted index | Full-text search over subject and body | Search Service + Elasticsearch |
| Exponential backoff with jitter | Retry temporary SMTP errors (4xx) without retry storms | Delivery Agent |
| Thread grouping | `Message-ID`, `In-Reply-To`, `References` headers connect replies | Mailbox Service |
| Cache-aside | Hot mailbox headers and unread counts cached in Redis with short TTL | Mailbox Service |
| Rate limiting | Per-user and per-IP token buckets protect gateway and SMTP | Mail Gateway |
| Signed URLs | Short-lived links to attachments without exposing object store | Object Store |

---

## Key Design Decisions

| Decision | Choice | Why |
| :--- | :--- | :--- |
| Message body storage | Object Store, not PostgreSQL | Large blobs are cheaper and scale independently; DB stores metadata |
| Search | Elasticsearch fed by Mailbox Service | Full-text search and ranking at scale; PostgreSQL stays the source of truth |
| Duplicate handling | Unique `(owner_id, message_id)` | SMTP senders retry; a duplicate delivery must not create a second inbox row |
| Delivery execution | Async worker via Kafka with retries | SMTP endpoints are slow and unreliable; acceptance must not block on them |
| Outbound event reliability | Transactional outbox | A rollback must not announce a message, and a commit must not lose an event |
| Sharding | By `owner_id` (user) | Almost every operation (inbox list, search, thread) is scoped to one user |
| Indexing | Synchronous call from Mailbox Service with retries | Keeps search fresh; PostgreSQL can rebuild the index if a write is lost |
| Spam checks | Before mailbox accept | Reject or quarantine before spending storage and inbox writes |

---

## Failure Modes & Recovery

| Failure | Impact | Recovery |
| :--- | :--- | :--- |
| SMTP sender retries after timeout | Duplicate delivery attempt | Unique `(owner_id, message_id)` returns the existing row |
| Recipient MX server offline (4xx) | Delivery delayed | Retry with exponential backoff and jitter; queue persists in Kafka |
| Recipient rejects permanently (5xx) | Delivery fails | Stop retrying; generate a bounce to the sender; record the reason |
| Kafka down or relay lag | Delivery and events delayed | Outbox rows wait in PostgreSQL; alert on lag; relay catches up |
| Elasticsearch unavailable | Search fails, inbox still works | Buffer index updates in outbox/Kafka; replay to rebuild the index |
| Search index stale after crash | Old messages in search results | Reindex from PostgreSQL; track index lag and last indexed message id |
| Object Store slow or down | Attachments fail to load or save | Retry with idempotent key; store body key only after upload succeeds |
| PostgreSQL primary failover | Brief write errors | HA failover; gateway retries; idempotency prevents duplicates |
| Spam filter false positive | Legitimate mail delayed | Quarantine folder and user release; never silently drop |
| Spam filter outage | Abuse risk | Fail closed for known-bad reputation, quarantine unknown mail for review |
| Compromised account sends spam | Reputation damage, blocklisting | Rate limits, anomaly detection, temporary send suspension |
| Attachment malware | User machine infected | Virus scan before delivery; block or quarantine risky types |

---

## Cost Estimation (1M Users)

Rough monthly cost for this design at one million users:

| Component | Specification | Monthly Cost |
| :--- | :--- | :--- |
| Gateways and services | 10x c6i.xlarge | $1,300 |
| PostgreSQL | db.r6g.2xlarge + 2 replicas | $3,000 |
| Object Store | 30TB storage + requests | $800 |
| Elasticsearch | 3x r6g.large | $1,200 |
| Kafka | 3x kafka.m5.large | $1,200 |
| Redis | cache.r6g.large x 2 | $600 |
| Delivery Agents | 6x c6i.large | $400 |
| Monitoring and logs | Prometheus/Grafana/Loki | $400 |
| Egress and DNS/MX | traffic and DNS | $500 |
| **Total** | | **~$9,400/month** |

---

## Trade-off Analysis

| Approach A | Approach B | Winner | Reason |
| :--- | :--- | :--- | :--- |
| Store bodies in PostgreSQL | Object Store for bodies and attachments | Object Store | Large blobs, cheap storage, independent scaling |
| Index synchronously after commit | Index asynchronously via Kafka | Async replay + sync fallback | Search must not block mail acceptance; index is rebuildable |
| Reject all mail from bad reputation | Quarantine and score spam | Score + quarantine | False positives are costly; users can release mail |
| Store one row per message | Store one row per recipient per message | Per-recipient message | Per-user read state, labels and sharding stay simple |
| Push over polling | Incremental sync cursor / IMAP IDLE | Sync cursor | Fast updates without holding millions of sockets |
| One global delivery queue | Queue keyed by destination domain | Per-domain queue | One slow domain cannot starve all other mail |
| Deduplicate by subject | Deduplicate by `Message-ID` + recipient | `Message-ID` | Subjects repeat; Message-ID identifies the mail |

---

## Key Metrics to Monitor

| Metric | Target | Alert Threshold |
| :--- | :--- | :--- |
| Inbox write p99 | < 500ms | > 1.5s |
| Search p99 | < 300ms | > 1s |
| SMTP accept error rate | < 0.1% | > 1% |
| Delivery success rate (24h) | > 99% | < 97% |
| Delivery queue depth | < 10K | > 100K |
| Retry storm indicator (retries/min) | stable | sharp spike |
| Outbox relay lag | < 10s | > 2 min |
| Search index lag | < 30s | > 5 min |
| Spam false positive rate | < 0.1% | > 0.5% |
| Attachment download errors | < 0.1% | > 1% |
| PostgreSQL replication lag | < 1s | > 10s |
| Bounce rate | < 2% | > 5% |

---

## Deep Dive Prompts

- How do you receive mail for 50M addresses on one domain without one SMTP bottleneck?
- How do you make search results fresh within seconds without slowing inbox writes?
- How do you stop a compromised account from sending millions of spam messages?
- How do you handle a single recipient domain that is slow or down for hours?
- How do you support a 25MB attachment while keeping message writes fast?
- How would you rebuild the search index from scratch with zero downtime?

---

## Common Interview Follow-ups

**Q: Why not store email bodies in PostgreSQL?**
A: Bodies and attachments are large and numerous. The object store scales cheaply and keeps the database small. PostgreSQL stores metadata, labels and pointers to objects.

**Q: How do you prevent duplicate messages from SMTP retries?**
A: Store a unique constraint on `(owner_id, message_id)`. The `Message-ID` header identifies the message; a retry hits the constraint and returns the existing message instead of inserting again.

**Q: What is the role of SPF, DKIM and DMARC?**
A: SPF lists which servers may send mail for a domain. DKIM adds a cryptographic signature that verifies the message was authorized and not modified. DMARC tells receivers how to handle mail that fails SPF/DKIM and reports back to the domain owner.

**Q: How do you guarantee an outbound message is sent even if a worker crashes?**
A: The send request and an outbox row commit together in PostgreSQL. A relay publishes the event to Kafka after commit. Delivery Agent consumers are idempotent and retry temporary failures; the queue keeps the message until delivered or permanently rejected.

**Q: How do you shard mailboxes?**
A: Shard by `owner_id` hash. Inbox listing, search and thread views are all scoped to one user, so most queries stay on one shard. Attachments live in shared object storage, and Elasticsearch is sharded separately.

---

## Low-Level Design (LLD)

### 1. Thread Grouping and Deduplication

```js
class MailStore {
  constructor() {
    this.byId = new Map();       // messageId -> message
    this.byOwnerId = new Map();  // ownerId|messageId -> message
    this.nextThreadId = 1;
  }

  ingest(ownerId, msg) {
    const key = `${ownerId}|${msg.messageId}`;
    if (this.byOwnerId.has(key)) return { status: 'duplicate', message: this.byOwnerId.get(key) };
    let threadId = null;
    const refs = [msg.inReplyTo, ...(msg.references || [])].filter(Boolean);
    for (const ref of refs) {
      const parent = this.byId.get(ref);
      if (parent) { threadId = parent.threadId; break; }
    }
    const message = { ...msg, ownerId, threadId: threadId ?? this.nextThreadId++ };
    this.byOwnerId.set(key, message);
    this.byId.set(msg.messageId, message);
    return { status: 'stored', message };
  }
}

const store = new MailStore();
const a = store.ingest('u1', { messageId: '<m1@example.com>', subject: 'Trip' });
const b = store.ingest('u1', { messageId: '<m2@example.com>', subject: 'Re: Trip', inReplyTo: '<m1@example.com>' });
const dup = store.ingest('u1', { messageId: '<m1@example.com>', subject: 'Trip' });
console.log(a.message.threadId, b.message.threadId, dup.status); // 1 1 duplicate
```

### 2. Delivery Retry Schedule (exponential backoff + jitter)

```js
function retryDelayMs(attempt, baseMs = 1000, capMs = 15 * 60 * 1000) {
  const ceiling = Math.min(capMs, baseMs * 2 ** attempt);
  return Math.floor(Math.random() * ceiling);
}

const schedule = [];
let t = 0;
for (let attempt = 0; attempt < 5; attempt++) {
  const delay = retryDelayMs(attempt);
  schedule.push({ attempt, minMs: 0, maxMs: Math.min(15 * 60 * 1000, 1000 * 2 ** attempt), sampleMs: delay });
}
console.log(schedule.map((s) => `#${s.attempt}: <=${s.maxMs}ms (sampled ${s.sampleMs}ms)`));
// Retry only 4xx/timeouts; 5xx after max attempts -> bounce to sender.
```

### 3. Mailbox Sharding and Sync Cursor

```js
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function shardForUser(ownerId, shardCount) {
  return fnv1a(String(ownerId)) % shardCount;
}

function nextCursor(ownerId, lastSeq) {
  return Buffer.from(JSON.stringify({ ownerId, seq: lastSeq })).toString('base64url');
}

console.log(shardForUser('u1', 8), shardForUser('u1', 8)); // same user -> same shard
console.log(nextCursor('u1', 42));
```

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Deduplicate incoming mail by recipient + `Message-ID` | Assume SMTP sends each message exactly once |
| Keep bodies and attachments in an object store | Store large blobs in PostgreSQL rows |
| Check SPF, DKIM and DMARC before placing mail in the inbox | Trust the `From` header by itself |
| Publish events through an outbox after the transaction commits | Publish to Kafka before the database commit |
| Retry temporary SMTP errors with backoff and jitter | Retry permanent 5xx errors forever |
| Quarantine suspicious mail instead of silently dropping it | Delete borderline mail with no user-visible record |
| Rebuild the search index from PostgreSQL when needed | Treat Elasticsearch as the source of truth |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [ecommerce](system-design-ecommerce.md) · [All guides](README.md) · [file storage](system-design-file-storage.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
