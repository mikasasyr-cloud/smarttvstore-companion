# SmartTVStore — SQLite Schema & Domain Contract (`SCHEMA_CONTRACT.md`)

> **Scope:** Read-only structural & mathematical contract extracted directly from `StoreDbContext`, Entity Configurations, `StoreDbContextModelSnapshot`, Settings JSON serializers, and Finance/Accounting services for the **Companion PWA**. Contains **zero** live business, customer, invoice, or credential data.

---

## 0. Global SQLite Conventions & Types

- **Engine:** SQLite (`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`).
- **Schema Version:** Exact **28-table** schema (`StoreDbContext` + EF Core `10.0.15` SQLite provider).
- **EF Core -> SQLite Storage Mappings:**
  - `string` -> `TEXT`
  - `int` / `long` / `bool` -> `INTEGER` (`bool` stored as `0` / `1`)
  - `decimal` -> **`TEXT`** (stored as decimal strings with configured precision `18,4` for money or `18,6` for exchange rates; in SQLite arithmetic always cast with `CAST(col AS REAL)` or parse with exact decimal math in app code).
  - `DateTime` -> **`TEXT`** (ISO-8601 strings, e.g. `2026-12-05T00:00:00` or `...Z`, stored in UTC by Desktop services unless noted).
- **Important Account Status Sentinel (`AppUsers`):**
  - Accounts are **not** soft-deleted via an `IsActive` column. Instead, a disabled user has `LockoutUntil >= '9000-01-01'` (specifically `'9999-12-31 00:00:00'`). A temporary failed-login lockout has `LockoutUntil < '9000-01-01'` and `LockoutUntil > CURRENT_TIMESTAMP`.
- **FX Standard:** Strictly **`1 USD = ExchangeRate Currency`** (`UsdAmount = CurrencyAmount / ExchangeRate`; `ExchangeRate = 1` for `"USD"`).

---

## 1. Exact 28 SQLite Tables (Columns & Data Types)

### Group A — Core Inventory & Catalog (4 Tables)

#### 1.1 `ProductModels` (19 columns)
- **PK:** `ProductId1`
- **Indexes:** `(SortId)`, `(Location)`, `(Type)`, `(PortLayout)`, `(LedLayout)`, `(IsArchived)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Prec / Default | Notes |
|---|---|---|---|---|---|
| `ProductId1` | `TEXT` | `string` | `NOT NULL` (PK) | max `255` | Primary spare-part code/ID |
| `SortId` | `TEXT` | `string?` | `NULL` | max `255` | Smart sequential code (`PREFIX-NNN`) |
| `Location` | `TEXT` | `string?` | `NULL` | max `255` | Shelf/bin code |
| `ProductId2` | `TEXT` | `string?` | `NULL` | max `255` | Secondary/alternate board number |
| `Type` | `TEXT` | `string?` | `NULL` | max `255` | Part category (`MasterTypes.TypeName`) |
| `Quantity` | `INTEGER` | `int` | `NOT NULL` | default `0` | Store (front) available quantity |
| `Unit` | `TEXT` | `string?` | `NULL` | max `255` | Unit of measure (nullable; app defaults `"Pcs"`) |
| `Picture` | `TEXT` | `string?` | `NULL` | — | Image path / Google Drive URL |
| `Specifications` | `TEXT` | `string?` | `NULL` | max `255` | Technical specs |
| `PortLayout` | `TEXT` | `string?` | `NULL` | max `255` | Used primarily for Main/Control boards |
| `LedLayout` | `TEXT` | `string?` | `NULL` | max `255` | Used for LED bars (e.g. `32" 3V ...`) |
| `Cost` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)`, default `0` | Unit cost in USD |
| `Price` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)`, default `0` | Default unit selling price |
| `Note` | `TEXT` | `string?` | `NULL` | max `255` | General note |
| `Temp` | `TEXT` | `string?` | `NULL` | max `255` | Legacy temporary/auxiliary field |
| `BackstockQty` | `INTEGER` | `int` | `NOT NULL` | default `0` | Warehouse/backstock quantity |
| `BackstockNote` | `TEXT` | `string?` | `NULL` | max `255` | Warehouse location/note |
| `ForSearch` | `TEXT` | `string?` | `NULL` | max `255` | Additional search keywords |
| `IsArchived` | `INTEGER` | `bool` | `NOT NULL` | default `0` | `1` = archived (excluded from active catalog) |

