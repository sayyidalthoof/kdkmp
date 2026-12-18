import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Flame,
  MessageCircle,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Sprout,
  Store,
  XCircle,
} from 'lucide-react';
import type { Product } from '../types/catalog';
import { formatRupiah, getStockStatus } from '../utils/catalogRules';

interface ProductCardProps {
  product: Product;
  isValidating?: boolean;
  onOrderClick: (product: Product, quantity: number) => void;
  onDetailClick: (product: Product) => void;
}

function getCategoryFallbackIcon(category: string) {
  if (category.includes('Pupuk')) return Sprout;
  if (category.includes('Gas')) return Flame;
  if (category.includes('Kebersihan')) return Droplets;
  if (category.includes('UMKM')) return Store;
  if (category.includes('Sembako')) return ShoppingBag;
  return Package;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isValidating = false,
  onOrderClick,
  onDetailClick,
}) => {
  const [qty, setQty] = useState(1);
  const [imgError, setImgError] = useState(false);

  const status = getStockStatus(product.stock);
  const isOutOfStock = status.code === 'empty';
  const clampedQty = isOutOfStock ? 0 : Math.min(Math.max(1, qty), product.stock);
  const FallbackIcon = getCategoryFallbackIcon(product.category);

  const statusStyles =
    status.code === 'available'
      ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
      : status.code === 'low'
        ? 'text-amber-800 bg-amber-50 border-amber-200'
        : 'text-red-800 bg-red-50 border-red-200';

  const StatusIcon =
    status.code === 'available'
      ? CheckCircle2
      : status.code === 'low'
        ? AlertTriangle
        : XCircle;

  return (
    <article
      data-testid={`product-card-${product.sku}`}
      className="bg-white border border-slate-200 hover:border-red-200 rounded-xl overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5"
    >
      {/* 4:3 Product Imagery with clean white framing & category fallback */}
      <div className="relative aspect-[4/3] bg-white overflow-hidden border-b border-slate-100">
        {product.imageUrl && !imgError ? (
          <img
            key={product.imageUrl}
            src={product.imageUrl}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-contain p-3 bg-white"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-red-50/70 via-white to-slate-50">
            <div className="w-12 h-12 rounded-xl bg-white border border-red-100 flex items-center justify-center mb-2.5">
              <FallbackIcon className="w-6 h-6 text-red-700" aria-hidden="true" />
            </div>
            <span className="font-mono text-xs font-medium text-slate-600">{product.sku}</span>
            <span className="text-xs text-slate-500 mt-1">Foto produk segera diperbarui</span>
          </div>
        )}

        {/* Single stock status indicator with explicit text + icon */}
        <div
          className={`absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap ${statusStyles}`}
        >
          <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{status.label}</span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        {/* Clean unboxed metadata */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mb-1.5">
          <span className="font-mono font-medium text-slate-600">{product.sku}</span>
          <span aria-hidden="true">·</span>
          <span>{product.category}</span>
          {(product.isDummyItem || product.isDummyStock) && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-red-700">
                {product.isDummyItem ? '[DATA DUMMY]' : '[STOK DUMMY]'}
              </span>
            </>
          )}
        </div>

        <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900 leading-snug">
          {product.name}
        </h3>

        <p className="mt-1.5 text-xs text-slate-600 leading-relaxed line-clamp-2">
          {product.requirements}
        </p>

        {/* Price & Stock block */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-end justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">Harga Eceran</div>
            {product.price > 0 ? (
              <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {formatRupiah(product.price)}
                <span className="text-xs font-sans font-normal text-slate-500">
                  {' '}
                  / {product.unit}
                </span>
              </div>
            ) : (
              <div className="font-mono text-sm font-semibold text-slate-600">
                [PERLU DICEK]
              </div>
            )}
            {product.wholesalePrice && product.wholesaleMinQty ? (
              <div className="text-xs text-red-700 font-medium tabular-nums mt-0.5">
                Grosir min. {product.wholesaleMinQty}: {formatRupiah(product.wholesalePrice)}
              </div>
            ) : null}
          </div>

          <div className="text-right">
            <div className="text-xs text-slate-500">Sisa Stok</div>
            <div
              className={`font-mono text-base font-semibold tabular-nums ${
                isOutOfStock
                  ? 'text-red-700'
                  : status.code === 'low'
                    ? 'text-amber-700'
                    : 'text-slate-900'
              }`}
            >
              {product.stock} {product.unit}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-4 pt-2 flex flex-col gap-2.5 mt-auto">
          <div className="flex items-center gap-2">
            {/* Quantity Stepper */}
            <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50 h-11">
              <button
                type="button"
                aria-label={`Kurangi jumlah ${product.name}`}
                disabled={isOutOfStock || clampedQty <= 1}
                onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                className="w-10 h-full flex items-center justify-center text-slate-700 hover:bg-slate-200/70 disabled:opacity-40 disabled:cursor-not-allowed rounded-l-lg transition-colors"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <span
                aria-label={`Jumlah pesan ${product.name}`}
                className="w-9 text-center font-mono text-sm font-semibold text-slate-900 tabular-nums"
              >
                {clampedQty}
              </span>
              <button
                type="button"
                aria-label={`Tambah jumlah ${product.name}`}
                disabled={isOutOfStock || clampedQty >= product.stock}
                onClick={() => setQty((prev) => Math.min(product.stock, prev + 1))}
                className="w-10 h-full flex items-center justify-center text-slate-700 hover:bg-slate-200/70 disabled:opacity-40 disabled:cursor-not-allowed rounded-r-lg transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onDetailClick(product)}
              className="flex-1 h-11 px-3 rounded-lg border border-slate-200 text-slate-700 hover:bg-red-50 hover:border-red-200 hover:text-red-800 text-sm font-medium whitespace-nowrap transition-colors"
            >
              Detail Produk
            </button>
          </div>

          <button
            type="button"
            disabled={isOutOfStock || isValidating}
            onClick={() => onOrderClick(product, clampedQty)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-100 disabled:text-slate-500 disabled:border disabled:border-slate-200 disabled:cursor-not-allowed text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
          >
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isOutOfStock
                ? product.isDummyItem
                  ? 'Segera Hadir (Stok 0)'
                  : 'Stok Habis'
                : isValidating
                  ? 'Memeriksa Stok...'
                  : 'Pesan via WhatsApp'}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
};
