# SmartTVStore — Embedded Companion Sync API (`COMPANION_SYNC_API.md`)

> **Phase 2A HTTP/Crypto Contract** for wiring `smarttvstore-companion` PWA to the embedded Kestrel host inside `SmartTVStore.Desktop`.

---

## 1. Host Configuration & CORS

- **Default URL:** `http://<LAN-IP>:5085` (bound to `0.0.0.0:{port}`, port configurable `1024..65535`).
- **Desktop Persistence (`AppSettings`):**
  - `CompanionSyncEnabled`: `"true"` / `"false"` (default `"false"` until enabled by Admin in Desktop Settings -> Store Profile tab).
  - `CompanionSyncPort`: integer string (default `"5085"`).
  - `CompanionSyncTokenSecret`: Base64 256-bit HMAC key (auto-generated on Desktop, **never** exported in `/api/companion/sync/db`).
- **Allowed CORS Origins:**
  - `https://*.github.io` (GitHub Pages)
  - `http://localhost:*`
  - `http://127.0.0.1:*`
- **Allowed CORS Headers:** `Authorization`, `Content-Type`, `X-Finance-Passphrase`, `If-None-Match`
- **Allowed Methods:** `GET`, `POST`, `OPTIONS`
- **Exposed Response Headers:** `ETag`, `X-Companion-Has-Finance`, `X-Companion-Role`, `Content-Disposition`

---

## 2. Standard Error Shape

Non-2xx error responses return JSON:
```json
{
  "errorCode": "NEGATIVE_QUANTITY",
  "messageEn": "Quantity cannot be reduced below zero.",
  "messageAr": "لا يمكن إنقاص الكمية لأقل من صفر."
}
```

---

## 3. Endpoints

### 3.1 Health Ping — `GET /api/companion/ping`
- **Auth:** None (public LAN connectivity check).
- **200 OK:**
```json
{
  "status": "ok",
  "app": "SmartTVStore",
  "version": "1.0.0",
  "serverTimeUtc": "2026-12-05T19:00:00Z",
  "dbLastModifiedUtc": "2026-12-05T18:55:12Z"
}
```

### 3.2 Login — `POST /api/companion/auth/login`
- **Request:**
```json
{
  "userName": "string",
  "password": "string"
}
```
- **200 OK:**
```json
{
  "token": "<HS256-JWT-with-sub-role-exp>",
  "userName": "operator1",
  "role": "Operator",
  "expiresAtUtc": "2026-12-06T07:00:00Z"
}
```
- **Errors:** `400` (`MISSING_CREDENTIALS`), `401` (`INVALID_CREDENTIALS`), `403` (`ACCOUNT_DISABLED` if `LockoutUntil >= 9000-01-01`, or `ACCOUNT_LOCKED` after 5 failed attempts).
- **Token Claims:** `{ "sub": "<UserName>", "role": "Admin|Operator|Viewer", "exp": <unixSeconds> }`, valid for **12 hours**. Send via `Authorization: Bearer <token>`.

### 3.3 Sanitized SQLite Database Download — `GET /api/companion/sync/db`
*(Also aliased cleanly at `GET /api/companion/sync/snapshot`)*
- **Auth:** Bearer token (any valid role: `Admin`, `Operator`, `Viewer`).
- **Conditional Caching (`ETag` / `304`):**
  - Server emits strong `ETag` (`"cmp-<16hex>"`) derived from logical database state (`AuditLogs`/`StockMovements` watermarks + catalog counts/quantities, stable across SQLite WAL checkpoints).
  - Send `If-None-Match: "<etag>"` on subsequent sync polls; if unchanged, returns **`304 Not Modified`** immediately without executing the SQLite backup/vacuum pipeline.
- **Response Headers:**
  - `Content-Type: application/octet-stream`
  - `Content-Disposition: attachment; filename="SmartTVStore_companion.db"`
  - `ETag: "cmp-..."`
  - `Cache-Control: no-cache`
  - `X-Companion-Has-Finance: false`
  - `X-Companion-Role: <Role>`
- **Sanitization Applied Before Streaming (Zero Plaintext Leak + `VACUUM`):**
  1. `ProductModels.Cost` reset to `'0'`.
  2. All rows cleared from `InvoiceItems`, `InvoiceHeaders`, `PaymentAllocations`, `PaymentVouchers`, `AccountTransactions`, `CashboxLedgers`, `Cashboxes`, `Expenses`, `ExchangeRateLogs`, `CustomerOrders`, `StockMovements`, `Stocktakes`, `AmendmentRequests`, `AuditLogs`, `Parties`.
  3. Disabled `AppUsers` (`LockoutUntil >= '9000-01-01'`) removed; active user hashes remain for offline PWA verification.
  4. `AppSettings` key `CompanionSyncTokenSecret` removed.
  5. `PRAGMA wal_checkpoint(TRUNCATE); VACUUM;` executed so cleared pages cannot be recovered.

