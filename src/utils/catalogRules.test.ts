import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppMessage,
  buildWhatsAppOrderUrl,
  filterProducts,
  formatRupiah,
  getStockStatus,
  normalizeExcelImportRows,
  parseCsvText,
  validateOrderQuantity,
} from './catalogRules';
import { SEED_CATALOG } from '../data/seedCatalog';

test('getStockStatus classifies Tersedia (>5), Menipis (1-5), Habis (0)', () => {
  assert.deepEqual(getStockStatus(18), { code: 'available', label: 'Tersedia' });
  assert.deepEqual(getStockStatus(6), { code: 'available', label: 'Tersedia' });
  assert.deepEqual(getStockStatus(5), { code: 'low', label: 'Menipis' });
  assert.deepEqual(getStockStatus(1), { code: 'low', label: 'Menipis' });
  assert.deepEqual(getStockStatus(0), { code: 'empty', label: 'Habis' });
  assert.deepEqual(getStockStatus(-3), { code: 'empty', label: 'Habis' });
});

test('formatRupiah formats Indonesian currency cleanly', () => {
  assert.equal(formatRupiah(16000), 'Rp 16.000');
  assert.equal(formatRupiah(95000), 'Rp 95.000');
});

test('validateOrderQuantity prevents overselling and zero quantities', () => {
  assert.equal(validateOrderQuantity(0, 1).ok, false);
  assert.equal(validateOrderQuantity(3, 5).ok, false);
  assert.equal(validateOrderQuantity(5, 0).ok, false);
  assert.deepEqual(validateOrderQuantity(5, 2), { ok: true, availableStock: 5 });
});

test('buildWhatsAppMessage & URL use 628986916161, polite Indonesian, and no forbidden words', () => {
  const msg = buildWhatsAppMessage({
    productName: 'Gas LPG 3Kg',
    sku: 'LPG-3KG',
    quantity: 2,
  });
  assert.match(msg, /KDKMP SUDAJAYAGIRANG/);
  assert.match(msg, /Bapak\/Ibu/);
  assert.match(msg, /Gas LPG 3Kg/);
  assert.match(msg, /SKU: LPG-3KG/);
  assert.match(msg, /jumlah 2/);
  assert.equal(/termurah|100% ampuh|dijamin/i.test(msg), false);

  const url = buildWhatsAppOrderUrl({
    productName: 'Gas LPG 3Kg',
    sku: 'LPG-3KG',
    quantity: 1,
  });
  assert.ok(url.startsWith('https://wa.me/628986916161?text='));
});

test('filterProducts filters by name, SKU, category, and stock status', () => {
  const lpgOnly = filterProducts(SEED_CATALOG.products, 'lpg-3kg', 'Semua');
  assert.equal(lpgOnly.length, 1);
  assert.equal(lpgOnly[0].sku, 'LPG-3KG');

  const pupuk = filterProducts(SEED_CATALOG.products, '', 'Pupuk & Pertanian');
  assert.equal(pupuk.length, 2);

  const emptyOnly = filterProducts(SEED_CATALOG.products, '', 'Semua', 'empty');
  assert.equal(emptyOnly.length, 15);
  assert.ok(emptyOnly.some((item) => item.sku === 'BRS-SPHP-5KG'));
});

test('normalizeExcelImportRows validates required columns and parses valid rows', () => {
  const invalid = normalizeExcelImportRows([{ kode: 'LPG-3KG', harga: 16000 }]);
  assert.equal(invalid.validRows.length, 0);
  assert.ok(invalid.errors[0].includes('Kolom wajib tidak ditemukan'));

  const csv = `sku,name,price,stock,updated_at,source
LPG-3KG,Gas LPG 3Kg,16000,25,2026-12-18T09:00:00Z,excel
REG-LPG-01,Regulator & Selang Gas SNI [DATA DUMMY],95000,3,2026-12-18T09:00:00Z,excel`;
  const parsedCsv = parseCsvText(csv);
  const result = normalizeExcelImportRows(parsedCsv, 'excel');

  assert.equal(result.errors.length, 0);
  assert.equal(result.validRows.length, 2);
  assert.equal(result.validRows[0].sku, 'LPG-3KG');
  assert.equal(result.validRows[0].price, 16000);
  assert.equal(result.validRows[0].stock, 25);
  assert.equal(result.validRows[0].source, 'excel');
});
