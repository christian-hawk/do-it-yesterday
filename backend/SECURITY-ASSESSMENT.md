# Security Assessment Report: Q&C Services

| Field | Value |
|---|---|
| **Targets** | `http://localhost:4200` / `http://localhost:3000` (local) |
| | `https://dev-qc-frontend.onteammateai.com` / `https://dev-qc-api.onteammateai.com` (deployed) |
| **Date** | 2026-01-31 |
| **Methodology** | Black-box + source-assisted penetration test |
| **Stack** | Angular 19 (Vite) / NestJS (Express) / PostgreSQL / AWS S3 / CloudFront |

---

## Table of Contents

- [Executive Summary](#executive-summary)
- [Findings Summary](#findings-summary)
- [Deployed vs Local Comparison](#deployed-vs-local-comparison)
- [HIGH Severity](#high-severity-findings)
  - [H1: Source Maps Exposed on Frontend](#h1-source-maps-exposed-on-frontend)
  - [H2: Swagger/OpenAPI Documentation Publicly Accessible](#h2-swaggeropenapi-documentation-publicly-accessible)
  - [H3: File Upload Lacks Content Validation](#h3-file-upload-lacks-content-validation)
- [MEDIUM Severity](#medium-severity-findings)
  - [M1: Rate Limiting Effectively Disabled](#m1-rate-limiting-effectively-disabled)
  - [M2: Null Byte Injection Causes Unhandled Exception](#m2-null-byte-injection-causes-unhandled-exception)
  - [M3: X-Powered-By Header Exposes Technology Stack](#m3-x-powered-by-header-exposes-technology-stack)
  - [M4: WebSocket Handshake Accessible Without Authentication](#m4-websocket-handshake-accessible-without-authentication)
  - [M5: Audit Logs Expose User PII](#m5-audit-logs-expose-user-pii)
  - [M6: Backend CSP Includes Development Origins in Production](#m6-backend-csp-includes-development-origins-in-production)
  - [M7: Admin User Listing Exposes Sensitive Account Fields](#m7-admin-user-listing-exposes-sensitive-account-fields)
- [LOW Severity](#low-severity-findings)
  - [L1: Reflected Input in JSON Error Responses](#l1-reflected-input-in-json-error-responses)
  - [L2: Refresh Token Endpoint Reveals Validation Rules](#l2-refresh-token-endpoint-reveals-validation-rules)
  - [L3: Rate Limit Headers Expose Configuration](#l3-rate-limit-headers-expose-configuration)
  - [L4: Swagger CSP Relaxation](#l4-swagger-csp-relaxation)
  - [L5: Debug SSE Endpoint Active in Deployed Environment](#l5-debug-sse-endpoint-active-in-deployed-environment)
- [Positive Security Controls](#positive-security-controls)
- [Priority Remediation Order](#priority-remediation-order)
- [Testing Methodology](#testing-methodology)

---

## Executive Summary

The Q&C Services application was tested against both local development and the AWS-deployed development environment (`dev-qc-frontend.onteammateai.com` / `dev-qc-api.onteammateai.com`). The application demonstrates a solid security baseline with properly implemented JWT authentication, CASL-based authorization, parameterized database queries, and strong frontend security headers on the deployed environment.

However, most findings identified during local testing persist in the deployed environment, including exposed source maps (658 source files), publicly accessible Swagger documentation (358 API endpoints), and effectively disabled rate limiting.

One finding from local testing -- **M4: Frontend Missing Security Headers** -- was confirmed **mitigated** in the deployed environment via CloudFront, which serves proper CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and Permissions-Policy headers. Three new medium-severity findings were discovered specific to the deployed environment.

**Overall Grade: B+** -- Strong foundations with information disclosure and hardening gaps that should be addressed before production deployment.

---

## Findings Summary

| ID | Title | Severity | Local | Deployed |
|---|---|---|---|---|
| H1 | Source Maps Exposed on Frontend | HIGH | CONFIRMED | CONFIRMED |
| H2 | Swagger/OpenAPI Documentation Publicly Accessible | HIGH | CONFIRMED | CONFIRMED |
| H3 | File Upload Lacks Content Validation | HIGH | CONFIRMED | CONFIRMED |
| M1 | Rate Limiting Effectively Disabled | MEDIUM | CONFIRMED | CONFIRMED |
| M2 | Null Byte Injection Causes Unhandled Exception | MEDIUM | CONFIRMED | CONFIRMED |
| M3 | X-Powered-By Header Exposes Technology Stack | MEDIUM | CONFIRMED | CONFIRMED |
| M4 | WebSocket Handshake Without Authentication | MEDIUM | CONFIRMED | CONFIRMED |
| M5 | Audit Logs Expose User PII | MEDIUM | N/T | CONFIRMED |
| M6 | Backend CSP Includes Development Origins in Production | MEDIUM | N/A | CONFIRMED |
| M7 | Admin User Listing Exposes Sensitive Account Fields | MEDIUM | N/T | CONFIRMED |
| L1 | Reflected Input in JSON Error Responses | LOW | CONFIRMED | CONFIRMED |
| L2 | Refresh Token Endpoint Reveals Validation Rules | LOW | CONFIRMED | CONFIRMED |
| L3 | Rate Limit Headers Expose Configuration | LOW | CONFIRMED | CONFIRMED |
| L4 | Swagger CSP Relaxation | LOW | CONFIRMED | CONFIRMED |
| L5 | Debug SSE Endpoint Active in Deployed Environment | LOW | CONFIRMED | CONFIRMED |

> N/T = Not tested (required auth credentials); N/A = Not applicable to that environment

---

## Deployed vs Local Comparison

### Mitigated in Deployed Environment

| Finding | Local | Deployed | Notes |
|---|---|---|---|
| Frontend Missing Security Headers | No headers | CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy | CloudFront/CDN adds proper headers |

**Deployed frontend headers:**
```
strict-transport-security: max-age=31536000; includeSubDomains; preload
x-frame-options: SAMEORIGIN
x-content-type-options: nosniff
content-security-policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' ...
referrer-policy: strict-origin-when-cross-origin
permissions-policy: camera=(), microphone=(), geolocation=(), payment=()
```

### New Findings in Deployed Environment

| Finding | Severity | Notes |
|---|---|---|
| M5: Audit Logs Expose PII | MEDIUM | Real user IPs, user agents, email addresses in logs |
| M6: Backend CSP Includes localhost | MEDIUM | `http://localhost:4200` in production CSP connect-src |
| M7: Admin User Listing Exposes Fields | MEDIUM | `failedLoginAttempts` and `deletedAt` in response |

---

## HIGH Severity Findings

### H1: Source Maps Exposed on Frontend

**Category:** Information Disclosure
**CVSS:** 7.5 (High)
**CWE:** CWE-540 (Inclusion of Sensitive Information in Source Code)
**Affected Component:** Frontend on both environments

#### Description

All JavaScript source map files are publicly accessible without authentication on **both local and deployed environments**. On the deployed CloudFront distribution, **9 source map files** serve **658 original source files**, exposing the complete Angular application source code to any internet user.

#### Evidence (Deployed)

```
https://dev-qc-frontend.onteammateai.com/main.js.map           => HTTP 200 (107 sources)
https://dev-qc-frontend.onteammateai.com/chunk-BOG32YHS.js.map => HTTP 200 (415 sources)
https://dev-qc-frontend.onteammateai.com/chunk-M7ZTFLVB.js.map => HTTP 200 (105 sources)
https://dev-qc-frontend.onteammateai.com/chunk-ODQCGTJR.js.map => HTTP 200 (17 sources)
https://dev-qc-frontend.onteammateai.com/chunk-FKUWV54D.js.map => HTTP 200 (7 sources)
https://dev-qc-frontend.onteammateai.com/chunk-TXI77LAD.js.map => HTTP 200 (5 sources)
https://dev-qc-frontend.onteammateai.com/chunk-ROCHY7ZY.js.map => HTTP 200 (1 source)
https://dev-qc-frontend.onteammateai.com/chunk-VTXF2OHE.js.map => HTTP 200 (0 sources)
https://dev-qc-frontend.onteammateai.com/polyfills.js.map      => HTTP 200 (1 source)
```

Exposed content includes:
- **Auth flow** (`+state/auth/auth.effects.ts`, `auth.reducer.ts`, `auth.state.ts`) -- full NgRx state management, MFA challenge handling, token refresh logic
- **Token storage** (`core/services/token-storage.service.ts`) -- localStorage/sessionStorage key names
- **All services, guards, interceptors**, and application routing

#### Impact

An attacker can reconstruct the complete Angular application source code, understand all client-side auth mechanisms and token storage strategy, identify all API endpoints and their expected request/response formats, and discover client-side validation logic to craft bypasses.

#### Remediation

**Angular build configuration:**
```typescript
// angular.json
{
  "configurations": {
    "production": {
      "sourceMap": false
    }
  }
}
```

**CloudFront/S3 -- block .map files:**
```json
// CloudFront Function or Lambda@Edge
if (request.uri.endsWith('.map')) {
    return { statusCode: 404, statusDescription: 'Not Found' };
}
```

**S3 bucket policy -- exclude .map files from upload pipeline.**

---

### H2: Swagger/OpenAPI Documentation Publicly Accessible

**Category:** Information Disclosure
**CVSS:** 7.5 (High)
**CWE:** CWE-200 (Exposure of Sensitive Information to an Unauthorized Actor)
**Affected Component:** Backend API on both environments

#### Description

The Swagger UI and the full OpenAPI specification (30,960 lines, **358 endpoint operations**) are served without authentication on both local and deployed environments.

#### Evidence (Deployed)

```
https://dev-qc-api.onteammateai.com/api-docs                    => HTTP 200 (Swagger UI)
https://dev-qc-api.onteammateai.com/api-docs/swagger-ui-init.js => HTTP 200 (Full spec)
```

Exposed information includes:

- **358 API endpoint operations** across all modules
- **Internal UserEntity schema** with `password` and `failedLoginAttempts` fields
- **Role enumeration:** `System Administrator`, `Quality Control Officer`, `Auditor`, `Director`, `QCO`
- **User status enumeration:** `Pending`, `Active`, `Blocked`
- **All DTO structures** with field names, types, and validation rules

#### Remediation

**Disable in non-development environments:**
```typescript
// main.ts
if (process.env.NODE_ENV === 'development') {
    const config = new DocumentBuilder().setTitle('Q&C API').build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api-docs', app, document);
}
```

---

### H3: File Upload Lacks Content Validation

**Category:** Input Validation / Unrestricted File Upload
**CVSS:** 7.2 (High)
**CWE:** CWE-434 (Unrestricted Upload of File with Dangerous Type)
**Affected Component:** S3 upload service and multiple controllers (both environments)

#### Description

Based on source code review, file uploads lack server-side content validation:

1. **No MIME type validation** -- trusts client-supplied `Content-Type` header
2. **No file size limits** enforced at application level
3. **No content inspection** (magic bytes verification) before S3 upload

#### Affected Endpoints

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/shipments/:id/documents` | Shipment document upload |
| `POST /api/v1/products/upload-pdf` | Product PDF upload |
| `POST /api/v1/products/finished-product-specifications/upload` | Specification upload |
| `POST /api/v1/products/approved-carriers/upload` | Carrier document upload |
| `POST /api/v1/client-information-records/upload-pdf` | CIR PDF upload |

#### Remediation

```typescript
@UseInterceptors(
    FileInterceptor('file', {
        limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
        fileFilter: (req, file, cb) => {
            if (file.mimetype !== 'application/pdf') {
                return cb(new BadRequestException('Only PDF files allowed'), false);
            }
            cb(null, true);
        },
    }),
)

// Validate magic bytes in service layer
import { fileTypeFromBuffer } from 'file-type';

async validateFileContent(buffer: Buffer, expectedType: string): Promise<void> {
    const type = await fileTypeFromBuffer(buffer);
    if (!type || type.mime !== expectedType) {
        throw new BadRequestException('Invalid file content');
    }
}
```

---

## MEDIUM Severity Findings

### M1: Rate Limiting Effectively Disabled

**Category:** Brute Force Protection
**CVSS:** 6.5 (Medium)
**CWE:** CWE-307 (Improper Restriction of Excessive Authentication Attempts)
**Affected Component:** Global rate limiter (both environments)

#### Description

The global rate limiter is set to approximately 100 million requests per 60 seconds on both local and deployed environments.

#### Evidence (Deployed)

```
x-ratelimit-limit: 99999999
x-ratelimit-remaining: 99999995
x-ratelimit-reset: 99991
```

10 rapid sequential login requests against the deployed environment all returned HTTP 401 without triggering any rate limit:

```
Request 1:  HTTP 401
Request 2:  HTTP 401
...
Request 10: HTTP 401
```

#### Remediation

```bash
# .env (production)
THROTTLER_TTL=60
THROTTLER_LIMIT=100
```

Add AWS WAF rate limiting rules as a defense-in-depth measure.

---

### M2: Null Byte Injection Causes Unhandled Exception

**Category:** Input Validation
**CVSS:** 5.3 (Medium)
**CWE:** CWE-158 (Improper Neutralization of Null Byte or NUL Character)
**Affected Component:** Login endpoint (both environments)

#### Description

A null byte (`\u0000`) in the email field triggers HTTP 500 on both environments.

#### Evidence (Deployed)

```http
POST https://dev-qc-api.onteammateai.com/api/v1/auth/login
{"email":"test@test.com\u0000","password":"test"}
```
```json
{"statusCode":500,"message":"Internal server error"}
```

#### Remediation

Add global null-byte sanitization middleware:

```typescript
@Injectable()
export class NullByteSanitizer implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler) {
        const request = context.switchToHttp().getRequest();
        if (request.body) {
            request.body = JSON.parse(
                JSON.stringify(request.body).replace(/\\u0000/g, '')
            );
        }
        return next.handle();
    }
}
```

---

### M3: X-Powered-By Header Exposes Technology Stack

**Category:** Information Disclosure
**CVSS:** 5.3 (Medium)
**CWE:** CWE-200 (Exposure of Sensitive Information)
**Affected Component:** All backend responses (both environments)

#### Evidence (Deployed)

```http
HTTP/2 200
x-powered-by: Express
```

#### Remediation

```typescript
// main.ts
app.disable('x-powered-by');
```

---

### M4: WebSocket Handshake Accessible Without Authentication

**Category:** Authentication
**CVSS:** 5.0 (Medium)
**CWE:** CWE-306 (Missing Authentication for Critical Function)
**Affected Component:** Notifications WebSocket Gateway (both environments)

#### Evidence (Deployed)

```
GET https://dev-qc-api.onteammateai.com/notifications/socket/?EIO=4&transport=polling
```
```json
{
    "sid": "G-IOEwB6gttqzGzuAAAE",
    "upgrades": ["websocket"],
    "pingInterval": 25000,
    "pingTimeout": 20000,
    "maxPayload": 1000000
}
```

#### Remediation

Validate JWT during the Socket.IO handshake:

```typescript
@WebSocketGateway({
    cors: { ... },
    allowRequest: (req, callback) => {
        const token = extractTokenFromHandshake(req);
        if (!token || !validateJwt(token)) {
            callback('Unauthorized', false);
            return;
        }
        callback(null, true);
    },
})
```

---

### M5: Audit Logs Expose User PII

**Category:** Sensitive Data Exposure
**CVSS:** 5.0 (Medium)
**CWE:** CWE-532 (Insertion of Sensitive Information into Log File)
**Affected Component:** Audit logs API (deployed environment)

#### Description

The `/api/v1/audit-logs` endpoint returns detailed audit entries that include real user IP addresses, full user agent strings, and email addresses. While access requires authentication, any authenticated user with audit read permissions can access this PII.

#### Evidence (Deployed)

```json
{
  "actorUser": {
    "email": "jason.cisarello@teammateai.com",
    "role": "System Administrator"
  },
  "action": "ACCOUNT_ACTIVATED",
  "ipAddress": "98.84.212.204",
  "userAgent": {
    "fullUserAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ...",
    "parsedUserAgent": "Chrome on macOS 10.15.7 Macintosh",
    "browser": "Chrome",
    "os": "macOS"
  }
}
```

Audit entries also include sensitive details in the `details` field, such as email addresses from failed login attempts.

#### Impact

- Exposes real user IP addresses (enables geolocation, ISP identification)
- Full user agent fingerprints enable user tracking
- Could facilitate social engineering or targeted phishing
- Data may be subject to GDPR or other privacy regulations

#### Remediation

1. Mask IP addresses in API responses (show only first two octets: `98.84.x.x`)
2. Restrict full audit log access to a dedicated auditor role
3. Strip `fullUserAgent` from responses; only return `parsedUserAgent`
4. Sanitize the `details` field to exclude emails on failure events

---

### M6: Backend CSP Includes Development Origins in Production

**Category:** Security Misconfiguration
**CVSS:** 4.3 (Medium)
**CWE:** CWE-16 (Configuration)
**Affected Component:** Backend CSP header (deployed environment)

#### Description

The deployed backend's `Content-Security-Policy` header includes `http://localhost:4200` in the `connect-src` directive, leaking development infrastructure details.

#### Evidence (Deployed)

```
content-security-policy: ... connect-src 'self'
  https://dev-qc-frontend.onteammateai.com
  https://staging-qc-frontend.onteammateai.com
  http://localhost:4200
  wss: https:; ...
```

#### Impact

- Reveals internal development setup to external observers
- The `http://` (non-TLS) origin weakens the CSP by allowing unencrypted connections
- Indicates that development, staging, and production may share the same CSP configuration

#### Remediation

Set `CORS_ORIGIN` environment variable per deployment:

```bash
# Production
CORS_ORIGIN=https://qc-frontend.onteammateai.com

# Development
CORS_ORIGIN=https://dev-qc-frontend.onteammateai.com

# Local
CORS_ORIGIN=http://localhost:4200
```

Ensure the CSP `connect-src` is derived from the same environment variable.

---

### M7: Admin User Listing Exposes Sensitive Account Fields

**Category:** Sensitive Data Exposure
**CVSS:** 4.3 (Medium)
**CWE:** CWE-200 (Exposure of Sensitive Information)
**Affected Component:** Admin users endpoint (deployed environment)

#### Description

The `GET /api/v1/admin/users` endpoint returns `failedLoginAttempts` and `deletedAt` fields for all users. While the endpoint requires authentication and admin role, these fields expose operational security details.

#### Evidence (Deployed)

Response fields per user: `id`, `email`, `firstName`, `lastName`, `role`, `status`, `createdAt`, `updatedAt`, **`failedLoginAttempts`**, `currentSignatureId`, **`deletedAt`**

Sample data showing accounts under brute force:
```
ha.apple007@gmail.com | failedAttempts=4
natnael@sonofacoder.com | failedAttempts=1 | status=Blocked
```

#### Impact

- `failedLoginAttempts` reveals which accounts are being targeted
- `deletedAt` reveals soft-deleted users that should not be visible
- Combined with email addresses, enables targeted attacks

#### Remediation

Exclude `failedLoginAttempts` and `deletedAt` from the admin user listing DTO:

```typescript
// admin-user-response.dto.ts
@Exclude()
failedLoginAttempts: number;

@Exclude()
deletedAt: Date;
```

---

## LOW Severity Findings

### L1: Reflected Input in JSON Error Responses

**Category:** Potential XSS
**CVSS:** 3.1 (Low)
**CWE:** CWE-79 (Cross-site Scripting)
**Environment:** Both

```json
{"message":"Cannot GET /<script>alert(1)</script>","error":"Not Found","statusCode":404}
```

`Content-Type: application/json` prevents direct browser execution, but the response could be dangerous if rendered in an HTML context.

**Remediation:** Use generic error text in 404 responses.

---

### L2: Refresh Token Endpoint Reveals Validation Rules

**Category:** Information Disclosure
**CVSS:** 3.1 (Low)
**CWE:** CWE-200 (Exposure of Sensitive Information)
**Environment:** Both

```json
{"message":["refreshToken must be a string","refreshToken should not be empty"],"error":"Bad Request","statusCode":400}
```

**Remediation:** Return generic error: `{"message":"Invalid request","statusCode":400}`.

---

### L3: Rate Limit Headers Expose Configuration

**Category:** Information Disclosure
**CVSS:** 3.1 (Low)
**CWE:** CWE-200 (Exposure of Sensitive Information)
**Environment:** Both

```
x-ratelimit-limit: 99999999
x-ratelimit-remaining: 99999995
x-ratelimit-reset: 99991
```

**Remediation:** Remove rate limit headers from responses.

---

### L4: Swagger CSP Relaxation

**Category:** Security Misconfiguration
**CVSS:** 3.1 (Low)
**CWE:** CWE-693 (Protection Mechanism Failure)
**Environment:** Both

The `/api-docs` route uses `style-src 'unsafe-inline'` in CSP.

**Remediation:** Self-host Swagger UI assets with nonce-based CSP, or disable Swagger in non-dev environments (see H2).

---

### L5: Debug SSE Endpoint Active in Deployed Environment

**Category:** Security Misconfiguration
**CVSS:** 3.1 (Low)
**CWE:** CWE-489 (Active Debug Code)
**Environment:** Both

The `/api/v1/events/stream` SSE endpoint returns HTTP 200 and begins streaming on the deployed environment, indicating `DEBUG` mode is enabled.

**Remediation:** Disable debug mode in deployed environments. Remove the endpoint from production builds using conditional module loading.

---

## Positive Security Controls

| Control | Implementation | Status |
|---|---|---|
| JWT Authentication | Bearer token with 5-minute expiry, HS256 | Enforced on all protected endpoints |
| Multi-Factor Authentication | SMS OTP (Twilio) + TOTP + device verification | Enforced on staging/production |
| JWT Tampering Protection | Invalid signatures and `alg:none` properly rejected | Verified on deployed environment |
| Password Hashing | Argon2id (with bcrypt migration path) | Industry standard |
| Role-Based Authorization | CASL abilities + RBAC module | Enforced via guards |
| SQL Injection Protection | TypeORM QueryBuilder (parameterized) | No raw user input in queries |
| CORS Configuration | Explicit origin allowlist (no wildcards) | Rejects `evil.com` origin |
| Account Lockout | 10 failed attempts triggers block | Implemented and observed |
| Input Validation | class-validator with `whitelist: true`, `forbidNonWhitelisted: true` | Global validation pipe |
| Frontend Security Headers (Deployed) | CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy | Properly configured via CloudFront |
| Backend Security Headers | CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy | Properly configured |
| No Hardcoded Secrets | All credentials via environment variables | Verified |
| No Dynamic Code Execution | No `eval()`, `exec()`, `Function()` usage | Verified |
| Registration Restricted | System Admin role required | No self-registration |
| Consistent Login Errors | `"Invalid credentials"` for all failures | No user enumeration |
| Token Invalidation | Password change invalidates all existing tokens | Implemented |
| HTTP/2 (Deployed) | Modern protocol on deployed environment | Enabled |

---

## Priority Remediation Order

| Priority | Finding | Effort | Impact |
|---|---|---|---|
| 1 | **H1** -- Disable source maps in prod build | Low | Eliminates full source disclosure |
| 2 | **H2** -- Restrict Swagger docs to dev only | Low | Removes public API surface mapping |
| 3 | **M3** -- Remove X-Powered-By header | Trivial | One-line fix |
| 4 | **H3** -- Add file upload validation | Medium | Prevents malicious file storage |
| 5 | **M1** -- Configure production rate limits | Low | Enables brute force protection |
| 6 | **M2** -- Fix null byte handling | Low | Eliminates unhandled exception |
| 7 | **M6** -- Per-environment CSP/CORS config | Low | Removes localhost from prod headers |
| 8 | **M4** -- Validate JWT during WS handshake | Medium | Prevents unauthenticated connections |
| 9 | **M5** -- Sanitize audit log PII | Medium | Reduces PII exposure |
| 10 | **M7** -- Exclude sensitive fields from admin listing | Low | Removes operational data leakage |
| 11 | **L5** -- Disable debug mode in deployed env | Trivial | Closes debug endpoint |
| 12 | **L1-L4** -- Remaining low severity items | Low | Defense in depth |

---

## Testing Methodology

The assessment combined:

1. **Source code review** of the NestJS backend (`/backend/src/`) covering all modules, controllers, services, guards, strategies, and configuration
2. **Black-box testing** against local services (`localhost:4200`, `localhost:3000`)
3. **Black-box testing** against deployed services (`dev-qc-frontend.onteammateai.com`, `dev-qc-api.onteammateai.com`)
4. **Authenticated testing** using provided credentials against the deployed environment
5. **Frontend analysis** including source map extraction and JavaScript review on both environments

### Tests Performed

| Test | Local | Deployed |
|---|---|---|
| Authentication endpoint fuzzing (SQLi, NoSQLi, null bytes, unicode) | Yes | Yes |
| JWT manipulation (invalid signatures, algorithm confusion) | Yes | Yes |
| CORS validation with malicious and valid origins | Yes | Yes |
| Rate limiting verification (10 rapid requests) | Yes | Yes |
| Unauthenticated access to protected endpoints | Yes | Yes |
| Path traversal and directory listing | Yes | N/A |
| HTTP method tampering (TRACE, DELETE, PUT) | Yes | N/A |
| Content-Type confusion (XML, form-urlencoded) | Yes | N/A |
| WebSocket handshake analysis | Yes | Yes |
| Source map extraction and analysis | Yes | Yes |
| Swagger specification extraction | Yes | Yes |
| Authenticated endpoint testing (admin, RBAC, audit) | N/A | Yes |
| Audit log PII analysis | N/A | Yes |
| Security header comparison | Yes | Yes |

---

*Report generated as part of authorized security testing of internally-owned applications.*