### 3.4 Admin Encrypted Finance Bundle — `POST /api/companion/sync/finance-encrypted`
- **Auth:** Bearer token (**Admin role only** -> `403 FORBIDDEN_ROLE` for `Operator` / `Viewer`).
- **Request Body:**
```json
{
  "password": "<AdminPassword>"
}
```
*(Password is verified server-side against `AppUsers` via `Pbkdf2PasswordHasher`; `401 INVALID_PASSWORD` if incorrect.)*
- **200 OK:**
```json
{
  "financeBundle": {
    "alg": "AES-256-GCM",
    "kdf": "PBKDF2-SHA256",
    "iterations": 100000,
    "saltBase64": "<16-byte-base64>",
    "ivBase64": "<12-byte-base64>",
    "ciphertextBase64": "<utf8-json-ciphertext-base64>",
    "tagBase64": "<16-byte-gcm-tag-base64>"
  },
  "syncedAtUtc": "2026-12-05T19:02:00Z"
}
```
- **Decrypted Inner JSON Schema (`CompanionFinancePayload`):**
```json
{
  "partCosts": { "<ProductId1>": 42.5 },
  "currencies": [
    { "currencyCode": "USD", "currencyName": "US Dollar", "currencySymbol": "$", "exchangeRateToUsd": 1.0, "isBaseCurrency": true, "isActive": true }
  ],
  "cashboxes": [
    { "cashboxId": 1, "cashboxName": "Main Cash", "currencyCode": "USD", "openingBalance": 100.0, "currentBalance": 250.0, "isActive": true }
  ],
  "invoices": [
    { "invoiceId": 1, "docNumber": "INV-...", "docStage": "SalesInvoice", "docStatus": "Posted", "partyId": 1, "docDate": "2026-12-05T...", "netTotal": 150.0, "paidAmount": 0.0, "currencyCode": "USD", "exchangeRate": 1.0 }
  ],
  "parties": [
    {
      "partyId": 1, "partyName": "...", "partyRole": "Customer", "phone": "...", "address": "...", "notes": "...",
      "estimatedUsdNetBalance": 150.0, "openInvoiceCount": 1,
      "balancesByCurrency": [{ "currencyCode": "USD", "totalForUs": 150.0, "totalAgainstUs": 0.0, "netBalance": 150.0, "estimatedUsdBalance": 150.0 }]
    }
  ],
  "orders": [
    { "orderId": 1, "partyId": 1, "productId": "MA-001", "customPartName": null, "orderedQty": 2, "agreedPrice": 80.0, "orderDate": "2026-12-05T...", "orderStatus": "Open", "orderNotes": null }
  ]
}
```

### 3.5 Atomic Stock Adjustment — `POST /api/companion/inventory/adjust`
- **Auth:** Bearer token (**Admin** or **Operator** only -> `403 FORBIDDEN_ROLE` for `Viewer`).
- **Request:**
```json
{
  "partId": "MA-001",
  "delta": -1,
  "reason": "مبيع سريع من الهاتف"
}
```
- **200 OK:**
```json
{
  "partId": "MA-001",
  "previousQuantity": 10,
  "newQuantity": 9,
  "updatedAtUtc": "2026-12-05T19:03:00Z"
}
```
- **Side Effects:** Executes atomically inside SQLite transaction, rejects `newQuantity < 0` with `400 NEGATIVE_QUANTITY`, inserts `StockMovements` row (`MovementType = "QuickAdjust"`, `ReferenceDoc = "Companion"`, `RecordedBy = <UserName>`), records `AuditLogs` `ProductModels.Quantity` change attributed to authenticated user, and updates Desktop `ICatalogSearchIndex` snapshot live.

---

## 4. Web Crypto API (`crypto.subtle`) Decryption Guide (PWA)

Note that .NET `AesGcm` outputs `ciphertext` and `tag` separately, whereas Web Crypto `AES-GCM` expects `ciphertext || tag` concatenated:
```ts
const enc = new TextEncoder();
const baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
const aesKey = await crypto.subtle.deriveKey(
  { name: 'PBKDF2', salt: b64ToBytes(env.saltBase64), iterations: env.iterations, hash: 'SHA-256' },
  baseKey,
  { name: 'AES-GCM', length: 256 },
  false,
  ['decrypt']
);
const cipherPlusTag = concatBytes(b64ToBytes(env.ciphertextBase64), b64ToBytes(env.tagBase64));
const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(env.ivBase64), tagLength: 128 }, aesKey, cipherPlusTag);
const financePayload = JSON.parse(new TextDecoder().decode(plainBuf));
```
