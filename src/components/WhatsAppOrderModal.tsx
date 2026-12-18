import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Info, X } from 'lucide-react';
import type { Product } from '../types/catalog';
import { STORE_INFO } from '../data/storeInfo';
import {
  buildWhatsAppMessage,
  buildWhatsAppOrderUrl,
  formatRupiah,
} from '../utils/catalogRules';

interface WhatsAppOrderModalProps {
  product: Product | null;
  quantity: number;
  isOfflineWarning: boolean;
  onClose: () => void;
}

export const WhatsAppOrderModal: React.FC<WhatsAppOrderModalProps> = ({
  product,
  quantity,
  isOfflineWarning,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!product) return null;

  const message = buildWhatsAppMessage({
    productName: product.name,
    sku: product.sku,
    quantity,
  });
  const waUrl = buildWhatsAppOrderUrl({
    productName: product.name,
    sku: product.sku,
    quantity,
  });
  const estimatedTotal = product.price * quantity;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback not critical
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 id="wa-modal-title" className="font-display text-lg font-semibold text-slate-900">
              Konfirmasi Pesan WhatsApp
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Stok tersedia ({product.stock} {product.unit}) · Siap diteruskan ke admin Koperasi
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup konfirmasi WhatsApp"
            onClick={onClose}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isOfflineWarning && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
              <span>
                Koneksi ke server pencatatan sedang terputus. Pesanan tetap dapat dikirim agar admin mengecek stok langsung di Koperasi.
              </span>
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-slate-600">Produk</span>
              <span className="font-semibold text-slate-900 text-right">{product.name}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-600">SKU / Kode</span>
              <span className="font-mono text-slate-800">{product.sku}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-600">Jumlah</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {quantity} {product.unit}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between gap-4">
              <span className="font-medium text-slate-700">Total Estimasi (Tunai)</span>
              <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                {product.price > 0 ? formatRupiah(estimatedTotal) : '[PERLU DICEK]'}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-red-200 bg-red-50/70 p-3.5 text-xs text-red-950 space-y-1">
            <div className="font-semibold">Ketentuan Pengambilan di Koperasi:</div>
            <p>
              {product.sku === 'LPG-3KG'
                ? `${STORE_INFO.lpgRequirements} · Pembayaran ${STORE_INFO.paymentMethod} · ${STORE_INFO.pickupPolicy}`
                : `Pembayaran ${STORE_INFO.paymentMethod} · ${STORE_INFO.pickupPolicy}`}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-700">
                Pesan Otomatis ke WhatsApp ({STORE_INFO.whatsappDisplay})
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-900"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin Pesan</span>
                  </>
                )}
              </button>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 leading-relaxed">
              {message}
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="sm:w-1/3 min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium"
            >
              Kembali
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="sm:w-2/3 min-h-[44px] px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Buka WhatsApp Sekarang</span>
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
