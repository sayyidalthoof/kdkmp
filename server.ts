import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { SEED_CATALOG } from './src/data/seedCatalog.ts';
import type {
  CatalogSnapshot,
  DataSource,
  ExcelImportRow,
  Product,
  StockTransaction,
  TransactionType,
} from './src/types/catalog.ts';
import {
  normalizeExcelImportRows,
  parseCsvText,
  validateOrderQuantity,
} from './src/utils/catalogRules.ts';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'catalog-store.json');

function ensureStore(): CatalogSnapshot {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_CATALOG, null, 2), 'utf-8');
    return structuredClone(SEED_CATALOG);
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as CatalogSnapshot;
    if (
      !Array.isArray(parsed.products) ||
      !Array.isArray(parsed.transactions) ||
      (parsed.lastSource === 'seed_dummy' && parsed.seedVersion !== SEED_CATALOG.seedVersion)
    ) {
      throw new Error('Outdated or invalid store format');
    }
    if (parsed.seedVersion !== SEED_CATALOG.seedVersion) {
      const seedImageBySku = new Map(
        SEED_CATALOG.products.map((item) => [item.sku.toUpperCase(), item.imageUrl])
      );
      parsed.products = parsed.products.map((item) => {
        const skuUpper = item.sku.toUpperCase();
        const seedImage = seedImageBySku.get(skuUpper) || '';
        const shouldReplaceOldOil =
          skuUpper === 'MYK-GRG-01' &&
          (!item.imageUrl || item.imageUrl.includes('minyak_goreng_dummy_'));
        return {
          ...item,
          imageUrl: shouldReplaceOldOil ? seedImage : item.imageUrl || seedImage,
        };
      });
      parsed.seedVersion = SEED_CATALOG.seedVersion;
      saveStore(parsed);
    }
    return parsed;
  } catch {
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_CATALOG, null, 2), 'utf-8');
    return structuredClone(SEED_CATALOG);
  }
}

function saveStore(snapshot: CatalogSnapshot): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(snapshot, null, 2), 'utf-8');
}

