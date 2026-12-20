<a id="top"></a>

<div align="center">

<sub>INFRASTRUCTURE</sub>

# System Design: Pastebin (Text Sharing Service)

<sub>16 SECTIONS · 5 MIN READ · 1 DIAGRAM · 1 EXAMPLE</sub>

</div>

> [!TIP]
> **THE PROBLEM** — Text sharing service allowing users to paste code/text snippets and share via unique URLs.

## Start here (plain English)

**What it does.** Stores text snippets and serves them at short URLs, with expiry and optional privacy.

**Think of it like.** A public locker room: you put a note in a locker, get the number, and anyone with the number can read it.

**Why it's hard.** Writes are large and read-heavy, content may be huge, and expired pastes must disappear reliably.

**The core idea.** Put the blob in object storage, keep metadata in a database, cache hot reads, and expire with a TTL plus a sweeper.

**Watch out for.** A 10 MB paste in a database row bloats backups and ruins cache efficiency. Use object storage for the blob.

**Before this doc.** [Object storage](GLOSSARY.md#object-storage) · [Caching strategies](system-design-concepts.md#16-caching-strategies)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [URL shortener](system-design-url-shortener.md) · [File storage](system-design-file-storage.md)

**Terms.** [object storage](GLOSSARY.md#object-storage) · [cache-aside](GLOSSARY.md#cache-aside) · [TTL](GLOSSARY.md#ttl) · [idempotency](GLOSSARY.md#idempotency)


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

Text sharing service allowing users to paste code/text snippets and share via unique URLs.

Handles 500M+ monthly views, 10M+ pastes/day, write-heavy workload.

### Key Numbers

| Metric | Value |
| :--- | :--- |
| **pastes/day, 500M+ page views/month** | 10M+ |
| **Write** | Read ratio = 1:10 |
| **Average paste size** | 10KB, max 10MB |

---

## Requirements

### Functional Requirements

- Create paste with title, content, expiry, visibility
- Retrieve paste by short URL
- Set expiration (10 min to forever)
- Public or private (unlisted) pastes
- Syntax highlighting for code
- Raw view and download

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | < 100ms for paste retrieval |
| **Availability** | 99.99% |
| **Durability** | Never lose a paste |
| **Scale** | 10M pastes/day, 100M reads/day |

---

## High-Level Architecture

### Architecture Diagram

![Pastebin — System Architecture](diagrams/system-design/pastebin.svg)

**Interactive:** [Open diagram](diagrams/system-design/pastebin.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. User creates paste through the API Gateway - Paste Service generates unique short URL
2. URL from pre-generated Base62 pool (Distributed ID Generator)
3. Paste content stored in S3, metadata in PostgreSQL + Redis
4. User visits short URL - URL Service redirects (301/302)
5. Cache hit: sub-ms redirect, miss: PostgreSQL fallback
6. Expiration Worker deletes pastes past their TTL
7. Analytics: views, referrers, language distribution

## Microservices
How the system is decomposed into independently deployed services:

| Service | Tech Stack | Database | Pattern |
| --------- | ------------ | ---------- | ---------- |
| Paste Service | Node.js + Express | DynamoDB | CRUD |
| URL Service | Go | Redis Counter | Base62 |
| Storage Service | Node.js | S3 + DynamoDB | Content Store |
| Expiration Service | Go | Redis TTL | Scheduled Cleanup |
| Analytics Service | Python | ClickStream | Event Tracking |

---

## Database Design

### DynamoDB

```
Table: pastes
  PK: paste_id (String) - 7-char Base62
  SK: user_id (String)
  Attributes: title, content_url (S3 key), language,
              visibility, created_at, expires_at

Table: users
  PK: user_id (String)
  Attributes: email, name, api_key, created_at
```

### Redis

```bash
paste:{paste_id}     -> Hash (cached paste metadata)
counter:{date}       -> Atomic counter for ID generation
rate_limit:{user_id} -> Hash (sliding window)
```

---

## Scaling Tiers
How the architecture grows from MVP to global scale:

| Tier | Users | Infrastructure | Monthly Cost |
| ------ | ------- | --------------- | ------------- |
| 1K-10K | 10K | 2 Node.js + DynamoDB + S3 | $200 |
| 10K-1M | 1M | 6 app + DynamoDB + S3 + Redis + CDN | $5,000 |
| 1M-10M+ | 10M+ | 20+ app + DynamoDB On-Demand + S3 + ES | $50,000 |

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Single app with PostgreSQL and local/S3 blob storage, Base62 ID counter, simple TTL cleanup job. | ~$80 |
| **1,001 – 100,000 req/s** | Split paste, URL, storage and expiration services. S3 content, PostgreSQL metadata, Redis cache, Kafka clicks, cleanup workers. | ~$2.5K |
| **100,001 – 1,000,000 req/s** | Sharded metadata by paste id, CDN cache for popular pastes, object lifecycle expiration, rate limiting, analytics. | ~$25K |
| **1,000,000+ req/s** | Multi-region object storage, edge paste serving, signed URLs, abuse detection, cold archive tier. | ~$150K |

### Optimize Further

- Store raw pastes in object storage and keep only metadata in the database.
- Serve hot pastes from the CDN.
- Delete expired pastes with object lifecycle rules instead of a scan.

## Key Techniques & Patterns

- **Base62 Encoding**: 7-char short URLs (62^7 = 3.5 trillion unique URLs)
- **CDN Caching**: CloudFront caches public pastes at edge
- **Redis Caching**: Hot pastes cached, LRU eviction
- **SOLID Principles**: Single responsibility per microservice
- **Consistent Hashing**: Distribute paste storage across nodes
- **DynamoDB Auto-scaling**: On-demand capacity for write spikes
- **S3 Lifecycle**: Move old pastes to IA/Glacier for cost savings
- **Read-Heavy Optimization**: CDN + Redis cache for 99% read hits
- **Object storage + lifecycle (S3-style)**: paste bodies live in object storage under a TTL rule; the database holds only metadata and ownership
- **Content-hash dedupe**: identical pastes share one blob while keeping distinct public ids

---

## Key Design Decisions

1. **Base62 Short URLs**: 7 chars = 3.5T unique URLs, collision-resistant
2. **DynamoDB over RDS**: Serverless, auto-scaling, no DB management
3. **S3 for Content**: Cheap, durable, unlimited scale for paste text
4. **CDN for Reads**: 99% read traffic served from edge, <50ms
5. **Expiry is enforced by the source of truth, not by the cache**: `expires_at` lives in the metadata store and is checked on read, with an object-store lifecycle rule and a cleanup worker deleting the body. A Redis TTL is only a fast-path hint — Redis can evict the key early, and a key that vanishes must never resurrect a paste that should be gone

---

## Failure Modes & Recovery
What can go wrong in production, and how the system detects and recovers:

| Failure | Impact | Mitigation |
| --------- | -------- | ----------- |
| DynamoDB Throttling | Paste creation fails | On-demand + backoff |
| S3 Outage | Pastes unreadable | Multi-region replication |
| Redis Cache Miss | Slower reads | DynamoDB fallback |
| CDN Down | Higher latency | Origin servers handle traffic |
| URL Collision | Duplicate URL | Atomic counter + retry |

---

## Cost Estimation (1M Users)
Rough monthly cost of running this design for one million users:

| Component | Configuration | Monthly Cost |
| ----------- | -------------- | ------------- |
| App Servers (6x) | t3.medium | $300 |
| DynamoDB | On-Demand | $1,500 |
| S3 (1TB stored) | Standard | $23 |
| Redis (2 nodes) | t3.medium | $150 |
| CloudFront | 100GB transfer | $85 |
| Lambda (Expiration) | 10M invocations | $20 |
| **Total** | | **~$2,078** |

---

## Trade-off Analysis
The alternatives considered, and which one won and why:

| Decision | Option A | Option B | Choice | Why |
| ---------- | ---------- | ---------- | -------- | ----- |
| URL Scheme | Hash (MD5) | Counter (Base62) | Base62 | No collisions, sequential |
| Storage | PostgreSQL | DynamoDB + S3 | DynamoDB + S3 | Serverless, auto-scale |
| Expiry | DB Cleanup Job | Redis TTL | Redis TTL | Native, no polling |
| Read Cache | App-level cache | CDN | CDN | Edge caching, <50ms |
| Content | DB BLOB | S3 | S3 | Unlimited scale, cheap |

---

## Key Metrics to Monitor

1. Paste creation latency (P99 < 500ms)
2. Paste retrieval latency (P99 < 100ms)
3. Cache hit rate (Redis + CDN)
4. S3 read/write latency
5. DynamoDB read/write capacity utilization
6. URL collision rate (should be 0)
7. Expired paste cleanup latency
8. CDN cache hit ratio
9. Error rate (4xx + 5xx)
10. Pastes created per second

---

## Deep Dive Prompts

1. How would you design a URL shortener that handles 1B URLs with zero collisions?
2. How would you implement syntax highlighting for 50+ languages at scale?
3. How would you handle paste expiration across distributed systems?
4. How would you design paste versioning (edit history)?
5. How would you implement real-time collaboration on a paste?

---

## Common Interview Follow-ups

1. How would you handle a viral paste that gets 1M views in an hour?
2. How would you detect and prevent malicious content in pastes?
3. How would you implement paste analytics (views, unique visitors)?
4. How would you handle rate limiting for API users vs web users?
5. How would you implement paste sharing with access control?

---

## Low-Level Design (LLD) - Algorithms & Data Structures

### Base62 URL Generator

```js
class URLGenerator {
  constructor() {
    this.charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    this.base = this.charset.length;
    this.counter = 0;
  }

  encode(num) {
    if (num === 0) return this.charset[0];
    let result = "";
    while (num > 0) {
      result = this.charset[num % this.base] + result;
      num = Math.floor(num / this.base);
    }
    return result.padStart(7, "a");
  }

  decode(shortUrl) {
    let result = 0;
    for (const char of shortUrl) {
      result = result * this.base + this.charset.indexOf(char);
    }
    return result;
  }

  generate() {
    return this.encode(this.counter++);
  }
}

const url = new URLGenerator(); console.log("URL generator:", url.generate());
```

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — pastebin lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [parking system](system-design-parking-system.md) · [All guides](README.md) · [payment system](system-design-payment-system.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
