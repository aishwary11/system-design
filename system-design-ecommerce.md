<a id="top"></a>

<div align="center">

<sub>E-COMMERCE & BOOKING</sub>

# System Design: E-Commerce Platform (Amazon)

<sub>16 SECTIONS · 7 MIN READ · 2 DIAGRAMS · 4 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — An e-commerce platform supporting product search, shopping cart, inventory management, order processing, payment, shipping, and reviews for millions of products and users.

## Start here (plain English)

**What it does.** Product catalog, search, cart, checkout, inventory, payment, and order management for millions of shoppers.

**Think of it like.** A department store where the shelf, the cash register, and the stockroom are separate systems that must agree on what is actually for sale.

**Why it's hard.** Browse traffic is huge and tolerant of staleness; checkout is small and must be exactly right.

**The core idea.** Split the read path (cache plus search index) from the write path (authoritative database plus inventory reservation), and make the order boundary a transaction.

**Watch out for.** Decrementing inventory when the order is placed is too late. The reserve must happen before payment, or you sell stock you do not have.

**Before this doc.** [Caching strategies](system-design-concepts.md#16-caching-strategies) · [Saga pattern](system-design-concepts.md#8-saga-pattern)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [Payment system](system-design-payment-system.md) · [Ticketing system](system-design-ticketing-system.md)

**Terms.** [cache-aside](GLOSSARY.md#cache-aside) · [saga](GLOSSARY.md#saga) · [idempotency](GLOSSARY.md#idempotency) · [optimistic locking](GLOSSARY.md#optimistic-locking)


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

An e-commerce platform supporting product search, shopping cart, inventory management, order processing, payment, shipping, and reviews for millions of products and users.

### Key Numbers

| Metric | Value |
| :--- | :--- |
| **active users** | 300M+ |
| **products** | 350M+ |
| **orders per minute (peak)** | 66K+ |
| **$** | 800B+ annual GMV |

---

## Requirements

### Functional Requirements

- Search products with filters
- Cart and checkout with payment methods
- Track order status to delivery
- Real-time inventory updates
- Product reviews with ratings

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | Search < 200ms, checkout < 3s |
| **Throughput** | 100K orders/min peak |
| **Availability** | 99.99% uptime |
| **Consistency** | Strong for inventory |
| **Scale** | 300M+ products, 200M+ customers |

---

## High-Level Architecture

### Architecture Diagram

![Ecommerce — System Architecture](diagrams/system-design/ecommerce.svg)

**Interactive:** [Open diagram](diagrams/system-design/ecommerce.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. User browses products through the API Gateway - Product Service reads from Redis cache
2. Add to cart - Cart Service stores in Redis (TTL = 7 days)
3. Checkout - Order Service creates order (ACID transaction)
4. Payment Service processes via Stripe/Razorpay with idempotency
5. Inventory Service decrements stock (optimistic locking)
6. Kafka events: order_placed - Warehouse, Shipping, Notifications
7. Analytics pipeline: conversion funnel, revenue dashboard

### Order State Machine

The order is a state machine, not a status column updated from six services. Every transition is guarded (`reserved → paid` requires a captured authorization), and every failure path has a defined compensation: an expired hold releases stock, a decline keeps the cart alive for a retry, a cancellation after payment issues a reversal entry. Terminal states are terminal — nothing reopens a cancelled order, which is what makes the transitions safe to retry.

![Order Lifecycle — Stock Hold, Payment, Fulfilment, Compensation](diagrams/system-design/order-lifecycle.lifecycle.svg)

**Interactive:** [Open diagram](diagrams/system-design/order-lifecycle.lifecycle.html) · pan/zoom · search · dark/light · export

## Microservices

### 1. Product Service

- **Responsibility**: Product catalog, categories, pricing, product details, seller management
- **Tech**: Java / Spring Boot
- **DB**: PostgreSQL (product data), S3 (product images)

### 2. Search Service

- **Responsibility**: Full-text search, filters, autocomplete, personalized search
- **Tech**: Python / Go
- **DB**: Elasticsearch (product indexing)
- **Cache**: Redis (popular searches)

### 3. Cart Service

- **Responsibility**: Shopping cart management, price calculation, coupon application
- **Tech**: Node.js / Go
- **DB**: Redis (cart data, TTL-based)
- **Pattern**: Session-based cart, logged-in cart persisted to DB

### 4. Inventory Service (Critical)

- **Responsibility**: Stock tracking, reservation, availability checking, warehouse management
- **Tech**: Java / Go
- **DB**: PostgreSQL (ACID for stock)
- **Pattern**: Optimistic locking for stock updates

### 5. Order Service (Critical)

- **Responsibility**: Order creation, order lifecycle, status tracking, cancellation
- **Tech**: Java / Spring Boot
- **DB**: PostgreSQL (ACID for orders)
- **Pattern**: Order state machine (pending -> confirmed -> shipped -> delivered)

### 6. Payment Service

- **Responsibility**: Payment processing, refunds, gift cards, wallets
- **Tech**: Java / Spring Boot
- **DB**: PostgreSQL (financial records)
- **Integrations**: Stripe, PayPal, Razorpay

### 7. Shipping Service

- **Responsibility**: Shipping calculation, carrier integration, tracking, delivery estimation
- **Tech**: Go
- **DB**: PostgreSQL
- **Integrations**: FedEx, UPS, DHL APIs

### 8. Review Service

- **Responsibility**: Product reviews, ratings, helpful votes, review moderation
- **Tech**: Go
- **DB**: PostgreSQL (reviews), Redis (rating cache)

### 9. Notification Service

- **Responsibility**: Order confirmations, shipping updates, promotional emails
- **Tech**: Node.js
- **Queue**: Kafka consumer
- **Channels**: Email (SendGrid), SMS (Twilio), Push (FCM)

---

## Database Design

### PostgreSQL

```sql
-- Products
CREATE TABLE products (
    product_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_id       UUID NOT NULL,
    title           VARCHAR(500) NOT NULL,
    description     TEXT,
    category_id     UUID,
    price           DECIMAL(10,2) NOT NULL,
    currency        VARCHAR(3) DEFAULT 'USD',
    stock_quantity  INT NOT NULL DEFAULT 0,
    images          TEXT[],
    attributes      JSONB,
    rating_avg      DECIMAL(3,2) DEFAULT 0,
    rating_count    INT DEFAULT 0,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMP DEFAULT NOW()
);

-- Orders
CREATE TABLE orders (
    order_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL,
    status          VARCHAR(20) DEFAULT 'pending',
    total_amount    DECIMAL(10,2) NOT NULL,
    shipping_address JSONB,
    payment_id      UUID,
    created_at      TIMESTAMP DEFAULT NOW()
);

-- Order Items
CREATE TABLE order_items (
    item_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id        UUID REFERENCES orders(order_id),
    product_id      UUID NOT NULL,
    quantity        INT NOT NULL,
    unit_price      DECIMAL(10,2) NOT NULL,
    total_price     DECIMAL(10,2) NOT NULL
);

-- Inventory (Optimistic Locking)
CREATE TABLE inventory (
    product_id      UUID PRIMARY KEY REFERENCES products(product_id),
    stock_quantity  INT NOT NULL,
    reserved        INT DEFAULT 0,
    version         INT DEFAULT 1,
    warehouse_id    UUID
);
```

### Redis (Cart & Caching)

```
# Shopping cart (Hash per user)
HSET cart:{user_id} {product_id} {quantity}

# Stock reservation (temporary)
SETEX reserve:{product_id}:{user_id} 900 {quantity}

# Product cache
SETEX product:{product_id} 3600 {json}

# Popular products
ZADD trending {score} {product_id}
```

---

## Scaling Tiers

### Tier 1: 1K - 10K Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | 2-4 EC2 (t3.large) |
| **Database** | PostgreSQL RDS |
| **Cache** | Redis (single) |
| **Search** | PostgreSQL FTS |
| **Queue** | Redis Streams |
| **Payment** | Stripe |

### Tier 2: 10K - 1M Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | ECS (20-50 containers) |
| **Database** | PostgreSQL (r5.xlarge, read replicas) |
| **Cache** | Redis Cluster (6 nodes) |
| **Search** | Elasticsearch (6 nodes) |
| **Queue** | Kafka (3 brokers) |
| **CDN** | CloudFront |

### Tier 3: 1M - 10M+ Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | Multi-region K8s (500+ pods) |
| **Database** | PostgreSQL (Citus sharding) |
| **Cache** | Redis Cluster (30+ nodes) |
| **Search** | Elasticsearch Cross-Cluster (15+ nodes) |
| **Queue** | Kafka (15+ brokers) |
| **Inventory** | Event-sourced inventory |

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Modular service with PostgreSQL and a Redis cart, database search, synchronous payment call, basic order table. | ~$400 |
| **1,001 – 100,000 req/s** | Split Product, Search, Cart, Inventory, Order, Payment, Shipping, Notification. Elasticsearch, read replicas, Kafka, outbox. | ~$10K |
| **100,001 – 1,000,000 req/s** | Shard order and inventory by SKU or region, reservation saga, Redis Cluster carts, CDN media, event-driven fulfillment. | ~$100K |
| **1,000,000+ req/s** | Cell-based regional shards, inventory reservation leases, read-local catalog, multi-payment routing, warehouse analytics, fraud scoring. | ~$550K |

### Optimize Further

- Cache catalog and search pages at the edge for browse traffic.
- Reserve inventory with conditional updates instead of long locks.
- Publish order events through a transactional outbox to keep stock consistent.

## Key Design Decisions

### 1. Why Optimistic Locking for Inventory?

- Pessimistic locks cause deadlocks under high concurrency
- Optimistic: read version, try update, retry on conflict
- Works well when conflicts < 5%

### 2. Why Saga Pattern for Orders?

- Order creation spans multiple services (inventory, payment, shipping)
- Saga: Reserve stock -> Process payment -> Create order
- Compensating transactions for rollback

### 3. Why Redis for Cart?

- Sub-millisecond reads/writes
- TTL for abandoned cart expiry
- No database overhead for ephemeral data

### 4. Why Elasticsearch for Product Search?

- Full-text search with relevance ranking
- Faceted search (price range, brand, rating)
- Autocomplete with n-gram tokenizer

### 5. Order State Machine

```
pending -> confirmed -> shipped -> delivered -> completed
   |          |           |
   v          v           v
cancelled  refunded   returned
```

**One status column cannot carry five lifecycles.** Order, payment, inventory allocation, fulfillment and refund each advance independently, and partial quantities break the order-level flag outright: an order can be partly shipped, partly refunded and partly still pending at the same instant. Keep a per-line-item fulfillment and refund ledger, and derive the customer-facing status from it instead of overwriting a single enum.

---

## Failure Modes & Recovery
What can go wrong in production, and how the system detects and recovers:

| Failure | Impact | Recovery |
| --------- | -------- | ---------- |
| Inventory oversell flash sale | More orders than stock | Optimistic locking, queue-based checkout |
| Search index lag | New product not findable | Near-real-time indexing via Kafka |
| Payment timeout | Order placed but unclear | Idempotency key + retry + reconciliation |
| Cart service down | Users lose carts | Persist to DB, local storage fallback |
| Recommendation slow | Homepage takes 5+ seconds | Cached recs, stale-while-revalidate |
| Order status inconsistent | Shows delivered but not received | Event sourcing, audit log |

---

## Cost Estimation (1M Users)
Rough monthly cost of running this design for one million users:

| Component | Specification | Monthly Cost |
| ----------- | -------------- | ------------- |
| API Servers | 30x c5.xlarge | $4,200 |
| PostgreSQL | db.r5.2xlarge + 5 replicas | $8,000 |
| Redis Cluster | 12x cache.r5.xlarge | $9,600 |
| Elasticsearch | 20x m5.xlarge | $8,400 |
| Kafka Cluster | 12x kafka.m5.large | $4,800 |
| S3 Product Images | 100TB | $2,300 |
| CDN | 50TB/month transfer | $4,000 |
| Payment Gateway | Stripe fees ~2.9% | variable |
| Recommendation ML | 5x c5.2xlarge | $2,800 |
| **Total** | | **~$44,100/month** |

---

## Trade-off Analysis
The alternatives considered, and which one won and why:

| Approach A | Approach B | Winner | Reason |
| ----------- | ----------- | -------- | -------- |
| Optimistic locking | Pessimistic locking | Optimistic | Better concurrency, no lock contention |
| Elasticsearch | PostgreSQL full-text | Elasticsearch | Better faceted search, typo tolerance |
| Redis cart | Database cart | Redis | Sub-ms reads, TTL for session expiry |
| Stripe | PayPal | Stripe | Better API, more customization |
| Kafka | SQS | Kafka | Higher throughput for flash sale events |

---

## Key Metrics to Monitor
The metrics that signal system health, with alert thresholds:

| Metric | Target |
| -------- | -------- |
| Search latency (p99) | < 200ms |
| Cart update latency | < 100ms |
| Order creation success rate | > 99.9% |
| Payment success rate | > 99.5% |
| Inventory accuracy | > 99.9% |
| Product page load time | < 1s |
| Checkout completion rate | > 70% |
| API response time (p99) | < 200ms |
| System availability | 99.95% |
| CDN cache hit ratio | > 95% |

---

## Deep Dive Prompts

- How do you prevent overselling during flash sales with 100x traffic?
- How does optimistic locking work for inventory management?
- How do you handle cart recovery across devices and sessions?
- How do you ensure payment idempotency to prevent double charges?

---

## Key Techniques & Patterns
The recurring techniques and patterns this design applies, mapped to where they are used:

| Technique | Description | Used In |
| ----------- | ------------- | ---------- |
| Inventory Management | Reserve-then-confirm with a TTL hold; oversell is prevented by a conditional decrement, not by a read-then-write | Inventory Service |
| Distributed Transactions (Saga) | Order, payment and inventory as compensatable steps, with the compensating action designed before the forward one | Checkout |
| Redis Session Cache | Signed session id with server-side state so carts and login survive an app restart | Web tier |
| Elasticsearch Product Search | Inverted index plus facets; catalog changes reach it through CDC or an outbox, never a dual write | Search |
| CDN for Product Images | Content-hashed immutable URLs with long TTLs, so a change is a new URL rather than a purge | Media |
| Payment Gateway Integration | Tokenized card plus an idempotency key per checkout attempt, the Stripe pattern | Payments |

## Common Interview Follow-ups

**Q: How do you prevent inventory oversell?**
A: Optimistic locking, queue-based checkout, reservation TTL, Redis hot inventory

**Q: How does search handle 300M+ products?**
A: Elasticsearch analyzers, BM25 relevance, semantic embeddings, faceted filtering

**Q: How do you handle payment failures?**
A: Idempotency keys, pending state with TTL, retry with backoff, reconciliation

---

## Low-Level Design (LLD) - Algorithms & Data Structures

### 1. Cart Service (Redis Hash)

```js
class CartService {
  constructor(redisClient, dbClient) { this.r = redisClient; this.db = dbClient; }
  async addItem(userId, productId, qty = 1) {
    await this.r.hset('cart:' + userId, productId, qty.toString());
    await this.r.expire('cart:' + userId, 86400 * 30);
    return this.getCart(userId);
  }
  async removeItem(userId, productId) {
    await this.r.hdel('cart:' + userId, productId);
    return this.getCart(userId);
  }
  async getCart(userId) {
    const items = await this.r.hgetall('cart:' + userId);
    const cart = [];
    for (const [pid, qty] of Object.entries(items)) {
      const product = await this.db.getProduct(pid);
      if (product) cart.push({ ...product, quantity: parseInt(qty) });
    }
    return cart;
  }
  async clearCart(userId) { await this.r.del('cart:' + userId); }
}

const cart = new CartService(); console.log("Cart service ready");
```

### 2. Inventory Reservation (Optimistic Locking)

```text
function reserve_inventory(product_id, quantity, user_id) {
    // Reserve inventory with optimistic locking
    // - Prevents overselling
    // - Auto-release on timeout
    // Pseudocode:
    // 1. Read current stock and version
    // 2. Validate that stock - reserved >= quantity
    // 3. Atomically increment reserved and version
    // 4. If version mismatch, retry up to 3 times
    // 5. If all retries fail, return "conflict"

    UPDATE inventory
    SET reserved = reserved + quantity,
        version = version + 1
    WHERE product_id = product_id
      AND version = expected_version
      AND (stock_quantity - reserved) >= quantity;
}
```

### 3. Cart Merging (Logged-In vs Session)

```js
function merge_cart(user_id, session_cart) {
    // Merge session cart with logged-in cart
    // 1. Fetch logged-in cart from database
    // 2. For each session item:
    //    a. If same product exists, keep max quantity
    //    b. Otherwise add as a new cart item
    // 3. Persist merged cart
    // 4. Clear the temporary session cart
}
```

### 4. Order State Machine

```js
class OrderStateMachine {
    // Order lifecycle state machine:
    // pending -> confirmed -> shipped -> delivered -> completed
    // each step emits an event and updates status history
    // cancellation or refund may branch from confirmed/shipped states
}
```

### 5. Search Ranking (TF-IDF + BM25)

```js
function search_products(query, filters = undefined, page = 1, limit = 20) {
    // Product search with relevance ranking
    // - Uses Elasticsearch BM25 scoring
    // - Boosts popular products
    // - Applies filters and pagination
    // - Returns top-k products for the requested page

    query_terms = tokenize(query);
    scored_results = bm25_score(query_terms, filters);
    ranked_results = boost_popular_and_recent(scored_results);
    return paginate(ranked_results, page, limit);
}
```

---

### Real-Time Features

### Order Tracking (WebSocket)

- Real-time order status updates (placed → confirmed → shipped → delivered)
- Push notifications for status changes
- Live delivery tracking with driver location

### Inventory Updates (SSE)

- Stock level changes pushed to product pages
- Low-stock alerts for sellers
- Flash sale countdown timers

### Price Monitoring (Polling)

- Dynamic pricing updates
- Competitor price tracking
- Deal expiration timers

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — ecommerce lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [distributed lock manager](system-design-distributed-lock-manager.md) · [All guides](README.md) · [email service](system-design-email-service.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
