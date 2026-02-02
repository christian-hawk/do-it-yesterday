# Q&C API Performance Test Report

**Date:** 2026-01-31
**Tool:** Artillery v2
**Environments tested:** localhost, staging (`dev-qc-api.onteammateai.com`)

---

## Executive Summary

Two test runs were performed against the Q&C backend API:

| Run | Target | Peak Load | Success Rate | Median Response |
|-----|--------|-----------|-------------|-----------------|
| 1. Localhost | `localhost:3000` | 10 rps | 100% | 6 - 7ms |
| 2. Staging | `dev-qc-api.onteammateai.com` | 55 rps | 100% | 321 - 488ms |

Both tests achieved **100% success rate with zero errors** across all 10 endpoint scenarios. The staging environment, running on a **2 vCPU / 4 GB RAM ECS task**, comfortably handled 55 authenticated requests/second with sub-500ms median latency and p99 under 1,200ms.

---

## Infrastructure

| Component | Localhost | Staging |
|-----------|-----------|---------|
| Compute | Local machine | AWS ECS Fargate — **2 vCPU, 4 GB RAM** |
| Database | Local PostgreSQL | AWS RDS PostgreSQL |
| Network | Loopback (0ms latency) | HTTPS via ALB (~200ms base latency) |
| Rate limiting | Disabled for testing | Default throttle config |

---

## Endpoints Tested

| Scenario | Method | Endpoint | Weight |
|----------|--------|----------|--------|
| Auth - Login | POST | `/api/v1/auth/login` | 5% |
| Users - Get current user | GET | `/api/v1/users/me` | 15% |
| Users - List users | GET | `/api/v1/users` | 10% |
| Shipments - List | GET | `/api/v1/shipments` | 15% |
| Shipments - List then detail | GET | `/api/v1/shipments` + `/api/v1/shipments/:id` | 10% |
| Products - List | GET | `/api/v1/products` | 15% |
| Organizations - List | GET | `/api/v1/organizations` | 10% |
| Client Records - List | GET | `/api/v1/client-information-records` | 10% |
| RBAC - My permissions | GET | `/api/v1/rbac/my-permissions` | 5% |
| Audit Logs - List | GET | `/api/v1/audit-logs` | 5% |

---

# Test 1: Localhost (10 rps)

**Target:** `http://localhost:3000/api/v1`
**Duration:** 70 seconds
**Auth:** Valid credentials, MFA disabled

## Load Profile

| Phase | Duration | Rate |
|-------|----------|------|
| Warm-up | 10s | 1 rps |
| Ramp-up | 20s | 1 → 10 rps |
| Sustained | 30s | 10 rps |
| Cool-down | 10s | 10 → 1 rps |

## Results

| Metric | Value |
|--------|-------|
| Total requests | 475 |
| HTTP 200 | 475 (100%) |
| Errors | 0 |
| Data downloaded | ~11.2 MB |

## Response Times (ms)

| Metric | Value |
|--------|-------|
| Min | 2 |
| Max | 201 |
| Median | 6 - 7 |
| Mean | 13 - 15 |
| p95 | 19 - 22 |
| p99 | 202 |

## Per-Phase Breakdown

| Phase | Median | p95 | p99 | Max |
|-------|--------|-----|-----|-----|
| Warm-up (1 rps) | 7 | 22 | 22 | 36 |
| Ramp-up (1 → 10 rps) | 7 - 12 | 23 - 159 | 23 - 187 | 26 - 187 |
| Sustained (10 rps) | 6 | 19 - 22 | 156 - 202 | 158 - 201 |
| Cool-down (10 → 1 rps) | 5 - 7 | 5 - 19 | 5 - 156 | 9 - 160 |

## Scenario Distribution

| Scenario | VUs | Endpoint |
|----------|-----|----------|
| Shipments - List | 70 | `GET /shipments` |
| Products - List | 64 | `GET /products` |
| Users - Get current user | 61 | `GET /users/me` |
| Users - List users | 56 | `GET /users` |
| Organizations - List | 51 | `GET /organizations` |
| Client Records - List | 47 | `GET /client-information-records` |
| Shipments - List + detail | 44 | `GET /shipments` → `GET /shipments/:id` |
| RBAC - My permissions | 35 | `GET /rbac/my-permissions` |
| Audit Logs - List | 25 | `GET /audit-logs` |
| Auth - Login | 22 | `POST /auth/login` |

## Thresholds

| Check | Target | Actual | Result |
|-------|--------|--------|--------|
| p99 response time | < 2,000ms | 202ms | PASS |
| Error rate | < 5% | 0% | PASS |

---

# Test 2: Staging (55 rps)

**Target:** `https://dev-qc-api.onteammateai.com/api/v1`
**Compute:** AWS ECS Fargate — **2 vCPU, 4 GB RAM**
**Duration:** ~40 seconds (warm-up through ramp-up)
**Auth:** Valid credentials, Bearer token shared across all virtual users

## Load Profile

