export type StockStatusCode = 'available' | 'low' | 'empty';

export interface StockStatusInfo {
  code: StockStatusCode;
  label: 'Tersedia' | 'Menipis' | 'Habis';
}

export type DataSource = 'seed_dummy' | 'admin' | 'excel' | 'csv_url' | 'webhook';

export interface Product {
  sku: string;
  name: string;
  category: string;
  price: number;
  wholesalePrice?: number | null;
  wholesaleMinQty?: number | null;
  stock: number;
  unit: string;
  imageUrl: string;
  requirements: string;
  description: string;
  specs: string[];
  isDummyItem: boolean;
  isDummyStock: boolean;
  updated_at: string;
  source: DataSource;
}

export type TransactionType = 'Masuk' | 'Keluar' | 'Penyesuaian';

export interface StockTransaction {
  id: string;
  sku: string;
  productName: string;
  type: TransactionType;
  delta: number;
  previousStock: number;
  newStock: number;
  note: string;
  source: DataSource;
  createdAt: string;
  isDummy?: boolean;
}

export interface CatalogSnapshot {
  seedVersion?: number;
  products: Product[];
  transactions: StockTransaction[];
  lastUpdated: string;
  lastSource: DataSource;
  csvSyncUrl?: string;
}

export interface ExcelImportRow {
  sku: string;
  name: string;
  price: number;
  stock: number;
  updated_at: string;
  source: DataSource;
  category?: string;
  wholesalePrice?: number | null;
  requirements?: string;
}

export interface ExcelParseResult {
  validRows: ExcelImportRow[];
  errors: string[];
}

export interface OrderValidationResult {
  ok: boolean;
  reason?: string;
  availableStock: number;
}
