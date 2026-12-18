import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CatalogSnapshot,
  Product,
  TransactionType,
} from '../types/catalog';
import {
  adjustStock,
  createProduct,
  deleteProduct,
  exportCatalogToExcel,
  importExcelFile,
  resetToDummySeed,
  syncCsvFromUrl,
  updateProduct,
} from '../services/catalogService';
import {
  filterProducts,
  formatIndonesianDateTime,
  formatRupiah,
  getStockStatus,
} from '../utils/catalogRules';
import type { StockStatusCode } from '../types/catalog';

interface AdminPanelProps {
  snapshot: CatalogSnapshot;
  isOffline: boolean;
  onSnapshotUpdated: (next: CatalogSnapshot) => void;
  onBackToCatalog: () => void;
}

type AdminTab = 'produk' | 'excel' | 'riwayat';

interface ProductFormState {
  sku: string;
  name: string;
  category: string;
  price: string;
  wholesalePrice: string;
  wholesaleMinQty: string;
  stock: string;
  unit: string;
  requirements: string;
  description: string;
  isDummyItem: boolean;
}

const EMPTY_FORM: ProductFormState = {
  sku: '',
  name: '',
  category: 'Sembako',
  price: '',
  wholesalePrice: '',
  wholesaleMinQty: '5',
  stock: '0',
  unit: 'kemasan',
  requirements: 'Pembayaran Tunai · Ambil langsung di Koperasi',
  description: '',
  isDummyItem: false,
};

