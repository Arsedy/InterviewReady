# URL Shortener (TinyURL)

## 1. Functional Requirements
- Given a long URL, generate a short, unique alias (e.g., `https://sho.rt/aB3x9K`).
- Redirecting a short URL resolves to the original long URL with low latency.
- Optional: support custom aliases and expiration timestamps (TTL).
- Optional: basic click counter / analytics per short URL.

## 2. Non-Functional Requirements
- **High availability:** Redirection must stay online even during partial regional outages (`99.99%` target).
- **Low latency:** Redirect lookup under `20ms` p99 (cache hit path).
- **Read-heavy workload:** Assume `100:1` read-to-write ratio.
- **Unpredictable short codes:** Avoid sequential guessable IDs where privacy matters.

## 3. Capacity Estimation
- **Write traffic:** 100M new URLs/month ≈ `38 writes/sec` (peak ~`200 writes/sec`).
- **Read traffic:** `100:1` ratio → ~`3,800 reads/sec` average (peak ~`15,000 reads/sec`).
- **Storage (5 years):** `100M * 12 * 5 = 6B` URLs. At `~500 bytes/record`, total storage ≈ `3 TB`.
- **Short key space:** Base62 (`[a-zA-Z0-9]`) with 7 characters gives `62^7 ≈ 3.5 trillion` unique keys.
- **Cache memory (20% hot working set per day):** `~330M` daily redirects; caching top 20% unique keys (~`20M` entries × `500 B`) fits easily in `~10 GB` Redis cluster.

## 4. API Design
```http
POST /api/v1/urls
Content-Type: application/json
{
  "long_url": "https://example.com/articles/distributed-systems",
  "custom_alias": "dist-sys",
  "expires_at": "2027-01-01T00:00:00Z"
}
-> 201 Created { "short_url": "https://sho.rt/dist-sys" }

GET /{short_code}
-> 302 Found (Location: https://example.com/articles/distributed-systems)
```
- Use `302 Found` if tracking click analytics; use `301 Moved Permanently` if offloading traffic to browser caches matters more than exact click counts.

## 5. High-Level Architecture
```text
Client -> DNS / CDN -> Load Balancer -> API / Redirect Service
                                           |           |
                                      Redis Cache   Key Generation Service (KGS)
                                           |
                                    Primary DB (Sharded by short_code)
                                           |
                                     Async Analytics Queue -> Click Aggregator
```

## 6. Trade-offs & Deep Dive
- **Key Generation vs. Hashing:**
  - *MD5/SHA256 truncation:* Simple stateless writes, but requires collision checks and DB round-trips.
  - *Pre-generated Key Pool (KGS) or Range-allocated Snowflake + Base62:* Zero collision checks at write time; servers lease blocks of 10k IDs from Zookeeper/etcd in memory.
- **Database Choice:** Key-value / wide-column store (DynamoDB / Cassandra) or sharded PostgreSQL by `short_code` hash. No complex joins required.
- **Cache Eviction & Negative Caching:** LRU eviction in Redis; cache 404 misses briefly (e.g., 60s) to defend against cache penetration attacks.