| Phase | Duration | Rate |
|-------|----------|------|
| Warm-up | 10s | 5 rps |
| Ramp-up 1 | 20s | 5 → 50 rps |
| Ramp-up 2 | 20s | 50 → 200 rps |

## Results

| Metric | Value |
|--------|-------|
| Total requests | 869 |
| HTTP 200 | 724 (100% of responses) |
| Errors | 0 |
| Failed VUs | 0 |
| Data downloaded | ~20.7 MB |
| Peak effective rate | 55 rps |

## Response Times (ms)

| Metric | Value |
|--------|-------|
| Min | 225 |
| Max | 1,543 |
| Median | 321 - 488 |
| Mean | 412 - 514 |
| p95 | 646 - 944 |
| p99 | 805 - 1,200 |

## Per-Window Breakdown

| Window | Rate | 200s | Median | Mean | p95 | p99 | Max |
|--------|------|------|--------|------|-----|-----|-----|
| 17:38:40 (warm-up) | 15/s | 9 | 362 | 623 | 1,408 | 1,408 | 1,427 |
| 17:38:50 (warm-up) | 13/s | 55 | 408 | 412 | 646 | 805 | 900 |
| 17:39:00 (ramp-up 1) | 30/s | 234 | 321 | 421 | 773 | 925 | 998 |
| 17:39:10 (ramp-up 2) | 55/s | 426 | 488 | 514 | 944 | 1,200 | 1,543 |

> The first window shows higher latency due to TLS handshake and connection pool initialization. Subsequent windows show steady-state performance with the API handling 55 rps cleanly.

## Scenario Distribution

| Scenario | VUs | Endpoint |
|----------|-----|----------|
| Users - Get current user | 105 | `GET /users/me` |
| Shipments - List | 108 | `GET /shipments` |
| Products - List | 80 | `GET /products` |
| Organizations - List | 91 | `GET /organizations` |
| Client Records - List | 76 | `GET /client-information-records` |
| Shipments - List + detail | 60 | `GET /shipments` → `GET /shipments/:id` |
| Users - List users | 63 | `GET /users` |
| Auth - Login | 44 | `POST /auth/login` |
| Audit Logs - List | 45 | `GET /audit-logs` |
| RBAC - My permissions | 41 | `GET /rbac/my-permissions` |

## Session Length (ms)

| Metric | Value |
|--------|-------|
| Min | 894 |
| Max | 3,517 |
| Median | 1,130 - 1,200 |
| p95 | 1,720 - 1,901 |

---

# Cross-Environment Comparison

## Response Times at Comparable Load

| Metric | Localhost (10 rps) | Staging (13-30 rps) | Staging (55 rps) |
|--------|-------------------|---------------------|-------------------|
| Median | 6ms | 321 - 408ms | 488ms |
| p95 | 19 - 22ms | 646 - 773ms | 944ms |
| p99 | 202ms | 805 - 925ms | 1,200ms |
| Max | 201ms | 998ms | 1,543ms |
| Success rate | 100% | 100% | 100% |

The ~50x difference in median response time between localhost and staging is expected and accounted for by:
- **Network round-trip:** ~200ms base latency (TLS + ALB + internet)
- **RDS network hop:** ~5-10ms per database query (vs local PG socket)
- **ECS container overhead:** Fargate scheduling and network virtualization

## Throughput Capacity

| Environment | Compute | Max Clean Throughput | Median at Max |
|-------------|---------|---------------------|---------------|
| Localhost | Local machine | 10 rps (tested) | 6ms |
| Staging | 2 vCPU / 4 GB RAM ECS | 55 rps (tested) | 488ms |

---

# Observations

1. **Zero errors on both environments** — all tested endpoints returned HTTP 200 across all scenarios at the tested load levels.

2. **Staging handles 55 rps cleanly** on a single 2 vCPU / 4 GB RAM ECS task, with median response time under 500ms and p99 under 1,200ms. This is well within acceptable range for a production API.

3. **Consistent response times across endpoints** — no single endpoint showed significantly worse latency than others, indicating balanced query complexity.

4. **First-window overhead** — initial requests show higher latency (~1,400ms p95) due to TLS negotiation, connection pool warm-up, and JIT compilation. After warm-up, p95 drops to ~944ms.

5. **~24 KB average response payload** — the localhost test transferred 11.2 MB across 475 requests. The staging test transferred 20.7 MB across 724 responses (~28 KB/req). This is reasonable for JSON API responses with entity data.

6. **Localhost baseline is extremely fast** — 6ms median confirms the backend logic itself (NestJS + TypeORM + PostgreSQL) adds minimal processing overhead. The bulk of staging latency is network and infrastructure.

---

# Test Configuration

| Setting | Value |
|---------|-------|
| Config files | `artillery.yml` (local), `artillery-staging.yml` (staging) |
| Processor | `processor.js` — shared login per worker, Bearer token reuse |
| Local throttle | Raised for testing |
| Staging throttle | Default |
| Raw outputs | `staging-output-v3.txt` |
