import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock,
  MapPin,
  RefreshCw,
  Search,
  Wallet,
} from 'lucide-react';
import { SEED_CATALOG } from './data/seedCatalog';
import { STORE_INFO } from './data/storeInfo';
import {
  fetchCatalog,
  validateProductOrder,
} from './services/catalogService';
import type { CatalogSnapshot, Product, StockStatusCode } from './types/catalog';
import {
  filterProducts,
  formatIndonesianDateTime,
  formatRupiah,
} from './utils/catalogRules';
import { TopBar } from './components/TopBar';
import { ProductCard } from './components/ProductCard';
import { WhatsAppOrderModal } from './components/WhatsAppOrderModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { StoreInfoSection } from './components/StoreInfoSection';
import { AdminPanel } from './components/AdminPanel';

export default function App() {
  const [activeView, setActiveView] = useState<'storefront' | 'admin'>('storefront');
  const [snapshot, setSnapshot] = useState<CatalogSnapshot>(SEED_CATALOG);
  const [loading, setLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [offlineBanner, setOfflineBanner] = useState<string | null>(null);

  // Catalog Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [stockFilter, setStockFilter] = useState<'all' | StockStatusCode>('all');

  // Interaction Modals & Validation
  const [validatingSku, setValidatingSku] = useState<string | null>(null);
  const [orderModalState, setOrderModalState] = useState<{
    product: Product;
    quantity: number;
    isOfflineWarning: boolean;
  } | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);

  const loadLatestCatalog = async () => {
    setLoading(true);
    const result = await fetchCatalog();
    setSnapshot(result.snapshot);
    setIsOffline(result.isOfflineFallback);
    setOfflineBanner(result.errorMessage || null);
    setLoading(false);
  };

  useEffect(() => {
    loadLatestCatalog();
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(snapshot.products.map((p) => p.category)));
    return ['Semua', ...unique];
  }, [snapshot.products]);

  const filteredProducts = useMemo(
    () => filterProducts(snapshot.products, searchQuery, selectedCategory, stockFilter),
    [snapshot.products, searchQuery, selectedCategory, stockFilter]
  );

  const handleSelectView = (view: 'storefront' | 'admin', anchorId?: string) => {
    setActiveView(view);
    if (view === 'storefront' && anchorId) {
      setTimeout(() => {
        if (anchorId === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleOrderClick = async (product: Product, quantity: number) => {
    setOrderError(null);
    setValidatingSku(product.sku);

    const validation = await validateProductOrder(product.sku, quantity, product.stock);
    setValidatingSku(null);

    if (validation.refreshedProduct) {
      setSnapshot((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.sku === validation.refreshedProduct!.sku ? validation.refreshedProduct! : p
        ),
      }));
    }

    if (!validation.ok) {
      setOrderError(
        validation.reason ||
          `Stok ${product.name} tidak mencukupi. Sisa stok saat ini: ${validation.availableStock}.`
      );
      return;
    }

    setOrderModalState({
      product: validation.refreshedProduct || product,
      quantity,
      isOfflineWarning: Boolean(validation.isOfflineFallback),
    });
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-16 md:pb-0">
      <TopBar activeView={activeView} onSelectView={handleSelectView} />

      <main className="flex-1">
        {activeView === 'admin' ? (
          <AdminPanel
            snapshot={snapshot}
            isOffline={isOffline}
            onSnapshotUpdated={(next) => {
              setSnapshot(next);
              setIsOffline(false);
              setOfflineBanner(null);
            }}
            onBackToCatalog={() => handleSelectView('storefront', 'katalog')}
          />
        ) : (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-12">
            {/* Compact Storefront Hero */}
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="text-xs font-semibold text-red-700">
                      {STORE_INFO.cooperativeName} · Sudajaya Girang, Sukabumi
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.25rem] font-bold tracking-tight text-slate-900 leading-tight text-balance max-w-2xl">
                      {STORE_INFO.heroTitle}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                      {STORE_INFO.heroSubtitle}
                    </p>
                  </div>

                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-100 text-xs text-slate-700">
                      <div className="flex items-start gap-2">
                        <Clock className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <div className="font-semibold text-slate-900">Jam Buka</div>
                          <div>{STORE_INFO.openHours}</div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <Wallet className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <div className="font-semibold text-slate-900">Tunai &amp; Ambil</div>
                          <div>Ambil langsung di Koperasi</div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <div className="font-semibold text-slate-900">Gas LPG 3 kg</div>
                          <div>{formatRupiah(16000)} · KTP asli &amp; FC KK</div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                      <a
                        href="#katalog"
                        className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-medium inline-flex items-center justify-center whitespace-nowrap transition-colors"
                      >
                        Lihat Katalog &amp; Stok
                      </a>
                      <a
                        href="#info-toko"
                        className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-800 text-sm font-medium inline-flex items-center justify-center whitespace-nowrap transition-colors"
                      >
                        Cek Alamat &amp; Syarat
                      </a>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-slate-100 border-t lg:border-t-0 lg:border-l border-slate-200 min-h-[240px]">
                  <img
                    src={STORE_INFO.heroPhotoUrl}
                    alt="Koperasi Merah Putih Desa Sudajayagirang"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </section>

            {/* Katalog Produk Section */}
            <section id="katalog" className="scroll-mt-20 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                    Katalog Produk &amp; Ketersediaan Stok
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Gas LPG 3 kg tersedia di Koperasi. Produk bertanda{' '}
                    <span className="font-medium text-red-700">[DATA DUMMY]</span> disiapkan agar admin dapat memperbarui harga dan stoknya kapan saja.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 text-xs text-slate-600 shrink-0">
                  <span className="whitespace-nowrap">
                    Diperbarui:{' '}
                    <strong className="font-mono text-slate-800">
                      {formatIndonesianDateTime(snapshot.lastUpdated)}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={loadLatestCatalog}
                    disabled={loading}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium whitespace-nowrap"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Muat Ulang</span>
                  </button>
                </div>
              </div>

              {offlineBanner && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                  <span>
                    {offlineBanner} Terakhir diperbarui:{' '}
                    <strong className="font-mono">
                      {formatIndonesianDateTime(snapshot.lastUpdated)}
                    </strong>
                  </span>
                </div>
              )}

              {orderError && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                    <span>{orderError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOrderError(null)}
                    className="text-xs font-medium text-red-800 hover:underline shrink-0"
                  >
                    Tutup
                  </button>
                </div>
              )}

              {/* Search & Filter Toolbar */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-col md:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <label htmlFor="catalog-search" className="sr-only">
                      Cari nama produk atau SKU
                    </label>
                    <input
                      id="catalog-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama produk atau kode SKU (misal: LPG-3KG)..."
                      className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-red-700"
                    />
                  </div>

                  <div>
                    <label htmlFor="stock-status-filter" className="sr-only">
                      Filter status stok
                    </label>
                    <select
                      id="stock-status-filter"
                      value={stockFilter}
                      onChange={(e) =>
                        setStockFilter(e.target.value as 'all' | StockStatusCode)
                      }
                      className="w-full md:w-48 min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 focus:outline-2 focus:outline-red-700"
                    >
                      <option value="all">Semua Status Stok</option>
                      <option value="available">Tersedia (&gt; 5)</option>
                      <option value="low">Menipis (1–5)</option>
                      <option value="empty">Habis (0)</option>
                    </select>
                  </div>
                </div>

                {/* Category Segmented Filter */}
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter kategori produk">
                  {categories.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-red-700 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-red-50 hover:text-red-800'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Product Grid */}
              {loading && snapshot.products.length === 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-96 rounded-xl border border-slate-200 bg-white animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                  <p className="text-sm text-slate-600">
                    Tidak ada produk yang cocok dengan pencarian atau filter Bapak/Ibu.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('Semua');
                      setStockFilter('all');
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Tampilkan Semua Produk
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.sku}
                      product={product}
                      isValidating={validatingSku === product.sku}
                      onOrderClick={handleOrderClick}
                      onDetailClick={setDetailProduct}
                    />
                  ))}
                </div>
              )}
            </section>

            <StoreInfoSection />
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            <strong className="text-slate-900">{STORE_INFO.name}</strong> ·{' '}
            {STORE_INFO.address}
          </div>
          <div className="shrink-0">
            WhatsApp: <span className="font-mono text-slate-900">{STORE_INFO.whatsappDisplay}</span> ·{' '}
            {STORE_INFO.openHours}
          </div>
        </div>
      </footer>

      <WhatsAppOrderModal
        product={orderModalState?.product || null}
        quantity={orderModalState?.quantity || 1}
        isOfflineWarning={Boolean(orderModalState?.isOfflineWarning)}
        onClose={() => setOrderModalState(null)}
      />

      <ProductDetailModal
        product={detailProduct}
        onClose={() => setDetailProduct(null)}
        onOrderClick={handleOrderClick}
      />
    </div>
  );
}
