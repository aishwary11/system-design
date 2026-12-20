<a id="top"></a>

<div align="center">

<sub>STREAMING & MEDIA</sub>

# System Design: Spotify (Music Streaming Platform)

<sub>16 SECTIONS · 5 MIN READ · 1 DIAGRAM · 2 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — Music streaming service with personalized playlists, podcast hosting, social features, and offline listening for 600M+ users.

## Start here (plain English)

**What it does.** Streams music and podcasts, builds personalized playlists, and supports offline listening across devices.

**Think of it like.** A radio station that knows your taste, but also lets you download the songs before you go into the tunnel.

**Why it's hard.** The catalog is large but each stream is small, personalization is continuous, and offline devices must reconcile plays.

**The core idea.** Separate the catalog, the playlist/recommendation layer, and the streaming edge; precompute personalized mixes and sync play state.

**Watch out for.** Recommendations are not only a nightly batch job. The best systems blend batch candidates with near-real-time signals.

**Before this doc.** [CDN & edge caching](system-design-concepts.md#37-cdn--edge-caching) · [Caching strategies](system-design-concepts.md#16-caching-strategies)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [Netflix](system-design-netflix.md) · [YouTube](system-design-youtube.md)

**Terms.** [CDN](GLOSSARY.md#cdn) · [cache-aside](GLOSSARY.md#cache-aside) · [embedding](GLOSSARY.md#embedding) · [fan-out](GLOSSARY.md#fan-out)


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

Music streaming service with personalized playlists, podcast hosting, social features, and offline listening for 600M+ users.

### Key Numbers

| Metric | Value |
| :--- | :--- |
| **users (220M+ premium)** | 600M+ |
| **tracks** | 100M+ |
| **podcasts** | 5M+ |
| **Audio-start latency target** | < 200 ms (design target; varies by client, network and playback state) |
| **playlist saves** | 4B+ |

---

## Requirements

### Functional Requirements

- Stream music with adaptive bitrate quality
- Create, share, and discover playlists
- Personalized recommendations (Discover Weekly, Release Radar)
- Search tracks, artists, albums, podcasts
- Social features: follow artists, share activity
- Offline download for premium users

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | Audio start < 200ms, search < 100ms |
| **Throughput** | 20M+ concurrent streams |
| **Availability** | 99.99% |
| **Consistency** | Eventually consistent for recommendations |
| **Scale** | 600M+ registered users |

---

## High-Level Architecture

### Architecture Diagram

![Spotify — System Architecture](diagrams/system-design/spotify.svg)

**Interactive:** [Open diagram](diagrams/system-design/spotify.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. User searches through the API Gateway - Catalog Service queries Elasticsearch
2. Recommendation ML builds personalized Discover Weekly
3. User plays track - Player Service streams from CDN
4. Offline mode: DRM-encrypted tracks downloaded locally
5. Scrobble events - Kafka - Analytics (listening history)
6. Playlist management: collaborative playlists via CDC
7. Encoding pipeline: transcode to multiple bitrates per track

## Microservices
How the system is decomposed into independently deployed services:

| Service | Responsibility | Tech Stack | Pattern |
| --------- | --------------- | ------------ | --------- |
| Audio Service | Stream audio with adaptive bitrate | Go, CDN | P2P + CDN |
| Recommendation Service | Discover Weekly, Release Radar | Python, TensorFlow | ML Pipeline |
| Playlist Service | Create, share, collaborative playlists | Java, Cassandra | Event Sourcing |
| Search Service | Track, artist, album search | Elasticsearch, Redis | Search + Autocomplete |
| Social Service | Follow, activity feed, sharing | Node.js, Neo4j | Fan-out |
| Library Service | User library, history, downloads | PostgreSQL, Redis | CQRS |

---

## Database Design
The data stores, schemas, and access patterns behind each service:

```sql
CREATE TABLE tracks (
    track_id UUID PRIMARY KEY, title VARCHAR(255),
    artist_id UUID, album_id UUID, duration_ms INT,
    isrc VARCHAR(20), explicit BOOLEAN DEFAULT FALSE,
    preview_url TEXT, created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE playlists (
    playlist_id UUID PRIMARY KEY, owner_id UUID NOT NULL,
    name VARCHAR(255), description TEXT,
    is_public BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE user_library (
    user_id UUID, track_id UUID,
    added_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (user_id, track_id)
);
```

---

## Scaling Tiers

### 1K - 10K Users ($500/mo)

- Single PostgreSQL, 2 Redis, S3 for audio storage

### 10K - 1M Users ($20K/mo)

- PostgreSQL read replicas, Redis cluster
- CDN for audio delivery, Kafka for events
- Elasticsearch for search

### 1M - 10M+ Users ($800K/mo)

- Cassandra for playlists, Neo4j for social graph
- 100+ Redis instances for caching
- Multi-region CDN, ML recommendation pipeline

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Monolith with PostgreSQL and a single CDN, fixed bitrate tracks, search through database queries, one playlist table. | ~$400 |
| **1,001 – 100,000 req/s** | Split catalog, playlist, player and recommendation. Elasticsearch, Redis cache, CDN audio, Kafka play events, encoding workers. | ~$12K |
| **100,001 – 1,000,000 req/s** | Per-title audio ladders, CDN edge steering, playlist shards, collaborative playlists via CDC, ML recommendations, offline downloads. | ~$100K |
| **1,000,000+ req/s** | Regional catalog cells, multi-CDN delivery, edge audio caching, real-time session state, recommendation GPU pools, DRM. | ~$500K |

### Optimize Further

- Encode adaptive bitrates and cache popular tracks at CDN edges.
- Store playlist edges in a wide-column store.
- Batch play telemetry instead of sending one event per skip.

## Key Techniques & Patterns
The recurring techniques and patterns this design applies, mapped to where they are used:

| Technique | Description | Used In |
| ----------- | ------------- | ---------- |
| Adaptive Bitrate Streaming | Adjust quality based on bandwidth | Audio Service |
| CDN Edge Caching | Serve audio from edge locations | Audio Service |
| Collaborative Filtering | User-item matrix for recommendations | Recommendation |
| Content-Based Filtering | Audio feature analysis for similar tracks | Recommendation |
| Redis Caching | Cache hot playlists and user sessions | All services |
| Kafka Event Streaming | Process play events for analytics | All services |
| Elasticsearch | Full-text search for tracks/artists | Search Service |
| Graph Database (Neo4j) | Social connections and follows | Social Service |
| SOLID Principles | Single Responsibility per microservice | All services |
| Circuit Breaker | Graceful degradation on failure | All services |

---

| **Luigi / Backstage** | Spotify open-sourced its batch pipeline (Luigi) and developer portal (Backstage) | Platform |

## Key Design Decisions
The choices that shape this architecture, and why each was made:

| Decision | Choice | Why |
| ---------- | -------- | ----- |
| Audio Format | Ogg Vorbis / AAC | Better compression than MP3 |
| Recommendation | Collaborative + Content-based | Hybrid improves accuracy |
| Playlist Storage | Cassandra | High write throughput, wide columns |
| Social Graph | Neo4j | Efficient graph traversals for follows |
| Search | Elasticsearch | Full-text + autocomplete support |
| Offline Storage | S3 + DRM | Encrypted downloads for premium |

---

## Failure Modes & Recovery
What can go wrong in production, and how the system detects and recovers:

| Failure | Impact | Recovery |
| --------- | -------- | ---------- |
| CDN node failure | Audio playback fails | Route to next-nearest edge |
| Recommendation Svc down | No personalized recs | Fall back to popular tracks |
| Cassandra failure | Playlist unavailable | Serve from Redis cache |
| Kafka broker down | Event processing stops | Queue events, process later |
| Search index corrupt | No search results | Rebuild from database |

---

## Cost Estimation (1M Users)
Rough monthly cost of running this design for one million users:

| Component | Monthly Cost |
| ----------- | ------------- |
| CDN (audio delivery, 50TB) | $4,000 |
| Compute (6 microservices) | $8,000 |
| Cassandra cluster | $3,000 |
| Redis cluster (50GB) | $2,500 |
| Elasticsearch cluster | $2,000 |
| ML inference (recommendations) | $3,000 |
| S3 (audio storage, 100TB) | $2,300 |
| Monitoring | $1,000 |
| Total | ~$25,800 |

---

## Trade-off Analysis
The alternatives considered, and which one won and why:

| Trade-off | Option A | Option B | Winner | Why |
| ----------- | ---------- | ---------- | -------- | ----- |
| Audio Format | MP3 | Ogg Vorbis | Ogg | Better compression, smaller files |
| Recommendation | Collaborative | Content-based | Hybrid | Best of both approaches |
| Playlist Storage | PostgreSQL | Cassandra | Cassandra | High write throughput |
| Social Graph | PostgreSQL | Neo4j | Neo4j | Efficient graph traversals |
| Offline | Stream only | Download + DRM | Download | Premium feature, user retention |

---

## Key Metrics to Monitor
The metrics that signal system health, with alert thresholds:

| Metric | Target | Alert Threshold |
| -------- | -------- | ----------------- |
| Audio Start Latency P99 | < 200ms | > 500ms |
| Search Latency P99 | < 100ms | > 300ms |
| Stream Buffering Rate | < 0.1% | > 1% |
| Recommendation CTR | > 5% | < 2% |
| CDN Cache Hit Rate | > 95% | < 85% |

---

## Deep Dive Prompts

1. **How does Spotify achieve sub-200ms audio start time?**
2. **Explain the recommendation algorithm for Discover Weekly.**
3. **How would you handle collaborative playlists with conflict resolution?**
4. **Design the offline download and DRM system.**
5. **How does adaptive bitrate streaming work?**
6. **Explain the social activity feed architecture.**

---

## Common Interview Follow-ups

**Q: How does Spotify handle 20M concurrent streams?**
A: CDN edge caching serves audio from nearby nodes. Adaptive bitrate adjusts quality based on bandwidth. Client-side caching stores recently played tracks. Load balancer distributes across streaming servers.

**Q: How do recommendations work?**
A: Collaborative filtering analyzes user-item interactions (plays, saves, skips). Content-based filtering analyzes audio features (tempo, key, energy). Hybrid approach combines both with contextual signals (time of day, device).

---

## Low-Level Design (LLD)

### 1. Adaptive Bitrate Selector

```js
class AdaptiveBitrate {
  constructor() {
    this.qualities = [
      { kbps: 96, label: "low" },
      { kbps: 160, label: "normal" },
      { kbps: 320, label: "high" }
    ];
  }

  selectQuality(bandwidthKbps, bufferSeconds) {
    if (bufferSeconds < 5) return this.qualities[0];
    if (bufferSeconds < 15) return this.qualities[1];
    for (let i = this.qualities.length - 1; i >= 0; i--) {
      if (bandwidthKbps >= this.qualities[i].kbps * 1.5) {
        return this.qualities[i];
      }
    }
    return this.qualities[0];
  }
}
```

### 2. Playlist Manager

```js
class PlaylistManager {
  constructor(cassandraClient) {
    this.db = cassandraClient;
  }

  async addTrack(playlistId, trackId, position) {
    await this.db.execute(
      "INSERT INTO playlist_tracks (playlist_id, position, track_id) VALUES (?, ?, ?)",
      [playlistId, position, trackId]
    );
    await this.db.execute(
      "UPDATE playlists SET updated_at = NOW() WHERE playlist_id = ?",
      [playlistId]
    );
  }

  async getTracks(playlistId, limit = 50) {
    const result = await this.db.execute(
      "SELECT * FROM playlist_tracks WHERE playlist_id = ? ORDER BY position LIMIT ?",
      [playlistId, limit]
    );
    return result.rows;
  }
}

const audio = new AudioService(); console.log("Audio service ready");
```

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — spotify lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [splitwise](system-design-splitwise.md) · [All guides](README.md) · [stock exchange](system-design-stock-exchange.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
