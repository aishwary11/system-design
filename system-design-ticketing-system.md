<a id="top"></a>

<div align="center">

<sub>E-COMMERCE & BOOKING</sub>

# System Design: Ticketing / Hotel Reservation System (BookMyShow)

<sub>16 SECTIONS · 6 MIN READ · 1 DIAGRAM · 4 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — A ticket booking and hotel reservation platform supporting search, availability checking, seat/room selection, reservation with concurrency control, payment processing, and booking confirmation.

## Start here (plain English)

**What it does.** Sells seats or rooms for events and stays, holding inventory while a buyer pays.

**Think of it like.** A box office with a seat map: the clerk puts a temporary "reserved" sticker on your seat, then removes it if you do not pay.

**Why it's hard.** Flash sales put 50K+ users on one event, and a hold that never expires or a payment that arrives twice both break inventory.

**The core idea.** Make the hold an atomic, expiring row in the authoritative store; treat the Redis lock as a contention reducer, not the correctness boundary.

**Watch out for.** A cache-only hold can oversell after a failover. The database constraint is the source of truth.

**Before this doc.** [Pessimistic locking](GLOSSARY.md#pessimistic-locking) · [Idempotency](system-design-concepts.md#10-idempotency)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [IRCTC](system-design-irctc.md) · [E-commerce](system-design-ecommerce.md)

**Terms.** [pessimistic locking](GLOSSARY.md#pessimistic-locking) · [lease](GLOSSARY.md#lease) · [idempotency](GLOSSARY.md#idempotency) · [saga](GLOSSARY.md#saga)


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

A ticket booking and hotel reservation platform supporting search, availability checking, seat/room selection, reservation with concurrency control, payment processing, and booking confirmation.

### Key Numbers

| Metric | Value |
| :--- | :--- |
| **monthly active users** | 50M+ |
| **events/shows** | 100K+ |
| **Peak** | 50K+ concurrent users during flash sales |
| **tickets sold per day** | 1M+ |

---

## Requirements

### Functional Requirements

- Search/browse events
- Select seats from seating chart
- Reserve seats during checkout
- Process payment and generate QR
- Transfer or resell tickets

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | Seat select < 200ms |
| **Throughput** | 100K tickets/min flash sales |
| **Availability** | 99.99% uptime |
| **Consistency** | Strong for seat booking |
| **Scale** | 10M+ events, 500M+ tickets/year |

---

## High-Level Architecture

### Architecture Diagram

![Ticketing System — System Architecture](diagrams/system-design/ticketing-system.svg)

**Interactive:** [Open diagram](diagrams/system-design/ticketing-system.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. User selects event - Seat Service returns advisory availability from Redis; the database is authoritative
2. User selects seat - Inventory Service atomically creates a hold in the authoritative store with an owner and expiry; a Redis lock may reduce contention but is not the correctness boundary
3. User confirms - Booking Service conditionally transitions the unexpired hold to a reservation in one transaction
4. Payment Service processes with a stable idempotency key; ambiguous outcomes are queried/reconciled before retrying
5. On confirmed payment - transactional outbox publishes the event; consumers deduplicate before ticket generation (QR code)
6. Hold expiry - a worker conditionally expires the DB hold and releases inventory; TTL/cleanup is recovery, not the only source of truth
7. Notifications: booking confirmation, reminder, cancellation

## Microservices

### 1. Auth Service

- **Responsibility**: User registration, login, OAuth, role-based access
- **Tech**: Node.js / Go
- **DB**: PostgreSQL

### 2. Search Service

- **Responsibility**: Event/show search, autocomplete, filters (date, genre, location)
- **Tech**: Go / Python
- **DB**: Elasticsearch
- **Cache**: Redis (popular searches)

### 3. Inventory Service (Critical)

- **Responsibility**: Seat/room availability, real-time inventory, pricing, hold management
- **Tech**: Java / Go
- **DB**: PostgreSQL (ACID transactions, authoritative inventory)
- **Pattern**: Atomic conditional update on availability (`WHERE seats_available >= n AND version = ?`); Redis locks are advisory hints for contention only, never the authority

### 4. Booking Service (Critical)

- **Responsibility**: Seat selection, temporary hold, booking lifecycle, cancellation
- **Tech**: Java / Spring Boot
- **DB**: PostgreSQL (ACID transactions)
- **Cache**: Redis (seat locks with TTL)

### 5. Payment Service

- **Responsibility**: Payment processing, refunds, invoice generation
- **Tech**: Java / Spring Boot
- **DB**: PostgreSQL (financial records)
- **Integrations**: Stripe, Razorpay, Google Pay

### 6. Notification Service

- **Responsibility**: Booking confirmation, reminders, cancellation alerts
- **Tech**: Node.js
- **Channels**: Email (SendGrid), SMS (Twilio), Push (FCM)

### 7. Analytics Service

- **Responsibility**: Sales dashboards, demand forecasting, revenue reporting
- **Tech**: Python
- **DB**: ClickHouse, S3 (data lake)

---

## Database Design

### PostgreSQL

```sql
-- Events/Shows
CREATE TABLE events (
    event_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title           VARCHAR(255) NOT NULL,
    type            VARCHAR(50), -- movie, concert, sport, hotel
    venue           VARCHAR(255),
    city            VARCHAR(100),
    event_date      TIMESTAMP NOT NULL,
    total_seats     INT NOT NULL,
    available_seats INT NOT NULL,
    base_price      DECIMAL(10,2),
    status          VARCHAR(20) DEFAULT 'active',
    created_at      TIMESTAMP DEFAULT NOW()
);

-- Seats/Rooms
CREATE TABLE seats (
    seat_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id        UUID REFERENCES events(event_id),
    section         VARCHAR(10),
    row_label       VARCHAR(5),
    seat_number     VARCHAR(10),
    seat_type       VARCHAR(20), -- premium, standard, vip
    price           DECIMAL(10,2),
    status          VARCHAR(20) DEFAULT 'available',
    version         INT DEFAULT 1,
    UNIQUE(event_id, section, row_label, seat_number)
);

-- Reservations (Temporary Hold)
CREATE TABLE reservations (
    reservation_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL,
    event_id        UUID REFERENCES events(event_id),
    seat_ids        UUID[] NOT NULL,
    status          VARCHAR(20) DEFAULT 'held',
    held_until      TIMESTAMP NOT NULL,
    total_amount    DECIMAL(10,2),
    created_at      TIMESTAMP DEFAULT NOW()
);

-- Bookings (Confirmed)
CREATE TABLE bookings (
    booking_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL,
    event_id        UUID REFERENCES events(event_id),
    seat_ids        UUID[] NOT NULL,
    reservation_id  UUID REFERENCES reservations(reservation_id),
    status          VARCHAR(20) DEFAULT 'confirmed',
    total_amount    DECIMAL(10,2),
    payment_id      UUID,
    booked_at       TIMESTAMP DEFAULT NOW()
);

-- Optimistic locking for seat updates
UPDATE seats
SET status = 'held', version = version + 1
WHERE seat_id = ? AND status = 'available' AND version = ?;
```

### Redis (Distributed Locks & Inventory)

```
# Seat lock (10 minute TTL)
SETNX lock:seat:{seat_id} {user_id}
EXPIRE lock:seat:{seat_id} 600

# Inventory counter per event
HINCRBY event:{event_id}:inventory {section} -1

# Rate limiting per user
ZADD ratelimit:{user_id} {timestamp} {request_id}

# Reservation TTL
SETEX reservation:{reservation_id} 600 {json_data}
```

---

## Scaling Tiers

### Tier 1: 1K - 10K Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | 2 EC2 (t3.large) |
| **Database** | PostgreSQL RDS (single) |
| **Cache** | Redis (single) |
| **Search** | PostgreSQL FTS |
| **Queue** | Redis Streams |
| **Payment** | Stripe |

### Tier 2: 10K - 1M Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | ECS (10-30 containers) |
| **Database** | PostgreSQL (r5.xlarge, 3 read replicas) |
| **Cache** | Redis Cluster (6 nodes) |
| **Search** | Elasticsearch (3 nodes) |
| **Queue** | Kafka (3 brokers) |
| **Locking** | Redis distributed locks |

### Tier 3: 1M - 10M+ Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | Multi-region K8s (200+ pods) |
| **Database** | PostgreSQL (Citus sharding) |
| **Cache** | Redis Cluster (20+ nodes) |
| **Search** | Elasticsearch Cross-Cluster |
| **Queue** | Kafka (9+ brokers) |
| **Inventory** | Event-sourced inventory |

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Monolith with PostgreSQL seat map and Redis hold, synchronous payment, simple queue screen. | ~$200 |
| **1,001 – 100,000 req/s** | Split seat, inventory, booking, payment and ticket generation. Database-authoritative holds, Kafka outbox, Redis advisory cache. | ~$6K |
| **100,001 – 1,000,000 req/s** | Shard inventory by event and venue, conditional database holds, waiting-room admissions, payment idempotency, QR generation workers. | ~$55K |
| **1,000,000+ req/s** | Event-cell clusters, multi-region DR, hot-event waiting rooms, seat allocation shards, ticket fraud checks. | ~$300K |

### Optimize Further

- Use a waiting-room queue before seat selection.
- Hold seats with a conditional database update and TTL.
- Generate QR tickets asynchronously from outbox events.

## Key Design Decisions

### 1. Why Optimistic Locking Over Pessimistic?

- Pessimistic locks block other users (bad for flash sales)
- Optimistic: try update, retry on version conflict
- Works well when conflicts are rare (< 5%)

### 2. Why Temporary Hold (Reservation)?

- Seat held for 10 minutes during checkout
- Prevents seat from being sold to another user
- Auto-release if payment not completed (TTL expiry)

### 3. Why Event-Sourcing for Inventory?

- Every inventory change is an immutable event
- Easy to audit and replay
- Handles flash sale spikes gracefully

### 4. Flash Sale Strategy

- Queue users during high demand
- Show queue position and estimated wait time
- Use virtual waiting room (CloudFlare Waiting Room)

### 5. Payment-Booking Consistency

- Saga pattern: Reserve -> Pay -> Confirm
- If payment fails, release hold
- Idempotency key prevents double charges

---

## Failure Modes & Recovery
What can go wrong in production, and how the system detects and recovers:

| Failure | Impact | Recovery |
| --------- | -------- | ---------- |
| Seat double-sell flash sale | Two users get same seat | Atomic conditional hold + authoritative uniqueness/transaction; Redis locks are advisory only |
| Payment timeout after hold | Seat locked but payment fails | Hold timer 10 min, auto release |
| Bot scalper bypasses rate limit | Bots buy all tickets | CAPTCHA, device fingerprinting |
| QR code duplication | Two people use same ticket | Cryptographic QR, scan-at-venue verify |
| Seat hold race condition | Two users hold same seat | Atomic conditional update/unique constraint in authoritative DB; use Redis only as an optimization |
| Refund delay | Refunded but seat not released | Saga pattern, auto seat release |

---

## Cost Estimation (1M Users)
Rough monthly cost of running this design for one million users:

| Component | Specification | Monthly Cost |
| ----------- | -------------- | ------------- |
| API Servers | 15x c5.xlarge | $2,100 |
| PostgreSQL | db.r5.2xlarge + 3 replicas | $6,000 |
| Redis Cluster | 6x cache.r5.xlarge | $4,800 |
| Kafka Cluster | 6x kafka.m5.large | $2,400 |
| Elasticsearch | 10x m5.xlarge | $4,200 |
| Payment Gateway | Stripe fees ~2.9% | variable |
| QR Code Service | 3x c5.large | $420 |
| Seat Hold Service | 5x c5.xlarge | $700 |
| CDN | 10TB/month transfer | $800 |
| **Total** | | **~$21,420/month** |

---

## Trade-off Analysis
The alternatives considered, and which one won and why:

| Approach A | Approach B | Winner | Reason |
| ----------- | ----------- | -------- | -------- |
| Optimistic locking | Pessimistic locking | Optimistic | Better concurrency for seat selection |
| Redis queue | Database queue | Redis | Sub-ms queue operations |
| HMAC QR | UUID QR | HMAC QR | Tamper-proof, verifiable offline |
| Stripe | PayPal | Stripe | Better API for ticketing |
| Kafka | SQS | Kafka | Ordered event processing |

---

## Key Metrics to Monitor
The metrics that signal system health, with alert thresholds:

| Metric | Target |
| -------- | -------- |
| Seat lock acquisition time | < 100ms |
| Booking success rate | > 99.9% |
| Double-booking incidents | 0 |
| Payment success rate | > 99.5% |
| Search latency (p99) | < 300ms |
| API response time (p99) | < 200ms |
| Flash sale throughput | 50K+ concurrent |
| Reservation expiry accuracy | 100% |
| System availability | 99.95% |
| Inventory accuracy | > 99.99% |

---

## Deep Dive Prompts

- How do you prevent double-booking for seats during flash sales?
- How does the virtual waiting room handle 100x traffic spikes?
- How do you generate tamper-proof QR codes for tickets?
- How do you handle seat locks with optimistic concurrency?

---

## Key Techniques & Patterns
The recurring techniques and patterns this design applies, mapped to where they are used:

| Technique | Description | Used In |
| ----------- | ------------- | ---------- |
| Seat Locking with Redis | SET seat:{id} {user} NX PX 300000 holds a seat, then the database confirms it | Booking |
| Optimistic Concurrency Control | Version check or WHERE status = free; the loser retries a different seat instead of blocking | Booking |
| Payment Saga Pattern | Lock, pay, confirm, with the lock released by compensation when payment fails | Checkout |
| Real-time Seat Updates (WebSocket) | Seat-state deltas broadcast to viewers, who reconcile the full map on reconnect | UI |
| Idempotency Keys | One hold and one confirm per attempt id, so a retried click cannot take two seats | API |
| Rate Limiting for Flash Sales | A virtual waiting room (Ticketmaster and Queue-it document this) plus per-user caps | Edge |

## Common Interview Follow-ups

**Q: How do you prevent seat double-sell?**
A: Optimistic locking, 10-min seat hold TTL, atomic check-and-hold distributed lock

**Q: How does seat hold timer work?**
A: Redis TTL, background job releases expired holds, payment required within window

**Q: How do you handle bot scalpers?**
A: CAPTCHA, device fingerprinting, velocity rate limiting, behavioral analysis

---

## Low-Level Design (LLD) - Algorithms & Data Structures

### 1. Optimistic Locking (Seat Booking)

```js
class SeatLock {
  constructor(redisClient, dbClient) { this.r = redisClient; this.db = dbClient; }
  async lockSeat(eventId, seatId, userId, ttl = 600) {
    // DB is authoritative: claim only an available seat in one conditional write.
    // The production transaction should also create a durable hold_id/expiry.
    const hold = await this.db.createSeatHold({ eventId, seatId, userId, ttlSeconds: ttl });
    if (!hold) return { locked: false, reason: 'seat_unavailable' };
    // Optional cache/lock hint; failure here must not undo a committed DB hold.
    return { locked: true, holdId: hold.id, expiresAt: hold.expiresAt };
  }
  async unlockSeat(eventId, seatId, userId, holdId) {
    // Compare owner + hold generation and release only if the hold is still active.
    return this.db.releaseSeatHold({ eventId, seatId, userId, holdId });
  }
  async confirmBooking(eventId, seatId, userId, holdId) {
    // Atomic DB transition: active, unexpired hold owned by user -> booked.
    return this.db.confirmSeatHold({ eventId, seatId, userId, holdId });
  }
}

const event = new EventService(); console.log("Event service ready");
```

### 2. Flash Sale Queue (Virtual Waiting Room)

```js
class FlashSaleQueue {
  // Virtual waiting room: everyone gets a position, only N are admitted per second.
  // Position tokens are signed so a user cannot jump the queue by editing a header.
  constructor({ admitPerSecond = 200, maxQueueSize = 500000, ttlSeconds = 900 } = {}) {
    this.admitPerSecond = admitPerSecond;
    this.maxQueueSize = maxQueueSize;
    this.ttl = ttlSeconds;
    this.queue = [];
    this.admitted = new Map(); // token -> expiresAt
    this.sequence = 0;
  }

  enqueue(userId, now = Date.now()) {
    if (this.queue.length >= this.maxQueueSize) return { ok: false, reason: 'sold_out_or_queue_full' };
    // Idempotent: a refresh returns the same position instead of queueing twice.
    const existing = this.queue.find(e => e.userId === userId);
    if (existing) return { ok: true, position: existing.position, token: existing.token };

    const entry = { userId, position: ++this.sequence, enqueuedAt: now, token: this.sign(userId, now) };
    this.queue.push(entry);
    return { ok: true, position: entry.position, token: entry.token, etaSeconds: Math.ceil(entry.position / this.admitPerSecond) };
  }

  admit(now = Date.now()) {
    // Called once per second by the admission controller.
    const batch = this.queue.splice(0, this.admitPerSecond);
    for (const entry of batch) this.admitted.set(entry.token, now + this.ttl * 1000);
    return batch.map(e => e.userId);
  }

  canEnter(token, now = Date.now()) {
    const expiresAt = this.admitted.get(token);
    return Boolean(expiresAt && expiresAt > now);
  }

  sign(userId, at) {
    let h = 2166136261;
    for (const ch of `${userId}:${at}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return `${userId}.${at}.${h.toString(36)}`;
  }
}

const room = new FlashSaleQueue({ admitPerSecond: 2 });
console.log(room.enqueue('u1'), room.enqueue('u2'));
console.log('admitted:', room.admit(), 'can enter u1:', room.canEnter(room.enqueue('u1').token));
```

### 3. Seat Hold with TTL

```js
function hold_seat(seat_id, user_id, ttl_seconds = 600) {
    // Hold a seat for a limited time to prevent orphaned reservations
    // 1. Check whether the seat is already held by someone else
    // 2. If available, write a lock with TTL
    // 3. Return success or conflict

    if (seat_is_available(seat_id)) {
        set_seat_lock(seat_id, user_id, ttl_seconds);
        return "held";
    }
    return "conflict";
}
```

### 4. Payment-Order Saga Pattern

```js
class BookingSaga {
    // Saga pattern for booking flow:
    // 1. Hold seats
    // 2. Process payment
    // 3. Confirm booking
    // 4. If any step fails, compensate (rollback)
    // 5. Emit audit events for reconciliation
}
```

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — ticketing system lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [stock exchange](system-design-stock-exchange.md) · [All guides](README.md) · [tinder](system-design-tinder.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
