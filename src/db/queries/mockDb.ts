import path from 'node:path';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';

export async function loadTestSqlJs(): Promise<SqlJsStatic> {
  return initSqlJs({
    locateFile: (file) => path.resolve(process.cwd(), 'node_modules', 'sql.js', 'dist', file),
  });
}

export function createMockSchema(db: Database): void {
  db.run(`
    CREATE TABLE ProductModels (
      ProductId1 TEXT PRIMARY KEY,
      SortId TEXT,
      Location TEXT,
      ProductId2 TEXT,
      Type TEXT,
      Quantity INTEGER NOT NULL DEFAULT 0,
      Unit TEXT,
      Picture TEXT,
      Specifications TEXT,
      PortLayout TEXT,
      LedLayout TEXT,
      Cost TEXT NOT NULL DEFAULT '0',
      Price TEXT NOT NULL DEFAULT '0',
      Note TEXT,
      Temp TEXT,
      BackstockQty INTEGER NOT NULL DEFAULT 0,
      BackstockNote TEXT,
      ForSearch TEXT,
      IsArchived INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE TvModels (
      TvId TEXT PRIMARY KEY,
      TvBrand TEXT,
      DisplayType TEXT,
      TvModelName TEXT,
      Size TEXT,
      Model TEXT,
      ChassisModel TEXT,
      VersionNo TEXT,
      Panel TEXT,
      Mainboard TEXT,
      Power TEXT,
      TCon TEXT
    );
    CREATE TABLE ProductTvLinks (
      ProductId TEXT NOT NULL,
      TvId TEXT NOT NULL,
      PRIMARY KEY (ProductId, TvId)
    );
    CREATE TABLE PanelInfos (
      PanelId1 TEXT PRIMARY KEY,
      Brand TEXT,
      Size TEXT,
      PanelId2 TEXT,
      StickerId TEXT,
      Resolution TEXT,
      ConnectorType TEXT,
      SignalInterface TEXT,
      MainCof TEXT,
      NumOfMc INTEGER,
      SecondCof TEXT
    );
    CREATE TABLE MasterTypes (
      TypeName TEXT PRIMARY KEY,
      SortOrder INTEGER NOT NULL,
      ShowInInventoryFilter INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE MasterPrefixes (
      PrefixCode TEXT PRIMARY KEY,
      TypeName TEXT NOT NULL,
      Description TEXT,
      StatCategory TEXT,
      IsSegmented INTEGER NOT NULL,
      SortOrder INTEGER NOT NULL
    );
    CREATE TABLE AppSettings (
      SettingKey TEXT PRIMARY KEY,
      SettingValue TEXT
    );
    CREATE TABLE Parties (
      PartyId INTEGER PRIMARY KEY,
      PartyName TEXT NOT NULL,
      PartyRole TEXT NOT NULL,
      Phone TEXT,
      Address TEXT,
      Notes TEXT,
      CreatedDate TEXT NOT NULL
    );
    CREATE TABLE CustomerOrders (
      OrderId INTEGER PRIMARY KEY,
      ProductId TEXT,
      CustomPartName TEXT,
      PartyId INTEGER NOT NULL,
      OrderedQty INTEGER NOT NULL,
      AgreedPrice TEXT NOT NULL,
      OrderDate TEXT NOT NULL,
      OrderStatus TEXT NOT NULL,
      OrderNotes TEXT
    );
    CREATE TABLE Currencies (
      CurrencyCode TEXT PRIMARY KEY,
      CurrencyName TEXT NOT NULL,
      CurrencySymbol TEXT NOT NULL,
      ExchangeRateToUsd TEXT NOT NULL,
      IsBaseCurrency INTEGER NOT NULL,
      IsActive INTEGER NOT NULL
    );
    CREATE TABLE Cashboxes (
      CashboxId INTEGER PRIMARY KEY,
      CashboxName TEXT NOT NULL,
      CurrencyCode TEXT NOT NULL,
      OpeningBalance TEXT NOT NULL,
      CurrentBalance TEXT NOT NULL,
      ExpenseApprovalLimit TEXT NOT NULL,
      WeeklyExpenseLimit TEXT NOT NULL,
      MonthlyExpenseLimit TEXT NOT NULL,
      IsActive INTEGER NOT NULL
    );
    CREATE TABLE CashboxLedgers (
      CashTransId INTEGER PRIMARY KEY,
      CashboxId INTEGER NOT NULL,
      CurrencyCode TEXT NOT NULL,
      ExchangeRate TEXT NOT NULL,
      TransDate TEXT NOT NULL,
      MovementType TEXT NOT NULL,
      Direction TEXT NOT NULL,
      AmountIn TEXT NOT NULL,
      AmountOut TEXT NOT NULL,
      BalanceAfter TEXT NOT NULL,
      PaymentMethod TEXT NOT NULL,
      ReferenceType TEXT,
      ReferenceId INTEGER,
      PartyId INTEGER,
      Statement TEXT,
      RecordedBy TEXT NOT NULL
    );
    CREATE TABLE Expenses (
      ExpenseId INTEGER PRIMARY KEY,
      ExpenseNumber TEXT NOT NULL,
      ExpenseDate TEXT NOT NULL,
      ExpenseCategory TEXT NOT NULL,
      CashboxId INTEGER NOT NULL,
      CurrencyCode TEXT NOT NULL,
      ExchangeRate TEXT NOT NULL,
      Amount TEXT NOT NULL,
      PaymentMethod TEXT NOT NULL,
      ExpenseStatement TEXT,
      ApprovalStatus TEXT NOT NULL,
      LinkedCashTransId INTEGER,
      RequestedBy TEXT NOT NULL
    );
    CREATE TABLE InvoiceHeaders (
      InvoiceId INTEGER PRIMARY KEY,
      DocNumber TEXT NOT NULL,
      DocStage TEXT NOT NULL,
      DocStatus TEXT NOT NULL,
      PartyId INTEGER NOT NULL,
      DocDate TEXT NOT NULL,
      NetTotal TEXT NOT NULL,
      PaidAmount TEXT NOT NULL,
      CurrencyCode TEXT NOT NULL,
      ExchangeRate TEXT NOT NULL
    );
    CREATE TABLE AppUsers (
      UserName TEXT PRIMARY KEY,
      PasswordHash TEXT NOT NULL,
      PasswordSalt TEXT NOT NULL,
      UserRole TEXT NOT NULL,
      CustomPermissions TEXT,
      UserNote TEXT,
      FailedAttempts INTEGER NOT NULL DEFAULT 0,
      LockoutUntil TEXT
    );
    CREATE TABLE AccountTransactions (
      TransId INTEGER PRIMARY KEY,
      PartyId INTEGER NOT NULL,
      TransDate TEXT NOT NULL,
      TransType TEXT NOT NULL,
      ProductId TEXT,
      CustomItemName TEXT,
      OrderId INTEGER,
      Qty INTEGER NOT NULL,
      AmountForUs TEXT NOT NULL,
      AmountAgainstUs TEXT NOT NULL,
      TransNotes TEXT,
      RecordedBy TEXT NOT NULL,
      CurrencyCode TEXT NOT NULL,
      ExchangeRate TEXT NOT NULL
    );
  `);
}

