<a id="top"></a>

<div align="center">

<sub>INFRASTRUCTURE</sub>

# System Design: File Storage (Google Drive/Dropbox)

<sub>16 SECTIONS · 7 MIN READ · 2 DIAGRAMS · 4 EXAMPLES</sub>

</div>

> [!TIP]
> **THE PROBLEM** — A cloud file storage system supporting file upload/download, sync, sharing, and versioning for millions of users.

## Start here (plain English)

**What it does.** Stores files in chunks, syncs changes across devices, and shares them with other users.

**Think of it like.** A library that keeps the catalog card and the book on separate shelves: the card is small and fast, the book is large and slow.

**Why it's hard.** Differential sync must move only changed chunks, and two devices editing the same file must not silently overwrite each other.

**The core idea.** Content-address immutable chunks in object storage, keep metadata in a transactional database, and sync by comparing chunk hashes.

**Watch out for.** Re-uploading the whole file on every edit destroys the product. Chunk-level hashing is what makes sync feel instant.

**Before this doc.** [Merkle trees](system-design-concepts.md#22-merkle-trees-anti-entropy) · [Object storage](GLOSSARY.md#object-storage)

**Read it in.** 5 min: [Overview](#overview) + [Architecture](#high-level-architecture) · 20 min: add [Design decisions](#key-design-decisions) + [Failure modes](#failure-modes--recovery) · full: all 16 sections.

**Read next.** [Google Docs](system-design-google-docs.md) · [YouTube](system-design-youtube.md)

**Terms.** [object storage](GLOSSARY.md#object-storage) · [Merkle tree](GLOSSARY.md#merkle-tree) · [idempotency](GLOSSARY.md#idempotency) · [TTL](GLOSSARY.md#ttl)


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

A cloud file storage system supporting file upload/download, sync, sharing, and versioning for millions of users.

### Key Numbers

- 1B+ files stored
- 500M+ daily active users
- 10PB+ total storage
- Real-time sync across devices
- Multipart ceiling (S3 as the reference): 10,000 parts, 5 MiB–5 GiB per part, 48.8 TiB largest object — part size is derived from the target object size, not chosen first

---

## Requirements

### Functional Requirements

- Chunked upload for large files
- Download with resume
- Share with users or public links
- Sync with CRDT conflict resolution
- File versioning and rollback

### Non-Functional Requirements

| Attribute | Target |
| :--- | :--- |
| **Latency** | Metadata < 200ms |
| **Throughput** | 10M+ files/day |
| **Availability** | 99.999% uptime |
| **Consistency** | Strong for metadata |
| **Scale** | 500M+ users, 50EB+ storage |

---

## High-Level Architecture

### Architecture Diagram

![File Storage — System Architecture](diagrams/system-design/file-storage.svg)

**Interactive:** [Open diagram](diagrams/system-design/file-storage.architecture.html) · pan/zoom · search · dark/light · export


*Solid = data flow, dashed = control plane / monitoring.*

### Data Flow

1. User uploads file through the API Gateway - Upload Service uses S3 multipart upload
2. File split into 5MB chunks - parallel upload to S3
3. On complete - metadata stored in PostgreSQL + Redis cache
4. Sync Service: WebSocket notifies all connected devices
5. Differential sync: only changed chunks transferred (rsync-like)
6. Share Service: generate signed URL with TTL + permission check
7. Kafka events: upload, download, share - Analytics

### Chunked Upload with Content-Addressed Dedupe

The client hashes each chunk, so the server can answer "I already have this" before a byte is transferred; only the missing chunk crosses the network. The manifest is an ordered list of chunk hashes, committed in one metadata transaction, and blobs are reference-counted so a file delete cannot remove a chunk another file still points at. Garbage collection runs against unreferenced chunks only, which is why a failed upload leaks at most a temporary object rather than a corrupt file.

![Chunked Upload with Content-Addressed Dedupe](diagrams/system-design/upload-dedup.sequence.svg)

**Interactive:** [Open diagram](diagrams/system-design/upload-dedup.sequence.html) · pan/zoom · search · dark/light · export

## Microservices

### 1. File Service

- **Responsibility**: File upload/download, chunking, deduplication
- **Tech**: Go
- **DB**: PostgreSQL (file metadata)
- **Storage**: S3

### 2. Sync Service

- **Responsibility**: Real-time sync across devices, conflict resolution
- **Tech**: Go
- **DB**: PostgreSQL (sync state), Redis (sync queue)

### 3. Metadata Service

- **Responsibility**: File metadata, versions, sharing permissions
- **Tech**: Go
- **DB**: PostgreSQL

### 4. Notification Service

- **Responsibility**: Sync notifications, sharing alerts
- **Tech**: Node.js
- **Queue**: Kafka

---

## Database Design

### PostgreSQL

```sql
-- Files
CREATE TABLE files (
    file_id         UUID PRIMARY KEY,
    owner_id        UUID NOT NULL,
    parent_folder_id UUID,
    name            VARCHAR(255) NOT NULL,
    mime_type       VARCHAR(100),
    size_bytes      BIGINT,
    checksum        VARCHAR(64),
    version         INT DEFAULT 1,
    is_deleted      BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- File Versions
CREATE TABLE file_versions (
    version_id      UUID PRIMARY KEY,
    file_id         UUID REFERENCES files(file_id),
    version_number  INT,
    storage_key     VARCHAR(500),
    checksum        VARCHAR(64),
    size_bytes      BIGINT,
    created_at      TIMESTAMP DEFAULT NOW()
);

-- Sharing
CREATE TABLE file_shares (
    share_id        UUID PRIMARY KEY,
    file_id         UUID REFERENCES files(file_id),
    shared_with_id  UUID,
    permission      VARCHAR(20), -- view, edit, owner
    created_at      TIMESTAMP DEFAULT NOW()
);
```

---

## Scaling Tiers

### Tier 1: 1K - 10K Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | 2 EC2 (t3.large) |
| **Database** | PostgreSQL RDS |
| **Storage** | S3 Standard |
| **Sync** | Polling-based |

### Tier 2: 10K - 1M Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | ECS (10-20 containers) |
| **Database** | PostgreSQL (read replicas) |
| **Storage** | S3 + Glacier |
| **Sync** | WebSocket-based |

### Tier 3: 1M - 10M+ Users

| Component | Choice |
| ----------- | -------- |
| **Compute** | Multi-region K8s (100+ pods) |
| **Database** | PostgreSQL (sharded) + Cassandra |
| **Storage** | S3 + custom storage layer |
| **Sync** | CRDT-based conflict resolution |

---

### Request-Rate Tiers (req/s)

Rough monthly cost for the whole service at each request rate (on-demand list prices, no reserved discounts):

| Load | What changes | Monthly cost (est.) |
| :--- | :--- | :--- |
| **1 – 1,000 req/s** | Single file API with S3 and PostgreSQL metadata, direct uploads, local checksum dedupe. | ~$250 |
| **1,001 – 100,000 req/s** | Chunked multipart upload service, metadata and sync services, Redis sync queue, CDN downloads, Kafka events, version records. | ~$6K |
| **100,001 – 1,000,000 req/s** | Sharded metadata by user hash, regional buckets with replication, block-level dedupe, delta sync, signed URLs. | ~$60K |
| **1,000,000+ req/s** | Cell-based storage clusters, global object namespace, edge upload acceleration, offline sync protocol, cold storage tiering. | ~$350K |

### Optimize Further

- Use multipart uploads and deduplicate chunks by hash.
- Serve downloads through CDN with signed URLs.
- Sync file deltas instead of re-sending whole files.

## Key Design Decisions

### 1. Why Chunk-Based Storage?

- Files split into 4KB chunks for deduplication
- Identical chunks stored only once (2-5x savings)
- Enables delta sync (only transfer changed chunks)

### 2. Why Presigned URLs?

- Client uploads directly to S3 (no server bottleneck)
- Server generates time-limited signed URLs
- Reduces server load by 90%+

### 3. Why CRDT for Conflict Resolution?

- Last-Write-Wins is simple and deterministic
- No manual conflict resolution needed
- Trade-off: may lose some edits in concurrent scenarios

### 4. Why Content-Addressable Storage?

- Same content = same hash = stored once
- Automatic deduplication without scanning
- Enables integrity verification (hash mismatch = corruption)

## Failure Modes & Recovery
What can go wrong in production, and how the system detects and recovers:

| Failure | Impact | Recovery |
| --------- | -------- | ---------- |
| S3 bucket becomes unavailable | Files inaccessible, uploads fail | Multi-region replication + fallback to secondary bucket |
| Sync conflict during concurrent edits | Data loss or corruption | CRDT conflict resolution with automatic merge |
| CDN edge node fails | Slower file downloads for some users | CloudFront routes to next nearest edge |
| Metadata DB corruption | File listings broken | Point-in-time recovery + WAL replay |
| Presigned URL leaked | Unauthorized file access | Short-lived tokens (15min) + IP restrictions |
| Upload interrupted mid-chunk | Partial file in storage | Multipart upload cleanup after 7-day TTL |

## Cost Estimation (1M Users)
Rough monthly cost of running this design for one million users:

| Component | Specification | Monthly Cost |
| ----------- | -------------- | ------------- |
| S3 Storage | 10EB (AWS managed) | $230,000 |
| API Servers | 50x c5.xlarge | $7,000 |
| PostgreSQL | db.r5.2xlarge + 10 replicas | $12,000 |
| Redis Cluster | 24x cache.r5.xlarge | $19,200 |
| CDN | 500TB/month transfer | $40,000 |
| Sync Service | 30x c5.xlarge | $4,200 |
| Chunk Servers | 100x c5.xlarge | $14,000 |
| Encryption Service | 5x c5.large | $700 |
| **Total** | | **~$327,100/month** |

---

## Trade-off Analysis
The alternatives considered, and which one won and why:

| Approach A | Approach B | Winner | Reason |
| ----------- | ----------- | -------- | -------- |
| S3 Multipart | Direct upload | S3 Multipart | Resumable, parallel chunk uploads |
| CRDT | OT for sync | CRDT | Conflict-free, works offline |
| SHA-256 + Rolling Hash | MD5 | SHA-256 + Rolling Hash | Better security, content-defined chunking |
| PostgreSQL | MongoDB | PostgreSQL | ACID for file metadata |
| WebSocket | Long polling | WebSocket | True real-time sync |

---

## Key Metrics to Monitor
The metrics that signal system health, with alert thresholds:

| Metric | Description | Target |
| -------- | ------------- | -------- |
| **Upload Speed** | Time to upload file | < 5 seconds (10MB file) |
| **Download Speed** | Time to download file | < 2 seconds (10MB file) |
| **Delta Sync Efficiency** | % bandwidth saved on sync | > 80% |
| **Chunk Dedup Ratio** | Storage saved via deduplication | > 2x |
| **Presigned URL Generation Time** | Time to generate upload URL | < 50ms |
| **Conflict Resolution Rate** | Auto-resolved conflicts | > 95% |
| **File Version Accuracy** | Correct version history maintained | 100% |
| **Storage Durability** | Data not lost | 99.999999999% (11 9s) |
| **Share Link Availability** | Shared files accessible | > 99.9% |
| **Offline Sync Recovery** | Successful sync after offline | > 99% |

---

## Deep Dive Prompts

- How does CRDT handle concurrent file edits?
- How do you implement chunked upload for large files?
- How do you resume a half-downloaded 50 GB file without corrupting it?
- How does content deduplication work with rolling hash?
- How do you handle real-time sync across multiple devices?

---

## Key Techniques & Patterns
The recurring techniques and patterns this design applies, mapped to where they are used:

| Technique | Description | Used In |
| ----------- | ------------- | ---------- |
| Chunked File Upload | Five-to-eight MB parts with per-part presigned URLs and ETags; resume is a list of uploaded parts | Upload |
| Resumable Download | `Range` + `If-Range` with a strong ETag, durable chunk bitmap, verify then atomic rename | Download |
| Content-Addressable Storage | Key is SHA-256 of the content, so identical bytes dedupe for free; refcount before deleting a blob | Blob store |
| Deduplication | Chunk-level dedupe (Rabin/CDC) beats whole-file dedupe for VM images and backups | Storage layer |
| Version Control | Immutable version objects plus one mutable manifest pointer; a version is never overwritten | Metadata |
| Conflict Resolution | Last-writer-wins on the manifest guarded by an ETag precondition, decided per file rather than per chunk | Sync |
| Pre-signed URLs | Time-boxed, scope-limited credentials so bytes never flow through the API tier | Access |

### Resumable Downloads (Range Requests)

Upload resume is a list of completed parts; download resume needs a **validator** and a crash-safe bitmap:

- Probe once: `HEAD` or the first `GET`; require `Accept-Ranges: bytes`, capture `Content-Length` and a **strong ETag** (or strong `Last-Modified`).
- Persist a manifest before the first byte: URL, length, validator, chunk bitmap, temp path. Never merge chunks from different representations.
- Fetch each missing chunk with `Range: bytes=a-b` and `If-Range: <validator>`. Require `206 Partial Content` plus a matching `Content-Range`; a `200` means the range was ignored or the object changed — restart, never append.
- Commit order: write the data durably (`fsync`), then mark the bitmap entry. On resume, re-hash the boundary chunk before trusting it.
- Verify the total length and a trusted digest, then rename atomically within the same filesystem. Treat `416`, redirects, unknown length and disk-full as recoverable states, not crashes.
- Bound parallelism and retry each range with jitter; beyond the server's per-client cap, more connections only add tail latency.

Normative rules: [RFC 9110 §13.1.5 (`If-Range`)](https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.5), [§14.2 (`Range`)](https://www.rfc-editor.org/rfc/rfc9110.html#section-14.2) and [§15.3.7 (`206`)](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.7).

## Common Interview Follow-ups

**Q: How does chunked upload work?**
A: Client splits to 5MB chunks, parallel upload, server verifies, resumable

**Q: How does resumable download work?**
A: Persist a manifest (length, strong ETag, chunk bitmap), fetch missing ranges with `Range` + `If-Range`, require `206` and a matching `Content-Range`, and checkpoint data before metadata. A `200` response means the range was ignored or the file changed, so restart rather than append.

**Q: How does CRDT conflict resolution work?**
A: Last-writer-wins for simple, operation-based for lists, vector clocks

**Q: How do you achieve 99.999999999% durability?**
A: S3 11 9s, cross-region replication, checksums, annual audits

---

## Low-Level Design (LLD) - Algorithms & Data Structures

### 1. Delta Sync (Rolling Hash)

```js
class ChunkedUploader {
  constructor(s3Client, dbClient) { this.s3 = s3Client; this.db = dbClient; }
  async initUpload(fileName, fileSize, chunkSize = 5 * 1024 * 1024) {
    const uploadId = 'upload_' + Date.now();
    const totalChunks = Math.ceil(fileSize / chunkSize);
    await this.db.createUpload({ uploadId, fileName, totalChunks, chunks: [], status: 'initiated' });
    return { uploadId, totalChunks, chunkSize };
  }
  async uploadChunk(uploadId, chunkIndex, data) {
    const key = uploadId + '/chunk_' + chunkIndex;
    await this.s3.putObject({ Bucket: 'uploads', Key: key, Body: data });
    await this.db.addChunk(uploadId, chunkIndex);
    const upload = await this.db.getUpload(uploadId);
    if (upload.chunks.length === upload.totalChunks) await this.assemble(uploadId);
    return { chunkIndex, uploaded: true };
  }
  async assemble(uploadId) {
    const upload = await this.db.getUpload(uploadId);
    const parts = upload.chunks.sort((a, b) => a - b).map(i => ({ ETag: uploadId + '/chunk_' + i, PartNumber: i + 1 }));
    await this.db.updateUpload(uploadId, { status: 'completed', parts });
  }
}
```

### 2. Content-Addressable Storage (Chunk Dedup)

```js
const hashlib = require('crypto');

class ContentAddressableStorage {
    // Store chunks by their content hash.
    // Storage model:
    // - file_id -> [chunk_hash_1, chunk_hash_2, ...]
    // - chunk_hash -> actual_data
    store_chunk(data) {
        chunk_hash = sha256(data)
        object_store.put_if_absent(chunk_hash, data)
        return chunk_hash
    }
}
```

### 3. Presigned URL Generation

```js
class PresignedURLGenerator {
  // Flow:
  // 1. Client asks the API for an upload URL
  // 2. Server signs a PUT (15 min TTL) with the storage secret — never an AWS key
  // 3. Client uploads straight to the bucket (bytes never touch the app tier)
  // 4. Storage emits an object-created event that starts scanning/thumbnailing
  // O(1) per URL; the signature is the only state.
  constructor(secret, { ttlSeconds = 900, bucket = 'uploads.example.com' } = {}) {
    this.secret = secret;
    this.ttl = ttlSeconds;
    this.bucket = bucket;
  }

  sign(method, key, expiresAt, contentType = '') {
    const canonical = `${method}\n${this.bucket}\n${key}\n${expiresAt}\n${contentType}`;
    return createHmac('sha256', this.secret).update(canonical).digest('base64url');
  }

  generatePutUrl(fileId, contentType, now = Date.now()) {
    const key = `uploads/${fileId}`;
    const expiresAt = Math.floor(now / 1000) + this.ttl;
    const sig = this.sign('PUT', key, expiresAt, contentType);
    return {
      url: `https://${this.bucket}/${key}?expires=${expiresAt}&content-type=${encodeURIComponent(contentType)}&sig=${sig}`,
      key,
      expiresAt,
    };
  }

  verifyPutUrl(url, contentType, now = Date.now()) {
    const parsed = new URL(url);
    const key = parsed.pathname.replace(/^\//, '');
    const expiresAt = Number(parsed.searchParams.get('expires'));
    if (expiresAt * 1000 < now) return { ok: false, reason: 'expired' };
    const expected = this.sign('PUT', key, expiresAt, contentType);
    return { ok: expected === parsed.searchParams.get('sig'), reason: expected === parsed.searchParams.get('sig') ? null : 'bad signature' };
  }
}

const { createHmac } = require('crypto'); // Node builtin; AWS SigV4 is the same idea with a key chain
const signer = new PresignedURLGenerator('storage-secret');
const put = signer.generatePutUrl('file-42', 'image/png');
console.log('url:', put.url.slice(0, 60) + '...');
console.log('verify:', signer.verifyPutUrl(put.url, 'image/png'));
console.log('tampered:', signer.verifyPutUrl(put.url, 'application/zip'));
```

### 4. Conflict Resolution (CRDT)

```text
class LastWriteWinsCRDT {
    // When two users edit the same file offline:
    // - Each edit has a timestamp && node_id
    // - On sync, the edit with the latest timestamp wins
    // - No manual conflict resolution needed
    merge(updates) {
        return max(updates, key=lambda update: (update.timestamp, update.node_id))
    }
}
```

---

### Key Algorithms

### 1. File Chunking (Deduplication)

```text
function upload_file(file_path, user_id) {
    // File upload with chunking && dedup:
    // 1. Split file into 4MB chunks
    chunks = split_into_chunks(file_path, size=4 * MB)
    hashes = []
    for chunk in chunks:
        hashes.append(content_store.store_chunk(chunk))
    return database.create_manifest(user_id, file_path, hashes)
}
```

### 2. Conflict Resolution (Last-Write-Wins)

```text
function resolve_conflict(file_id, device_updates) {
    winner = max(device_updates, key=lambda update: (update.timestamp, update.device_id))
    database.save_file_version(file_id, winner)
    return winner
}
```

### 3. Delta Sync (Incremental)

```js
function sync_file(file_id, last_sync_version) {
    // Delta sync: Only transfer changed chunks
    // - Client sends last synced version
    // - Server returns only new/changed chunks
    // - Reduces bandwidth significantly
    changed_chunks = database.get_changes(file_id, since=last_sync_version)
    return {
        "status": "changes",
        "version": database.current_version(file_id),
        "changes": changed_chunks
    }
}

const upload = new UploadService(); console.log("Upload service ready");

```

---

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :-- | :-- |
| Pin down the key numbers before drawing boxes | Don't hand-wave the hardest component — file storage lives or dies there |

*More cross-topic rules: [Interview Q&A §84](interview-qa.md#84-universal-dos--donts) · Concepts: [Networking](networking.md) · [Operating Systems](operating-systems.md)*

---

<nav>← [email service](system-design-email-service.md) · [All guides](README.md) · [food delivery](system-design-food-delivery.md) →</nav>

---

<p align="right"><a href="#top">↑ Back to top</a></p>
