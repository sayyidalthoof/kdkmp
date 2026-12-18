import type {
  DataSource,
  ExcelImportRow,
  ExcelParseResult,
  OrderValidationResult,
  Product,
  StockStatusCode,
  StockStatusInfo,
} from '../types/catalog';
import { STORE_INFO } from '../data/storeInfo';

export function getStockStatus(stock: number): StockStatusInfo {
  const safeStock = Number.isFinite(stock) ? Math.floor(stock) : 0;
  if (safeStock > 5) {
    return { code: 'available', label: 'Tersedia' };
  }
  if (safeStock >= 1) {
    return { code: 'low', label: 'Menipis' };
  }
  return { code: 'empty', label: 'Habis' };
}

export function formatRupiah(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp ${safeAmount.toLocaleString('id-ID')}`;
}

export function formatIndonesianDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return (
    new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    }).format(date) + ' WIB'
  );
}

export function validateOrderQuantity(
  availableStock: number,
  requestedQty: number
): OrderValidationResult {
  const safeStock = Number.isFinite(availableStock) ? Math.floor(availableStock) : 0;
  const safeQty = Number.isFinite(requestedQty) ? Math.floor(requestedQty) : 0;

  if (safeStock <= 0) {
    return {
      ok: false,
      availableStock: 0,
      reason: 'Mohon maaf Bapak/Ibu, stok produk ini sedang habis sehingga pemesanan sementara belum dapat dilakukan.',
    };
  }

  if (safeQty <= 0) {
    return {
      ok: false,
      availableStock: safeStock,
      reason: 'Jumlah pesanan minimal adalah 1 unit.',
    };
  }

  if (safeQty > safeStock) {
    return {
      ok: false,
      availableStock: safeStock,
      reason: `Jumlah pesanan (${safeQty}) melebihi sisa stok saat ini (${safeStock}). Mohon sesuaikan jumlah pesanan.`,
    };
  }

  return {
    ok: true,
    availableStock: safeStock,
  };
}

export function buildWhatsAppMessage(params: {
  productName: string;
  sku: string;
  quantity?: number;
}): string {
  const qty = params.quantity && params.quantity > 0 ? Math.floor(params.quantity) : 1;
  return `Halo Bapak/Ibu Admin ${STORE_INFO.name}, saya ingin memesan ${params.productName} (SKU: ${params.sku}) jumlah ${qty}. Apakah stoknya masih tersedia? Terima kasih.`;
}

export function buildWhatsAppOrderUrl(params: {
  productName: string;
  sku: string;
  quantity?: number;
}): string {
  const message = buildWhatsAppMessage(params);
  return `https://wa.me/${STORE_INFO.whatsappInternational}?text=${encodeURIComponent(message)}`;
}

export function filterProducts(
  products: Product[],
  query: string,
  category: string,
  stockFilter: 'all' | StockStatusCode = 'all'
): Product[] {
  const q = query.trim().toLowerCase();
  return products.filter((item) => {
    const matchesCategory = category === 'Semua' || item.category === category;
    if (!matchesCategory) return false;

    if (stockFilter !== 'all') {
      const status = getStockStatus(item.stock).code;
      if (status !== stockFilter) return false;
    }

    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });
}

function normalizeHeaderKey(key: string): string {
  return key.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function pickField(row: Record<string, unknown>, aliases: string[]): unknown {
  const entries = Object.entries(row);
  for (const alias of aliases) {
    const found = entries.find(([k]) => normalizeHeaderKey(k) === alias);
    if (found !== undefined && found[1] !== undefined && found[1] !== '') {
      return found[1];
    }
  }
  return undefined;
}

function parseNumericCell(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[Rp.\s]/gi, '').replace(',', '.');
    const parsed = Number(cleaned);
    return parsed;
  }
  return NaN;
}

function normalizeSource(value: unknown, fallback: DataSource): DataSource {
  if (typeof value !== 'string') return fallback;
  const v = value.trim().toLowerCase();
  if (v === 'excel' || v === 'csv_url' || v === 'admin' || v === 'webhook' || v === 'seed_dummy') {
    return v;
  }
  return fallback;
}

