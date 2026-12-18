import * as XLSX from 'xlsx';
import { SEED_CATALOG } from '../data/seedCatalog';
import type {
  CatalogSnapshot,
  DataSource,
  OrderValidationResult,
  Product,
  TransactionType,
} from '../types/catalog';
import { normalizeExcelImportRows, validateOrderQuantity } from '../utils/catalogRules';

const CACHE_KEY = 'kdkmp_sudajayagirang_catalog_cache_v1';

export interface CatalogFetchResult {
  snapshot: CatalogSnapshot;
  isOfflineFallback: boolean;
  errorMessage?: string;
}

export interface SyncMutationResult {
  snapshot: CatalogSnapshot;
  summary: { updatedCount: number; createdCount: number };
  warnings: string[];
}

function readLocalCache(): CatalogSnapshot | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CatalogSnapshot;
    if (Array.isArray(parsed.products) && Array.isArray(parsed.transactions)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeLocalCache(snapshot: CatalogSnapshot): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
}

export async function fetchCatalog(): Promise<CatalogFetchResult> {
  try {
    const res = await fetch('/api/catalog', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const snapshot = (await res.json()) as CatalogSnapshot;
    writeLocalCache(snapshot);
    return { snapshot, isOfflineFallback: false };
  } catch {
    const cached = readLocalCache();
    return {
      snapshot: cached || SEED_CATALOG,
      isOfflineFallback: true,
      errorMessage:
        'Koneksi ke server pencatatan terputus. Menampilkan data stok terakhir yang tersimpan.',
    };
  }
}

export async function validateProductOrder(
  sku: string,
  qty: number,
  fallbackStock: number
): Promise<OrderValidationResult & { isOfflineFallback?: boolean; refreshedProduct?: Product }> {
  try {
    const res = await fetch(`/api/products/${encodeURIComponent(sku)}/validate?qty=${qty}`, {
      cache: 'no-store',
    });
    const data = (await res.json()) as OrderValidationResult & { product?: Product };
    return {
      ok: Boolean(data.ok),
      availableStock: data.availableStock ?? fallbackStock,
      reason: data.reason,
      refreshedProduct: data.product,
    };
  } catch {
    const localResult = validateOrderQuantity(fallbackStock, qty);
    return {
      ...localResult,
      isOfflineFallback: true,
    };
  }
}

async function handleApiResponse<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (HTTP ${res.status}).`);
  }
  return data;
}

export async function createProduct(payload: Partial<Product>): Promise<CatalogSnapshot> {
  const res = await fetch('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const snapshot = await handleApiResponse<CatalogSnapshot>(res);
  writeLocalCache(snapshot);
  return snapshot;
}

export async function updateProduct(
  sku: string,
  payload: Partial<Product>
): Promise<CatalogSnapshot> {
  const res = await fetch(`/api/products/${encodeURIComponent(sku)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const snapshot = await handleApiResponse<CatalogSnapshot>(res);
  writeLocalCache(snapshot);
  return snapshot;
}

export async function deleteProduct(sku: string): Promise<CatalogSnapshot> {
  const res = await fetch(`/api/products/${encodeURIComponent(sku)}`, {
    method: 'DELETE',
  });
  const snapshot = await handleApiResponse<CatalogSnapshot>(res);
  writeLocalCache(snapshot);
  return snapshot;
}

export async function adjustStock(params: {
  sku: string;
  type: TransactionType;
  amount: number;
  note: string;
}): Promise<CatalogSnapshot> {
  const res = await fetch('/api/stock/adjust', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const snapshot = await handleApiResponse<CatalogSnapshot>(res);
  writeLocalCache(snapshot);
  return snapshot;
}

export async function importExcelFile(
  file: File,
  source: DataSource = 'excel'
): Promise<SyncMutationResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki sheet/lembar kerja.');
  }
  const worksheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });
  const parsed = normalizeExcelImportRows(rawRows, source);

  if (parsed.validRows.length === 0) {
    throw new Error(
      parsed.errors[0] ||
        'Format file Excel belum sesuai. Pastikan ada kolom sku, name, price, stock.'
    );
  }

  const res = await fetch('/api/sync/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rows: rawRows, source }),
  });
  const result = await handleApiResponse<SyncMutationResult>(res);
  writeLocalCache(result.snapshot);
  return result;
}

export async function syncCsvFromUrl(url: string): Promise<SyncMutationResult> {
  const res = await fetch('/api/sync/csv-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const result = await handleApiResponse<SyncMutationResult>(res);
  writeLocalCache(result.snapshot);
  return result;
}

export async function resetToDummySeed(): Promise<CatalogSnapshot> {
  const res = await fetch('/api/catalog/reset-dummy', { method: 'POST' });
  const snapshot = await handleApiResponse<CatalogSnapshot>(res);
  writeLocalCache(snapshot);
  return snapshot;
}

export function exportCatalogToExcel(products: Product[], format: 'xlsx' | 'csv' = 'xlsx'): void {
  const rows = products.map((p) => ({
    sku: p.sku,
    name: p.name,
    price: p.price,
    stock: p.stock,
    updated_at: p.updated_at,
    source: p.source,
    category: p.category,
    wholesale_price: p.wholesalePrice ?? '',
    requirements: p.requirements,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Stok_KDKMP');
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `stok-kdkmp-sudajayagirang-${dateStamp}.${format}`;
  XLSX.writeFile(workbook, filename, { bookType: format });
}