export const AdminPanel: React.FC<AdminPanelProps> = ({
  snapshot,
  isOffline,
  onSnapshotUpdated,
  onBackToCatalog,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('produk');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  // Product Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [formState, setFormState] = useState<ProductFormState>(EMPTY_FORM);

  // Stock Adjustment Modal
  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);
  const [txType, setTxType] = useState<TransactionType>('Keluar');
  const [txAmount, setTxAmount] = useState('1');
  const [txNote, setTxNote] = useState('Penjualan tunai');

  // Inline manual price & stock editing + search filter
  const [adminSearch, setAdminSearch] = useState('');
  const [adminStockFilter, setAdminStockFilter] = useState<'all' | StockStatusCode>('all');
  const [draftEdits, setDraftEdits] = useState<
    Record<string, { price: string; stock: string }>
  >({});
  const [savingSku, setSavingSku] = useState<string | null>(null);

  // Confirm reset / delete inline state
  const [confirmDeleteSku, setConfirmDeleteSku] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Excel / CSV Sync
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csvUrl, setCsvUrl] = useState(snapshot.csvSyncUrl || '');

  const totalProducts = snapshot.products.length;
  const availableCount = snapshot.products.filter(
    (p) => getStockStatus(p.stock).code === 'available'
  ).length;
  const lowCount = snapshot.products.filter(
    (p) => getStockStatus(p.stock).code === 'low'
  ).length;
  const emptyCount = snapshot.products.filter(
    (p) => getStockStatus(p.stock).code === 'empty'
  ).length;

  const openAddModal = () => {
    setEditingSku(null);
    setFormState(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingSku(product.sku);
    setFormState({
      sku: product.sku,
      name: product.name,
      category: product.category,
      price: String(product.price),
      wholesalePrice: product.wholesalePrice ? String(product.wholesalePrice) : '',
      wholesaleMinQty: product.wholesaleMinQty ? String(product.wholesaleMinQty) : '5',
      stock: String(product.stock),
      unit: product.unit,
      requirements: product.requirements,
      description: product.description,
      isDummyItem: product.isDummyItem,
    });
    setFormOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const payload = {
        sku: formState.sku.trim().toUpperCase(),
        name: formState.name.trim(),
        category: formState.category.trim() || 'Lainnya',
        price: Number(formState.price),
        wholesalePrice: formState.wholesalePrice ? Number(formState.wholesalePrice) : null,
        wholesaleMinQty: formState.wholesalePrice ? Number(formState.wholesaleMinQty || 5) : null,
        stock: Number(formState.stock),
        unit: formState.unit.trim() || 'unit',
        requirements: formState.requirements.trim(),
        description: formState.description.trim(),
        isDummyItem: formState.isDummyItem,
      };

      const updated = editingSku
        ? await updateProduct(editingSku, payload)
        : await createProduct(payload);

      onSnapshotUpdated(updated);
      setFormOpen(false);
      setFeedback({
        type: 'success',
        message: editingSku
          ? `Produk ${payload.name} (${editingSku}) berhasil diperbarui.`
          : `Produk baru ${payload.name} (${payload.sku}) berhasil ditambahkan.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyimpan produk.',
      });
    } finally {
      setBusy(false);
    }
  };

  const filteredAdminProducts = filterProducts(
    snapshot.products,
    adminSearch,
    'Semua',
    adminStockFilter
  );

  const getDraft = (product: Product) => {
    const draft = draftEdits[product.sku];
    const priceStr = draft?.price ?? String(product.price);
    const stockStr = draft?.stock ?? String(product.stock);
    const parsedPrice = Number(priceStr);
    const parsedStock = Number(stockStr);
    const isDirty =
      priceStr !== String(product.price) || stockStr !== String(product.stock);
    const isValid =
      priceStr.trim() !== '' &&
      stockStr.trim() !== '' &&
      Number.isFinite(parsedPrice) &&
      parsedPrice >= 0 &&
      Number.isFinite(parsedStock) &&
      parsedStock >= 0;
    return { priceStr, stockStr, parsedPrice, parsedStock, isDirty, isValid };
  };

  const updateDraftField = (
    product: Product,
    field: 'price' | 'stock',
    value: string
  ) => {
    setDraftEdits((prev) => {
      const current = prev[product.sku] ?? {
        price: String(product.price),
        stock: String(product.stock),
      };
      return {
        ...prev,
        [product.sku]: {
          ...current,
          [field]: value,
        },
      };
    });
  };

  const handleQuickSave = async (product: Product) => {
    const { parsedPrice, parsedStock, isValid } = getDraft(product);
    if (!isValid) {
      setFeedback({
        type: 'error',
        message: `Harga dan stok untuk ${product.name} harus berupa angka 0 atau lebih.`,
      });
      return;
    }

    setFeedback(null);
    setSavingSku(product.sku);
    try {
      const updated = await updateProduct(product.sku, {
        price: Math.round(parsedPrice),
        stock: Math.floor(parsedStock),
      });
      onSnapshotUpdated(updated);
      setDraftEdits((prev) => {
        const next = { ...prev };
        delete next[product.sku];
        return next;
      });
      setFeedback({
        type: 'success',
        message: `Harga & stok ${product.name} diperbarui: ${
          parsedPrice > 0 ? formatRupiah(parsedPrice) : '[PERLU DICEK]'
        } · Stok ${Math.floor(parsedStock)} ${product.unit}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyimpan harga dan stok.',
      });
    } finally {
      setSavingSku(null);
    }
  };

  const handleOpenStockModal = (product: Product) => {
    setStockModalProduct(product);
    if (product.stock <= 0) {
      setTxType('Masuk');
      setTxNote('Barang datang / restok');
    } else {
      setTxType('Keluar');
      setTxNote('Penjualan tunai');
    }
    setTxAmount('1');
  };

  const handleStockAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalProduct) return;
    setFeedback(null);
    setBusy(true);
    try {
      const next = await adjustStock({
        sku: stockModalProduct.sku,
        type: txType,
        amount: Number(txAmount),
        note: txNote.trim() || (txType === 'Masuk' ? 'Stok masuk' : 'Penjualan tunai'),
      });
      onSnapshotUpdated(next);
      setFeedback({
        type: 'success',
        message: `Stok ${stockModalProduct.name} berhasil dicatat (${txType} ${txAmount} ${stockModalProduct.unit}).`,
      });
      setStockModalProduct(null);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal memperbarui stok.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = async (sku: string) => {
    setFeedback(null);
    setBusy(true);
    try {
      const next = await deleteProduct(sku);
      onSnapshotUpdated(next);
      setConfirmDeleteSku(null);
      setFeedback({
        type: 'success',
        message: `Produk ${sku} berhasil dihapus dari katalog.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menghapus produk.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExcelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    setBusy(true);
    try {
      const result = await importExcelFile(file, 'excel');
      onSnapshotUpdated(result.snapshot);
      const warnText =
        result.warnings.length > 0 ? ` Catatan: ${result.warnings.slice(0, 2).join('; ')}` : '';
      setFeedback({
        type: 'success',
        message: `Impor Excel berhasil: ${result.summary.updatedCount} produk diperbarui, ${result.summary.createdCount} produk baru.${warnText}`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal membaca file Excel.',
      });
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCsvUrlSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const result = await syncCsvFromUrl(csvUrl);
      onSnapshotUpdated(result.snapshot);
      setFeedback({
        type: 'success',
        message: `Sinkronisasi CSV berhasil: ${result.summary.updatedCount} produk diperbarui, ${result.summary.createdCount} produk baru.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Sinkronisasi tautan CSV gagal.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetDummy = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      const next = await resetToDummySeed();
      onSnapshotUpdated(next);
      setConfirmReset(false);
      setFeedback({
        type: 'success',
        message: 'Data katalog dan riwayat berhasil dikembalikan ke data contoh awal [DATA DUMMY].',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mereset data contoh.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Halaman Admin dan Kasir" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Admin &amp; Pengelola Stok Koperasi
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Edit harga dan stok barang secara manual, catat barang masuk/keluar, atau sinkronkan lewat file Excel (.xlsx / .csv). Terakhir diperbarui:{' '}
            <span className="font-mono text-slate-800">
              {formatIndonesianDateTime(snapshot.lastUpdated)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToCatalog}
          className="self-start sm:self-auto min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium whitespace-nowrap"
        >
          Lihat Katalog Pembeli
        </button>
      </div>

      {isOffline && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
          <span>
            Koneksi ke server pencatatan terputus. Perubahan stok baru memerlukan koneksi aktif; tampilan saat ini memakai data terakhir ({formatIndonesianDateTime(snapshot.lastUpdated)}).
          </span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setFeedback(null)}
            className="text-slate-500 hover:text-slate-800 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 4-column Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Produk</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {totalProducts}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Stok Tersedia (&gt; 5)</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {availableCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Stok Menipis (1–5)</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {lowCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Stok Habis (0)</div>
          <div className="mt-1 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {emptyCount}
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('produk')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
            activeTab === 'produk'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Kelola Produk &amp; Stok
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('excel')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
            activeTab === 'excel'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Impor / Sinkron Excel
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('riwayat')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
            activeTab === 'riwayat'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Riwayat Masuk/Keluar ({snapshot.transactions.length})
        </button>
      </div>

      {/* TAB 1: Kelola Produk & Stok */}
      {activeTab === 'produk' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openAddModal}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Tambah Produk</span>
              </button>
              <button
                type="button"
                onClick={() => exportCatalogToExcel(snapshot.products, 'xlsx')}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Ekspor Excel (.xlsx)</span>
              </button>
            </div>

            <div>
              {confirmReset ? (
                <div className="inline-flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-xs">
                  <span className="text-amber-900 font-medium">Kembalikan data contoh?</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleResetDummy}
                    className="px-2.5 py-1 rounded bg-amber-700 text-white font-medium hover:bg-amber-800"
                  >
                    Ya, Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2 py-1 rounded text-slate-600 hover:text-slate-900"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset Data Dummy</span>
                </button>
              )}
            </div>
          </div>

          {/* Admin Search & Status Filter */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="admin-search-input" className="sr-only">
                Cari barang di Admin
              </label>
              <input
                id="admin-search-input"
                type="search"
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
                placeholder="Cari nama barang atau kode SKU untuk edit harga & stok..."
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-2 focus:outline-red-700"
              />
            </div>
            <div>
              <label htmlFor="admin-stock-filter" className="sr-only">
                Filter status stok Admin
              </label>
              <select
                id="admin-stock-filter"
                value={adminStockFilter}
                onChange={(e) =>
                  setAdminStockFilter(e.target.value as 'all' | StockStatusCode)
                }
                className="w-full sm:w-48 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 focus:outline-2 focus:outline-red-700"
              >
                <option value="all">Semua Status Stok</option>
                <option value="available">Tersedia (&gt; 5)</option>
                <option value="low">Menipis (1–5)</option>
                <option value="empty">Habis (0)</option>
              </select>
            </div>
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4">Nama Produk</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4">Harga Eceran (Rp)</th>
                    <th className="py-3 px-4">Stok</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredAdminProducts.map((product) => {
                    const draft = getDraft(product);
                    const st = getStockStatus(
                      Number.isFinite(draft.parsedStock) ? draft.parsedStock : product.stock
                    );
                    const isSavingRow = savingSku === product.sku;
                    return (
                      <tr key={product.sku} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {product.sku}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{product.name}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Sumber: {product.source}
                            {product.isDummyItem ? ' · [DATA DUMMY]' : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap text-xs">
                          {product.category}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-slate-500 font-mono">Rp</span>
                            <input
                              type="number"
                              min="0"
                              step="100"
                              aria-label={`Harga ${product.name}`}
                              value={draft.priceStr}
                              onChange={(e) =>
                                updateDraftField(product, 'price', e.target.value)
                              }
                              className="w-28 min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 font-mono text-sm text-right text-slate-900 tabular-nums focus:outline-2 focus:outline-red-700"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min="0"
                              aria-label={`Stok ${product.name}`}
                              value={draft.stockStr}
                              onChange={(e) =>
                                updateDraftField(product, 'stock', e.target.value)
                              }
                              className="w-20 min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 font-mono text-sm text-right text-slate-900 tabular-nums focus:outline-2 focus:outline-red-700"
                            />
                            <span className="text-xs text-slate-500">{product.unit}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              st.code === 'available'
                                ? 'text-emerald-700'
                                : st.code === 'low'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                            }`}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              aria-label={`Simpan harga dan stok ${product.name}`}
                              disabled={!draft.isDirty || !draft.isValid || isSavingRow}
                              onClick={() => handleQuickSave(product)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                                draft.isDirty
                                  ? 'bg-red-700 hover:bg-red-800 text-white'
                                  : 'border border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              <Save className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isSavingRow ? 'Menyimpan...' : 'Simpan'}</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Ubah stok ${product.name}`}
                              onClick={() => handleOpenStockModal(product)}
                              className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-800 hover:bg-red-100 text-xs font-medium"
                            >
                              Stok +/-
                            </button>
                            <button
                              type="button"
                              aria-label={`Edit ${product.name}`}
                              onClick={() => openEditModal(product)}
                              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>
                            {confirmDeleteSku === product.sku ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteProduct(product.sku)}
                                className="px-2.5 py-1.5 rounded-lg bg-red-700 text-white text-xs font-medium hover:bg-red-800"
                              >
                                Konfirmasi Hapus
                              </button>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Hapus ${product.name}`}
                                onClick={() => setConfirmDeleteSku(product.sku)}
                                className="p-2 rounded-lg border border-slate-200 text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredAdminProducts.map((product) => {
              const draft = getDraft(product);
              const st = getStockStatus(
                Number.isFinite(draft.parsedStock) ? draft.parsedStock : product.stock
              );
              const isSavingRow = savingSku === product.sku;
              return (
                <div
                  key={product.sku}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-xs text-slate-500">
                        {product.sku} · {product.category}
                      </div>
                      <div className="font-semibold text-slate-900 mt-0.5">{product.name}</div>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        st.code === 'available'
                          ? 'text-emerald-700'
                          : st.code === 'low'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {st.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                    <div>
                      <label
                        htmlFor={`mob-price-${product.sku}`}
                        className="block text-xs text-slate-500 mb-1"
                      >
                        Harga (Rp)
                      </label>
                      <input
                        id={`mob-price-${product.sku}`}
                        type="number"
                        min="0"
                        step="100"
                        aria-label={`Harga ${product.name}`}
                        value={draft.priceStr}
                        onChange={(e) =>
                          updateDraftField(product, 'price', e.target.value)
                        }
                        className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`mob-stock-${product.sku}`}
                        className="block text-xs text-slate-500 mb-1"
                      >
                        Stok ({product.unit})
                      </label>
                      <input
                        id={`mob-stock-${product.sku}`}
                        type="number"
                        min="0"
                        aria-label={`Stok ${product.name}`}
                        value={draft.stockStr}
                        onChange={(e) =>
                          updateDraftField(product, 'stock', e.target.value)
                        }
                        className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 tabular-nums"
                      />
                    </div>
                  </div>

                  {draft.isDirty && (
                    <button
                      type="button"
                      disabled={!draft.isValid || isSavingRow}
                      onClick={() => handleQuickSave(product)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-red-700 hover:bg-red-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isSavingRow ? 'Menyimpan...' : 'Simpan Harga & Stok'}</span>
                    </button>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenStockModal(product)}
                      className="flex-1 min-h-[44px] px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-800 text-xs font-medium"
                    >
                      Catat Stok +/-
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${product.name}`}
                      onClick={() => openEditModal(product)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-700"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {confirmDeleteSku === product.sku ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteProduct(product.sku)}
                        className="min-h-[44px] px-3 rounded-lg bg-red-700 text-white text-xs font-medium"
                      >
                        Hapus?
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Hapus ${product.name}`}
                        onClick={() => setConfirmDeleteSku(product.sku)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-red-200 text-red-700"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Impor & Sinkron Excel */}
      {activeTab === 'excel' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upload Excel / CSV File */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Impor File Excel (.xlsx / .csv)
              </h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Unggah file pencatatan stok Excel dari kasir untuk memperbarui stok dan harga di katalog secara otomatis tanpa input satu per satu.
            </p>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-xs font-semibold text-slate-800">
                Skema Kolom Standar (baris 1 header):
              </div>
              <div className="font-mono text-xs text-slate-700 break-all">
                sku, name, price, stock, updated_at, source
              </div>
              <div className="text-xs text-slate-500">
                Kolom opsional: category, wholesale_price, requirements
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => exportCatalogToExcel(snapshot.products, 'xlsx')}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Unduh Template (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => exportCatalogToExcel(snapshot.products, 'csv')}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Unduh Template (.csv)</span>
              </button>
            </div>

            <div className="pt-2">
              <label
                htmlFor="excel-upload-input"
                className="block text-sm font-medium text-slate-800 mb-2"
              >
                Pilih File Excel / CSV untuk Diimpor
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  ref={fileInputRef}
                  id="excel-upload-input"
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  disabled={busy}
                  onChange={handleExcelFileChange}
                  className="block w-full text-sm text-slate-600 file:mr-3 file:py-2.5 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-red-700 file:text-white hover:file:bg-red-800 cursor-pointer border border-slate-200 rounded-lg p-1.5"
                />
              </div>
            </div>
          </div>

          {/* Remote CSV Link + Webhook API */}
          <div className="space-y-6">
            <form
              onSubmit={handleCsvUrlSync}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <Link2 className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Sinkronisasi Tautan CSV (OneDrive / Google Sheets)
                </h2>
              </div>
              <p className="text-sm text-slate-600">
                Jika file Excel atau spreadsheet toko dipublikasikan sebagai tautan CSV, tempel tautannya di sini untuk sinkronisasi langsung.
              </p>
              <div>
                <label htmlFor="csv-url-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tautan CSV Publik
                </label>
                <input
                  id="csv-url-input"
                  type="url"
                  value={csvUrl}
                  onChange={(e) => setCsvUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/.../export?format=csv"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-2 focus:outline-red-700"
                />
              </div>
              <button
                type="submit"
                disabled={busy || !csvUrl.trim()}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-medium inline-flex items-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Sinkronkan Sekarang</span>
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-red-700" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Endpoint Webhook Integrasi Otomatis
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Untuk skrip otomatis dari Excel/VBA atau aplikasi kasir di masa mendatang, kirim HTTP <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">POST /api/webhook/pos</code> dengan JSON berikut:
              </p>
              <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
{`{
  "rows": [
    {
      "sku": "LPG-3KG",
      "name": "Gas LPG 3 kg",
      "price": 16000,
      "stock": 20,
      "updated_at": "2026-12-18T09:00:00Z",
      "source": "excel"
    }
  ]
}`}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Riwayat Masuk/Keluar */}
      {activeTab === 'riwayat' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {snapshot.transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada riwayat perubahan stok.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {snapshot.transactions.map((tx) => {
                const isMasuk = tx.delta > 0;
                return (
                  <div
                    key={tx.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          isMasuk
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {isMasuk ? (
                          <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {tx.productName}{' '}
                          <span className="font-mono text-xs font-normal text-slate-500">
                            ({tx.sku})
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {tx.note} · Sumber: {tx.source}
                          {tx.isDummy ? ' · [DATA DUMMY]' : ''}
                        </div>
                        <div className="text-xs font-mono text-slate-500 mt-0.5">
                          {formatIndonesianDateTime(tx.createdAt)}
                        </div>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 pl-12 sm:pl-0">
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          isMasuk ? 'text-emerald-700' : 'text-amber-800'
                        }`}
                      >
                        {tx.type} {tx.delta > 0 ? `+${tx.delta}` : tx.delta}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {tx.previousStock} → {tx.newStock}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal: Tambah / Edit Produk */}
      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-form-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
        >
          <form
            onSubmit={handleSaveProduct}
            className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 id="product-form-title" className="font-display text-lg font-semibold text-slate-900">
                {editingSku ? `Edit Produk (${editingSku})` : 'Tambah Produk Baru'}
              </h2>
              <button
                type="button"
                aria-label="Tutup formulir produk"
                onClick={() => setFormOpen(false)}
                className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prod-sku" className="block text-xs font-medium text-slate-700 mb-1">
                    SKU / Kode Barang
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    required
                    disabled={Boolean(editingSku)}
                    value={formState.sku}
                    onChange={(e) => setFormState({ ...formState, sku: e.target.value })}
                    placeholder="Contoh: LPG-3KG"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="prod-cat" className="block text-xs font-medium text-slate-700 mb-1">
                    Kategori
                  </label>
                  <input
                    id="prod-cat"
                    type="text"
                    list="kdkmp-categories"
                    required
                    value={formState.category}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                    placeholder="Contoh: Sembako"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <datalist id="kdkmp-categories">
                    <option value="Gas & Energi" />
                    <option value="Sembako" />
                    <option value="Pupuk & Pertanian" />
                    <option value="Kebersihan Rumah" />
                    <option value="UMKM & Hasil Bumi" />
                  </datalist>
                </div>
              </div>

              <div>
                <label htmlFor="prod-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Produk
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder="Contoh: Gas LPG 3 kg"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="prod-price" className="block text-xs font-medium text-slate-700 mb-1">
                    Harga Eceran (Rp)
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min="0"
                    required
                    value={formState.price}
                    onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prod-stock" className="block text-xs font-medium text-slate-700 mb-1">
                    Jumlah Stok
                  </label>
                  <input
                    id="prod-stock"
                    type="number"
                    min="0"
                    required
                    value={formState.stock}
                    onChange={(e) => setFormState({ ...formState, stock: e.target.value })}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="prod-unit" className="block text-xs font-medium text-slate-700 mb-1">
                    Satuan
                  </label>
                  <input
                    id="prod-unit"
                    type="text"
                    required
                    value={formState.unit}
                    onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                    placeholder="tabung"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prod-wholesale" className="block text-xs font-medium text-slate-700 mb-1">
                    Harga Grosir (Opsional)
                  </label>
                  <input
                    id="prod-wholesale"
                    type="number"
                    min="0"
                    value={formState.wholesalePrice}
                    onChange={(e) => setFormState({ ...formState, wholesalePrice: e.target.value })}
                    placeholder="Kosongkan jika tidak ada"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prod-min-qty" className="block text-xs font-medium text-slate-700 mb-1">
                    Min. Qty Grosir
                  </label>
                  <input
                    id="prod-min-qty"
                    type="number"
                    min="2"
                    value={formState.wholesaleMinQty}
                    onChange={(e) => setFormState({ ...formState, wholesaleMinQty: e.target.value })}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-req" className="block text-xs font-medium text-slate-700 mb-1">
                  Ketentuan Singkat
                </label>
                <input
                  id="prod-req"
                  type="text"
                  value={formState.requirements}
                  onChange={(e) => setFormState({ ...formState, requirements: e.target.value })}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="prod-desc" className="block text-xs font-medium text-slate-700 mb-1">
                  Deskripsi Produk
                </label>
                <textarea
                  id="prod-desc"
                  rows={2}
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  placeholder="Deskripsi singkat untuk halaman detail produk..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.isDummyItem}
                  onChange={(e) => setFormState({ ...formState, isDummyItem: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-red-700"
                />
                <span>Tandai sebagai produk contoh ([DATA DUMMY])</span>
              </label>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white font-medium"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Produk'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Catat Stok Masuk / Keluar */}
      {stockModalProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="stock-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
        >
          <form
            onSubmit={handleStockAdjustSubmit}
            className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h2 id="stock-modal-title" className="font-display text-lg font-semibold text-slate-900">
                  Catat Stok Masuk / Keluar
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {stockModalProduct.name} · Stok saat ini: {stockModalProduct.stock}{' '}
                  {stockModalProduct.unit}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup catat stok"
                onClick={() => setStockModalProduct(null)}
                className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('Keluar');
                    setTxNote('Penjualan tunai');
                  }}
                  className={`min-h-[40px] rounded-md text-sm font-medium ${
                    txType === 'Keluar'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Stok Keluar (-)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('Masuk');
                    setTxNote('Barang datang / restok');
                  }}
                  className={`min-h-[40px] rounded-md text-sm font-medium ${
                    txType === 'Masuk'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Stok Masuk (+)
                </button>
              </div>

              <div>
                <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-700 mb-1">
                  Jumlah ({stockModalProduct.unit})
                </label>
                <input
                  id="tx-amount"
                  type="number"
                  min="1"
                  max={txType === 'Keluar' ? Math.max(1, stockModalProduct.stock) : undefined}
                  required
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-base"
                />
              </div>

              <div>
                <label htmlFor="tx-note" className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Transaksi
                </label>
                <input
                  id="tx-note"
                  type="text"
                  required
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder="Contoh: Penjualan tunai / Kiriman agen"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStockModalProduct(null)}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy || (txType === 'Keluar' && stockModalProduct.stock <= 0)}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 disabled:bg-slate-200 disabled:text-slate-500 text-white font-medium"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