function makeTxId(): string {
  return `TX-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

function applyImportRows(
  snapshot: CatalogSnapshot,
  rows: ExcelImportRow[],
  source: DataSource,
  notePrefix: string
): { updatedCount: number; createdCount: number } {
  const now = new Date().toISOString();
  let updatedCount = 0;
  let createdCount = 0;

  for (const row of rows) {
    const existingIndex = snapshot.products.findIndex(
      (p) => p.sku.toUpperCase() === row.sku.toUpperCase()
    );

    if (existingIndex >= 0) {
      const existing = snapshot.products[existingIndex];
      const prevStock = existing.stock;
      const newStock = row.stock;
      const delta = newStock - prevStock;

      snapshot.products[existingIndex] = {
        ...existing,
        name: row.name,
        price: row.price,
        stock: newStock,
        category: row.category || existing.category,
        wholesalePrice:
          row.wholesalePrice !== undefined ? row.wholesalePrice : existing.wholesalePrice,
        requirements: row.requirements || existing.requirements,
        isDummyStock: false,
        updated_at: row.updated_at || now,
        source,
      };

      if (delta !== 0) {
        snapshot.transactions.unshift({
          id: makeTxId(),
          sku: existing.sku,
          productName: row.name,
          type: delta > 0 ? 'Masuk' : delta < 0 ? 'Keluar' : 'Penyesuaian',
          delta,
          previousStock: prevStock,
          newStock,
          note: `${notePrefix} (${source})`,
          source,
          createdAt: now,
          isDummy: false,
        });
      }
      updatedCount++;
    } else {
      const newProduct: Product = {
        sku: row.sku.toUpperCase(),
        name: row.name,
        category: row.category || 'Lainnya',
        price: row.price,
        wholesalePrice: row.wholesalePrice ?? null,
        wholesaleMinQty: row.wholesalePrice ? 5 : null,
        stock: row.stock,
        unit: 'unit',
        imageUrl: '',
        requirements: row.requirements || 'Pembayaran Tunai · Ambil di tempat',
        description: `Produk ${row.name} (SKU: ${row.sku.toUpperCase()}) yang disinkronkan dari ${source}.`,
        specs: [`SKU: ${row.sku.toUpperCase()}`, `Sumber data: ${source}`],
        isDummyItem: false,
        isDummyStock: false,
        updated_at: row.updated_at || now,
        source,
      };
      snapshot.products.push(newProduct);
      snapshot.transactions.unshift({
        id: makeTxId(),
        sku: newProduct.sku,
        productName: newProduct.name,
        type: 'Masuk',
        delta: newProduct.stock,
        previousStock: 0,
        newStock: newProduct.stock,
        note: `${notePrefix} (produk baru)`,
        source,
        createdAt: now,
        isDummy: false,
      });
      createdCount++;
    }
  }

  snapshot.lastUpdated = now;
  snapshot.lastSource = source;
  snapshot.transactions = snapshot.transactions.slice(0, 150);
  saveStore(snapshot);
  return { updatedCount, createdCount };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/catalog', (_req, res) => {
    const snapshot = ensureStore();
    res.json(snapshot);
  });

  app.get('/api/products/:sku/validate', (req, res) => {
    const snapshot = ensureStore();
    const sku = String(req.params.sku || '').trim().toUpperCase();
    const qty = Number(req.query.qty ?? 1);
    const product = snapshot.products.find((p) => p.sku.toUpperCase() === sku);

    if (!product) {
      return res.status(404).json({
        ok: false,
        availableStock: 0,
        reason: `Produk dengan SKU ${sku} tidak ditemukan di katalog.`,
      });
    }

    const validation = validateOrderQuantity(product.stock, qty);
    return res.json({
      ...validation,
      product,
      lastUpdated: snapshot.lastUpdated,
    });
  });

  app.post('/api/products', (req, res) => {
    const snapshot = ensureStore();
    const body = req.body as Partial<Product>;
    const sku = String(body.sku || '').trim().toUpperCase();
    const name = String(body.name || '').trim();
    const price = Number(body.price);
    const stock = Number(body.stock ?? 0);

    if (!sku || !name || !Number.isFinite(price) || price < 0 || !Number.isFinite(stock) || stock < 0) {
      return res.status(400).json({
        error: 'Data produk tidak lengkap. SKU, nama, harga (>= 0), dan stok (>= 0) wajib diisi.',
      });
    }

    if (snapshot.products.some((p) => p.sku.toUpperCase() === sku)) {
      return res.status(409).json({
        error: `SKU ${sku} sudah terdaftar. Gunakan menu edit untuk mengubah produk ini.`,
      });
    }

    const now = new Date().toISOString();
    const newProduct: Product = {
      sku,
      name,
      category: String(body.category || 'Lainnya').trim(),
      price: Math.round(price),
      wholesalePrice:
        body.wholesalePrice && Number(body.wholesalePrice) > 0
          ? Math.round(Number(body.wholesalePrice))
          : null,
      wholesaleMinQty:
        body.wholesalePrice && Number(body.wholesalePrice) > 0
          ? Math.max(2, Math.floor(Number(body.wholesaleMinQty || 5)))
          : null,
      stock: Math.floor(stock),
      unit: String(body.unit || 'unit').trim(),
      imageUrl: String(body.imageUrl || '').trim(),
      requirements: String(body.requirements || 'Pembayaran Tunai · Ambil di tempat').trim(),
      description: String(body.description || `${name} tersedia di KDKMP SUDAJAYAGIRANG.`).trim(),
      specs: Array.isArray(body.specs) && body.specs.length > 0 ? body.specs : [`SKU: ${sku}`],
      isDummyItem: Boolean(body.isDummyItem),
      isDummyStock: false,
      updated_at: now,
      source: 'admin',
    };

    snapshot.products.unshift(newProduct);
    snapshot.transactions.unshift({
      id: makeTxId(),
      sku: newProduct.sku,
      productName: newProduct.name,
      type: 'Masuk',
      delta: newProduct.stock,
      previousStock: 0,
      newStock: newProduct.stock,
      note: 'Tambah produk baru dari halaman Admin',
      source: 'admin',
      createdAt: now,
      isDummy: false,
    });
    snapshot.lastUpdated = now;
    snapshot.lastSource = 'admin';
    saveStore(snapshot);
    return res.status(201).json(snapshot);
  });

  app.put('/api/products/:sku', (req, res) => {
    const snapshot = ensureStore();
    const targetSku = String(req.params.sku || '').trim().toUpperCase();
    const idx = snapshot.products.findIndex((p) => p.sku.toUpperCase() === targetSku);

    if (idx < 0) {
      return res.status(404).json({ error: `Produk ${targetSku} tidak ditemukan.` });
    }

    const existing = snapshot.products[idx];
    const body = req.body as Partial<Product>;
    const name = body.name !== undefined ? String(body.name).trim() : existing.name;
    const price = body.price !== undefined ? Number(body.price) : existing.price;
    const stock = body.stock !== undefined ? Number(body.stock) : existing.stock;

    if (!name || !Number.isFinite(price) || price < 0 || !Number.isFinite(stock) || stock < 0) {
      return res.status(400).json({ error: 'Nama, harga, dan stok harus bernilai valid.' });
    }

    const now = new Date().toISOString();
    const nextPrice = Math.round(price);
    const nextStock = Math.floor(stock);
    const delta = nextStock - existing.stock;
    const priceChanged = nextPrice !== existing.price;

    const nextIsDummyItem =
      body.isDummyItem !== undefined
        ? Boolean(body.isDummyItem)
        : existing.isDummyItem && (nextPrice > 0 || nextStock > 0)
          ? false
          : existing.isDummyItem;

    const rawReq =
      body.requirements !== undefined ? String(body.requirements).trim() : existing.requirements;
    const cleanRequirements =
      !nextIsDummyItem && rawReq.includes('[DATA DUMMY]')
        ? 'Pembayaran Tunai · Ambil langsung di Koperasi'
        : rawReq;

    snapshot.products[idx] = {
      ...existing,
      name,
      category: body.category !== undefined ? String(body.category).trim() : existing.category,
      price: nextPrice,
      wholesalePrice:
        body.wholesalePrice !== undefined
          ? body.wholesalePrice && Number(body.wholesalePrice) > 0
            ? Math.round(Number(body.wholesalePrice))
            : null
          : existing.wholesalePrice,
      wholesaleMinQty:
        body.wholesaleMinQty !== undefined
          ? body.wholesaleMinQty && Number(body.wholesaleMinQty) > 0
            ? Math.floor(Number(body.wholesaleMinQty))
            : null
          : existing.wholesaleMinQty,
      stock: nextStock,
      unit: body.unit !== undefined ? String(body.unit).trim() : existing.unit,
      imageUrl: body.imageUrl !== undefined ? String(body.imageUrl).trim() : existing.imageUrl,
      requirements: cleanRequirements,
      description:
        body.description !== undefined ? String(body.description).trim() : existing.description,
      isDummyItem: nextIsDummyItem,
      isDummyStock: delta !== 0 || priceChanged ? false : existing.isDummyStock,
      updated_at: now,
      source: 'admin',
    };

    if (delta !== 0) {
      snapshot.transactions.unshift({
        id: makeTxId(),
        sku: existing.sku,
        productName: name,
        type: delta > 0 ? 'Masuk' : 'Keluar',
        delta,
        previousStock: existing.stock,
        newStock: nextStock,
        note: 'Ubah stok manual via Admin',
        source: 'admin',
        createdAt: now,
        isDummy: false,
      });
    }

    snapshot.lastUpdated = now;
    snapshot.lastSource = 'admin';
    saveStore(snapshot);
    return res.json(snapshot);
  });

  app.delete('/api/products/:sku', (req, res) => {
    const snapshot = ensureStore();
    const targetSku = String(req.params.sku || '').trim().toUpperCase();
    const existing = snapshot.products.find((p) => p.sku.toUpperCase() === targetSku);
    if (!existing) {
      return res.status(404).json({ error: `Produk ${targetSku} tidak ditemukan.` });
    }
    snapshot.products = snapshot.products.filter((p) => p.sku.toUpperCase() !== targetSku);
    const now = new Date().toISOString();
    snapshot.transactions.unshift({
      id: makeTxId(),
      sku: existing.sku,
      productName: existing.name,
      type: 'Penyesuaian',
      delta: -existing.stock,
      previousStock: existing.stock,
      newStock: 0,
      note: 'Hapus produk dari katalog Admin',
      source: 'admin',
      createdAt: now,
      isDummy: false,
    });
    snapshot.lastUpdated = now;
    snapshot.lastSource = 'admin';
    saveStore(snapshot);
    return res.json(snapshot);
  });

  app.post('/api/stock/adjust', (req, res) => {
    const snapshot = ensureStore();
    const { sku, type, amount, note } = req.body as {
      sku?: string;
      type?: TransactionType;
      amount?: number;
      note?: string;
    };

    const targetSku = String(sku || '').trim().toUpperCase();
    const idx = snapshot.products.findIndex((p) => p.sku.toUpperCase() === targetSku);
    if (idx < 0) {
      return res.status(404).json({ error: `SKU ${targetSku} tidak ditemukan.` });
    }

    const qty = Math.floor(Number(amount));
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ error: 'Jumlah perubahan stok harus lebih dari 0.' });
    }

    const product = snapshot.products[idx];
    const previousStock = product.stock;
    let newStock = previousStock;
    let delta = 0;

    if (type === 'Masuk') {
      newStock = previousStock + qty;
      delta = qty;
    } else if (type === 'Keluar') {
      if (qty > previousStock) {
        return res.status(400).json({
          error: `Stok keluar (${qty}) melebihi stok saat ini (${previousStock}).`,
        });
      }
      newStock = previousStock - qty;
      delta = -qty;
    } else {
      return res.status(400).json({ error: 'Tipe transaksi harus Masuk atau Keluar.' });
    }

    const now = new Date().toISOString();
    snapshot.products[idx] = {
      ...product,
      stock: newStock,
      isDummyStock: false,
      updated_at: now,
      source: 'admin',
    };

    const tx: StockTransaction = {
      id: makeTxId(),
      sku: product.sku,
      productName: product.name,
      type,
      delta,
      previousStock,
      newStock,
      note: String(note || (type === 'Masuk' ? 'Stok masuk' : 'Penjualan tunai')).trim(),
      source: 'admin',
      createdAt: now,
      isDummy: false,
    };
    snapshot.transactions.unshift(tx);
    snapshot.transactions = snapshot.transactions.slice(0, 150);
    snapshot.lastUpdated = now;
    snapshot.lastSource = 'admin';
    saveStore(snapshot);
    return res.json(snapshot);
  });

  app.post('/api/sync/import', (req, res) => {
    const snapshot = ensureStore();
    const { rows, source } = req.body as {
      rows?: Record<string, unknown>[];
      source?: DataSource;
    };

    if (!Array.isArray(rows)) {
      return res.status(400).json({ error: 'Payload baris Excel tidak valid.' });
    }

    const parsed = normalizeExcelImportRows(rows, source || 'excel');
    if (parsed.validRows.length === 0) {
      return res.status(400).json({
        error: parsed.errors[0] || 'Tidak ada baris valid untuk diimpor.',
        errors: parsed.errors,
      });
    }

    const summary = applyImportRows(
      snapshot,
      parsed.validRows,
      source || 'excel',
      'Impor file Excel'
    );

    return res.json({
      snapshot,
      summary,
      warnings: parsed.errors,
    });
  });

  app.post('/api/sync/csv-url', async (req, res) => {
    const snapshot = ensureStore();
    const { url } = req.body as { url?: string };
    const trimmedUrl = String(url || '').trim();

    if (!trimmedUrl || !/^https?:\/\//i.test(trimmedUrl)) {
      return res.status(400).json({
        error: 'Masukkan tautan CSV yang valid (diawali http:// atau https://).',
      });
    }

    try {
      const response = await fetch(trimmedUrl);
      if (!response.ok) {
        return res.status(502).json({
          error: `Gagal mengambil data CSV dari tautan (HTTP ${response.status}). Pastikan akses tautan bersifat publik / dapat dibaca.`,
        });
      }
      const text = await response.text();
      const rawRows = parseCsvText(text);
      const parsed = normalizeExcelImportRows(rawRows, 'csv_url');
      if (parsed.validRows.length === 0) {
        return res.status(400).json({
          error: parsed.errors[0] || 'Format CSV dari tautan tidak sesuai kolom standar.',
          errors: parsed.errors,
        });
      }

      snapshot.csvSyncUrl = trimmedUrl;
      const summary = applyImportRows(
        snapshot,
        parsed.validRows,
        'csv_url',
        'Sinkronisasi tautan CSV'
      );
      return res.json({
        snapshot,
        summary,
        warnings: parsed.errors,
      });
    } catch {
      return res.status(502).json({
        error: 'Koneksi ke tautan CSV gagal. Katalog tetap memakai data stok terakhir.',
      });
    }
  });

  app.post('/api/webhook/pos', (req, res) => {
    const snapshot = ensureStore();
    const body = req.body as { rows?: Record<string, unknown>[] } | Record<string, unknown>;
    const rawRows = Array.isArray((body as { rows?: Record<string, unknown>[] }).rows)
      ? (body as { rows: Record<string, unknown>[] }).rows
      : [body as Record<string, unknown>];

    const parsed = normalizeExcelImportRows(rawRows, 'webhook');
    if (parsed.validRows.length === 0) {
      return res.status(400).json({
        error: parsed.errors[0] || 'Payload webhook tidak sesuai skema (sku, name, price, stock).',
        errors: parsed.errors,
      });
    }

    const summary = applyImportRows(snapshot, parsed.validRows, 'webhook', 'Webhook eksternal');
    return res.json({ ok: true, summary, snapshot });
  });

  app.post('/api/catalog/reset-dummy', (_req, res) => {
    const reset = structuredClone(SEED_CATALOG);
    saveStore(reset);
    return res.json(reset);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KDKMP SUDAJAYAGIRANG server listening on http://localhost:${PORT}`);
  });
}

startServer();
