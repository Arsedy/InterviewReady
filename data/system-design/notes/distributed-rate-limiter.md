# Distributed API Rate Limiter

## 1. Functional Requirements
- Limit the number of requests a client (by API key, user ID, or IP address) can make within a configurable time window.
- Support multiple rule tiers (e.g., `100 req/min` for free tier, `5,000 req/min` for enterprise, plus per-endpoint rules).
- Return clear HTTP status (`429 Too Many Requests`) along with standard headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`).

## 2. Non-Functional Requirements
- **Ultra-low latency:** Must add `< 5ms` p99 overhead on the API hot path.
- **High availability & fault tolerance:** Define fail-open vs. fail-closed behavior if the rate-limiter store is degraded.
- **Accuracy vs. performance:** Slight burst tolerance across regions is acceptable if strict global consensus adds unacceptable latency.

## 3. Capacity Estimation
- **Peak traffic:** `1,000,000 requests/sec` across globally distributed API gateways.
- **Active keys:** `10M` active API keys/IPs per minute.
- **Memory per key:** ~`100 bytes` (key + token count + last refill timestamp) → `~1 GB` of RAM in Redis across shards.

## 4. API Design
Internal gRPC / middleware contract called by API Gateway:
```protobuf
message RateLimitRequest {
  string client_id = 1;
  string route_key = 2;
  int32 tokens_requested = 3;
}

message RateLimitResponse {
  bool allowed = 1;
  int32 remaining = 2;
  int64 reset_epoch_ms = 3;
}
```

## 5. High-Level Architecture
```text
Client -> API Gateway (Middleware) -> Local In-Memory Cache (Rules)
                 |
                 v
         Redis Cluster (Atomic Lua Script per shard)
                 |
         Config Service (Rule updates pushed via pub/sub)
```

## 6. Trade-offs & Deep Dive
- **Algorithm comparison:**
  - *Token Bucket:* Allows controlled bursts, minimal state (`tokens`, `last_refill`). Great default for APIs.
  - *Sliding Window Counter:* Approximates exact sliding window using two fixed buckets with weighted overlap; low memory, avoids boundary spikes.
  - *Sliding Window Log:* Exact, but stores every request timestamp — too expensive for high-QPS endpoints.
- **Race conditions:** Execute read-compute-write inside a **Redis Lua script** so each check is atomic on the Redis shard.
- **Multi-region synchronization:** Local regional Redis clusters with asynchronous gossip/aggregation or sticky regional routing to avoid cross-region RTT on every request.
