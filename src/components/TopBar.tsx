import React from 'react';
import { MessageCircle, Package, Store, ClipboardList } from 'lucide-react';
import { STORE_INFO } from '../data/storeInfo';

export type AppSection = 'catalog' | 'info' | 'guide' | 'admin';

interface TopBarProps {
  activeView: 'storefront' | 'admin';
  onSelectView: (view: 'storefront' | 'admin', anchorId?: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activeView, onSelectView }) => {
  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-t-4 border-t-red-700 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3 md:gap-8">
          {/* Zone 1: Brand logo + single-line wordmark */}
          <button
            type="button"
            onClick={() => onSelectView('storefront', 'top')}
            className="inline-flex items-center gap-2.5 shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
          >
            <img
              src={STORE_INFO.logoUrl}
              alt="Logo Koperasi Desa Merah Putih Sudajaya Girang"
              className="w-9 h-9 object-contain rounded-md bg-white shrink-0"
            />
            <span className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              {STORE_INFO.name}
            </span>
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => onSelectView('storefront', 'katalog')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeView === 'storefront'
                  ? 'text-red-700 border-red-700'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Katalog
            </button>
            <button
              type="button"
              onClick={() => onSelectView('storefront', 'info-toko')}
              className="py-1 whitespace-nowrap shrink-0 border-b-2 border-transparent hover:text-slate-900 transition-colors"
            >
              Info Koperasi
            </button>
            <button
              type="button"
              onClick={() => onSelectView('storefront', 'panduan')}
              className="py-1 whitespace-nowrap shrink-0 border-b-2 border-transparent hover:text-slate-900 transition-colors"
            >
              Panduan
            </button>
            <button
              type="button"
              onClick={() => onSelectView('admin')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeView === 'admin'
                  ? 'text-red-700 border-red-700'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Admin &amp; Stok
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <a
              href={`https://wa.me/${STORE_INFO.whatsappInternational}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 min-h-[40px] rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Chat WhatsApp</span>
            </a>
          </div>
        </div>
      </header>

      {/* Mobile bottom thumb navigation */}
      <nav
        aria-label="Navigasi bawah seluler"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3"
      >
        <button
          type="button"
          onClick={() => onSelectView('storefront', 'katalog')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap ${
            activeView === 'storefront' ? 'text-red-700' : 'text-slate-600'
          }`}
        >
          <Package className="w-5 h-5" aria-hidden="true" />
          <span>Katalog</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectView('storefront', 'info-toko')}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600 whitespace-nowrap"
        >
          <Store className="w-5 h-5" aria-hidden="true" />
          <span>Info Koperasi</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectView('admin')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap ${
            activeView === 'admin' ? 'text-red-700' : 'text-slate-600'
          }`}
        >
          <ClipboardList className="w-5 h-5" aria-hidden="true" />
          <span>Admin &amp; Stok</span>
        </button>
      </nav>
    </>
  );
};
