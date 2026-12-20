<a id="top"></a>

<div align="center">

<sub>STREAMING & MEDIA</sub>

# System Design: Netflix (Video Streaming Platform)

<sub>16 SECTIONS · 11 MIN READ · 2 DIAGRAMS · 5 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — Netflix is the world's leading subscription-based video streaming platform with 260M+ subscribers across 190+ countries.

## Start here (plain English)

**What it does.** Streams licensed video to 260M+ subscribers, personalizes the catalog, and runs its own CDN.

**Think of it like.** A global video vending machine: the catalog is centralized, but the tapes are copied to neighborhood lockers so the last mile is short.

**Why it's hard.** The catalog is read-heavy and personal, video is enormous, and the system must survive a region outage without stopping playback.

**The core idea.** Keep metadata in a read-optimized store with a large cache, pre-position video in an owned CDN, and isolate playback from the control plane.

**Watch out for.** Streaming quality is not just a player problem. The encoding ladder, CDN placement, and client ABR all decide it.

**Before this doc.** [CDN & edge caching](system-design-concepts.md#37-cdn--edge-caching) · [Caching strategies](system-design-concepts.md#16-caching-strategies)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [Hotstar](system-design-hotstar.md) · [YouTube](system-design-youtube.md)

**Terms.** [CDN](GLOSSARY.md#cdn) · [cache-aside](GLOSSARY.md#cache-aside) · [eventual consistency](GLOSSARY.md#eventual-consistency) · [shard](GLOSSARY.md#shard)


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
15. [Low-Level Design (LLD) - Algorithms & Data Structures](#low-level-design-lld---algorithms--data-structures)
16. [Do's & Don'ts](#dos--donts)

</details>

---


## Overview

Netflix is the world's leading subscription-based video streaming platform with 260M+ subscribers across 190+ countries. The system must deliver personalized content recommendations, support multiple concurrent streams per household, handle massive content libraries, and maintain 99.99% availability with sub-second startup times.

### Key Numbers

| Metric | Value |
| :--- | :--- |
| **subscribers globally** | 260M+ |
| **titles in content library** | 100K+ |
| **hours streamed per month** | 1 billion+ |
| **Open Connect CDN appliances in ISPs** | 1000+ |
| **Supports** | 2000+ device types |

---

## Requirements

### Functional Requirements

- Stream video with ABR based on network
- Browse/search with personalized recs
- Download for offline viewing
- Manage profiles with watch history
- Multi-device playback with resume

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | Video start < 2s, seek < 500ms |
| **Throughput** | 250M+ subscribers |
| **Availability** | 99.99% uptime |
| **Consistency** | Eventually consistent recs |
| **Scale** | 15% of global bandwidth |

---

## High-Level Architecture

### Architecture Diagram

![Netflix — System Architecture](diagrams/system-design/netflix.svg)

**Interactive:** [Open diagram](diagrams/system-design/netflix.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. Client sends request to API Gateway
2. Content Service fetches catalog from Cassandra (cached in EVCache)
3. Recommendation Service runs ML model, returns personalized rows
4. User clicks Play - Streaming Service generates DRM license + manifest
5. Open Connect CDN serves video segments (ABR adaptive quality)
6. Kafka events: play, pause, seek - Analytics pipeline (Flink to S3)
7. Encoding Workers transcode new uploads into per-title bitrate ladders

### The CDN Path, Hop by Hop

Playback is almost entirely a cache story. The player asks for a manifest, the nearest anycast POP answers from a shared shield cache, and only a miss reaches the packager. Segments — the bulk of the bytes — are the opposite case: they are immutable once published, so a hit ratio in the mid-90s is normal and the edge barely talks to origin. Two details make or break it. First, the **shield tier**: without it, every POP miss is an origin hit, and a popular title's cold start becomes a thundering herd. Second, **purge on publish**, which has to be tag-based (`title:42`) rather than URL-by-URL, or a re-encode leaves stale segments behind a valid manifest.

![CDN Request Path — Anycast Edge, Shield Cache, Origin, Revalidation](diagrams/system-design/cdn-request.sequence.svg)

**Interactive:** [Open diagram](diagrams/system-design/cdn-request.sequence.html) · pan/zoom · search · dark/light · export

## Microservices

### 1. Auth & Identity Service

- **Responsibility**: User authentication, JWT tokens, household management, device registration, DRM license proxy
- **Tech**: Go / Node.js
- **DB**: PostgreSQL (accounts, household), Redis (sessions)
- **External**: OAuth (Facebook, Google, Apple)

### 2. Content Discovery Service

- **Responsibility**: Content browsing, search results, category pages, "Continue Watching", "Top 10", personalized rows
- **Tech**: Java / Spring Boot
- **DB**: Cassandra (denormalized content views per user)
- **Cache**: EVCache (Netflix's custom memcached)

### 3. Content Metadata Service

- **Responsibility**: Title metadata, cast/crew, ratings, genres, synopsis, artwork assets, content relationships (sequels, related)
- **Tech**: Java / Spring Boot
- **DB**: Cassandra (content catalog, multi-model)
- **Search**: Elasticsearch (metadata indexing)

### 4. User Profile Service

- **Responsibility**: Profile management (up to 5 per household), viewing preferences, language settings, maturity levels, My List
- **Tech**: Go
- **DB**: Cassandra (profile data), Redis (active profile cache)

### 5. Playback Service

- **Responsibility**: Stream URL generation, DRM license issuance, quality adaptation (ABR), buffering optimization, offline download tokens
- **Tech**: Go / C++
- **CDN**: Open Connect (Netflix's custom CDN)
- **Cache**: Redis (stream manifests)

### 6. Recommendation Service

- **Responsibility**: Personalized row ordering, "Because you watched..." suggestions, trending content, "Top 10" per country, new release suggestions
- **Tech**: Python (ML inference), TensorFlow/PyTorch
- **DB**: PostgreSQL (model features), Redis (cached recommendations)
- **Pipeline**: Spark (batch training), real-time inference

### 7. Billing Service

- **Responsibility**: Subscription management, payment processing, gift cards, plan changes, invoicing, tax calculation
- **Tech**: Java / Spring Boot
- **DB**: PostgreSQL (ACID for financial data)
- **Integrations**: Stripe, PayPal, in-app purchases

### 8. Analytics & Events Service

- **Responsibility**: Viewing events collection, quality of experience (QoE) metrics, A/B test analysis, content performance, revenue analytics
- **Tech**: Flink (streaming) + Spark (batch)
- **DB**: S3 (data lake), Presto/Trino (interactive queries), ClickHouse (dashboards)
- **Pipeline**: Kafka -> Flink -> S3/Hive

### 9. Notification Service

- **Responsibility**: New content alerts, download completion, payment reminders, personalized recommendations via email/push
- **Tech**: Node.js
- **Channels**: FCM/APNs (push), SendGrid (email), Twilio (SMS)
- **Queue**: Kafka consumer

### 10. A/B Testing Platform

- **Responsibility**: Experiment assignment, feature flag management, statistical analysis, experiment lifecycle management
- **Tech**: Go (assignment engine), Python (analysis)
- **DB**: PostgreSQL (experiment configs), Redis (assignment cache)

### 11. Encoding Pipeline Service

- **Responsibility**: Per-title encoding, adaptive bitrate ladder generation, AV1/H.265/VP9 encoding, thumbnail extraction, trailer generation
- **Tech**: FFmpeg (custom build), distributed workers
- **Queue**: Kafka (encoding jobs)
- **Storage**: S3 (encoded segments)

### 12. Device & Platform Service

- **Responsibility**: Device registration, capability detection, codec support, UI rendering rules per device, platform-specific features
- **Tech**: Go
- **DB**: PostgreSQL (device registry), Redis (capability cache)

---

## Database Design

### PostgreSQL (Accounts & Billing)

```sql
-- Accounts (Household-level)
CREATE TABLE accounts (
    account_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) UNIQUE NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    plan_id         UUID REFERENCES plans(plan_id),
    country         VARCHAR(3),
    currency        VARCHAR(3),
    status          VARCHAR(20) DEFAULT 'active',
    household_size  INT DEFAULT 1,
    max_profiles    INT DEFAULT 5,
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- Plans
CREATE TABLE plans (
    plan_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                VARCHAR(50) NOT NULL, -- Mobile, Basic, Standard, Premium
    price_monthly       DECIMAL(10,2) NOT NULL,
    price_yearly        DECIMAL(10,2),
    max_streams         INT NOT NULL, -- 1, 2, 4
    max_resolution      VARCHAR(10), -- 720p, 1080p, 4K
    max_downloads       INT, -- number of devices for offline
    simultaneous_devices INT NOT NULL,
    is_active           BOOLEAN DEFAULT TRUE
);

-- Payments
CREATE TABLE payments (
    payment_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id      UUID REFERENCES accounts(account_id),
    amount          DECIMAL(10,2) NOT NULL,
    currency        VARCHAR(3) NOT NULL,
    method          VARCHAR(50),
    gateway         VARCHAR(50),
    gateway_txn_id  VARCHAR(255),
    status          VARCHAR(20),
    billing_period  VARCHAR(20), -- monthly, yearly
    created_at      TIMESTAMP DEFAULT NOW()
);
```

### Cassandra (Content Catalog & User Data)

```cql
-- Content Catalog (multi-model, read-heavy)
CREATE TABLE content_catalog (
    content_id      UUID,
    title           TEXT,
    content_type    TEXT, -- movie, series, episode, documentary
    genres          SET<TEXT>,
    languages       SET<TEXT>,
    rating          TEXT, -- PG, PG-13, R
    maturity_rating INT,
    duration_min    INT,
    release_year    INT,
    synopsis        TEXT,
    cast_list       LIST<TEXT>,
    director        TEXT,
    artwork_urls    MAP<TEXT, TEXT>, -- {"poster": "url", "backdrop": "url", "thumb": "url"}
    is_premium      BOOLEAN,
    countries_available SET<TEXT>,
    PRIMARY KEY (content_id)
);

-- Viewing History (per profile, time-series)
CREATE TABLE viewing_history (
    profile_id      UUID,
    watched_at      TIMESTAMP,
    content_id      UUID,
    episode_id      UUID,     -- null for movies
    progress_pct    INT,      -- 0-100
    duration_watched INT,     -- seconds
    device_type     TEXT,
    completed       BOOLEAN,
    PRIMARY KEY ((profile_id), watched_at, content_id)
) WITH CLUSTERING ORDER BY (watched_at DESC);

-- Continue Watching (latest state per content per profile)
CREATE TABLE continue_watching (
    profile_id      UUID,
    content_id      UUID,
    episode_id      UUID,
    progress_seconds INT,
    total_duration  INT,
    updated_at      TIMESTAMP,
    PRIMARY KEY ((profile_id), updated_at, content_id)
) WITH CLUSTERING ORDER BY (updated_at DESC);

-- My List (user's saved content)
CREATE TABLE my_list (
    profile_id      UUID,
    added_at        TIMESTAMP,
    content_id      UUID,
    PRIMARY KEY ((profile_id), added_at, content_id)
) WITH CLUSTERING ORDER BY (added_at DESC);
```

### MongoDB (Analytics Events)

```text
// Viewing Event (write-heavy, append-only)
{
  event_id: ObjectId,
  account_id: "uuid",
  profile_id: "uuid",
  content_id: "uuid",
  event_type: "play", // play, pause, resume, seek, complete, abandon
  timestamp: ISODate(),
  position_seconds: 1234,
  total_duration: 7200,
  device_type: "smart_tv",
  device_model: "Samsung QN90",
  app_version: "8.12.0",
  stream_quality: {
    bitrate: 5000,
    resolution: "1920x1080",
    codec: "h265",
    bandwidth_actual: 6200
  },
  buffering_events: [
    { at_second: 342, duration_ms: 1200 },
    { at_second: 1205, duration_ms: 800 }
  ],
  ab_test_assignments: {
    "ui_layout_v2": "control",
    "autoplay_next": "variant_a"
  },
  geo: {
    country: "US",
    region: "California",
    isp: "Comcast"
  }
}

```

### Redis / EVCache

```
# Session store
SETEX session:{account_id}:{device_id} 86400 {jwt_token}

# Content metadata cache (hot content)
SETEX content:{content_id} 3600 {json_metadata}

# User recommendations (per profile)
SETEX recommendations:{profile_id} 1800 {json_array}

# Active stream state (for multi-device enforcement)
HSET stream:{account_id} {device_id} {stream_id}
EXPIRE stream:{account_id} 7200

# Rate limiting
ZADD ratelimit:{account_id} {timestamp} {request_id}

# A/B test assignment cache
SETEX abtest:{account_id}:{experiment_id} 604800 {variant}
```

### S3 (Data Lake / Object Storage)

```
s3://netflix-data-lake/
  raw/viewing_events/          # Kafka -> S3 (Parquet)
  processed/                   # ETL output
  ml/training_data/            # ML feature stores
  ml/models/                   # Trained model artifacts
  content/encoded/             # Transcoded video segments
  content/thumbnails/          # Extracted thumbnails
  content/trailers/            # Pre-rendered trailers
```

---

## Scaling Tiers

### Tier 1: 1K - 10K Users (MVP / Prototype)

**Goal**: Validate core streaming, basic recommendations, single-region

| Component | Choice | Why |
| ----------- | -------- | ----- |
| **Compute** | 4-6 EC2 instances (c5.xlarge) | Streaming + API servers |
| **Database** | PostgreSQL RDS (db.r5.large) | All data in one DB |
| **Cache** | Redis ElastiCache (cache.t3.medium) | Session + metadata |
| **CDN** | CloudFront | Basic content delivery |
| **Storage** | S3 (Standard) | Content + thumbnails |
| **Transcoding** | FFmpeg on EC2 (g4dn.xlarge) | Basic encoding pipeline |
| **Search** | PostgreSQL FTS (full-text search) | Simple search |
| **Queue** | Redis Streams | Basic event queue |
| **Analytics** | PostgreSQL (materialized views) | Basic dashboards |
| **ML** | Simple collaborative filtering | Basic recommendations |
| **Monitoring** | CloudWatch + Grafana | Uptime tracking |
| **CI/CD** | GitHub Actions | Simple deploys |

**Architecture**: Modular monolith. Single PostgreSQL. Simple encoding pipeline.
**Cost**: ~$500-1K/month

---

### Tier 2: 10K - 1M Users (Growth Phase)

**Goal**: Multi-device support, personalized recommendations, quality streaming

| Component | Choice | Why |
| ----------- | -------- | ----- |
| **Compute** | ECS/EKS (50-200 containers) | Auto-scaling microservices |
| **Database** | PostgreSQL RDS (r5.4xlarge, 3 read replicas) | Read-heavy workloads |
| **NoSQL** | Cassandra (6-node cluster) | Content catalog + viewing history |
| **Cache** | Redis Cluster (12 nodes) + EVCache | High-throughput caching |
| **CDN** | CloudFront + Akamai | Multi-CDN for redundancy |
| **Search** | Elasticsearch (6-node cluster) | Full-text search + autocomplete |
| **Transcoding** | AWS Elemental MediaConvert + custom GPU fleet | Parallel encoding |
| **Queue** | Kafka (6 brokers) | Event streaming backbone |
| **Analytics** | ClickHouse + S3 (data lake) | Real-time + batch analytics |
| **ML Pipeline** | SageMaker (recommendations) | Personalized content |
| **A/B Testing** | Custom platform | Feature experimentation |
| **Monitoring** | Prometheus + Grafana + Jaeger | Full observability |
| **Service Mesh** | Linkerd | mTLS + traffic management |
| **CI/CD** | GitHub Actions + ArgoCD | GitOps deployments |

**Architecture**: 10-12 microservices. Event-driven with Kafka. Cassandra for read-heavy workloads. ML-powered recommendations.
**Cost**: ~$10K-50K/month

---

### Tier 3: 1M - 10M+ Users (Global Scale)

**Goal**: 260M+ subscribers, 1000+ CDN nodes, 99.99% uptime, personalized everything

| Component | Choice | Why |
| ----------- | -------- | ----- |
| **Compute** | Multi-region K8s (1000+ pods per region) | Global auto-scaling |
| **Database** | PostgreSQL (Vitess sharding) + Aurora Global | Global consistency |
| **NoSQL** | Cassandra (50+ nodes, multi-DC) | Petabyte-scale catalog |
| **Cache** | EVCache (Netflix custom, 100+ nodes) + Redis | Sub-ms latency globally |
| **CDN** | Open Connect (1000+ appliances in ISPs) + multi-CDN | ISP-level delivery |
| **Search** | Elasticsearch Cross-Cluster (30+ nodes) | Global search |
| **Transcoding** | Per-title encoding farm (200+ GPU instances) | Optimize per title |
| **Queue** | Kafka (30+ brokers, multi-DC) | Cross-region events |
| **Analytics** | Flink + Presto/Trino + S3 Data Lake | Petabyte analytics |
| **ML Platform** | Custom (real-time inference, 100ms latency) | Personalized everything |
| **A/B Testing** | Global experimentation platform (1000+ concurrent tests) | Data-driven decisions |
| **Service Mesh** | Istio (multi-cluster) | mTLS + traffic management |
| **Observability** | OpenTelemetry + custom (Atlas) | Full stack visibility |
| **Feature Flags** | Custom platform | Gradual rollouts |
| **Chaos Engineering** | Chaos Monkey + Conductor | Resilience testing |
| **Traffic Management** | Zuul + Ribbon + Eureka | Client-side load balancing |

**Architecture**: Globally distributed. Active-active multi-region. Open Connect CDN in ISPs. ML-driven everything. Chaos engineering for resilience.
**Cost**: ~$1M-3M+/month (Netflix spends ~$1B/year on AWS + CDN)

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Single origin with a CDN and monolith APIs, fixed bitrate ladder, basic overnight recommendations. | ~$700 |
| **1,001 – 100,000 req/s** | Split catalog, playback, recommendation and encoding. Cassandra/EVCache, CDN caches, Kafka events, encoding workers. | ~$30K |
| **100,001 – 1,000,000 req/s** | Per-title encoding ladders, regional CDN caches, playback manifests, ML recommendations, device telemetry, DRM service. | ~$250K |
| **1,000,000+ req/s** | Global CDN distribution, multi-region control plane, adaptive per-title models, A/B experimentation, edge metrics. | ~$1.5M |

### Optimize Further

- Encode per-title ladders to cut storage and egress.
- Pre-position popular titles at CDN edges before peak hours.
- Cache manifests and recommendations per profile.

## Key Design Decisions

### 1. Why Cassandra for Content Catalog?

- Multi-datacenter replication (global availability)
- Tunable consistency (eventual for catalog, strong for viewing history)
- Linear scalability (260M+ users, billions of viewing events)
- Denormalized data model (pre-computed views for fast reads)

### 2. Why Open Connect CDN (Custom)?

- Netflix serves 15%+ of global internet bandwidth
- Appliances placed directly in ISP networks (reduce transit cost)
- Custom encoding per-title (optimize bitrate for each piece of content)
- Direct ISP relationships for peering agreements

### 3. Why Per-Title Encoding?

- Traditional encoding: fixed bitrate ladder for all content
- Per-title: analyze each title's complexity, assign optimal bitrate
- Result: 20-30% bandwidth savings with same quality
- Each title gets its own optimal encoding ladder

### 4. Why Zuul + Ribbon + Eureka?

- Client-side load balancing (Ribbon) avoids extra network hop
- Eureka for service discovery (dynamic scaling)
- Zuul for routing, monitoring, security
- All Netflix OSS (battle-tested at scale)

### 5. Why EVCache over Redis?

- EVCache is Netflix's custom distributed cache (built on memcached)
- Optimized for Netflix's access patterns
- Multi-region replication
- Better performance at Netflix's scale (100K+ ops/sec per node)

---

## Failure Modes & Recovery
What can go wrong in production, and how the system detects and recovers:

| Failure | Impact | Recovery |
| --------- | -------- | ---------- |
| Open Connect CDN fails | Regional streaming degradation | Multi-CDN fallback, manifest redirect |
| EVCache split | Watch history out of sync | Versioned last-writer-wins per title plus read repair; a CRDT only fits if the data type is commutative by construction |
| Zuul overload | All API requests fail | Circuit breaker, bulkhead isolation |
| Transcoding stuck | New content delayed | Dead letter queue, retry with backoff |
| Recommendation drift | Irrelevant suggestions | A/B testing, auto rollback |
| Payment delay | Charged but no access | Idempotency, grace period |

---

## Cost Estimation (1M Users)
Rough monthly cost of running this design for one million users:

| Component | Specification | Monthly Cost |
| ----------- | -------------- | ------------- |
| Open Connect CDN | 200TB/month transfer | $30,000 |
| Transcoding Farm | 50x c5.4xlarge | $12,000 |
| EVCache Cluster | 12x cache.r5.xlarge | $9,600 |
| Zuul Gateway | 10x m5.xlarge | $2,800 |
| PostgreSQL | db.r5.2xlarge + 5 replicas | $8,000 |
| Kafka Cluster | 12x kafka.m5.large | $4,800 |
| S3 Storage | 500TB | $11,500 |
| API Servers | 30x c5.xlarge | $4,200 |
| Chaos Monkey | Netflix OSS | $0 |
| **Total** | | **~$82,900/month** |

---

## Trade-off Analysis
The alternatives considered, and which one won and why:

| Approach A | Approach B | Winner | Reason |
| ----------- | ----------- | -------- | -------- |
| Cassandra | MongoDB | Cassandra | Multi-master, 99.99% availability, linear scalability |
| EVCache | Redis | EVCache | Memcached-based cache with sidecars and client routing; high hit rates on hot workloads ([EVCache](https://netflix.github.io/EVCache/)) |
| Open Connect | CloudFront | Open Connect | Appliances inside ISP networks plus settlement-free peering; the win is transit cost and locality, not a fixed multiplier over third-party CDNs |
| SageMaker | Custom ML | SageMaker | Managed service, faster experimentation |
| Kafka | Kinesis | Kafka | Better ecosystem; Kafka transactions give exactly-once *within* a consume-process-produce loop, not once across external sinks |

---

## Key Metrics to Monitor
The metrics that signal system health, with alert thresholds:

| Metric | Target |
| -------- | -------- |
| Stream startup time (TTFS) | < 2 seconds |
| Rebuffer ratio | < 0.1% |
| Stream completion rate | > 85% |
| CDN cache hit ratio | > 99% |
| API response time (p99) | < 100ms |
| Recommendation click-through | > 15% |
| Encoding queue depth | < 50 pending |
| Error rate | < 0.01% |
| Availability | 99.99% |
| Concurrent stream capacity | 260M+ |

---

## Deep Dive Prompts

- How does Netflix's Open Connect CDN achieve 99.99% availability?
- How does per-title encoding save 20-30% bandwidth without quality loss?
- How does Chaos Monkey ensure resilience without affecting user experience?
- How do you handle 700B+ events/day for real-time recommendations?

---

## Key Techniques & Patterns
The recurring techniques and patterns this design applies, mapped to where they are used:

| Technique | Description | Used In |
| ----------- | ------------- | ---------- |
| Content-Based Filtering | Genre and tag vectors cover cold start and "because you watched" rows | Recommendations |
| CDN with Origin Shield | Open Connect appliances inside ISPs, plus an origin shield that collapses cache-miss traffic | Delivery |
| Kafka for Event Processing | Playback events into a streaming pipeline and then the warehouse for experimentation | Analytics |
| Redis Cache for Recommendations | EVCache (memcached) holds precomputed rows and session state at millisecond latency | Serving |
| Microservices with Service Mesh | Zuul-edge routing with Hystrix-style bulkheads and timeouts as the default | Platform |
| CQRS for Read/Write Separation | Viewing-history writes are separated from the personalized-row reads they feed | Data |

## Common Interview Follow-ups

**Q: How does Netflix achieve 99.99% uptime?**
A: Netflix OSS (Zuul, Eureka, Ribbon, Hystrix), Chaos Monkey, circuit breakers

**Q: How does per-title encoding save 20% bandwidth?**
A: Unique encoding ladder per title based on complexity, AB comparison testing

**Q: How does recommendation handle cold start?**
A: Collaborative filtering for existing, content-based for new, A/B testing

---

## Low-Level Design (LLD) - Algorithms & Data Structures

### 1. Per-Title Encoding Algorithm

```js
class ContentBasedFilter {
  // Recommend content based on user viewing history
  // Time Complexity: O(N * M) where N = genres, M = titles
  constructor(userProfile, contentCatalog) {
    this.profile = userProfile;      // {genre: weight, ...}
    this.catalog = contentCatalog;   // [{id, genres, rating}, ...]
  }

  recommend(topK = 10) {
    const scored = this.catalog.map(item => {
      let score = 0;
      for (const genre of item.genres) {
        score += (this.profile[genre] || 0) * item.rating;
      }
      return { ...item, score };
    });

    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}
```

### 2. Recommendation Algorithm (Collaborative Filtering)

```js
function getRecommendations(userId, topN = 10) {
  // User-based collaborative filtering: similar users -> unseen titles -> predicted rating.
  //  1. the target user's watch history
  //  2. cosine similarity against other users' histories
  //  3. candidates = titles those users watched that this user hasn't
  //  4. predicted rating = similarity-weighted average of their ratings
  //  5. return the top N (already-seen and below-threshold titles dropped)
  const mine = ratings.get(userId) || new Map();
  if (mine.size === 0) return popularTitles.slice(0, topN); // cold start: popularity fallback

  const scores = new Map();
  for (const [otherId, theirs] of ratings) {
    if (otherId === userId) continue;
    const similarity = cosineSimilarity(mine, theirs);
    if (similarity <= 0.2) continue; // ignore weak neighbours — they add noise
    for (const [titleId, rating] of theirs) {
      if (mine.has(titleId)) continue;
      const acc = scores.get(titleId) || { weighted: 0, simSum: 0 };
      acc.weighted += similarity * rating;
      acc.simSum += similarity;
      scores.set(titleId, acc);
    }
  }

  return [...scores.entries()]
    .map(([titleId, { weighted, simSum }]) => ({ titleId, score: weighted / simSum }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);
}

function cosineSimilarity(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (const [k, v] of a) { normA += v * v; if (b.has(k)) dot += v * b.get(k); }
  for (const v of b.values()) normB += v * v;
  return normA && normB ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;
}

const ratings = new Map([
  ['u1', new Map([['t1', 5], ['t2', 4]])],
  ['u2', new Map([['t1', 5], ['t3', 4]])],
  ['u3', new Map([['t9', 1]])],
]);
const popularTitles = [{ titleId: 't1', score: 5 }];
console.log(getRecommendations('u1', 5));
```

### 3. ABR Algorithm (Netflix-Specific)

```js
function netflixABR(bandwidthEstimates, bufferLevel, deviceType) {
  // Netflix ABR: Bandwidth-based + buffer-based hybrid

  // Weighted bandwidth estimation
  const weightedBW = bandwidthEstimates.slice(-5).reduce((sum, bw, i) => {
    return sum + bw * (i + 1) / 15;  // Recent samples weighted higher
  }, 0);

  // Buffer-based adjustment
  if (bufferLevel < 10) return '360p';
  if (bufferLevel < 20) return '480p';
  if (bufferLevel < 30) return '720p';

  // Bandwidth-based selection
  const bitrateMap = {
    'mobile': {1000: '480p', 2500: '720p', 5000: '1080p'},
    'tv': {2500: '720p', 5000: '1080p', 8000: '4K'},
    'web': {1500: '480p', 3000: '720p', 6000: '1080p'}
  };

  const map = bitrateMap[deviceType] || bitrateMap['web'];
  for (const [threshold, quality] of Object.entries(map).sort((a, b) => b[0] - a[0])) {
    if (weightedBW >= parseInt(threshold)) return quality;
  }
  return '360p';
}

const svc = new ContentService(); console.log("Content Service initialized");
```

### 4. Content Popularity Scoring (Trending)

```js
function calculateTrendingScore(contentId, windowHours = 24) {
  // Trending = velocity, not raw volume: a small title accelerating beats a big one coasting.
  //   views/hour (40%) + completion rate (30%) + shares/comments (20%) + recency (10%)
  const now = Date.now();
  const windowMs = windowHours * 3600 * 1000;
  const events = viewEvents.filter(e => e.contentId === contentId && now - e.at <= windowMs);
  if (events.length === 0) return 0;

  const viewsPerHour = events.length / windowHours;
  const completions = events.filter(e => e.completed).length / events.length;
  const shares = events.reduce((sum, e) => sum + (e.shares || 0), 0) / events.length;
  const newest = Math.max(...events.map(e => e.at));
  const recency = 1 - (now - newest) / windowMs;

  const score = viewsPerHour * 0.4 + completions * 0.3 + shares * 0.2 + recency * 0.1;
  return Number(score.toFixed(4));
}

const viewEvents = [
  { contentId: 'c1', at: Date.now() - 60000, completed: true, shares: 1 },
  { contentId: 'c1', at: Date.now() - 120000, completed: false, shares: 0 },
];
console.log('trending:', calculateTrendingScore('c1'));
```

### 5. Session Affinity (Sticky Sessions)

```js
function getServerForUser(userId, ring = hashRing) {
  // Consistent hashing with 150 virtual nodes per server, and failover by walking
  // clockwise to the next healthy node. Stateless remap: the client just re-resolves.
  const point = hash32(userId);
  const small = 0, large = 4294967296;
  const candidates = ring.points
    .map(({ hash, server }) => ({ server },
      hash >= point ? hash - point : hash - point + large))
    .sort((a, b) => a[1] - b[1]);

  for (const candidate of candidates) {
    if (!ring.healthy.has(candidate.server)) continue; // skip failed node, keep walking
    return candidate.server;
  }
  return null; // whole ring unhealthy — shed load at the edge instead
}

function hash32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0;
  return h;
}

// 3 servers x 150 virtual nodes; s2 is down, so its share remaps to s3.
const hashRing = {
  healthy: new Set(['s1', 's3']),
  points: ['s1', 's2', 's3'].flatMap(server =>
    Array.from({ length: 150 }, (_, i) => ({ server, hash: hash32(`${server}#${i}`) }))
  ),
};
console.log('routed to:', getServerForUser('user-42'));
```

### Content Delivery Flow

```
User clicks "Play"
    |
    v
Playback Service
    |
    | 1. Check DRM license
    | 2. Get stream manifest (HLS/DASH)
    | 3. Select optimal CDN node
    v
Open Connect CDN (nearest to user)
    |
    | Serve video segments (2-10 second chunks)
    v
Client Player (ABR logic)
    |
    | Adjust quality based on bandwidth
    | Buffer 30-60 seconds ahead
    v
Play video to user
```

---

### Real-World Insights & Best Practices (2024-2025)

### Netflix's Actual Architecture (Based on Engineering Blog)

**Migration from Monolith to Microservices**:

- Started as monolith on own data centers
- Migrated to AWS + microservices after 2008 major outage
- Reasons: difficult to find bugs, vertical scaling limits, single points of failure
- Now runs 1000+ microservices on AWS

**Circuit Breaker Pattern (Hystrix)**:

- Netflix created Hystrix for circuit breaker pattern
- Prevents cascading failures when one microservice fails
- Fault injection testing (Chaos Monkey) verifies circuit breaker works
- Fallback to static page when service is down
- Exponential backoff prevents thundering herd

**Stateless vs Stateful Services**:

- Stateless services: replicated + autoscaled (failure not notable)
- Stateful services: replicated writes across data centers, route reads locally
- Hybrid services (cache): partition with consistent hashing, request-level caching, fallback to DB

**Chaos Engineering**:

- Chaos Monkey: randomly kills instances in production
- Simian Army: suite of chaos tools
- Tests autoscaling, circuit breakers, and resilience
- Netflix spends significant engineering on failure testing

**Polyglot Architecture**:

- Different services use different languages (Java, Python, Go, Node.js)
- Cost: extra operational complexity, learning curve
- Benefit: best tool for each job
- Netflix limits centralized support to critical services

### Netflix's Current Tech Stack (2024-2025)

| Component | Technology |
| ----------- | ----------- |
| API Gateway | Zuul (Netflix OSS) |
| Service Discovery | Eureka (Netflix OSS) |
| Load Balancing | Ribbon (client-side, Netflix OSS) |
| Circuit Breaker | Hystrix (Netflix OSS, now Resilience4j) |
| Caching | EVCache (custom, built on memcached) |
| CDN | Open Connect (custom, 1000+ appliances) |
| Database | Cassandra, MySQL, PostgreSQL |
| Cache | Redis, EVCache (30M+ req/sec) |
| Queue | Kafka |
| ML | Custom (TensorFlow, PyTorch) |
| Cloud | AWS (primary), multi-cloud CDN |
| Monitoring | Atlas (custom metrics) |
| CI/CD | Spinnaker (Netflix OSS) |
| Containers | Titus (Netflix OSS, on AWS) |

### Netflix OSS Projects (Battle-Tested at Scale)

1. **Zuul**: API gateway with dynamic routing, monitoring, security
2. **Eureka**: Service discovery for REST-based services
3. **Ribbon**: Client-side load balancing with IRUL rules
4. **Hystrix**: Circuit breaker with fallback and latency tracking
5. **EVCache**: Distributed caching (memcached-based)
6. **Titus**: Container management platform (on AWS)
7. **Spinnaker**: Multi-cloud continuous delivery platform
8. **Conductor**: Workflow orchestration engine
9. **Chaos Monkey**: Random instance termination for resilience

### Key Lessons from Netflix's Evolution

1. **Start Simple**: Netflix started with 3 servers and a monolith
2. **Migrate Incrementally**: Moved to microservices one piece at a time
3. **Automate Everything**: CI/CD, testing, deployment, monitoring
4. **Embrace Failure**: Chaos engineering makes systems more reliable
5. **Invest in Tooling**: Netflix built and open-sourced their own tools
6. **Data-Driven Decisions**: A/B testing at massive scale (1000+ concurrent experiments)
7. **Domain-Driven Design**: Moving from microservice-first to domain-driven (2024-2025 trend)

---

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — netflix lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [metro ticketing](system-design-metro-ticketing.md) · [All guides](README.md) · [notification system](system-design-notification-system.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
