import React, { useState } from 'react';
import { Check, Clock, Copy, CreditCard, FileCheck2, MapPin, ShieldCheck } from 'lucide-react';
import { LPG_GUIDE, STORE_INFO } from '../data/storeInfo';

export const StoreInfoSection: React.FC = () => {
  const [copiedAddress, setCopiedAddress] = useState(false);

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(STORE_INFO.address);
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-12">
      {/* Info Koperasi & Ketentuan Pengambilan */}
      <section id="info-toko" className="scroll-mt-20 space-y-6">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Informasi Koperasi &amp; Syarat Pengambilan
          </h2>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">
            Silakan periksa jam operasional, alamat lengkap, dan dokumen yang perlu Bapak/Ibu bawa sebelum datang ke Koperasi.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Clock className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
              <span>Jam Operasional</span>
            </div>
            <p className="text-sm font-medium text-slate-900">{STORE_INFO.openHours}</p>
            <p className="text-xs text-slate-600">
              Melayani pembelian langsung di Koperasi setiap hari kecuali hari Kamis.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FileCheck2 className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
              <span>Syarat Gas Subsidi</span>
            </div>
            <p className="text-sm font-medium text-slate-900">{STORE_INFO.lpgRequirements}</p>
            <p className="text-xs text-slate-600">
              Berlaku untuk pembelian Gas LPG 3 kg bersubsidi oleh masyarakat umum.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CreditCard className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
              <span>Pembayaran &amp; Ambil</span>
            </div>
            <p className="text-sm font-medium text-slate-900">Tunai · Ambil di Tempat</p>
            <p className="text-xs text-slate-600">
              Layanan antar sementara belum tersedia; barang diambil langsung di Koperasi.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <MapPin className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
              <span>Alamat Koperasi</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{STORE_INFO.address}</p>
            <button
              type="button"
              onClick={handleCopyAddress}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-900 pt-1"
            >
              {copiedAddress ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Alamat tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Salin alamat</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Panduan Keamanan & FAQ */}
      <section id="panduan" className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Panduan Penyimpanan Aman Tabung Gas LPG 3 kg
            </h3>
          </div>
          <ul className="space-y-3 text-sm text-slate-700 leading-relaxed">
            {LPG_GUIDE.safetyTips.map((tip, index) => (
              <li key={index} className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-red-700 mt-0.5 tabular-nums">
                  0{index + 1}.
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-slate-900">
            Pertanyaan yang Sering Ditanyakan (FAQ)
          </h3>
          <div className="divide-y divide-slate-200">
            {LPG_GUIDE.faqs.map((faq, index) => (
              <div key={index} className="py-3.5 first:pt-0 last:pb-0">
                <h4 className="text-sm font-semibold text-slate-900">{faq.question}</h4>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
