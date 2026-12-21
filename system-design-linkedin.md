<a id="top"></a>

<div align="center">

<sub>SOCIAL & MESSAGING</sub>

# System Design: LinkedIn (Professional Networking Platform)

<sub>16 SECTIONS · 5 MIN READ · 1 DIAGRAM · 1 EXAMPLE</sub>

</div>

> [!TIP]
> **THE PROBLEM** — A professional network with job matching, feed, messaging, learning, and recruiter tools.

## Start here (plain English)

**What it does.** A professional network with a feed, connections, jobs, messaging, and recruiter search.

**Think of it like.** A convention center where everyone wears a name badge: the value is in who is connected to whom, and the graph is the product.

**Why it's hard.** The social graph is huge and multi-hop, the feed must be fresh, and job matching is a different access pattern from the feed.

**The core idea.** Separate the graph store from the feed and search indexes; use fan-out with ranking for the feed and a graph traversal for recommendations.

**Watch out for.** One database for the graph and the feed does not work: graph traversals and timeline reads have incompatible shapes.

**Before this doc.** [Fan-out & push vs pull](system-design-concepts.md#42-fan-out--push-vs-pull) · [Indexing fundamentals](system-design-concepts.md#50-indexing-fundamentals--selection-strategy)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [Instagram](system-design-instagram.md) · [Twitter / X](system-design-twitter.md)

**Terms.** [fan-out](GLOSSARY.md#fan-out) · [secondary index](GLOSSARY.md#secondary-index) · [cache-aside](GLOSSARY.md#cache-aside) · [cqrs](GLOSSARY.md#cqrs)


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

Professional networking platform with job matching, feed, messaging, learning, and recruiter tools. The workload figures below are illustrative design assumptions, not current LinkedIn production metrics.

### Key Numbers

| Metric | Value |
| :--- | :--- |
| **Feed latency target** | p99 < 200ms |
| **Feed event volume** | 10M/day (illustrative assumption) |
| **Member, company, and job-posting counts** | Not specified; verify from current public reporting |

---

## Requirements

### Functional Requirements

- Professional profile with experience, skills, education
- Connection requests and professional graph
- Personalized news feed with posts and articles
- Job search, Easy Apply, and alerts
- InMail messaging and chat
- Learning courses and certifications

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | Feed < 200ms, Search < 100ms |
| **Throughput** | Size from measured peak request rates; do not infer it from account count |
| **Availability** | 99.99% |
| **Scale** | Large social graph; size storage and fan-out from measured workload |

---

## High-Level Architecture

### Architecture Diagram

![LinkedIn — System Architecture](diagrams/system-design/linkedin.svg)

**Interactive:** [Open diagram](diagrams/system-design/linkedin.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. User posts update through the API Gateway - Feed Service fans out to connections feeds
2. Connection suggestions: LIquid graph traversal (2nd-degree)
3. Job matching: ML model matches profile to job postings
4. Feed ranking: ML sorts by relevance, recency, engagement
5. InMail: messaging via WebSocket (read receipts, typing)
6. Kafka events: post, like, connection - Analytics
7. Notifications: job alerts, connection requests, endorsements

## Microservices
How the system is decomposed into independently deployed services:

| Service | Tech Stack | Database | Pattern |
| --------- | ------------ | ---------- | ---------- |
| Feed Service | Node.js | Redis + Cassandra | Fan-out on Read |
| Connection Service | Go | LIquid | Graph Traversal |
| Job Service | Java Spring Boot | PostgreSQL + ES | Saga + CQRS |
| Messaging Service | Elixir/Phoenix | Cassandra | WebSocket |
| Search Service | Go | Elasticsearch | BM25 + ML |
| Learning Service | Node.js | PostgreSQL | Event Sourcing |
| Notification Service | Go | Redis Queue | Fan-out |
| Profile Service | Java | PostgreSQL + Redis | CQRS |

---

## Database Design

### PostgreSQL (Relational)

```sql
CREATE TABLE profiles (
    profile_id    BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL,
    headline      VARCHAR(200),
    summary       TEXT,
    location      VARCHAR(100),
    industry      VARCHAR(100),
    profile_pic   VARCHAR(500),
    created_at    TIMESTAMP DEFAULT NOW()
);

CREATE TABLE experiences (
    experience_id BIGSERIAL PRIMARY KEY,
    profile_id    BIGINT REFERENCES profiles(profile_id),
    title         VARCHAR(200),
    company       VARCHAR(200),
    location      VARCHAR(100),
    start_date    DATE,
    end_date      DATE,
    description   TEXT
);

CREATE TABLE connections (
    connection_id  BIGSERIAL PRIMARY KEY,
    requester_id   BIGINT NOT NULL,
    connectee_id   BIGINT NOT NULL,
    status         VARCHAR(20) DEFAULT pending,
    created_at     TIMESTAMP DEFAULT NOW(),
    UNIQUE(requester_id, connectee_id)
);

CREATE TABLE jobs (
    job_id        BIGSERIAL PRIMARY KEY,
    company_id    BIGINT NOT NULL,
    title         VARCHAR(200),
    description   TEXT,
    location      VARCHAR(200),
    salary_min    INT,
    salary_max    INT,
    job_type      VARCHAR(50),
    posted_at     TIMESTAMP DEFAULT NOW(),
    status        VARCHAR(20) DEFAULT active
);
```

### Cassandra (Wide Column)

```sql
CREATE TABLE feed_items (
    user_id      BIGINT,
    feed_type    VARCHAR(20),
    created_at   TIMESTAMP,
    post_id      BIGINT,
    author_id    BIGINT,
    content      TEXT,
    like_count   INT,
    comment_count INT,
    PRIMARY KEY ((user_id, feed_type), created_at)
);

CREATE TABLE messages (
    thread_id    UUID,
    sender_id    BIGINT,
    message_id   TIMEUUID,
    content      TEXT,
    msg_type     VARCHAR(20),
    PRIMARY KEY ((thread_id), message_id)
);
```

### Redis

```bash
feed:{user_id}         -> SortedSet
profile:{profile_id}   -> Hash
connection:{user_id}   -> Set
online:{user_id}       -> String with TTL
rate_limit:{user_id}   -> Hash
```

---

## Scaling Tiers
How the architecture grows from MVP to global scale:

| Tier | Users | Infrastructure | Monthly Cost |
| ------ | ------- | --------------- | ------------- |
| 1K-10K | 10K | 2 Node.js + PG + Redis | $300 |
| 10K-1M | 1M | 10 app + PG cluster + Redis + ES | $15,000 |
| 1M-10M+ | 10M+ | 50+ app + sharded PG + Cassandra + LIquid | $500,000 |

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Monolith with PostgreSQL, LIquid for the graph, feed assembled on read, job search through database queries. | ~$400 |
| **1,001 – 100,000 req/s** | Split feed, graph, job, messaging, search and profile. Kafka events, Elasticsearch, Redis feed cache, read replicas. | ~$12K |
| **100,001 – 1,000,000 req/s** | Feed ranking service, graph shards, batch job matching, InMail over WebSocket, notification fan-out, data lake. | ~$110K |
| **1,000,000+ req/s** | Cell-based member shards, distributed graph queries, real-time feature store, ML ranking, multi-region feed caches. | ~$600K |

### Optimize Further

- Fan out feed on write for active members and pull for infrequent readers.
- Cache slices of the connection graph.
- Run job matching as a batch job instead of per request.

## Key Techniques & Patterns

- **Fan-out on Read**: Feed generated at read time for regular users
- **Consistent Hashing**: Distribute feed data across Redis cluster
- **Redis Caching**: Hot profiles cached, LRU eviction
- **SOLID Principles**: Each microservice owns its domain
- **CAP Theorem**: CP for connections, AP for feed
- **Graph Database (LIquid)**: 2nd-degree connections (LIquid is LinkedIn's in-memory graph database; Neo4j is a common open-source alternative)
- **Event-Driven Architecture**: Kafka events for feed updates
- **CQRS**: Separate read/write paths

---

- **Espresso / Venice / Pinot**: LinkedIn's document store, derived-data platform and OLAP store sit behind the feed

## Key Design Decisions

1. **Fan-out on Read vs Write**: Read for regular users, Write for influencers
2. **LIquid vs PostgreSQL**: LIquid for complex graph traversals
3. **Cassandra for Messages**: Write-heavy, time-series pattern
4. **Elasticsearch for Jobs**: Full-text search with faceted filtering

---

## Failure Modes & Recovery
What can go wrong in production, and how the system detects and recovers:

| Failure | Impact | Mitigation |
| --------- | -------- | ----------- |
| Redis Cache Failure | Feed slow | Read replica + failover |
| LIquid Crash | No graph traversal | Replicated cluster |
| Kafka Broker Down | Events delayed | Multi-broker + RF=3 |
| ES Cluster Split | Search degraded | Multi-node + replicas |
| Fan-out Storm | Spike after viral post | Rate limit + async queue |

---

## Cost Estimation (1M Users)
Rough monthly cost of running this design for one million users:

| Component | Configuration | Monthly Cost |
| ----------- | -------------- | ------------- |
| App Servers (10x) | c5.2xlarge | $3,500 |
| PostgreSQL | r5.xlarge | $2,000 |
| Cassandra (6 nodes) | i3.xlarge | $4,300 |
| Redis (6 nodes) | r5.xlarge | $3,200 |
| LIquid cluster (3 nodes) | r5.2xlarge | $3,600 |
| Elasticsearch (6) | r5.xlarge | $4,300 |
| Kafka (6 brokers) | m5.xlarge | $2,500 |
| CDN + LB | CloudFront + ALB | $800 |
| **Total** | | **~$24,200** |

---

## Trade-off Analysis
The alternatives considered, and which one won and why:

| Decision | Option A | Option B | Choice | Why |
| ---------- | ---------- | ---------- | -------- | ----- |
| Feed Model | Fan-out on write | Fan-out on read | Hybrid | Write for <1K followers |
| Graph DB | LIquid | PostgreSQL | LIquid | Complex traversals |
| Messages | PostgreSQL | Cassandra | Cassandra | Write-heavy, TTL |
| Search | PG FTS | Elasticsearch | ES | Faceted search + ML |
| Real-time | Polling | WebSocket | WebSocket | Low latency |

---

## Key Metrics to Monitor

1. Feed P50/P99 latency (target: <200ms)
2. Connection recommendation accuracy
3. Job match rate (applied / viewed)
4. Message delivery latency
5. Feed freshness (seconds since latest post)
6. Search relevance score (NDCG)
7. Kafka consumer lag
8. Cache hit rate (Redis)
9. Daily active users / DAU ratio
10. Connection request acceptance rate

---

## Deep Dive Prompts

1. How would you design the LinkedIn feed to handle both regular users and influencers with 10M+ followers?
2. How would you implement People You May Know recommendations using graph traversals?
3. How would you handle the job matching algorithm at scale?
4. How would you design real-time messaging with read receipts?
5. How would you implement LinkedIn search with faceted filtering and ML ranking?

---

## Common Interview Follow-ups

1. How would you handle a viral post from a celebrity reaching 10M followers?
2. How would you implement Open to Work feature efficiently?
3. How would you design LinkedIn Learning course recommendations?
4. How would you handle duplicate job postings across companies?
5. How would you implement the professional graph for recruiter tools?

---

## Low-Level Design (LLD) - Algorithms & Data Structures

### Fan-out on Read Feed Generator

```js
class FeedGenerator {
  constructor(redis, db) {
    this.redis = redis;
    this.db = db;
  }

  async generateFeed(userId, page = 0, limit = 20) {
    const cacheKey = "feed:" + userId;
    const start = page * limit;
    const end = start + limit - 1;

    const cachedIds = await this.redis.zrevrange(cacheKey, start, end);
    if (cachedIds.length > 0) {
      return this.db.getPostsByIds(cachedIds);
    }

    const connections = await this.db.getConnections(userId);
    const recentPosts = await this.db.getRecentPosts(connections, 100);

    const scored = recentPosts.map(post => ({
      ...post,
      score: this.calculateScore(post, userId)
    }));
    scored.sort((a, b) => b.score - a.score);

    await this.redis.del(cacheKey);
    for (const post of scored.slice(0, 500)) {
      await this.redis.zadd(cacheKey, post.score, post.postId);
    }
    await this.redis.expire(cacheKey, 3600);

    return scored.slice(start, start + limit);
  }

  calculateScore(post, userId) {
    const recency = Math.max(0, 1 - (Date.now() - post.timestamp) / (24 * 3600 * 1000));
    const affinity = post.authorId === userId ? 1 : 0.5;
    const engagement = Math.log(post.likeCount + post.commentCount + 1);
    return recency * 0.4 + affinity * 0.3 + engagement * 0.3;
  }
}

const feed = new FeedGenerator(); console.log("Feed generator ready");
```

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — linkedin lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [leaderboard](system-design-leaderboard.md) · [All guides](README.md) · [llm inference](system-design-llm-inference.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