export function seedMockData(db: Database): void {
  db.run(`
    INSERT INTO MasterTypes VALUES ('Control', 1, 1), ('Power', 2, 1), ('CONTRL', 99, 1);
    INSERT INTO MasterPrefixes VALUES
      ('MA', 'Control', 'Main Control Boards', 'Control', 0, 1),
      ('PO', 'Power', 'Power Supply Boards', 'Power', 1, 2),
      ('SSS', 'Control', 'Legacy noise', NULL, 0, 99);

    INSERT INTO ProductModels VALUES
      ('BN41-02528A', 'MA-001', 'A-12', 'BN94-11891C', 'Control', 3, 'Pcs', 'https://drive.google.com/file/d/abc', '4K Main', '3 HDMI', NULL, '18.5000', '35.0000', 'Tested OK', NULL, 2, 'Box 4', 'UE43KU6000', 0),
      ('LGP32-13PL1', 'PO-010', 'B-02', 'EAY62810301', 'Power', 0, 'Pcs', NULL, '32 inch power', NULL, NULL, '9.0000', '20.0000', NULL, NULL, 1, 'Shelf B', NULL, 0),
      ('OLD-ARCHIVED', 'MA-999', 'Z-01', NULL, 'Control', 5, 'Pcs', NULL, NULL, NULL, NULL, '5.0000', '10.0000', NULL, NULL, 0, NULL, NULL, 1);

    INSERT INTO TvModels VALUES
      ('SAE-001', 'SAMSUNG', 'LED', 'UA43KU7000', '43"', 'KU7000', 'U90K', 'FA01', 'CY-GK043HGEV1H', 'BN41-02528A', 'BN44-00807A', NULL),
      ('SAE-002', 'SAMSUNG', 'LED', NULL, '32"', '32F5000', NULL, '01', 'HF320BGA-B1', NULL, 'LGP32-13PL1', NULL),
      ('BLANK-1', NULL, NULL, '', NULL, '-', NULL, NULL, 'N/A', NULL, NULL, NULL);

    INSERT INTO ProductTvLinks VALUES
      ('BN41-02528A', 'SAE-001'),
      ('LGP32-13PL1', 'SAE-002');

    INSERT INTO PanelInfos VALUES
      ('CY-GK043HGEV1H', 'SAMSUNG', '43"', 'CY-GK043-ALT', 'STK-43', '3840x2160', '51-Pin', 'V-by-One', 'NT39567H-C5261A', 6, 'NONE');

    INSERT INTO AppSettings VALUES
      ('Print.Store.StoreNameAr', 'مركز النجم الذكي'),
      ('Print.Store.StoreNameEn', 'Smart Star Center'),
      ('Print.Store.Phone', '+201001234567 (WhatsApp)\n01009998888 (Backup) [noprint]'),
      ('Orders.ExpiryDays', '10'),
      ('ShopGuideRulesJson', '[{"id":"rule-01","categoryKey":"TvInspection","relatedPartType":"Control","sortOrder":1,"ruleTextAr":"افحص رقم البورد BN41","ruleTextEn":"Check BN41 board code"}]'),
      ('TvModelPrefixesJson', '[{"id":"tvp-sae","brand":"SAMSUNG","screenType":"LED","prefixCode":"SAE","description":"Samsung LED","sortOrder":1}]');

    INSERT INTO Currencies VALUES
      ('USD', 'US Dollar', '$', '1.000000', 1, 1),
      ('EGP', 'Egyptian Pound', 'EGP', '50.000000', 0, 1);

    INSERT INTO Parties VALUES
      (1, 'Ahmed Tech', 'Customer', '+201112223334 (Mobile)', 'Cairo', 'VIP', '2026-01-01T00:00:00Z'),
      (2, 'Delta Parts Supplier', 'Supplier', NULL, NULL, NULL, '2026-01-01T00:00:00Z');

    INSERT INTO CustomerOrders VALUES
      (1, 'BN41-02528A', NULL, 1, 2, '34.0000', '2026-01-01T00:00:00Z', 'Pending', 'Urgent');

    INSERT INTO Cashboxes VALUES
      (1, 'Main USD', 'USD', '100.0000', '250.0000', '50.0000', '200.0000', '500.0000', 1),
      (2, 'Local EGP', 'EGP', '1000.0000', '3500.0000', '0', '0', '0', 1);

    INSERT INTO CashboxLedgers VALUES
      (1, 1, 'USD', '1.000000', '2026-01-01T00:00:00Z', 'OpeningBalance', 'In', '100.0000', '0.0000', '100.0000', 'Cash', 'Cashbox', 1, NULL, 'Open', 'admin'),
      (2, 1, 'USD', '1.000000', '2026-01-02T00:00:00Z', 'InvoiceReceipt', 'In', '150.0000', '0.0000', '250.0000', 'Cash', 'InvoiceHeader', 1, 1, 'Sale', 'admin'),
      (3, 2, 'EGP', '50.000000', '2026-01-02T00:00:00Z', 'InvoiceReceipt', 'In', '2500.0000', '0.0000', '3500.0000', 'Cash', 'InvoiceHeader', 2, 1, 'Sale EGP', 'admin');

    INSERT INTO InvoiceHeaders VALUES
      (1, 'INV-001', 'SalesInvoice', 'Posted', 1, '2026-12-04T10:00:00Z', '200.0000', '150.0000', 'USD', '1.000000'),
      (2, 'PUR-001', 'PurchaseInvoice', 'Posted', 2, '2026-12-04T12:00:00Z', '5000.0000', '0.0000', 'EGP', '50.000000');

    INSERT INTO AccountTransactions VALUES
      (1, 1, '2026-12-04T10:00:00Z', 'SalesInvoice', 'BN41-02528A', NULL, NULL, 1, '200.0000', '0.0000', NULL, 'admin', 'USD', '1.000000'),
      (2, 1, '2026-12-04T10:05:00Z', 'InvoiceReceipt', NULL, NULL, NULL, 0, '0.0000', '150.0000', NULL, 'admin', 'USD', '1.000000'),
      (3, 2, '2026-12-04T12:00:00Z', 'PurchaseInvoice', NULL, NULL, NULL, 0, '0.0000', '5000.0000', NULL, 'admin', 'EGP', '50.000000');
  `);
}
