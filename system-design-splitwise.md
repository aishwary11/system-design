<a id="top"></a>

<div align="center">

<sub>E-COMMERCE & BOOKING</sub>

# System Design: Splitwise (Shared Expense Splitting)

<sub>16 SECTIONS · 6 MIN READ · 1 DIAGRAM · 3 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — Shared expense splitting for friends, couples, trips and groups: log who paid, how it splits, track who owes whom, and settle up without losing a cent to rounding, duplicate submissions or concurrent edits.

## Start here (plain English)

**What it does.** Records shared expenses, keeps a net balance for every person in every group, and suggests a small set of payments that settles all debts.

**Think of it like.** A shared notebook for a trip: each line says who paid and who shared it. At the end, instead of everyone paying everyone back, you cross off matching debts until only the minimum transfers remain.

**Why it's hard.** Money must add up exactly (no floating-point drift), retries must not create duplicate expenses, and two people editing the same group at once must not corrupt the ledger.

**The core idea.** Store every expense, split and settlement as an immutable ledger entry in one transaction with an idempotency key. Compute net balances from the ledger, cache them in Redis, and derive settle-up transfers with a greedy debt-simplification pass.

**Watch out for.** A balance is a derived value, not the source of truth. If a cached balance disagrees with the ledger, rebuild the cache from the ledger — never edit a balance directly.

