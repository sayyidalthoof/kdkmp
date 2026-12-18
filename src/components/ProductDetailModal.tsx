import React from 'react';
import { MessageCircle, ShieldCheck, X } from 'lucide-react';
import type { Product } from '../types/catalog';
import { LPG_GUIDE } from '../data/storeInfo';
import { formatIndonesianDateTime, formatRupiah, getStockStatus } from '../utils/catalogRules';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onOrderClick: (product: Product, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onOrderClick,
}) => {
  if (!product) return null;

  const status = getStockStatus(product.stock);
  const isOutOfStock = status.code === 'empty';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl">
        <div className="sticky top-0 z-10 bg-white flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <div className="text-xs font-mono text-slate-500">
              {product.sku} · {product.category}
            </div>
            <h2 id="detail-modal-title" className="font-display text-lg font-semibold text-slate-900">
              {product.name}
            </h2>
          </div>
          <button
            type="button"
            aria-label={`Tutup detail ${product.name}`}
            onClick={onClose}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-white border border-slate-200">
              {product.imageUrl ? (
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain p-3 bg-white"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-sm text-slate-500 bg-red-50/40">
                  Foto produk segera diperbarui
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="text-xs text-slate-500">Harga Resmi Koperasi</div>
                {product.price > 0 ? (
                  <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {formatRupiah(product.price)}
                    <span className="text-sm font-sans font-normal text-slate-500">
                      {' '}
                      / {product.unit}
                    </span>
                  </div>
                ) : (
                  <div className="font-mono text-lg font-semibold text-slate-700">
                    [PERLU DICEK]
                  </div>
                )}
                {product.wholesalePrice && product.wholesaleMinQty ? (
                  <div className="text-xs text-red-700 font-medium tabular-nums">
                    Harga grosir (min. {product.wholesaleMinQty} {product.unit}):{' '}
                    {formatRupiah(product.wholesalePrice)}
                  </div>
                ) : null}

                <div className="pt-2 text-sm text-slate-700 leading-relaxed">
                  {product.description}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                <div>
                  Status Stok: <strong className="text-slate-900">{status.label}</strong> (
                  <span className="font-mono tabular-nums">
                    {product.stock} {product.unit}
                  </span>
                  )
                </div>
                <div>Diperbarui: {formatIndonesianDateTime(product.updated_at)}</div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-2">
              Spesifikasi &amp; Ketentuan
            </h3>
            <ul className="space-y-1.5 text-sm text-slate-700 list-disc list-inside">
              {product.specs.map((spec, idx) => (
                <li key={idx}>{spec}</li>
              ))}
            </ul>
          </div>

          {product.sku === 'LPG-3KG' && (
            <div className="rounded-xl bg-red-50/50 border border-red-200 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="w-4 h-4 text-red-700" aria-hidden="true" />
                <span>Tips Penyimpanan Aman Tabung Gas LPG 3 kg</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700 list-disc list-inside leading-relaxed">
                {LPG_GUIDE.safetyTips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="sm:w-1/3 min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => {
                onClose();
                onOrderClick(product, 1);
              }}
              className="sm:w-2/3 min-h-[44px] px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isOutOfStock ? 'Stok Habis' : 'Pesan 1 Unit via WhatsApp'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
