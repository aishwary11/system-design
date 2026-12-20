<a id="top"></a>

<div align="center">

<sub>TRANSPORTATION</sub>

# System Design: Google Maps (Navigation & Mapping Service)

<sub>16 SECTIONS · 6 MIN READ · 1 DIAGRAM · 2 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — Google Maps is a comprehensive mapping and navigation service providing map rendering, location search, turn-by-turn directions, real-time traffic updates, ETA estimation, Street View, and Points of Interest (POI) discovery.

## Start here (plain English)

**What it does.** Renders map tiles, geocodes places, computes routes over a road graph, and updates ETAs from live traffic.

**Think of it like.** A paper atlas with a traffic reporter on every road: the map is static, but the recommended route changes as the reporter calls in.

**Why it's hard.** The road graph is enormous, traffic changes every few seconds, and routes must be recomputed without recomputing the world.

**The core idea.** Precompute tiles and contraction hierarchies, keep traffic in a streaming layer, and update only the affected edge weights.

**Watch out for.** Running Dijkstra on the full graph for every request does not scale. Preprocessing and hierarchical routing are what make continent-scale queries fast.

**Before this doc.** [Geospatial indexing](system-design-concepts.md#48-geospatial-indexing-geohash--s2) · [CDN & edge caching](system-design-concepts.md#37-cdn--edge-caching)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [Uber](system-design-uber.md) · [Proximity service](system-design-proximity-service.md)

**Terms.** [geohash](GLOSSARY.md#geohash) · [CDN](GLOSSARY.md#cdn) · [cache-aside](GLOSSARY.md#cache-aside) · [read repair](GLOSSARY.md#read-repair)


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

Google Maps is a comprehensive mapping and navigation service providing map rendering, location search, turn-by-turn directions, real-time traffic updates, ETA estimation, Street View, and Points of Interest (POI) discovery.

### Key Numbers

| Metric | Value |
| :--- | :--- |
| **Planning scale: monthly active users** | 1B+ (illustrative; verify against a dated public disclosure before treating as a current Google metric) |
| **Road segments in the road graph** | 200M+ (planning assumption; actual graph size is not publicly specified here) |
| **Kilometres of mapped roads** | 50M+ (planning assumption; source and coverage definition required for a product claim) |
| **Points of interest** | 200M+ (planning assumption; coverage and counting method vary) |
| **Map tile requests per day** | 1B+ (workload assumption, not a published Google Maps figure) |
| **Route computation latency target** | < 500 ms (design target; see non-functional requirements) |

---

## Requirements

### Functional Requirements

- Search for locations by address, name, or coordinates with autocomplete
- Display interactive maps with zoom levels (street to satellite view)
- Compute fastest route between source and destination (driving, walking, cycling, transit)
- Provide turn-by-turn navigation with voice guidance
- Show real-time traffic conditions and incident reports
- Display ETA based on current traffic and historical patterns
- Find nearby POIs (restaurants, gas stations, hospitals) ranked by relevance
- Support offline map download for selected regions

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | Map tiles < 100ms, route computation < 500ms, search < 200ms |
| **Throughput** | 10M+ concurrent users, 1B+ tile requests/day |
| **Availability** | 99.99% (navigation is safety-critical) |
| **Consistency** | Eventually consistent for traffic data (5-10s lag) |
| **Accuracy** | ETA within 10% of actual arrival time |

---

## High-Level Architecture

### Architecture Diagram

![Google Maps — System Architecture](diagrams/system-design/google-maps.svg)

**Interactive:** [Open diagram](diagrams/system-design/google-maps.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. User opens map through the API Gateway - Map Service renders tiles from CDN cache
2. User requests route - Routing Service computes with A*/Dijkstra
3. Traffic Service overlays real-time congestion (Kafka GPS feed)
4. ETA updated every 30 seconds based on live traffic
5. Turn-by-turn navigation - WebSocket streams next maneuvers
6. Kafka events: GPS pings, route requests - ML traffic model
7. Analytics: popular routes, traffic patterns, tile requests

## Microservices
How the system is decomposed into independently deployed services:

| Service | Responsibility | Tech Stack | Pattern |
| --------- | --------------- | ------------ | --------- |
| Map Tile Service | Pre-render and serve map tiles | Go, Cloud Storage, CloudFront | CQRS, CDN Edge Cache |
| Routing Service | Compute shortest/optimal paths | C++, Contraction Hierarchies | Graph Algorithm Service |
| Traffic Service | Aggregate real-time GPS signals | Kafka, Apache Flink, Redis | Stream Processing |
| ETA Service | Predict arrival time using ML | Python, TensorFlow, Redis | ML Inference Service |
| Search Service | Location autocomplete, geocoding | Elasticsearch, Redis, Trie | Search + Autocomplete |
| POI Service | Points of Interest discovery | PostgreSQL/PostGIS, Redis | Geo Query Service |
| Navigation Service | Turn-by-turn voice guidance | Go, WebSocket | Real-time Session |
| Offline Service | Manage map downloads | S3, CDN, Device Sync | Sync Service |

---

## Database Design
The data stores, schemas, and access patterns behind each service:

```sql
CREATE TABLE road_segments (
    segment_id BIGSERIAL PRIMARY KEY,
    start_lat DOUBLE PRECISION, start_lng DOUBLE PRECISION,
    end_lat DOUBLE PRECISION, end_lng DOUBLE PRECISION,
    road_name VARCHAR(255), road_type VARCHAR(50),
    speed_limit INT, length_meters DOUBLE PRECISION,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE road_graph (
    segment_id BIGINT REFERENCES road_segments(segment_id),
    from_node BIGINT, to_node BIGINT,
    weight_sec DOUBLE PRECISION, distance_m DOUBLE PRECISION,
    PRIMARY KEY (segment_id, from_node, to_node)
);

CREATE TABLE traffic_updates (
    update_id BIGSERIAL PRIMARY KEY,
    segment_id BIGINT REFERENCES road_segments(segment_id),
    avg_speed_kph DOUBLE PRECISION,
    congestion VARCHAR(20), incident_type VARCHAR(50),
    reported_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE poi (
    poi_id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255), category VARCHAR(100),
    lat DOUBLE PRECISION, lng DOUBLE PRECISION,
    rating DECIMAL(2,1), address TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);
```

---

## Scaling Tiers

### 1K - 10K Users ($500/mo)

- Single PostgreSQL with PostGIS, 2 Redis instances
- Map tiles from S3 + CloudFront
- Single routing server (in-memory road graph)

### 10K - 1M Users ($20K/mo)

- PostgreSQL read replicas, Redis cluster
- Road graph sharded by geohash
- Kafka for real-time GPS stream processing

### 1M - 10M+ Users ($800K/mo)

- PostGIS cluster with geospatial sharding
- 100+ Redis instances for tile/route/traffic cache
- Kafka cluster with Flink for stream processing
- 1000+ CDN edge nodes globally

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Single map tile service with PostGIS and CloudFront cache, precomputed routing graph, fixed ETA profiles. | ~$500 |
| **1,001 – 100,000 req/s** | Split tile, routing, traffic, search and ETA. CDN tile cache, Kafka GPS feed, Redis caches, graph shards. | ~$15K |
| **100,001 – 1,000,000 req/s** | Regional tile CDN edges, routing clusters with contraction hierarchies, real-time traffic stream, ML traffic model, geo-sharded POI search. | ~$150K |
| **1,000,000+ req/s** | Global edge tile delivery, multi-region routing failover, live sensor fusion, personalized ETA, vector tiles and offline packs. | ~$800K |

### Optimize Further

- Pre-render tiles into the CDN at multiple zoom levels.
- Cache geocoding and route results by rounded coordinates.
- Batch GPS pings in time windows before traffic aggregation.

## Key Techniques & Patterns
The recurring techniques and patterns this design applies, mapped to where they are used:

| Technique | Description | Used In |
| ----------- | ------------- | ---------- |
| Contraction Hierarchies | Fastest path algorithm for road networks | Routing Service |
| Geohash Indexing | Spatial indexing for proximity queries | POI Service, Search |
| Consistent Hashing | Distribute road graph across nodes | Routing Service |
| Redis Caching | Cache frequent routes and tiles | All services |
| Kafka Stream Processing | Real-time GPS signal aggregation | Traffic Service |
| CDN Edge Caching | Serve pre-rendered tiles globally | Map Tile Service |
| ML ETA Prediction | Combine real-time + historical data | ETA Service |
| PostGIS Geospatial | SQL-based spatial queries | POI Service |
| SOLID Principles | Single Responsibility per microservice | All services |
| Circuit Breaker | Graceful degradation on failure | All services |

---

| **S2 cell covering** | Google's spherical quadtree indexes POIs and road segments; a region query becomes a set of cell ranges | POI + routing |

## Key Design Decisions
The choices that shape this architecture, and why each was made:

| Decision | Choice | Why |
| ---------- | -------- | ----- |
| Road Graph | Contraction Hierarchies | 1000x faster than Dijkstra |
| Tile Rendering | Pre-rendered + On-demand | 95% cache hit rate |
| Traffic Processing | Apache Flink | Sub-second latency for GPS aggregation |
| Geospatial Index | Geohash + Quadtree | Efficient proximity queries |
| ETA Prediction | ML model + historical | Combines real-time with patterns |
| Map Storage | Cloud Storage + CDN | Petabytes of tile data globally |

---

## Failure Modes & Recovery
What can go wrong in production, and how the system detects and recovers:

| Failure | Impact | Recovery |
| --------- | -------- | ---------- |
| Traffic Service down | No real-time traffic | Serve stale data (5 min old) |
| Routing Service crash | No route computation | Pre-computed routes for top pairs |
| CDN edge failure | Slow tile loading | Route to next-nearest edge |
| GPS signal flood | Traffic Service overloaded | Auto-scale Flink, sample 10% |
| Road graph corruption | Incorrect routing | Restore from daily snapshot |
| ML ETA model drift | Inaccurate ETAs | Retrain, fall back to historical |

---

## Cost Estimation (1M Users)
Rough monthly cost of running this design for one million users:

| Component | Monthly Cost |
| ----------- | ------------- |
| CDN (CloudFront, 100TB) | $8,500 |
| Compute (routing + traffic) | $12,000 |
| PostgreSQL/PostGIS cluster | $3,000 |
| Redis cluster (100GB) | $4,000 |
| Kafka + Flink streaming | $6,000 |
| ML inference (ETA model) | $5,000 |
| S3 (tile storage, 50TB) | $1,150 |
| Monitoring | $2,000 |
| Total | ~$41,650 |

---

## Trade-off Analysis
The alternatives considered, and which one won and why:

| Trade-off | Option A | Option B | Winner | Why |
| ----------- | ---------- | ---------- | -------- | ----- |
| Routing | Dijkstra (exact) | Contraction Hierarchies | CH | 1000x faster, <1% loss |
| Tile Storage | Pre-render all | On-demand | Hybrid | 95% cache hit |
| Traffic Data | GPS only | Crowdsourced + sensors | Hybrid | Better coverage |
| ETA Model | Rule-based | ML + historical | ML | 15% more accurate |
| Graph Partitioning | Geographic | Random | Geographic | Minimizes cross-shard |

---

## Key Metrics to Monitor
The metrics that signal system health, with alert thresholds:

| Metric | Target | Alert Threshold |
| -------- | -------- | ----------------- |
| Tile Cache Hit Rate | > 95% | < 90% |
| Route Computation P99 | < 500ms | > 1s |
| Traffic Update Latency | < 5s | > 10s |
| ETA Accuracy (MAPE) | < 10% | > 15% |
| GPS Signal Processing | > 1M/sec | < 500K/sec |
| Autocomplete P99 | < 100ms | > 200ms |

---

## Deep Dive Prompts

1. **How does Google Maps compute routes across 200M+ segments in < 500ms?**
2. **Explain Contraction Hierarchies and why it outperforms A*.**
3. **How would you handle traffic from 10M+ GPS signals per second?**
4. **Design the ETA prediction system combining real-time + historical.**
5. **How does tile pre-rendering work for 20+ zoom levels?**
6. **Explain geohashing for efficient proximity queries.**

---

## Common Interview Follow-ups

**Q: How do you handle route recalculation when traffic changes mid-navigation?**
A: Navigation Service subscribes to Traffic Service via WebSocket. When a segment on the active route changes congestion, ETA Service re-evaluates the remaining route. If faster alternative exists, client is notified.

**Q: How does Google Maps handle new roads or construction zones?**
A: New road segments ingested from OpenStreetMap, municipal data feeds, and satellite imagery. System uses GPS traces from early users to validate. Traffic patterns bootstrapped from similar road types.

**Q: How would you design offline maps?**
A: Offline Service downloads pre-rendered tiles + road graph for user-selected bounding box. Device runs simplified routing engine (A* on local graph). Traffic unavailable offline, ETAs use historical averages.

---

## Low-Level Design (LLD)

### 1. Dijkstras Shortest Path

```js
class RoadGraph {
  constructor() {
    this.adjacency = new Map();
  }

  addEdge(from, to, weight, segmentId) {
    if (!this.adjacency.has(from)) this.adjacency.set(from, []);
    this.adjacency.get(from).push({ to, weight, segmentId });
  }

  dijkstra(source, destination) {
    const dist = new Map();
    const prev = new Map();
    const visited = new Set();
    const pq = [{ node: source, dist: 0 }];
    dist.set(source, 0);

    while (pq.length > 0) {
      pq.sort((a, b) => a.dist - b.dist);
      const { node: u } = pq.shift();
      if (visited.has(u)) continue;
      visited.add(u);
      if (u === destination) break;

      for (const { to: v, weight } of (this.adjacency.get(u) || [])) {
        const newDist = dist.get(u) + weight;
        if (!dist.has(v) || newDist < dist.get(v)) {
          dist.set(v, newDist);
          prev.set(v, u);
          pq.push({ node: v, dist: newDist });
        }
      }
    }

    const path = [];
    let current = destination;
    while (current !== undefined) {
      path.unshift(current);
      current = prev.get(current);
    }
    return { path, distance: dist.get(destination) };
  }
}
```

### 2. Geohash Index for Proximity Queries

```js
class GeohashIndex {
  constructor(precision = 7) {
    this.precision = precision;
    this.buckets = new Map();
  }

  encode(lat, lng) {
    const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";
    let minLat = -90, maxLat = 90, minLng = -180, maxLng = 180;
    let geohash = "", bit = 0, ch = 0;
    while (geohash.length < this.precision) {
      if (bit % 2 === 0) {
        const mid = (minLng + maxLng) / 2;
        if (lng >= mid) { ch |= (1 << (4 - bit % 5)); minLng = mid; }
        else { maxLng = mid; }
      } else {
        const mid = (minLat + maxLat) / 2;
        if (lat >= mid) { ch |= (1 << (4 - bit % 5)); minLat = mid; }
        else { maxLat = mid; }
      }
      bit++;
      if (bit % 5 === 0) { geohash += BASE32[ch]; ch = 0; }
    }
    return geohash;
  }

  insert(lat, lng, poiId) {
    const hash = this.encode(lat, lng);
    if (!this.buckets.has(hash)) this.buckets.set(hash, []);
    this.buckets.get(hash).push({ lat, lng, poiId });
  }

  haversine(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
}

const routing = new RoutingService(); console.log("Routing service ready");
```

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — google maps lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [google docs](system-design-google-docs.md) · [All guides](README.md) · [hotstar](system-design-hotstar.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