**Before this doc.** [Idempotency](system-design-concepts.md#10-idempotency) · [Outbox](GLOSSARY.md#outbox)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [Payment system](system-design-payment-system.md) · [Classic LLD — Splitwise](lld-problems.md#7-splitwise)

**Terms.** [idempotency](GLOSSARY.md#idempotency) · [outbox](GLOSSARY.md#outbox) · [cache-aside](GLOSSARY.md#cache-aside) · [TTL](GLOSSARY.md#ttl)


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

Splitwise is a shared-expense app: users create groups, add expenses ("Ana paid $120 for dinner, split equally among 4"), and the app tracks who owes whom. A settlement records a real payment that reduces debts. The hard parts are correctness (money and splits add up exactly), idempotency (mobile retries and offline sync), concurrency (two edits to one group), and scale (a viral group with hundreds of members and years of history).

### Key Numbers

> Planning assumptions for the exercise, not measured production figures.

| Metric | Value |
| :--- | :--- |
| **registered users** | 50M |
| **groups (active + archived)** | 100M |
| **expenses logged per day** | 10M |
| **peak expense writes** | 5K / sec |
| **settlements per day** | 500K |
| **average group size** | 4–20 members (large trips: 100+) |

---

## Requirements

### Functional Requirements

- Sign up, sign in, and manage a profile (email, phone, default currency)
- Create groups and invite members; manage memberships over time
- Add an expense: payer, amount, currency, date, category, participants, split rule (equal, exact amounts, percentages, shares)
- Edit or delete an expense, with an audit trail of who changed what
- Show per-group and per-person net balances ("Ana is owed $45")
- Record a settlement (cash, bank transfer, card via payment provider) and notify the group
- Suggest simplified settle-up transfers that clear all debts
- Push and email notifications; activity feed per group
- Multi-currency expenses: store the rate snapshot used at creation time

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | Balance read < 150ms p99; expense write < 300ms p99 |
| **Consistency** | Strong for expenses and settlements (no lost or duplicated money entries) |
| **Durability** | Zero data loss once the client sees a successful write |
| **Availability** | 99.99% read availability; writes may briefly degrade to read-only |
| **Scale** | 50M users, 100M groups, 10M expense writes/day |
| **Correctness** | Sum of balances in a group is always zero; splits sum to the expense amount |

---

## High-Level Architecture

### Architecture Diagram

![Splitwise — System Architecture](diagrams/system-design/splitwise.svg)

**Interactive:** [Open diagram](diagrams/system-design/splitwise.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. Client calls **API Gateway** (TLS, auth, rate limits) -> routes to the owning service
2. **Group Service** manages users, groups and memberships in **PostgreSQL**
3. **Expense Service** validates the split, then writes the expense, its shares and an outbox row in one **PostgreSQL** transaction
4. **Settlement Service** records an actual repayment in the same ledger schema (idempotent by client key)
5. **PostgreSQL** outbox rows are relayed to **Kafka** (`expense.created`, `expense.updated`, `settlement.recorded`)
6. **Balance Service** consumes the events, recomputes or invalidates the affected group balances in **Redis**, and serves reads from the cache with a PostgreSQL fallback
7. **Notification Service** consumes the same events and sends push/email for new expenses, edits and settle-up reminders
8. Balance reads check Redis first; a cache miss aggregates the ledger in PostgreSQL and fills the cache with a short TTL

---

## Microservices

| Service | Responsibility | Tech Stack | Database |
| :--- | :--- | :--- | :--- |
| API Gateway | TLS, auth, rate limits, routing | Envoy / Kong | — |
| Group Service | Users, groups, memberships, invites | Node.js / Go | PostgreSQL |
| Expense Service | Create/edit/delete expenses, split validation, outbox | Go | PostgreSQL |
| Settlement Service | Record real payments, idempotency keys | Go | PostgreSQL |
| Balance Service | Net balances, cached reads, debt simplification | Go + Redis | Redis + PostgreSQL |
| Notification Service | Push/email for new expenses, edits, reminders | Node.js | Kafka consumer |

---

## Database Design

### PostgreSQL (Ledger)

```sql
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  default_currency CHAR(3) NOT NULL DEFAULT 'USD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE groups (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  created_by BIGINT NOT NULL REFERENCES users(id),
  default_currency CHAR(3) NOT NULL DEFAULT 'USD',
  archived_at TIMESTAMPTZ
);

CREATE TABLE group_members (
  group_id BIGINT NOT NULL REFERENCES groups(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  left_at TIMESTAMPTZ,
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE expenses (
  id BIGSERIAL PRIMARY KEY,
  group_id BIGINT NOT NULL REFERENCES groups(id),
  created_by BIGINT NOT NULL REFERENCES users(id),
  description TEXT NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),   -- integer cents, never float
  currency CHAR(3) NOT NULL,
  fx_rate NUMERIC(18, 8) NOT NULL DEFAULT 1,               -- snapshot at creation
  paid_at TIMESTAMPTZ NOT NULL,
  split_rule TEXT NOT NULL CHECK (split_rule IN ('equal','exact','percent','shares')),
  idempotency_key TEXT NOT NULL,
  version INT NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, idempotency_key)
);

CREATE TABLE expense_shares (
  expense_id BIGINT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id),
  owed_minor BIGINT NOT NULL CHECK (owed_minor >= 0),      -- sum of shares = amount_minor
  PRIMARY KEY (expense_id, user_id)
);

CREATE TABLE settlements (
  id BIGSERIAL PRIMARY KEY,
  group_id BIGINT NOT NULL REFERENCES groups(id),
  from_user BIGINT NOT NULL REFERENCES users(id),
  to_user BIGINT NOT NULL REFERENCES users(id),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency CHAR(3) NOT NULL,
  method TEXT NOT NULL DEFAULT 'cash',
  idempotency_key TEXT NOT NULL,
  settled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, idempotency_key),
  CHECK (from_user <> to_user)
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
CREATE INDEX idx_expenses_group ON expenses (group_id, paid_at DESC) WHERE deleted_at IS NULL;
```

**Why integer cents.** `amount_minor BIGINT` with `NUMERIC(18, 8)` for FX rates avoids floating-point drift.
**Why one ledger.** Expenses (debits) and settlements (credits) live in the same schema, so balances are one query over a single source of truth.
**Why the outbox.** The expense row and the event row commit together; a relay publishes to Kafka after commit, so a crash never loses an event or announces a rolled-back write.

### Redis (Balance Cache)

```
HSET balance:group:42 "u:7" 1200 "u:9" -400 "u:12" -800
EXPIRE balance:group:42 300
```

Keys are `balance:group:<id>` (hash of `user:<id>` -> minor units, signed), with a 5-minute TTL. Cache misses rebuild from PostgreSQL. Group services invalidate the key on every ledger event before publishing to Kafka.

---

## Scaling Tiers

### 1K - 10K Users

- 1 API server, 1 PostgreSQL instance, 1 Redis
- Single service process or 2-3 small services
- Estimated cost: ~$200/month

### 10K - 1M Users

- 4-8 API servers behind a load balancer
- PostgreSQL primary + read replica; Redis for balance cache
- Kafka (3 brokers) for expense/settlement events
- Background outbox relay workers
- Estimated cost: ~$3,000/month

### 1M - 10M+ Users

- 30+ stateless service instances across 2 regions
- PostgreSQL sharded by `group_id` (or hash of group id) with read replicas per shard
- Redis Cluster per region for balances; Kafka partitioned by `group_id` for per-group ordering
- Outbox relay as a dedicated consumer per shard with lag alerts
- CDN for static assets; offline sync endpoints for mobile
- Estimated cost: ~$35,000/month

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Single API with PostgreSQL and Redis balance cache, one service, synchronous push/email notifications. | ~$200 |
| **1,001 – 100,000 req/s** | Split group, expense, balance and settlement services. PostgreSQL outbox, Kafka events, Redis group balances, notification workers. | ~$3K |
| **100,001 – 1,000,000 req/s** | Shard ledgers by group id, outbox relay per shard, balance cache replicas, multi-currency handling, offline sync, async notifications. | ~$30K |
| **1,000,000+ req/s** | Regional group cells, global user identity, conflict-free offline expenses, event-sourced ledger archive, multi-currency settlement. | ~$180K |

### Optimize Further

- Cache per-group net balances and recompute from the ledger only on a miss.
- Write expense and outbox row in one transaction.
- Batch settle-up reminders into scheduled jobs.

## Key Techniques & Patterns

| Technique | Description | Used In |
| :--- | :--- | :--- |
| Ledger with integer minor units | Store money in cents and derive balances from entries | Expense + Settlement tables |
| Transactional outbox | Commit ledger row and event together; relay after commit | Expense/Settlement -> Kafka |
| Idempotency keys | Unique `(group_id, idempotency_key)` rejects duplicate retries safely | Expense + Settlement writes |
| Optimistic concurrency | `version` column; conflicting edits return 409 and require a reload | Expense edit/delete |
| Cache-aside for balances | Redis holds net balances with TTL; rebuild from ledger on miss | Balance Service |
| Deterministic split rounding | Distribute leftover cents by a stable rule (user id order) | Split calculation |
| Greedy debt simplification | Match largest debtor to largest creditor to reduce transfers (heuristic, not always the exact minimum); simplify within each currency separately | Settle-up suggestions |
| Event partitioning by group | Kafka key = `group_id` keeps a group's events ordered | Kafka topics |

---

## Key Design Decisions

| Decision | Choice | Why |
| :--- | :--- | :--- |
| Source of truth | Append-only ledger in PostgreSQL | Auditable, rebuildable balances, exact arithmetic |
| Balance storage | Derived cache in Redis + SQL fallback | Fast group reads without giving up correctness |
| Money representation | Integer cents + FX snapshot per expense | No float drift; historical amounts stay stable |
| Duplicate protection | Idempotency key per client request | Mobile retries and offline queues are safe |
| Multi-currency | Store original currency + rate snapshot | Recomputing history with today's rate would change past debts |
| Event delivery | Transactional outbox -> Kafka | Notifications and cache invalidation never miss a committed change |
| Group ordering | Partition events by `group_id` | One group's events stay in order across consumers |

---

## Failure Modes & Recovery

| Failure | Impact | Recovery |
| :--- | :--- | :--- |
| Client retries an expense POST | Could duplicate an expense | Unique `(group_id, idempotency_key)` returns the original result |
| Two users edit the same expense | Lost update | `version` check returns 409; client reloads and retries |
| Kafka down or relay lag | Balance cache and notifications stale | Outbox rows stay pending; relay catches up; cache TTL bounds staleness |
| Redis cluster down | Balance reads slower | Balance Service falls back to PostgreSQL aggregation; rebuild cache |
| PostgreSQL primary failover | Brief write errors | Patroni/HA failover; clients retry with the same idempotency key |
| Currency rate API unavailable | New foreign-currency expense fails | Accept a client-supplied rate with bounds check, or reject safely |
| Bad cached balance (bug or race) | Users see wrong net amount | Invalidate key, recompute from ledger; nightly reconciliation job |
| Account deletion with open debts | Orphan balances | Soft-delete user; keep ledger rows; block hard delete while balance is nonzero |

---

## Cost Estimation (1M Users)

Rough monthly cost for this design at one million active users:

| Component | Specification | Monthly Cost |
| :--- | :--- | :--- |
| API + services | 8x c6i.xlarge | $1,000 |
| PostgreSQL | db.r6g.xlarge + 1 replica | $1,600 |
| Redis | cache.r6g.large x 2 | $600 |
| Kafka | 3x kafka.m5.large | $1,200 |
| Notification + push | SNS/FCM/SES usage | $300 |
| Monitoring and logs | Prometheus/Grafana/Loki | $300 |
| CDN and egress | 3TB/month | $250 |
| **Total** | | **~$5,250/month** |

---

## Trade-off Analysis

| Approach A | Approach B | Winner | Reason |
| :--- | :--- | :--- | :--- |
| Compute balances on demand from ledger | Cache balances in Redis, rebuild on miss | Cache + ledger | Reads are frequent and group-scoped; ledger keeps truth |
| Store running balance row | Derive from immutable ledger entries | Immutable ledger | Simpler audits, no drift from concurrent writes |
| Deduplicate with exactly-once Kafka | Idempotency key at write + at-least-once events | Idempotency key | Exactly-once delivery is fragile; consumer handlers stay idempotent |
| Decimal floats for money | Integer minor units | Integer cents | Exact sums; leftover cents are distributed explicitly |
| Single global database | Shard by `group_id` | Shard by group | Most operations are per group; a group fits on one shard |
| Push simplified debts as truth | Show suggestions, record real settlements | Record real payments | Debt simplification is advisory; only a real payment changes the ledger |

---

## Key Metrics to Monitor

| Metric | Target | Alert Threshold |
| :--- | :--- | :--- |
| Balance read p99 | < 150ms | > 400ms |
| Expense write p99 | < 300ms | > 800ms |
| Duplicate write rejections | track | spike in unique violations |
| Balance cache hit rate | > 90% | < 70% |
| Outbox relay lag | < 5s | > 60s |
| Kafka consumer lag | < 1,000 messages | > 10,000 |
| Ledger reconciliation mismatches | 0 | > 0 |
| 5xx rate | < 0.1% | > 1% |
| PostgreSQL replication lag | < 1s | > 10s |
| Split validation failures | track | sudden spike |

---

## Deep Dive Prompts

- How do you split $10 equally among 3 people without losing a cent?
- A user edits an expense offline on two devices; how do you merge or reject?
- A group has 100 members and 5 years of expenses. How do you keep balance reads fast?
- How do you simplify debts for a group, and when is the result not unique?
- How do you handle expenses in EUR and USD inside one group?
- What changes if settle-up payments are processed by a payment provider?

---

## Common Interview Follow-ups

**Q: Why not store one balance column per user per group?**
A: A running balance is easy to drift under concurrent writes and retries. Deriving from ledger entries is auditable, and a Redis cache gives fast reads.

**Q: How do you prevent duplicate expenses from retries?**
A: The client generates an idempotency key per expense. The unique constraint on `(group_id, idempotency_key)` makes the second request return the original row.

**Q: How does greedy debt simplification work?**
A: Compute net balances, then repeatedly match the largest debtor with the largest creditor and transfer the smaller amount. Each step settles at least one person, so a group of n people needs at most n-1 transfers. The exact minimum number of transfers is NP-hard, so this greedy pass is a fast heuristic. Splitwise also simplifies within each currency separately and keeps each person's net total unchanged.

**Q: Is the simplified transfer list unique?**
A: No. Different creditor/debtor pairings can all be optimal. The list is an advisory suggestion; only recorded settlements change balances.

**Q: How do you shard the database?**
A: By `group_id`: a group's expenses, shares and settlements live on one shard so a write and balance computation stay local. Cross-group balances are computed per group and never cross shards.

---

## Low-Level Design (LLD)

See also the full object model, invariants and failure walk-through in [Classic LLD — Splitwise](lld-problems.md#7-splitwise).

### 1. Exact Split Calculation (integer cents)

```js
// Split amountMinor across userIds. Equal and shares splits may not divide
// evenly; leftover cents go to the first users in a stable order.
function splitAmount(amountMinor, userIds, rule = { type: 'equal' }) {
  const ids = [...userIds].sort();
  if (rule.type === 'exact') {
    const sum = ids.reduce((s, id) => s + rule.amounts[id], 0);
    if (sum !== amountMinor) throw new Error('exact splits must sum to total');
    return Object.fromEntries(ids.map((id) => [id, rule.amounts[id]]));
  }
  const weights = rule.type === 'shares' ? ids.map((id) => rule.shares[id]) :
                  rule.type === 'percent' ? ids.map((id) => rule.percents[id]) : ids.map(() => 1);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const base = ids.map((id, i) => [id, Math.floor((amountMinor * weights[i]) / totalWeight)]);
  let remainder = amountMinor - base.reduce((s, [, v]) => s + v, 0);
  for (let i = 0; remainder > 0; i = (i + 1) % base.length, remainder--) base[i][1] += 1;
  return Object.fromEntries(base);
}

console.log(splitAmount(1000, ['u1', 'u2', 'u3'])); // { u1: 334, u2: 333, u3: 333 }
```

### 2. Ledger Balance and Idempotent Write

```js
class Ledger {
  constructor() {
    this.expenses = new Map();       // idempotencyKey -> expense
    this.entries = [];               // immutable ledger entries
  }

  addExpense(key, payerId, amountMinor, shares) {
    if (this.expenses.has(key)) return this.expenses.get(key); // retry-safe
    const sum = Object.values(shares).reduce((a, b) => a + b, 0);
    if (sum !== amountMinor) throw new Error('shares must equal amount');
    const expense = { id: this.entries.length + 1, key, payerId, amountMinor, shares };
    this.expenses.set(key, expense);
    // Payer is owed everything except their own share.
    this.entries.push({ userId: payerId, delta: amountMinor - (shares[payerId] || 0) });
    for (const [userId, owed] of Object.entries(shares)) {
      if (userId !== payerId) this.entries.push({ userId, delta: -owed });
    }
    return expense;
  }

  addSettlement(key, fromUser, toUser, amountMinor) {
    if (this.expenses.has(key)) return this.expenses.get(key);
    const settlement = { id: this.entries.length + 1, key, fromUser, toUser, amountMinor };
    this.expenses.set(key, settlement);
    this.entries.push({ userId: fromUser, delta: amountMinor });
    this.entries.push({ userId: toUser, delta: -amountMinor });
    return settlement;
  }

  balances() {
    const net = new Map();
    for (const e of this.entries) net.set(e.userId, (net.get(e.userId) || 0) + e.delta);
    return Object.fromEntries([...net].filter(([, v]) => v !== 0));
  }
}

const ledger = new Ledger();
ledger.addExpense('k1', 'ana', 1200, splitAmount(1200, ['ana', 'bo', 'cy', 'di']));
ledger.addExpense('k1', 'ana', 1200, splitAmount(1200, ['ana', 'bo', 'cy', 'di'])); // duplicate -> ignored
console.log(ledger.balances()); // { ana: 900, bo: -300, cy: -300, di: -300 }
```

### 3. Greedy Debt Simplification

```js
function simplifyDebts(balances) {
  // balances: userId -> signed minor units (positive = is owed, negative = owes)
  const debtors = Object.entries(balances).filter(([, v]) => v < 0)
    .map(([id, v]) => ({ id, amt: -v })).sort((a, b) => b.amt - a.amt);
  const creditors = Object.entries(balances).filter(([, v]) => v > 0)
    .map(([id, v]) => ({ id, amt: v })).sort((a, b) => b.amt - a.amt);
  const transfers = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i], c = creditors[j];
    const pay = Math.min(d.amt, c.amt);
    if (pay > 0) transfers.push({ from: d.id, to: c.id, amountMinor: pay });
    d.amt -= pay; c.amt -= pay;
    if (d.amt === 0) i++;
    if (c.amt === 0) j++;
  }
  return transfers;
}

console.log(simplifyDebts({ ana: 900, bo: -300, cy: -300, di: -300 }));
// [ { from: 'bo', to: 'ana', amountMinor: 300 },
//   { from: 'cy', to: 'ana', amountMinor: 300 },
//   { from: 'di', to: 'ana', amountMinor: 300 } ]
```

### 4. Balance Read Path (cache-aside)

```js
class BalanceReader {
  constructor(ledger, cache) { this.ledger = ledger; this.cache = cache; }

  async getGroupBalances(groupId) {
    const key = `balance:group:${groupId}`;
    const cached = await this.cache.get(key);
    if (cached) return JSON.parse(cached);
    const balances = this.ledger.balances();   // scoped to group in production
    await this.cache.set(key, JSON.stringify(balances), 'EX', 300);
    return balances;
  }
}
```

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Store money in integer minor units and check sums | Use floating-point for money |
| Put an idempotency key on every expense and settlement write | Trust the client to retry only once |
| Derive balances from the ledger and cache them | Update a stored balance without a ledger entry |
| Publish ledger events through the outbox after commit | Send Kafka events before the database commit |
| Distribute leftover cents deterministically | Silently drop a cent to make splits even |
| Treat simplified transfers as a suggestion | Move money based only on the suggestion |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [serverless](system-design-serverless.md) · [All guides](README.md) · [spotify](system-design-spotify.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