export function normalizeExcelImportRows(
  rawRows: Record<string, unknown>[],
  defaultSource: DataSource = 'excel'
): ExcelParseResult {
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return {
      validRows: [],
      errors: ['File kosong atau tidak memiliki baris data. Pastikan baris pertama adalah header kolom (sku, name, price, stock).'],
    };
  }

  const firstRowKeys = Object.keys(rawRows[0]).map(normalizeHeaderKey);
  const hasSkuCol = firstRowKeys.some((k) => ['sku', 'kode', 'kode_barang'].includes(k));
  const hasNameCol = firstRowKeys.some((k) => ['name', 'nama', 'nama_produk', 'nama_barang'].includes(k));
  const hasPriceCol = firstRowKeys.some((k) => ['price', 'harga', 'harga_eceran'].includes(k));
  const hasStockCol = firstRowKeys.some((k) => ['stock', 'stok', 'jumlah_stok', 'qty'].includes(k));

  const missingCols: string[] = [];
  if (!hasSkuCol) missingCols.push('sku');
  if (!hasNameCol) missingCols.push('name');
  if (!hasPriceCol) missingCols.push('price');
  if (!hasStockCol) missingCols.push('stock');

  if (missingCols.length > 0) {
    return {
      validRows: [],
      errors: [
        `Kolom wajib tidak ditemukan: ${missingCols.join(', ')}. Format kolom standar Excel adalah: sku, name, price, stock, updated_at, source.`,
      ],
    };
  }

  const validRows: ExcelImportRow[] = [];
  const errors: string[] = [];
  const seenSkus = new Set<string>();

  rawRows.forEach((row, index) => {
    const rowNumber = index + 2; // 1-indexed + header row
    const rawSku = pickField(row, ['sku', 'kode', 'kode_barang']);
    const rawName = pickField(row, ['name', 'nama', 'nama_produk', 'nama_barang']);
    const rawPrice = pickField(row, ['price', 'harga', 'harga_eceran']);
    const rawStock = pickField(row, ['stock', 'stok', 'jumlah_stok', 'qty']);
    const rawUpdatedAt = pickField(row, ['updated_at', 'terakhir_diperbarui', 'tanggal']);
    const rawSource = pickField(row, ['source', 'sumber']);
    const rawCategory = pickField(row, ['category', 'kategori']);
    const rawWholesale = pickField(row, ['wholesale_price', 'harga_grosir']);
    const rawReq = pickField(row, ['requirements', 'syarat']);

    const sku = String(rawSku ?? '').trim().toUpperCase();
    const name = String(rawName ?? '').trim();
    const price = parseNumericCell(rawPrice);
    const stock = parseNumericCell(rawStock);

    if (!sku) {
      errors.push(`Baris ${rowNumber}: SKU/kode barang wajib diisi.`);
      return;
    }
    if (!name) {
      errors.push(`Baris ${rowNumber} (${sku}): Nama produk wajib diisi.`);
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      errors.push(`Baris ${rowNumber} (${sku}): Harga tidak valid.`);
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      errors.push(`Baris ${rowNumber} (${sku}): Stok harus berupa angka 0 atau lebih.`);
      return;
    }
    if (seenSkus.has(sku)) {
      errors.push(`Baris ${rowNumber} (${sku}): SKU duplikat di dalam file.`);
      return;
    }
    seenSkus.add(sku);

    const parsedUpdatedAt =
      rawUpdatedAt && !Number.isNaN(new Date(String(rawUpdatedAt)).getTime())
        ? new Date(String(rawUpdatedAt)).toISOString()
        : new Date().toISOString();

    const parsedWholesale = rawWholesale !== undefined ? parseNumericCell(rawWholesale) : NaN;

    validRows.push({
      sku,
      name,
      price: Math.round(price),
      stock: Math.floor(stock),
      updated_at: parsedUpdatedAt,
      source: normalizeSource(rawSource, defaultSource),
      category: rawCategory ? String(rawCategory).trim() : undefined,
      wholesalePrice: Number.isFinite(parsedWholesale) && parsedWholesale > 0 ? Math.round(parsedWholesale) : null,
      requirements: rawReq ? String(rawReq).trim() : undefined,
    });
  });

  return { validRows, errors };
}

export function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvText(csvText: string): Record<string, unknown>[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const headerLine = lines[0];
  const delimiter = headerLine.includes(';') && !headerLine.includes(',') ? ';' : ',';
  const headers = parseCsvLine(headerLine, delimiter);

  const rows: Record<string, unknown>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i], delimiter);
    const obj: Record<string, unknown> = {};
    headers.forEach((header, idx) => {
      obj[header] = values[idx] ?? '';
    });
    rows.push(obj);
  }
  return rows;
}
