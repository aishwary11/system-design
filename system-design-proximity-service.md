<a id="top"></a>

<div align="center">

<sub>TRANSPORTATION</sub>

# System Design: Proximity / Nearby Service

<sub>16 SECTIONS · 6 MIN READ · 1 DIAGRAM · 4 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — A geospatial service that finds nearby users, drivers, restaurants, or stores based on geographic location with sub-second response times.

## Start here (plain English)

**What it does.** Answers "what is near me?" over millions of moving and static points, in under 200 ms.

**Think of it like.** A city map with a grid of transparent overlays: you only look at the squares near you, not the whole city.

**Why it's hard.** Geospatial indexes must handle dense cities, sparse oceans, and constantly moving points without hot spots.

**The core idea.** Index by geohash or S2 cell, query the target cell plus its neighbours, and rank by exact distance after the candidate set.

**Watch out for.** One geohash prefix is not enough. A radius crosses cell boundaries; you must query neighbours and deduplicate.

**Before this doc.** [Geospatial indexing](system-design-concepts.md#48-geospatial-indexing-geohash--s2) · [Caching strategies](system-design-concepts.md#16-caching-strategies)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [Uber](system-design-uber.md) · [Google Maps](system-design-google-maps.md)

**Terms.** [geohash](GLOSSARY.md#geohash) · [cache-aside](GLOSSARY.md#cache-aside) · [hot key](GLOSSARY.md#hot-key) · [shard](GLOSSARY.md#shard)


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

A geospatial service that finds nearby users, drivers, restaurants, or stores based on geographic location with sub-second response times.

### Key Numbers

- 100M+ location updates per minute
- 10M+ queries per minute for nearby search
- 1M+ moving entities tracked simultaneously
- Sub-second response time

---

## Requirements

### Functional Requirements

- Search nearby venues within radius
- View venue details and reviews
- Get directions to venue
- Save favorites and share
- Filter by cuisine, price, rating

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | Nearby search < 200ms |
| **Throughput** | 100K+ searches/sec |
| **Availability** | 99.99% uptime |
| **Consistency** | Eventually consistent venue data |
| **Scale** | 100M+ venues, 500M+ users |

---

## High-Level Architecture

### Architecture Diagram

![Proximity Service — System Architecture](diagrams/system-design/proximity-service.svg)

**Interactive:** [Open diagram](diagrams/system-design/proximity-service.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. User opens app - Proximity Service queries Redis GEO
2. Returns top-10 venues within 5km, sorted by distance + rating
3. Venue Service loads details: hours, photos, menu from cache
4. User checks in - Kafka event - update venue popularity score
5. Reviews stored in PostgreSQL, indexed in Elasticsearch
6. Geohash-based caching: hot areas cached in Redis
7. Analytics: check-in patterns, popular times, trending venues

## Microservices

### 1. Location Ingestion Service

- **Responsibility**: Receive location updates from devices, validate, normalize, publish to Kafka
- **Tech**: Go
- **Queue**: Kafka (location updates)
- **Rate Limiting**: Per-device rate limiting

### 2. Location Storage Service

- **Responsibility**: Store latest location per entity, update geospatial index, handle high write throughput
- **Tech**: Go
- **DB**: Redis (latest location + GEO index), PostgreSQL/PostGIS (persistent)
- **Pattern**: Write-behind to persistent store

### 3. Nearby Search Service

- **Responsibility**: Find nearby entities within radius, sort by distance, filter by attributes
- **Tech**: Go
- **DB**: Redis GEO (GEORADIUS), PostGIS (complex queries)
- **Cache**: Redis (recent search results)

### 4. Geofence Service

- **Responsibility**: Define geographic boundaries, trigger events when entities enter/exit geofences
- **Tech**: Python / Go
- **DB**: PostGIS (polygon storage)
- **Queue**: Kafka (geofence events)

### 5. ETA Calculation Service

- **Responsibility**: Estimate time of arrival, route optimization, traffic-aware routing
- **Tech**: Go / Python
- **External**: Google Maps API / OSRM / Mapbox

---

## Database Design

### Redis (Primary - Real-Time)

```
# Store location (Geo Hash)
GEOADD entities:locations {longitude} {latitude} {entity_id}

# Find nearby entities (5km radius, max 10 results)
GEORADIUS entities:locations {lon} {lat} 5 km ASC COUNT 10 WITHDIST WITHCOORD

# Store latest location details
HSET entity:{entity_id} lat {lat} lng {lng} speed {speed} heading {heading} updated_at {ts}

# Geofence membership
SADD geofence:{zone_id} {entity_id}

# Location history (last N updates)
LPUSH location:history:{entity_id} {json}
LTRIM location:history:{entity_id} 0 99
```

### PostGIS (Persistent - Complex Queries)

```sql
-- Entities table with geospatial index
CREATE TABLE entities (
    entity_id       UUID PRIMARY KEY,
    entity_type     VARCHAR(50),
    latitude        DECIMAL(10,8) NOT NULL,
    longitude       DECIMAL(11,8) NOT NULL,
    location        GEOMETRY(POINT, 4326) NOT NULL,
    speed           DECIMAL(5,2),
    heading         DECIMAL(5,2),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- Geospatial index
CREATE INDEX idx_entities_location ON entities USING GIST (location);

-- Find nearby entities (PostGIS query)
SELECT entity_id, ST_Distance(
    location, ST_Point({lon}, {lat})::geography
) AS distance_meters
FROM entities
WHERE ST_DWithin(
    location, ST_Point({lon}, {lat})::geography, 5000
)
ORDER BY distance_meters
LIMIT 10;

-- Geofences table
CREATE TABLE geofences (
    zone_id         UUID PRIMARY KEY,
    name            VARCHAR(255),
    boundary        GEOMETRY(POLYGON, 4326),
    zone_type       VARCHAR(50),
    created_at      TIMESTAMP DEFAULT NOW()
);
```

### S2 Geometry (Google's Spatial Index)

```
# S2 Cell Hierarchy
Level 0:  ~5,000 km cells (continent)
Level 6:  ~1,000 km cells (country)
Level 10: ~10 km cells (city)
Level 15: ~100 m cells (neighborhood)
Level 20: ~1 m cells (street)

# Entity stored in multiple S2 cells at different levels
# Enables efficient proximity search at various distances
```

---

## Scaling Tiers

### Tier 1: 1K - 10K Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | 2 EC2 (t3.large) |
| **Database** | Redis GEO (single) |
| **Persistent** | PostgreSQL + PostGIS |
| **Queue** | Redis Streams |
| **ETA** | Google Maps API |

### Tier 2: 10K - 1M Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | ECS (10-30 containers) |
| **Database** | Redis Cluster (6 nodes) |
| **Persistent** | PostgreSQL + PostGIS (read replicas) |
| **Queue** | Kafka (3 brokers) |
| **Search** | Elasticsearch (geo queries) |
| **ETA** | Mapbox / OSRM |

### Tier 3: 1M - 10M+ Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | Multi-region K8s (200+ pods) |
| **Database** | Redis Cluster (30+ nodes) |
| **Persistent** | PostgreSQL + PostGIS (sharded) |
| **Queue** | Kafka (15+ brokers) |
| **Index** | S2 Cells + Quadtree |
| **ETA** | Custom routing engine |

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Single API with PostGIS and Redis GEO, one grid, nearby search by SQL distance. | ~$150 |
| **1,001 – 100,000 req/s** | Split venue, review and proximity services. Redis GEO shards, PostgreSQL/Elasticsearch search, Kafka location updates, read replicas. | ~$4K |
| **100,001 – 1,000,000 req/s** | Geo-hashed search shards, dynamic location ingestion, candidate-cell fan-out, ranking service, per-cell cache. | ~$40K |
| **1,000,000+ req/s** | Global geo-cell clusters, streaming location updates, multi-resolution H3 indexes, edge caching, local failover. | ~$220K |

### Optimize Further

- Query only neighboring geohash cells and deduplicate the results.
- Cache popular area searches.
- Update locations in batches instead of one write per ping.

## Key Design Decisions

### 1. Why Redis GEO over PostGIS for Hot Queries?

- Redis GEO: `GEOSEARCH` is O(N + log M) for N members inside the searched area and M matches — fast because the cell is small, not because the command is O(log N) in the index
- A radius hit is straight-line distance: road distance and travel time need a routing step, so keep "nearby" and "reachable in 10 minutes" as separate queries
- PostGIS `ST_DWithin` can use a spatial index, but its units follow the geometry type and SRID (geography defaults to metres on the spheroid)
- Use Redis for hot nearby searches, PostGIS for complex spatial queries

### 2. Why S2 Cells over Geohashing?

- S2 cells are hierarchical (multi-level)
- Better for variable-radius searches
- Used by Google Maps internally
- Supports polygon containment checks

### 3. Why Kafka for Location Updates?

- 100M+ updates/minute needs durable queue
- Decouples ingestion from processing
- Enables replay for index rebuilding

### 4. Location Update Frequency

- Moving vehicles: every 4 seconds (Uber standard)
- Walking users: every 30 seconds
- Stationary users: every 5 minutes
- Battery-aware adaptive frequency

### 5. Write-Behind Pattern

- Write to Redis immediately (fast)
- Async batch write to PostgreSQL (durable)
- 5-10 second delay acceptable for persistent store

---

## Failure Modes & Recovery
What can go wrong in production, and how the system detects and recovers:

| Failure | Impact | Recovery |
| --------- | -------- | ---------- |
| Geohash edge case | Venues near boundary missed | Search 8 neighboring cells, Haversine fallback |
| Redis GEO stale | Closed venue still shows | TTL on data, periodic re-indexing |
| Venue data inconsistency | Rating differs search vs detail | Single source PostgreSQL, cache invalidation |
| Search spike lunch hours | Search takes > 500ms | Auto-scale replicas, CDN cache popular areas |
| Maps API quota exceeded | Directions unavailable | Cached routes, basic distance fallback |
| Review spam attack | Fake reviews flood venue | Rate limiting, ML spam detection |

---

## Cost Estimation (1M Users)
Rough monthly cost of running this design for one million users:

| Component | Specification | Monthly Cost |
| ----------- | -------------- | ------------- |
| API Servers | 20x c5.xlarge | $2,800 |
| PostgreSQL + PostGIS | db.r5.xlarge + 3 replicas | $4,800 |
| Redis GEO Cluster | 6x cache.r5.xlarge | $4,800 |
| Elasticsearch | 15x m5.xlarge | $6,300 |
| Google Maps API | 20M requests/day | $6,000 |
| CDN | 20TB/month transfer | $1,600 |
| Venue Data Pipeline | Kafka + workers | $2,400 |
| **Total** | | **~$28,700/month** |

---

## Trade-off Analysis
The alternatives considered, and which one won and why:

| Approach A | Approach B | Winner | Reason |
| ----------- | ----------- | -------- | -------- |
| Redis GEO | PostGIS | Redis GEO | Sub-ms proximity queries |
| Geohash | Quadtree | Geohash | Simpler, better for distributed systems |
| Haversine | Euclidean | Haversine | Accurate for earth-surface distances |
| Elasticsearch | PostgreSQL | Elasticsearch | Better geo-query support |
| Redis cache | Database cache | Redis | Sub-ms cached results |

---

## Key Metrics to Monitor
The metrics that signal system health, with alert thresholds:

| Metric | Target |
| -------- | -------- |
| Nearby search latency (p99) | < 100ms |
| Location update latency | < 50ms |
| Location accuracy | < 10 meters |
| ETA accuracy | +/- 2 minutes |
| Geofence trigger latency | < 5s |
| API response time (p99) | < 200ms |
| Location updates per second | 1M+ |
| Nearby query throughput | 10K+ qps |
| System availability | 99.95% |
| Redis GEO query latency | < 10ms |

---

## Deep Dive Prompts

- How does Geohash index enable fast proximity queries?
- How do you calculate accurate distance using Haversine formula?
- How do you handle cache invalidation for location-based data?
- How do you scale to 100M+ venue searches per day?

---

## Key Techniques & Patterns
The recurring techniques and patterns this design applies, mapped to where they are used:

| Technique | Description | Used In |
| ----------- | ------------- | ---------- |
| Geohash Indexing | Prefix cell plus eight neighbours; precision 6 is roughly 1.2 km by 0.6 km, so radius search is a prefix scan | Search |
| Quadtree for Spatial Queries | Recursive subdivision that adapts to density, which a fixed grid cannot | Search |
| Redis GEO Commands | GEOADD and GEOSEARCH over a geohash-encoded sorted set, the hot-path implementation | Hot path |
| Geofencing | Point-in-polygon (ray casting) plus an R-tree when there are many polygons per query | Zones |
| Haversine Distance | Great-circle filter before any exact road distance, which is orders of magnitude cheaper | Ranking |
| Geospatial Sharding | Shard by cell prefix and give dense cities their own shards instead of hashing users | Scale |

## Common Interview Follow-ups

**Q: How do you handle geohash edge cases?**
A: Search 8 neighboring cells, Haversine fallback, bounding box query

**Q: How do you scale to 100K+ queries/sec?**
A: Redis GEO O(log N), CDN cache popular areas, read replicas

**Q: How do you keep venue data fresh?**
A: TTL invalidation, periodic re-indexing, crowd-sourced updates

---

## Low-Level Design (LLD) - Algorithms & Data Structures

### 1. Geohash Algorithm

```js
class GeoService {
  // Find nearby venues using Redis GEO
  // Time Complexity: O(log N + M) where M = results
  constructor(redisClient) {
    this.r = redisClient;
  }

  async findNearby(lat, lon, radiusKm = 5) {
    const results = await this.r.georadius(
      'venues:locations', lon, lat, radiusKm, 'km', 'WITHDIST', 'ASC'
    );

    const venues = [];
    for (const [venueId, distance] of results.slice(0, 50)) {
      const details = await this.r.hgetall('venue:' + venueId);
      if (details && Object.keys(details).length > 0) {
        venues.push({ venueId, distance: parseFloat(distance), ...details });
      }
    }
    return venues;
  }

  async addVenue(venueId, lat, lon, metadata) {
    await this.r.geoadd('venues:locations', lon, lat, venueId);
    await this.r.hset('venue:' + venueId, metadata);
  }

  async getDistance(venue1, venue2) {
    return this.r.geodist('venues:locations', venue1, venue2, 'km');
  }
}

const geo = new GeoService(); console.log("Geo service ready");
```

### 2. Haversine Distance Formula

```js
function haversineDistance(lat1, lng1, lat2, lng2) {
  // Great-circle distance in kilometres. Fast enough for candidate filtering,
  // then confirm with an exact routing distance if the product needs one.
  const R = 6371.0088; // mean Earth radius, km
  const toRad = deg => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Bangalore -> Chennai is ~290 km as the crow flies.
console.log('km:', haversineDistance(12.9716, 77.5946, 13.0827, 80.2707).toFixed(1));
```

### 3. Quadtree (Spatial Index)

```js
class Quadtree {
  // Recursively subdivide the plane into 4 quadrants; each node holds one point.
  // Query cost is O(log n) for evenly spread data, O(n) worst case for a hot cluster.
  constructor(bounds, capacity = 4) {
    this.bounds = bounds; // { minLat, minLng, maxLat, maxLng }
    this.capacity = capacity;
    this.points = [];
    this.children = null;
  }

  insert(point) {
    if (!this.contains(point)) return false;
    if (!this.children && this.points.length < this.capacity) {
      this.points.push(point);
      return true;
    }
    if (!this.children) this.subdivide();
    return this.children.some(child => child.insert(point));
  }

  subdivide() {
    const { minLat, minLng, maxLat, maxLng } = this.bounds;
    const midLat = (minLat + maxLat) / 2;
    const midLng = (minLng + maxLng) / 2;
    this.children = [
      new Quadtree({ minLat: midLat, minLng, maxLat, maxLng: midLng }, this.capacity),
      new Quadtree({ minLat: midLat, minLng: midLng, maxLat, maxLng }, this.capacity),
      new Quadtree({ minLat, minLng, maxLat: midLat, maxLng: midLng }, this.capacity),
      new Quadtree({ minLat, minLng: midLng, maxLat: midLat, maxLng }, this.capacity),
    ];
    for (const p of this.points) this.children.some(child => child.insert(p));
    this.points = [];
  }

  contains({ lat, lng }) {
    const { minLat, minLng, maxLat, maxLng } = this.bounds;
    return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
  }

  query(area, found = []) {
    if (!this.intersects(area)) return found;
    for (const p of this.points) if (this.inArea(p, area)) found.push(p);
    if (this.children) for (const child of this.children) child.query(area, found);
    return found;
  }

  intersects(area) {
    const { minLat, minLng, maxLat, maxLng } = this.bounds;
    return !(area.maxLat < minLat || area.minLat > maxLat || area.maxLng < minLng || area.minLng > maxLng);
  }

  inArea(p, area) {
    return p.lat >= area.minLat && p.lat <= area.maxLat && p.lng >= area.minLng && p.lng <= area.maxLng;
  }
}

const tree = new Quadtree({ minLat: 12.8, minLng: 77.4, maxLat: 13.2, maxLng: 77.8 });
[[12.97, 77.59, 'driver-1'], [12.99, 77.61, 'driver-2'], [13.10, 77.70, 'driver-3']]
  .forEach(([lat, lng, id]) => tree.insert({ lat, lng, id }));
console.log('nearby:', tree.query({ minLat: 12.9, minLng: 77.5, maxLat: 13.0, maxLng: 77.65 }).map(p => p.id));
```

### 4. S2 Cell ID (Google's Spatial Index)

```js
function getS2Cell(lat, lng, level = 15) {
  // Cell-refinement stand-in: S2 partitions the sphere into 4^level cells.
  // This uses a geohash prefix as the cell key, which has the same property that
  // matters here — parent cells contain their children, so prefix lookup = neighbour search.
  const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';
  const bitsPerChar = 5;
  const totalBits = Math.max(1, Math.min(level * 2, 60));
  let evenBit = true;
  let bit = 0;
  let ch = 0;
  let hash = '';
  let [minLat, maxLat, minLng, maxLng] = [-90, 90, -180, 180];

  while (hash.length * bitsPerChar < totalBits) {
    if (evenBit) {
      const mid = (minLng + maxLng) / 2;
      if (lng >= mid) { ch = (ch << 1) + 1; minLng = mid; } else { ch <<= 1; maxLng = mid; }
    } else {
      const mid = (minLat + maxLat) / 2;
      if (lat >= mid) { ch = (ch << 1) + 1; minLat = mid; } else { ch <<= 1; maxLat = mid; }
    }
    evenBit = !evenBit;
    if (++bit === bitsPerChar) { hash += BASE32[ch]; bit = 0; ch = 0; }
  }
  return { cell: hash, bounds: { minLat, maxLat, minLng, maxLng } };
}

const cell = getS2Cell(12.9716, 77.5946, 15);
console.log('cell:', cell.cell, '| parent shares the prefix:', cell.cell.slice(0, 4));
```

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — proximity service lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [payment system](system-design-payment-system.md) · [All guides](README.md) · [rate limiter](system-design-rate-limiter.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