#### 1.2 `TvModels` (12 columns)
- **PK:** `TvId`
- **Indexes:** `(Size)`, `(Model)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen | Notes |
|---|---|---|---|---|---|
| `TvId` | `TEXT` | `string` | `NOT NULL` (PK) | max `255` | Structured code (`PREFIX-NNN`, see §3.2) |
| `TvBrand` | `TEXT` | `string?` | `NULL` | max `255` | Brand (e.g. `SAMSUNG`, `LG`) |
| `DisplayType` | `TEXT` | `string?` | `NULL` | max `255` | `LED` / `LCD` / `PLASMA` |
| `TvModelName` | `TEXT` | `string?` | `NULL` | max `255` | Primary commercial TV model name |
| `Size` | `TEXT` | `string?` | `NULL` | max `255` | Screen size |
| `Model` | `TEXT` | `string?` | `NULL` | max `255` | Secondary/legacy model code fallback |
| `ChassisModel` | `TEXT` | `string?` | `NULL` | max `255` | Chassis identifier |
| `VersionNo` | `TEXT` | `string?` | `NULL` | max `255` | TV hardware version |
| `Panel` | `TEXT` | `string?` | `NULL` | max `255` | Panel code matched against `PanelInfos` |
| `Mainboard` | `TEXT` | `string?` | `NULL` | max `255` | Reference mainboard code |
| `Power` | `TEXT` | `string?` | `NULL` | max `255` | Reference power board code |
| `TCon` | `TEXT` | `string?` | `NULL` | max `255` | Reference T-Con code |

#### 1.3 `ProductTvLinks` (2 columns)
- **PK:** `(ProductId, TvId)` (composite)
- **FKs:** `ProductId -> ProductModels(ProductId1) ON DELETE CASCADE`, `TvId -> TvModels(TvId) ON DELETE CASCADE`
- **Indexes:** `(TvId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen |
|---|---|---|---|---|
| `ProductId` | `TEXT` | `string` | `NOT NULL` (PK, FK) | max `255` |
| `TvId` | `TEXT` | `string` | `NOT NULL` (PK, FK) | max `255` |

#### 1.4 `PanelInfos` (11 columns)
- **PK:** `PanelId1` (`N_IC 1..6` permanently excluded)

| Column | SQLite Type | CLR Type | Nullability | MaxLen |
|---|---|---|---|---|
| `PanelId1` | `TEXT` | `string` | `NOT NULL` (PK) | max `255` |
| `Brand` | `TEXT` | `string?` | `NULL` | max `255` |
| `Size` | `TEXT` | `string?` | `NULL` | max `255` |
| `PanelId2` | `TEXT` | `string?` | `NULL` | max `255` |
| `StickerId` | `TEXT` | `string?` | `NULL` | max `255` |
| `Resolution` | `TEXT` | `string?` | `NULL` | max `255` |
| `ConnectorType` | `TEXT` | `string?` | `NULL` | max `255` |
| `SignalInterface` | `TEXT` | `string?` | `NULL` | max `255` |
| `MainCof` | `TEXT` | `string?` | `NULL` | max `255` |
| `NumOfMc` | `INTEGER` | `int?` | `NULL` | — |
| `SecondCof` | `TEXT` | `string?` | `NULL` | max `255` |

---

### Group B — Reference & Seed Tables (6 Tables)

#### 1.5 `MasterTypes` (3 columns)
- **PK:** `TypeName`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Default |
|---|---|---|---|---|
| `TypeName` | `TEXT` | `string` | `NOT NULL` (PK) | max `255` |
| `SortOrder` | `INTEGER` | `int` | `NOT NULL` | — |
| `ShowInInventoryFilter` | `INTEGER` | `bool` | `NOT NULL` | default `1` |

#### 1.6 `MasterPrefixes` (6 columns)
- **PK:** `PrefixCode`
- **FK:** `TypeName -> MasterTypes(TypeName) ON DELETE RESTRICT`
- **Indexes:** `(TypeName)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen |
|---|---|---|---|---|
| `PrefixCode` | `TEXT` | `string` | `NOT NULL` (PK) | max `255` |
| `TypeName` | `TEXT` | `string` | `NOT NULL` (FK) | max `255` |
| `Description` | `TEXT` | `string?` | `NULL` | max `500` |
| `StatCategory` | `TEXT` | `string?` | `NULL` | max `255` |
| `IsSegmented` | `INTEGER` | `bool` | `NOT NULL` | — |
| `SortOrder` | `INTEGER` | `int` | `NOT NULL` | — |

#### 1.7 `DatabaseInfos` (4 columns)
- **PK:** `Id` (auto-increment)
- **Indexes:** `(NameCode)`, `(Category)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen |
|---|---|---|---|---|
| `Id` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `NameCode` | `TEXT` | `string` | `NOT NULL` | max `255` |
| `Explanation` | `TEXT` | `string` | `NOT NULL` | — |
| `Category` | `TEXT` | `string` | `NOT NULL` | max `255` |

#### 1.8 `LookupValues` (4 columns)
- **PK:** `LookupId` (auto-increment)
- **Indexes:** `UNIQUE (Category, Value)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen | Notes |
|---|---|---|---|---|---|
| `LookupId` | `INTEGER` | `int` | `NOT NULL` (PK) | — | — |
| `Category` | `TEXT` | `string` | `NOT NULL` | max `255` | e.g. `"PortLayout"` |
| `Value` | `TEXT` | `string` | `NOT NULL` | max `255` | — |
| `SortOrder` | `INTEGER` | `int` | `NOT NULL` | — | — |

#### 1.9 `UserGuideEntries` (8 columns)
- **PK:** `GuideId` (auto-increment)
- **Indexes:** `UNIQUE (TabIndex, SortOrder)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen |
|---|---|---|---|---|
| `GuideId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `TabIndex` | `INTEGER` | `int` | `NOT NULL` | — |
| `SortOrder` | `INTEGER` | `int` | `NOT NULL` | — |
| `RelatedPartType` | `TEXT` | `string` | `NOT NULL` | max `255` |
| `RuleTextAr` | `TEXT` | `string` | `NOT NULL` | — |
| `RuleTextEn` | `TEXT` | `string` | `NOT NULL` | — |
| `ImagePath` | `TEXT` | `string?` | `NULL` | max `1000` |
| `UpdatedBy` | `TEXT` | `string?` | `NULL` | max `255` |

> Note: Desktop Slice 3C stores live editable Shop Workflow Guide rules in `AppSettings` under key `ShopGuideRulesJson` (see §3.3), while `UserGuideEntries` remains seeded from `docs/seed_data.json`.

#### 1.10 `Translations` (3 columns)
- **PK:** `TransKey`

| Column | SQLite Type | CLR Type | Nullability | MaxLen |
|---|---|---|---|---|
| `TransKey` | `TEXT` | `string` | `NOT NULL` (PK) | max `255` |
| `TextEn` | `TEXT` | `string` | `NOT NULL` | — |
| `TextAr` | `TEXT` | `string` | `NOT NULL` | — |

---

### Group C — Security, Audit, Inventory Ops, Parties & Finance (18 Tables)

#### 1.11 `AppUsers` (8 columns)
- **PK:** `UserName`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Default | Notes |
|---|---|---|---|---|---|
| `UserName` | `TEXT` | `string` | `NOT NULL` (PK) | max `100` | — |
| `PasswordHash` | `TEXT` | `string` | `NOT NULL` | max `512` | `PBKDF2-SHA256:<iterations>:<base64Hash>` (`100000` iter, `32`-byte hash) |
| `PasswordSalt` | `TEXT` | `string` | `NOT NULL` | max `512` | Raw `32`-byte salt encoded as Base64 |
| `UserRole` | `TEXT` | `string` | `NOT NULL` | max `50` | `"Admin"`, `"Operator"`, `"Viewer"` |
| `CustomPermissions` | `TEXT` | `string?` | `NULL` | — | Permission overrides |
| `UserNote` | `TEXT` | `string?` | `NULL` | max `500` | — |
| `FailedAttempts` | `INTEGER` | `int` | `NOT NULL` | default `0` | Locks at `5` attempts |
| `LockoutUntil` | `TEXT` | `DateTime?` | `NULL` | — | `>= 9000-01-01` = disabled |

> **Desktop `Pbkdf2PasswordHasher` Contract:**
> - **Hash Format:** `PBKDF2-SHA256:<iterations>:<base64Hash>` (default `100_000` iterations, `32`-byte derived key, `HashAlgorithmName.SHA256`).
> - **Inputs:** `Encoding.UTF8.GetBytes(password)` + `Convert.FromBase64String(PasswordSalt)`, verified in fixed time against `Convert.FromBase64String(parts[2])`.
> - **Companion Role Mapping:** `"Admin"` has full access (Cost prices, Finance, Quick Privacy PIN); `"Operator"` and `"Viewer"` can access Inventory, TVs & Panels, Guide, and Settings only (Cost & Finance hidden/restricted); disabled accounts (`LockoutUntil >= '9000-01-01'`) are blocked from login.

#### 1.12 `AppSettings` (2 columns)
- **PK:** `SettingKey`

| Column | SQLite Type | CLR Type | Nullability | MaxLen |
|---|---|---|---|---|
| `SettingKey` | `TEXT` | `string` | `NOT NULL` (PK) | max `255` |
| `SettingValue` | `TEXT` | `string?` | `NULL` | — |

#### 1.13 `AuditLogs` (10 columns)
- **PK:** `LogId` (auto-increment `INTEGER`)
- **Indexes:** `(LogDate)`, `(TableName, RecordId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen |
|---|---|---|---|---|
| `LogId` | `INTEGER` | `long` | `NOT NULL` (PK) | — |
| `LogDate` | `TEXT` | `DateTime` | `NOT NULL` | — |
| `UserName` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `ActionType` | `TEXT` | `string` | `NOT NULL` | max `30` |
| `TableName` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `RecordId` | `TEXT` | `string` | `NOT NULL` | max `255` |
| `SortId` | `TEXT` | `string?` | `NULL` | max `255` |
| `FieldName` | `TEXT` | `string?` | `NULL` | max `100` |
| `OldValue` | `TEXT` | `string?` | `NULL` | — |
| `NewValue` | `TEXT` | `string?` | `NULL` | — |

#### 1.14 `AmendmentRequests` (14 columns)
- **PK:** `RequestId` (auto-increment)
- **FK:** `InvoiceId -> InvoiceHeaders(InvoiceId) ON DELETE RESTRICT`
- **Indexes:** `(InvoiceId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Default |
|---|---|---|---|---|
| `RequestId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `InvoiceId` | `INTEGER` | `int` | `NOT NULL` (FK) | — |
| `DocNumber` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `RequestType` | `TEXT` | `string` | `NOT NULL` | max `50` |
| `RequestedBy` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `RequestDate` | `TEXT` | `DateTime` | `NOT NULL` | — |
| `ReasonText` | `TEXT` | `string?` | `NULL` | — |
| `ProposedChanges` | `TEXT` | `string?` | `NULL` | — |
| `RequestStatus` | `TEXT` | `string` | `NOT NULL` | max `30`, default `"Pending"` |
| `ReviewedBy` | `TEXT` | `string?` | `NULL` | max `100` |
| `ReviewDate` | `TEXT` | `DateTime?` | `NULL` | — |
| `ReviewNotes` | `TEXT` | `string?` | `NULL` | — |
| `TargetItemId` | `INTEGER` | `int?` | `NULL` | — |
| `TargetQty` | `INTEGER` | `int?` | `NULL` | — |

#### 1.15 `Parties` (7 columns)
- **PK:** `PartyId` (auto-increment)
- **Indexes:** `UNIQUE (PartyName)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Default | Notes |
|---|---|---|---|---|---|
| `PartyId` | `INTEGER` | `int` | `NOT NULL` (PK) | — | — |
| `PartyName` | `TEXT` | `string` | `NOT NULL` | max `255` | Unique |
| `PartyRole` | `TEXT` | `string` | `NOT NULL` | max `50`, default `"Customer"` | `"Customer"`, `"Supplier"`, `"Both"` |
| `Phone` | `TEXT` | `string?` | `NULL` | max `100` (schema) | Multi-entry `\n` encoded (§2.6) |
| `Address` | `TEXT` | `string?` | `NULL` | max `500` | Multi-entry `\n` encoded (§2.6) |
| `Notes` | `TEXT` | `string?` | `NULL` | — | — |
| `CreatedDate` | `TEXT` | `DateTime` | `NOT NULL` | — | — |

#### 1.16 `CustomerOrders` (9 columns)
- **PK:** `OrderId` (auto-increment)
- **FKs:** `ProductId -> ProductModels(ProductId1) ON DELETE RESTRICT`, `PartyId -> Parties(PartyId) ON DELETE RESTRICT`
- **Indexes:** `(OrderStatus)`, `(OrderDate)`, `(PartyId)`, `(ProductId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Default | Notes |
|---|---|---|---|---|---|
| `OrderId` | `INTEGER` | `int` | `NOT NULL` (PK) | — | — |
| `ProductId` | `TEXT` | `string?` | `NULL` (FK) | max `255` | Null for custom non-catalog parts |
| `CustomPartName` | `TEXT` | `string?` | `NULL` | max `255` | Populated when `ProductId IS NULL` |
| `PartyId` | `INTEGER` | `int` | `NOT NULL` (FK) | — | Customer party |
| `OrderedQty` | `INTEGER` | `int` | `NOT NULL` | — | — |
| `AgreedPrice` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` | — |
| `OrderDate` | `TEXT` | `DateTime` | `NOT NULL` | — | — |
| `OrderStatus` | `VARCHAR(30)` | `string` | `NOT NULL` | max `30`, default `"Pending"` | App normalizes `"Pending"` -> `"Open"` |
| `OrderNotes` | `TEXT` | `string?` | `NULL` | — | — |

#### 1.17 `StockMovements` (16 columns)
- **PK:** `MovementId` (auto-increment)
- **FK:** `ProductId -> ProductModels(ProductId1) ON DELETE RESTRICT`
- **Indexes:** `(MovementDate)`, `(ProductId)`, `(StockLocation)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Default |
|---|---|---|---|---|
| `MovementId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `MovementDate` | `TEXT` | `DateTime` | `NOT NULL` | — |
| `ProductId` | `TEXT` | `string` | `NOT NULL` (FK) | max `255` |
| `SortId` | `TEXT` | `string?` | `NULL` | max `255` |
| `PartType` | `TEXT` | `string?` | `NULL` | max `255` |
| `MovementType` | `TEXT` | `string` | `NOT NULL` | max `50` |
| `Direction` | `TEXT` | `string` | `NOT NULL` | max `20` (`"In"` / `"Out"`) |
| `StockLocation` | `TEXT` | `string` | `NOT NULL` | max `20`, default `"Store"` |
| `QtyBefore` | `INTEGER` | `int` | `NOT NULL` | — |
| `QtyChange` | `INTEGER` | `int` | `NOT NULL` | — |
| `QtyAfter` | `INTEGER` | `int` | `NOT NULL` | — |
| `Reason` | `TEXT` | `string?` | `NULL` | max `100` |
| `ReferenceDoc` | `TEXT` | `string?` | `NULL` | max `100` |
| `SourceAuditLogId` | `INTEGER` | `long?` | `NULL` | — |
| `MovementNotes` | `TEXT` | `string?` | `NULL` | — |
| `RecordedBy` | `TEXT` | `string` | `NOT NULL` | max `100` |

#### 1.18 `Stocktakes` (16 columns)
- **PK:** `StocktakeId` (auto-increment)
- **FK:** `ProductId -> ProductModels(ProductId1) ON DELETE RESTRICT`
- **Indexes:** `(StocktakeNumber)`, `(ProductId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Default |
|---|---|---|---|---|
| `StocktakeId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `StocktakeNumber` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `StocktakeDate` | `TEXT` | `DateTime` | `NOT NULL` | — |
| `ProductId` | `TEXT` | `string` | `NOT NULL` (FK) | max `255` |
| `SortId` | `TEXT` | `string?` | `NULL` | max `255` |
| `PartType` | `TEXT` | `string?` | `NULL` | max `255` |
| `StockLocation` | `TEXT` | `string` | `NOT NULL` | max `20`, default `"Store"` |
| `SystemQty` | `INTEGER` | `int` | `NOT NULL` | — |
| `CountedQty` | `INTEGER` | `int` | `NOT NULL` | — |
| `VarianceQty` | `INTEGER` | `int` | `NOT NULL` | — |
| `VarianceType` | `TEXT` | `string?` | `NULL` | max `50` |
| `ReconcileStatus` | `TEXT` | `string` | `NOT NULL` | max `30`, default `"Pending"` |
| `CountedBy` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `ApprovedBy` | `TEXT` | `string?` | `NULL` | max `100` |
| `ApprovedDate` | `TEXT` | `DateTime?` | `NULL` | — |
| `StocktakeNotes` | `TEXT` | `string?` | `NULL` | — |

#### 1.19 `Currencies` (6 columns)
- **PK:** `CurrencyCode`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Prec | Notes |
|---|---|---|---|---|---|
| `CurrencyCode` | `TEXT` | `string` | `NOT NULL` (PK) | max `10` | e.g. `"USD"` |
| `CurrencyName` | `TEXT` | `string` | `NOT NULL` | max `100` | — |
| `CurrencySymbol` | `TEXT` | `string` | `NOT NULL` | max `20` | — |
| `ExchangeRateToUsd` | `TEXT` | `decimal` | `NOT NULL` | `(18,6)` | `1 USD = X Currency` |
| `IsBaseCurrency` | `INTEGER` | `bool` | `NOT NULL` | — | `1` for USD |
| `IsActive` | `INTEGER` | `bool` | `NOT NULL` | — | `1` = active |

#### 1.20 `ExchangeRateLogs` (7 columns)
- **PK:** `RateLogId` (auto-increment)
- **FK:** `CurrencyCode -> Currencies(CurrencyCode) ON DELETE RESTRICT`
- **Indexes:** `(CurrencyCode)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Prec |
|---|---|---|---|---|
| `RateLogId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `CurrencyCode` | `TEXT` | `string` | `NOT NULL` (FK) | max `10` |
| `OldRate` | `TEXT` | `decimal` | `NOT NULL` | `(18,6)` |
| `NewRate` | `TEXT` | `decimal` | `NOT NULL` | `(18,6)` |
| `UpdatedBy` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `UpdatedDate` | `TEXT` | `DateTime` | `NOT NULL` | — |
| `RateNotes` | `TEXT` | `string?` | `NULL` | — |

#### 1.21 `Cashboxes` (9 columns)
- **PK:** `CashboxId` (auto-increment)
- **Indexes:** `(CurrencyCode)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Prec |
|---|---|---|---|---|
| `CashboxId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `CashboxName` | `TEXT` | `string` | `NOT NULL` | max `200` |
| `CurrencyCode` | `TEXT` | `string` | `NOT NULL` | max `10` |
| `OpeningBalance` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `CurrentBalance` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `ExpenseApprovalLimit` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `WeeklyExpenseLimit` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `MonthlyExpenseLimit` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `IsActive` | `INTEGER` | `bool` | `NOT NULL` | — |

#### 1.22 `CashboxLedgers` (16 columns)
- **PK:** `CashTransId` (auto-increment)
- **FKs:** `CashboxId -> Cashboxes(CashboxId) ON DELETE RESTRICT`, `PartyId -> Parties(PartyId) ON DELETE RESTRICT` (nullable)
- **Indexes:** `(CashboxId)`, `(PartyId)`, `(TransDate)`, `(ReferenceType, ReferenceId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Prec |
|---|---|---|---|---|
| `CashTransId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `CashboxId` | `INTEGER` | `int` | `NOT NULL` (FK) | — |
| `CurrencyCode` | `TEXT` | `string` | `NOT NULL` | max `10` |
| `ExchangeRate` | `TEXT` | `decimal` | `NOT NULL` | `(18,6)` |
| `TransDate` | `TEXT` | `DateTime` | `NOT NULL` | — |
| `MovementType` | `TEXT` | `string` | `NOT NULL` | max `50` |
| `Direction` | `TEXT` | `string` | `NOT NULL` | max `20` (`"In"` / `"Out"`) |
| `AmountIn` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `AmountOut` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `BalanceAfter` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `PaymentMethod` | `TEXT` | `string` | `NOT NULL` | max `50` |
| `ReferenceType` | `TEXT` | `string?` | `NULL` | max `50` |
| `ReferenceId` | `INTEGER` | `int?` | `NULL` | — |
| `PartyId` | `INTEGER` | `int?` | `NULL` (FK) | — |
| `Statement` | `TEXT` | `string?` | `NULL` | — |
| `RecordedBy` | `TEXT` | `string` | `NOT NULL` | max `100` |

#### 1.23 `Expenses` (16 columns)
- **PK:** `ExpenseId` (auto-increment)
- **FK:** `CashboxId -> Cashboxes(CashboxId) ON DELETE RESTRICT`
- **Indexes:** `UNIQUE (ExpenseNumber)`, `(ExpenseDate)`, `(ApprovalStatus)`, `(CashboxId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Prec / Default |
|---|---|---|---|---|
| `ExpenseId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `ExpenseNumber` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `ExpenseDate` | `TEXT` | `DateTime` | `NOT NULL` | — |
| `ExpenseCategory` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `CashboxId` | `INTEGER` | `int` | `NOT NULL` (FK) | — |
| `CurrencyCode` | `TEXT` | `string` | `NOT NULL` | max `10` |
| `ExchangeRate` | `TEXT` | `decimal` | `NOT NULL` | `(18,6)` |
| `Amount` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `PaymentMethod` | `TEXT` | `string` | `NOT NULL` | max `50` |
| `ExpenseStatement` | `TEXT` | `string?` | `NULL` | — |
| `ApprovalStatus` | `TEXT` | `string` | `NOT NULL` | max `30`, default `"Pending"` (`Pending`/`Approved`/`Rejected`/`Reversed`) |
| `LinkedCashTransId` | `INTEGER` | `int?` | `NULL` | References `CashboxLedgers.CashTransId` |
| `RequestedBy` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `ReviewedBy` | `TEXT` | `string?` | `NULL` | max `100` |
| `ReviewDate` | `TEXT` | `DateTime?` | `NULL` | — |
| `ReviewNotes` | `TEXT` | `string?` | `NULL` | — |

#### 1.24 `InvoiceHeaders` (25 columns)
- **PK:** `InvoiceId` (auto-increment)
- **FKs:** `PartyId -> Parties(PartyId) ON DELETE RESTRICT`, `ParentInvoiceId -> InvoiceHeaders(InvoiceId) ON DELETE RESTRICT` (nullable), `SourceOrderId -> CustomerOrders(OrderId) ON DELETE RESTRICT` (nullable)
- **Indexes:** `UNIQUE (DocNumber)`, `(DocDate)`, `(DocStage)`, `(DocStatus)`, `(PartyId)`, `(ParentInvoiceId)`, `(SourceOrderId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Prec / Default | Notes |
|---|---|---|---|---|---|
| `InvoiceId` | `INTEGER` | `int` | `NOT NULL` (PK) | — | — |
| `DocNumber` | `TEXT` | `string` | `NOT NULL` | max `100` | Prefixes: `INV-`, `PUR-`, `SRN-`, `PRN-`, `QUO-` |
| `DocStage` | `TEXT` | `string` | `NOT NULL` | max `30` | `SalesInvoice`, `PurchaseInvoice`, `SalesReturn`, `PurchaseReturn`, `Quotation` |
| `DocStatus` | `TEXT` | `string` | `NOT NULL` | max `30` | `Draft`, `Posted`, `Cancelled` |
| `PartyId` | `INTEGER` | `int` | `NOT NULL` (FK) | — | — |
| `DocDate` | `TEXT` | `DateTime` | `NOT NULL` | — | — |
| `IssuedDate` | `TEXT` | `DateTime?` | `NULL` | — | UTC posting timestamp |
| `GrossTotal` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` | — |
| `TotalDiscount` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` | — |
| `NetTotal` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` | — |
| `PaidAmount` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` | Initial paid + allocated vouchers |
| `LinkedTransId` | `INTEGER` | `int?` | `NULL` | — | Logical ref to `AccountTransactions.TransId` |
| `DocNotes` | `TEXT` | `string?` | `NULL` | — | — |
| `CreatedBy` | `TEXT` | `string` | `NOT NULL` | max `100` | — |
| `GeneralDiscPct` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` | — |
| `ShippingCost` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` | — |
| `CustomsCost` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` | — |
| `IncludeFeesInLedger` | `INTEGER` | `bool` | `NOT NULL` | — | — |
| `TaxPct` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` | — |
| `TaxAmount` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` | — |
| `CurrencyCode` | `TEXT` | `string` | `NOT NULL` | max `10` | — |
| `ExchangeRate` | `TEXT` | `decimal` | `NOT NULL` | `(18,6)` | Snapshot rate (`1 USD = X Currency`) |
| `ParentInvoiceId` | `INTEGER` | `int?` | `NULL` (FK) | — | Original invoice for return docs |
| `StockLocation` | `TEXT` | `string` | `NOT NULL` | max `20`, default `"Store"` | `"Store"` or `"Backstock"` |
| `SourceOrderId` | `INTEGER` | `int?` | `NULL` (FK) | — | Originating `CustomerOrders.OrderId` |

#### 1.25 `InvoiceItems` (14 columns)
- **PK:** `InvoiceItemId` (auto-increment)
- **FKs:** `InvoiceId -> InvoiceHeaders(InvoiceId) ON DELETE CASCADE`, `ProductId -> ProductModels(ProductId1) ON DELETE RESTRICT` (nullable)
- **Indexes:** `(InvoiceId)`, `(ProductId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Prec |
|---|---|---|---|---|
| `InvoiceItemId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `InvoiceId` | `INTEGER` | `int` | `NOT NULL` (FK) | — |
| `LineNumber` | `INTEGER` | `int` | `NOT NULL` | — |
| `ItemCategory` | `TEXT` | `string` | `NOT NULL` | max `50` |
| `ProductId` | `TEXT` | `string?` | `NULL` (FK) | max `255` |
| `ItemDescription` | `TEXT` | `string` | `NOT NULL` | max `500` |
| `Qty` | `INTEGER` | `int` | `NOT NULL` | — |
| `UnitPrice` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `DiscountAmount` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `DiscountPct` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `LineTotal` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `StockDeducted` | `INTEGER` | `bool` | `NOT NULL` | — |
| `ReturnedQty` | `INTEGER` | `int` | `NOT NULL` | — |
| `LineNotes` | `TEXT` | `string?` | `NULL` | — |

#### 1.26 `AccountTransactions` (14 columns)
- **PK:** `TransId` (auto-increment)
- **FKs:** `PartyId -> Parties(PartyId) ON DELETE RESTRICT`, `ProductId -> ProductModels(ProductId1) ON DELETE RESTRICT` (nullable), `OrderId -> CustomerOrders(OrderId) ON DELETE RESTRICT` (nullable)
- **Indexes:** `(TransDate)`, `(PartyId)`, `(ProductId)`, `(OrderId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Prec |
|---|---|---|---|---|
| `TransId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `PartyId` | `INTEGER` | `int` | `NOT NULL` (FK) | — |
| `TransDate` | `TEXT` | `DateTime` | `NOT NULL` | — |
| `TransType` | `TEXT` | `string` | `NOT NULL` | max `50` |
| `ProductId` | `TEXT` | `string?` | `NULL` (FK) | max `255` |
| `CustomItemName` | `TEXT` | `string?` | `NULL` | max `500` |
| `OrderId` | `INTEGER` | `int?` | `NULL` (FK) | — |
| `Qty` | `INTEGER` | `int` | `NOT NULL` | — |
| `AmountForUs` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `AmountAgainstUs` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `TransNotes` | `TEXT` | `string?` | `NULL` | — |
| `RecordedBy` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `CurrencyCode` | `TEXT` | `string` | `NOT NULL` | max `10` |
| `ExchangeRate` | `TEXT` | `decimal` | `NOT NULL` | `(18,6)` |

#### 1.27 `PaymentVouchers` (21 columns)
- **PK:** `VoucherId` (auto-increment)
- **FKs:** `PartyId -> Parties(PartyId) ON DELETE RESTRICT`, `TargetInvoiceId -> InvoiceHeaders(InvoiceId) ON DELETE RESTRICT` (nullable)
- **Indexes:** `UNIQUE (VoucherNumber)`, `(VoucherDate)`, `(PartyId)`, `(TargetInvoiceId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Prec / Default |
|---|---|---|---|---|
| `VoucherId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `VoucherNumber` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `VoucherType` | `TEXT` | `string` | `NOT NULL` | max `30` (`"Receipt"` / `"Payment"`) |
| `PartyId` | `INTEGER` | `int` | `NOT NULL` (FK) | — |
| `VoucherDate` | `TEXT` | `DateTime` | `NOT NULL` | — |
| `CurrencyCode` | `TEXT` | `string` | `NOT NULL` | max `10` |
| `ExchangeRate` | `TEXT` | `decimal` | `NOT NULL` | `(18,6)` |
| `TotalAmount` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `AllocatedAmount` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `UnallocatedAmount` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `PaymentMethod` | `TEXT` | `string` | `NOT NULL` | max `50` |
| `CashPartAmount` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `BankPartAmount` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `AllocationMode` | `TEXT` | `string` | `NOT NULL` | max `30` (`"Manual"` / `"OnAccount"`) |
| `TargetInvoiceId` | `INTEGER` | `int?` | `NULL` (FK) | — |
| `LinkedTransId` | `INTEGER` | `int?` | `NULL` | Logical ref to `AccountTransactions.TransId` |
| `LinkedCashTransId` | `INTEGER` | `int?` | `NULL` | Logical ref to `CashboxLedgers.CashTransId` |
| `VoucherStatus` | `TEXT` | `string` | `NOT NULL` | max `30`, default `"Posted"` (`Posted` / `Reversed`) |
| `IsReversed` | `INTEGER` | `bool` | `NOT NULL` | default `0` |
| `VoucherNotes` | `TEXT` | `string?` | `NULL` | — |
| `RecordedBy` | `TEXT` | `string` | `NOT NULL` | max `100` |

#### 1.28 `PaymentAllocations` (10 columns)
- **PK:** `AllocationId` (auto-increment)
- **FKs:** `VoucherId -> PaymentVouchers(VoucherId) ON DELETE RESTRICT`, `InvoiceId -> InvoiceHeaders(InvoiceId) ON DELETE RESTRICT`
- **Indexes:** `(VoucherId)`, `(InvoiceId)`

| Column | SQLite Type | CLR Type | Nullability | MaxLen / Prec / Default |
|---|---|---|---|---|
| `AllocationId` | `INTEGER` | `int` | `NOT NULL` (PK) | — |
| `VoucherId` | `INTEGER` | `int` | `NOT NULL` (FK) | — |
| `VoucherNumber` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `InvoiceId` | `INTEGER` | `int` | `NOT NULL` (FK) | — |
| `DocNumber` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `CurrencyCode` | `TEXT` | `string` | `NOT NULL` | max `10` |
| `AllocatedAmount` | `TEXT` | `decimal` | `NOT NULL` | `(18,4)` |
| `AllocationDate` | `TEXT` | `DateTime` | `NOT NULL` | — |
| `AllocatedBy` | `TEXT` | `string` | `NOT NULL` | max `100` |
| `IsReversed` | `INTEGER` | `bool` | `NOT NULL` | default `0` |

---

## 2. Exact Join Keys & Domain Relationships

### 2.1 Spare Parts <-> TV Models (`ProductModels`, `TvModels`, `ProductTvLinks`)
- **Active Spare Parts filter:** `ProductModels.IsArchived = 0`.
- **Many-to-Many Join:**
  - `ProductModels.ProductId1` = `ProductTvLinks.ProductId`
  - `TvModels.TvId` = `ProductTvLinks.TvId`
  - Both FKs cascade on delete.
- **TV Primary Display Model Resolution (`CatalogTextNormalizer.ResolvePrimaryTvModel`):**
  - Use `TvModels.TvModelName` if non-blank/non-placeholder; otherwise fall back to `TvModels.Model`.
  - Blank TV rows where **all** of `(TvBrand, TvModelName, Model, VersionNo, ChassisModel, Mainboard, TCon, Panel)` are null/blank/placeholder are excluded from TV lookup listings.

### 2.2 Panel Info (`PanelInfos`) — Implicit Code Matching (No Physical FK)
- `PanelInfos` is joined **purely by code equality (trimmed, case-insensitive)**, never by DB FK, ignoring blank/placeholder strings (`""`, `"-"`, `"N/A"`, etc.):
  1. **TV -> Panel:** Match `TRIM(TvModels.Panel)` against **either** `TRIM(PanelInfos.PanelId1)` **or** `TRIM(PanelInfos.PanelId2)`.
  2. **Part -> Panel:** Match `TRIM(ProductModels.ProductId1)` directly against `PanelInfos.PanelId1` / `PanelId2`, **plus** all distinct `PanelInfos` matched through the part's linked `TvModels`.
- Typical SQL join pattern for matching TVs to a `PanelInfos` row:
  ```sql
  SELECT t.*
  FROM TvModels t
  JOIN PanelInfos pan
    ON LOWER(TRIM(t.Panel)) IN (LOWER(TRIM(pan.PanelId1)), LOWER(TRIM(COALESCE(pan.PanelId2, ''))))
  WHERE pan.PanelId1 = :panelId1
    AND TRIM(COALESCE(t.Panel, '')) <> '';
  ```

### 2.3 Part Types & Prefixes (`MasterTypes`, `MasterPrefixes`, `ProductModels`)
- **FK Join:** `MasterPrefixes.TypeName = MasterTypes.TypeName` (`ON DELETE RESTRICT`).
- **Category Link on Parts:** `LOWER(TRIM(ProductModels.Type)) = LOWER(TRIM(MasterTypes.TypeName))` (logical link, no DB FK).
- **SortId Prefix Link:** `ProductModels.SortId` begins with `UPPER(MasterPrefixes.PrefixCode) || '-'` (e.g. `MA-001`, `PO-042`).
- **System Exclusions (Desktop Parity):**
  - Always exclude `MasterTypes.TypeName = 'CONTRL'`.
  - Exclude legacy test noise prefixes from `MasterPrefixes`: `PrefixCode IN ('SSS', 'Q01E501', 'Q01E502')`.
  - `MasterTypes.ShowInInventoryFilter = 1` controls inventory filter dropdown visibility.
  - `MasterPrefixes.IsSegmented = 1` denotes segmented numeric block clustering (used for Power boards).

### 2.4 Parties (`Parties`) & Multi-Contact Format
- `Parties.PartyId` is referenced by `InvoiceHeaders.PartyId`, `AccountTransactions.PartyId`, `PaymentVouchers.PartyId`, `CashboxLedgers.PartyId`, and `CustomerOrders.PartyId`.
- **Multi-Phone & Multi-Address Encoding (`PartyContactHelper`):**
  - Stored inside `Parties.Phone` and `Parties.Address` using `\n`-separated lines.
  - Each line supports optional trailing label in parentheses: `VALUE` or `VALUE (LABEL)` (e.g. `+201001234567 (WhatsApp)`).
  - If a string has no `\n`, it parses cleanly as 1 entry (`Value`, `Label = null`).

### 2.5 Invoices, Lines, Amendments & Payment Allocations
- **Header -> Lines:** `InvoiceItems.InvoiceId = InvoiceHeaders.InvoiceId` (`ON DELETE CASCADE`, ordered by `LineNumber`).
- **Line -> Part:** `InvoiceItems.ProductId = ProductModels.ProductId1` (nullable for custom/non-catalog service/part lines).
- **Header -> Return Parent:** `InvoiceHeaders.ParentInvoiceId = InvoiceHeaders.InvoiceId` (nullable). Posting a return increments `InvoiceItems.ReturnedQty` on the parent invoice lines.
- **Header -> Account Ledger:** `InvoiceHeaders.LinkedTransId -> AccountTransactions.TransId`.
- **Header -> Amendments:** `AmendmentRequests.InvoiceId = InvoiceHeaders.InvoiceId`.
- **Vouchers <-> Invoices (`PaymentAllocations`):**
  - `PaymentAllocations.VoucherId = PaymentVouchers.VoucherId`
  - `PaymentAllocations.InvoiceId = InvoiceHeaders.InvoiceId`
  - Direct single-invoice voucher also populates `PaymentVouchers.TargetInvoiceId -> InvoiceHeaders.InvoiceId`.
  - Exclude reversed records via `IsReversed = 0` (`VoucherStatus = 'Posted'`).

### 2.6 Cashboxes, Ledgers & Expenses
- `Cashboxes.CashboxId` -> `CashboxLedgers.CashboxId` and `Expenses.CashboxId`.
- `Cashboxes.CurrencyCode`, `CashboxLedgers.CurrencyCode`, `Expenses.CurrencyCode` -> `Currencies.CurrencyCode` (logical join).
- `Expenses.LinkedCashTransId` -> `CashboxLedgers.CashTransId` (populated only once `ApprovalStatus = 'Approved'`).
- `PaymentVouchers.LinkedCashTransId` -> `CashboxLedgers.CashTransId`; `PaymentVouchers.LinkedTransId` -> `AccountTransactions.TransId`.
- `CashboxLedgers` polymorphic reference (`ReferenceType`, `ReferenceId`):
  - `'InvoiceHeader'` -> `InvoiceHeaders.InvoiceId`
  - `'PaymentVoucher'` -> `PaymentVouchers.VoucherId`
  - `'Expense'` -> `Expenses.ExpenseId`
  - `'Cashbox'` -> `Cashboxes.CashboxId` (Opening balance or manual adjustment)
  - `'CashboxTransfer'` -> `CashboxLedgers.CashTransId` of the outgoing transfer leg

### 2.7 Customer Orders & Reservations (`CustomerOrders`)
- `CustomerOrders.PartyId = Parties.PartyId`.
- `CustomerOrders.ProductId = ProductModels.ProductId1` when reserving a catalog part (`ProductId IS NOT NULL`); otherwise `ProductId IS NULL` and `CustomPartName` holds the description.
- **Status Normalization:** Treat `'Pending'` identically to `'Open'`. Canonical statuses: `'Open'`, `'Reserved'`, `'Completed'`, `'Cancelled'`.
- **Active Reservation Rule:** Orders with normalized status in `('Open', 'Reserved')` and `ProductId IS NOT NULL` sum `OrderedQty` per `ProductId` to compare against `ProductModels.Quantity` (Store stock) for shortfall detection.
- **Order -> Invoice Conversion:** `InvoiceHeaders.SourceOrderId = CustomerOrders.OrderId`. Posting a `SalesInvoice` with `SourceOrderId` transitions active `Open`/`Reserved` orders to `'Completed'`.

---

## 3. `AppSettings` Keys & JSON Contracts

All runtime store profile, operational thresholds, TV prefixes, and shop rules live in table **`AppSettings` (`SettingKey` PK, `SettingValue` TEXT)**.

### 3.1 Store Profile & Operational Keys

| `SettingKey` | Type / Format | Default Value | Description |
|---|---|---|---|
| `Print.Store.StoreName` | `string` | AR/EN default title | Fallback commercial name |
| `Print.Store.StoreNameAr` | `string` | `"مركز قطع غيار التلفزيونات"` | Store display name (Arabic) |
| `Print.Store.StoreNameEn` | `string` | `"TV Spare Parts Center"` | Store display name (English) |
| `Print.Store.ShowStoreName` | `"true"` / `"false"` | `"true"` | Show store name on print header |
| `Print.Store.StoreTagline` | `string` / `NULL` | `NULL` | Optional tagline/subtitle |
| `Print.Store.ShowStoreTagline` | `"true"` / `"false"` | `"false"` | Show tagline on print header |
| `Print.Store.Phone` | Multi-line `TEXT` | `NULL` | Multi-phone encoded string (see below) |
| `Print.Store.ShowPhone` | `"true"` / `"false"` | `"true"` | Global phone visibility toggle |
| `Print.Store.Address` | Multi-line `TEXT` | `NULL` | Multi-address encoded string (see below) |
| `Print.Store.ShowAddress` | `"true"` / `"false"` | `"true"` | Global address visibility toggle |
| `Print.Store.WarrantyNote` | `string` / `NULL` | `NULL` | Print footer warranty disclaimer |
| `Print.Store.ShowWarrantyNote` | `"true"` / `"false"` | `"true"` | Show warranty note on prints |
| `Print.Store.LogoDataUri` | `string` / `NULL` | `NULL` | `data:image/(png\|jpeg\|jpg\|webp);base64,...` (`<= 300 KB`) |
| `Print.Store.ShowLogo` | `"true"` / `"false"` | `"true"` | Show logo on print header |
| `Print.DefaultPaperWidth` | `"A4"` / `"Thermal80mm"` | `"A4"` | Default print format |
| `Ops.DefaultExpenseApprovalLimitUsd` | decimal `string` | `"0"` | Default USD expense auto-approval reference |
| `Orders.ExpiryDays` | integer `string` (`1..365`) | `"15"` | Days after `OrderDate` before active order is overdue |

- **Multi-Phone & Multi-Address Line Format (`StoreContactHelper`) in `Print.Store.Phone` / `Print.Store.Address`:**
  - Separated by `\n`. Each trimmed non-empty line is parsed in order:
    1. Optional trailing `[noprint]` (case-insensitive) sets `print = false` and is stripped from the line.
    2. Optional trailing ` (LABEL)` (where `LABEL` contains no `(`) extracts `label` and `value`.
    3. Resulting entry schema: `{ value: string, label: string | null, print: boolean }`.
  - Storage normalization strips `\r`/`\n` inside fields and converts `(` / `)` in `label` to `[` / `]`.

---

### 3.2 TV Model Prefixes (`TvModelPrefixesJson`)

- **`AppSettings.SettingKey`:** `TvModelPrefixesJson`
- **Format:** JSON Array serialized with `camelCase` keys (`JsonNamingPolicy.CamelCase`).
- **Note:** If row does not exist yet in `AppSettings`, Desktop seeds 28 default brand/display entries (`SAE`, `SAC`, `SAP`, `LE`, `LC`, `LP`, `SOE`, `SOC`, `TCE`, `TCC`, `HIE`, `HIC`, `HAE`, `HAC`, `TOE`, `TOC`, `VE`, `VC`, `GE`, `GC`, `PAE`, `PAC`, `PHE`, `PHC`, `SHE`, `SHC`, `CSW`, `CO`).

#### JSON Schema (`TvModelPrefixDto[]`)
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "items": {
    "type": "object",
    "required": ["id", "brand", "screenType", "prefixCode", "description", "sortOrder"],
    "additionalProperties": false,
    "properties": {
      "id": { "type": "string", "description": "Unique identifier, e.g. tvp-sae or tvp-<8hex>" },
      "brand": { "type": "string", "description": "Normalized uppercase brand (e.g. SAMSUNG, LG, OTHER)" },
      "screenType": { "type": "string", "description": "Normalized uppercase type (LED, LCD, PLASMA, or ALL)" },
      "prefixCode": { "type": "string", "description": "Uppercase prefix used in TvModels.TvId without hyphen (e.g. SAE -> SAE-001)" },
      "description": { "type": "string" },
      "sortOrder": { "type": "integer" }
    }
  }
}
```

- **Prefix Resolution Order (`ResolvePrefixAsync`):**
  1. Normalize `brand` uppercase (`"OTHER BRAND"` -> `"OTHER"`); normalize blank `screenType` to `"ALL"`.
  2. Exact match (`brand == B && screenType == D`)
  3. Brand wildcard (`brand == B && screenType == "ALL"`)
  4. Fallback (`brand == "OTHER"`).
  5. `TvModels.TvId` sequential numbering uses `<PREFIX>-<NNN>` (3+ digits zero-padded, filling smallest unused gap `>= 1`).

---

### 3.3 Shop Workflow Guide Rules (`ShopGuideRulesJson`)

- **`AppSettings.SettingKey`:** `ShopGuideRulesJson`
- **Format:** JSON Array serialized with `camelCase` keys (`JsonNamingPolicy.CamelCase`).
- **Fixed Category Keys (`ShopGuideCategories`):**
  1. `"TvInspection"` — EN: `"TV Inspection & Samsung/LG Board Coding"` | AR: `"فحص التلفاز وتسجيل لوحات Samsung و LG"`
  2. `"CodingAndIds"` — EN: `"Coding, Sort ID & Location Rules"` | AR: `"قواعد الترقيم والمعرّفات (Sort ID والموقع)"`
  3. `"EntryAndPanels"` — EN: `"Data Entry & Panel Specs Rules"` | AR: `"قواعد الإدخال ومواصفات الشاشات (Panel Info)"`
  4. `"LinkingAndOrders"` — EN: `"TV Linking, Orders & Integrity"` | AR: `"الربط بالتلفاز والطلبات والحماية المرجعية"`

#### JSON Schema (`ShopGuideRuleDto[]`)
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "items": {
    "type": "object",
    "required": ["id", "categoryKey", "relatedPartType", "sortOrder", "ruleTextAr", "ruleTextEn"],
    "additionalProperties": false,
    "properties": {
      "id": { "type": "string", "description": "Unique rule ID, e.g. rule-01 or rule-<8hex>" },
      "categoryKey": {
        "type": "string",
        "enum": ["TvInspection", "CodingAndIds", "EntryAndPanels", "LinkingAndOrders"]
      },
      "relatedPartType": { "type": "string", "description": "Part type name or 'General'" },
      "sortOrder": { "type": "integer" },
      "ruleTextAr": { "type": "string" },
      "ruleTextEn": { "type": "string" },
      "updatedAt": { "type": ["string", "null"], "format": "date-time" },
      "updatedBy": { "type": ["string", "null"] }
    }
  }
}
```

- **Display Ordering:** Sort by `categoryKey` order (`0..3` above), then `sortOrder ASC`, then `id ASC`.

---

## 4. Exact Financial Calculation Contracts

### 4.1 Party Balance (For Us / Against Us / Net) — `PartyAccountService`

Desktop computes party balances exclusively from `AccountTransactions` grouped by `(PartyId, Currency)` (empty `CurrencyCode` defaults to `'USD'`). Because cancellations and voucher reversals insert explicit counter-balancing `AccountTransactions` rows, **all** rows in `AccountTransactions` are summed directly.

- **Ledger Polarity Reference (`DocStage` / `TransType` -> Column):**
  - **Increases `AmountForUs` (لنا / Debit):**
    - Posted `SalesInvoice` (`NetTotal`)
    - Posted `PurchaseReturn` (`NetTotal`)
    - Posted `Payment` voucher (`VoucherPayment`, `TotalAmount`) or `InvoicePayment` (`PaidAmount` on Purchase/SalesReturn settlement)
    - `Receipt_Reversal` (`TotalAmount`)
  - **Increases `AmountAgainstUs` (علينا / Credit):**
    - Posted `PurchaseInvoice` (`NetTotal`)
    - Posted `SalesReturn` (`NetTotal`)
    - Posted `Receipt` voucher (`VoucherReceipt`, `TotalAmount`) or `InvoiceReceipt` (`PaidAmount` on Sales/PurchaseReturn settlement)
    - `Payment_Reversal` (`TotalAmount`)
- **Sign Convention:**
  - `NetBalance > 0`: Receivable / For Us (**لنا** — party owes the store).
  - `NetBalance < 0`: Payable / Against Us (**علينا** — store owes the party).
  - `NetBalance = 0`: Settled (**مسدّد / متزن**).

#### SQL Query: Multi-Currency Party Balance & USD Estimate
```sql
SELECT
    p.PartyId,
    p.PartyName,
    p.PartyRole,
    COALESCE(NULLIF(TRIM(atx.CurrencyCode), ''), 'USD') AS CurrencyCode,
    ROUND(COALESCE(SUM(CAST(atx.AmountForUs AS REAL)), 0.0), 4) AS TotalForUs,
    ROUND(COALESCE(SUM(CAST(atx.AmountAgainstUs AS REAL)), 0.0), 4) AS TotalAgainstUs,
    ROUND(
        COALESCE(SUM(CAST(atx.AmountForUs AS REAL)), 0.0)
      - COALESCE(SUM(CAST(atx.AmountAgainstUs AS REAL)), 0.0),
    4) AS NetBalance,
    ROUND(
        (
            COALESCE(SUM(CAST(atx.AmountForUs AS REAL)), 0.0)
          - COALESCE(SUM(CAST(atx.AmountAgainstUs AS REAL)), 0.0)
        ) / CASE
              WHEN UPPER(COALESCE(NULLIF(TRIM(atx.CurrencyCode), ''), 'USD')) = 'USD' THEN 1.0
              WHEN CAST(COALESCE(cur.ExchangeRateToUsd, '1') AS REAL) > 0.0 THEN CAST(cur.ExchangeRateToUsd AS REAL)
              ELSE 1.0
            END,
    4) AS EstimatedUsdBalance,
    MAX(atx.TransDate) AS LastActivityDate
FROM Parties p
LEFT JOIN AccountTransactions atx ON atx.PartyId = p.PartyId
LEFT JOIN Currencies cur ON UPPER(cur.CurrencyCode) = UPPER(COALESCE(NULLIF(TRIM(atx.CurrencyCode), ''), 'USD'))
GROUP BY
    p.PartyId,
    p.PartyName,
    p.PartyRole,
    COALESCE(NULLIF(TRIM(atx.CurrencyCode), ''), 'USD');
```
- **Party Total Estimated USD Balance:** Sum of `EstimatedUsdBalance` across all currency rows for that `PartyId`.
- **Note on Precision:** SQLite `REAL` (`double`) is shown above for pure-SQL parity; for exact financial rounding matching C# `decimal` (`MidpointRounding.AwayFromZero`, 4 decimal places), fetch raw string amounts (`AmountForUs`, `AmountAgainstUs`) into JS/TS fixed-point or `Decimal` logic if values exceed 12+ significant digits.
- **Open Unsettled Invoice Count per Party (`OpenInvoiceCount`):**
  ```sql
  SELECT PartyId, COUNT(*) AS OpenInvoiceCount
  FROM InvoiceHeaders
  WHERE DocStatus = 'Posted'
    AND DocStage <> 'Quotation'
    AND (CAST(NetTotal AS REAL) - CAST(PaidAmount AS REAL)) > 0.0001
  GROUP BY PartyId;
  ```
- **Chronological Party Statement (`TransDate ASC, TransId ASC`):**
  - Per-currency `OpeningBalance(dateFrom)` = `SUM(AmountForUs - AmountAgainstUs)` for rows strictly `< dateFrom (00:00:00)`.
  - Running balance starts from `OpeningBalance` and adds `(AmountForUs - AmountAgainstUs)` row by row up to `< dateTo + 1 day`.

---

### 4.2 Cashbox Current Balance — `CashboxService` & `FinancialReportService.CashFlow`

#### Option A — Authoritative Live Balance (`Cashboxes.CurrentBalance`)
Desktop maintains `Cashboxes.CurrentBalance` atomically inside a SQLite transaction on every cash movement (`SaveCashbox` when created with opening balance, `AdjustBalance`, `Transfer`, `InvoiceHeader` cash settlement, `PaymentVoucher` Receipt/Payment/Reversal, `Expense` Approval/Reversal).

```sql
SELECT
    c.CashboxId,
    c.CashboxName,
    c.CurrencyCode,
    ROUND(CAST(c.OpeningBalance AS REAL), 4) AS OpeningBalance,
    ROUND(CAST(c.CurrentBalance AS REAL), 4) AS CurrentBalance,
    ROUND(
        CAST(c.CurrentBalance AS REAL) /
        CASE
            WHEN UPPER(c.CurrencyCode) = 'USD' THEN 1.0
            WHEN CAST(COALESCE(cur.ExchangeRateToUsd, '1') AS REAL) > 0.0 THEN CAST(cur.ExchangeRateToUsd AS REAL)
            ELSE 1.0
        END,
    4) AS EstimatedUsdBalance,
    c.IsActive
FROM Cashboxes c
LEFT JOIN Currencies cur ON UPPER(cur.CurrencyCode) = UPPER(c.CurrencyCode)
ORDER BY c.CurrencyCode ASC, c.CashboxId ASC;
```

#### Option B — Ledger Verification & Historical Balance as of Cutoff Date
> **Critical Double-Count Guard:** When a cashbox is created via Desktop `SaveCashboxAsync` with `OpeningBalance > 0`, Desktop sets `Cashboxes.OpeningBalance = openBal` **AND** inserts a `'OpeningBalance'` movement row in `CashboxLedgers` for `AmountIn = openBal`. Conversely, default/legacy cashboxes without an `'OpeningBalance'` ledger row start from `Cashboxes.OpeningBalance`. Therefore, Desktop uses `hasOpeningEntry` to prevent double-counting:

```sql
SELECT
    c.CashboxId,
    c.CashboxName,
    c.CurrencyCode,
    ROUND(
        CASE
            WHEN EXISTS (
                SELECT 1 FROM CashboxLedgers l0
                WHERE l0.CashboxId = c.CashboxId
                  AND LOWER(l0.MovementType) = 'openingbalance'
            ) THEN 0.0
            ELSE CAST(c.OpeningBalance AS REAL)
        END
        + COALESCE(SUM(CAST(l.AmountIn AS REAL) - CAST(l.AmountOut AS REAL)), 0.0),
    4) AS ReconciledBalance
FROM Cashboxes c
LEFT JOIN CashboxLedgers l
    ON l.CashboxId = c.CashboxId
   AND l.TransDate < :toExclusiveDate   -- omit filter for all-time balance matching CurrentBalance
GROUP BY c.CashboxId, c.CashboxName, c.CurrencyCode, c.OpeningBalance
ORDER BY c.CurrencyCode ASC, c.CashboxId ASC;
```

- **Cash Flow Period Formula (`[dateFrom, dateTo]`):**
  - `BaseSeed = hasOpeningEntry ? 0 : OpeningBalance`
  - `PeriodOpening = BaseSeed + SUM(AmountIn - AmountOut) WHERE TransDate < dateFrom`
  - `PeriodIn = SUM(AmountIn) WHERE TransDate >= dateFrom AND TransDate < (dateTo + 1 day)`
  - `PeriodOut = SUM(AmountOut) WHERE TransDate >= dateFrom AND TransDate < (dateTo + 1 day)`
  - `PeriodClosing = PeriodOpening + PeriodIn - PeriodOut`
  - **Note on Internal Transfers:** Movements with `MovementType IN ('TransferIn', 'TransferOut')` affect individual cashbox balances (`CurrentBalance` / `PeriodClosing`), while **Operational Cash Flow** reports isolate internal transfers into their own line so same-currency transfers net to zero across total treasury cash.
