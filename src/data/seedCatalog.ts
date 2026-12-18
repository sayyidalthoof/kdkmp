import type { CatalogSnapshot, Product } from '../types/catalog';

const SEED_TIMESTAMP = '2026-12-18T08:00:00+07:00';

function makePlannedProduct(params: {
  sku: string;
  name: string;
  category: string;
  unit: string;
  imageUrl?: string;
  description?: string;
}): Product {
  return {
    sku: params.sku,
    name: params.name,
    category: params.category,
    price: 0,
    wholesalePrice: null,
    wholesaleMinQty: null,
    stock: 0,
    unit: params.unit,
    imageUrl: params.imageUrl || '',
    requirements: 'Pembayaran Tunai · Ambil langsung di Koperasi',
    description:
      params.description ||
      `${params.name} terdaftar dalam katalog KDKMP SUDAJAYAGIRANG. Harga resmi dan ketersediaan stok diperbarui secara berkala oleh admin Koperasi.`,
    specs: [
      `SKU: ${params.sku}`,
      'Pembayaran: Tunai di Koperasi',
      'Pengambilan: Ambil langsung di tempat',
    ],
    isDummyItem: true,
    isDummyStock: true,
    updated_at: SEED_TIMESTAMP,
    source: 'seed_dummy',
  };
}

export const SEED_CATALOG: CatalogSnapshot = {
  seedVersion: 4,
  lastUpdated: SEED_TIMESTAMP,
  lastSource: 'seed_dummy',
  csvSyncUrl: '',
  products: [
    {
      sku: 'LPG-3KG',
      name: 'Gas LPG 3 kg',
      category: 'Gas & Energi',
      price: 16000,
      wholesalePrice: null,
      wholesaleMinQty: null,
      stock: 18,
      unit: 'tabung',
      imageUrl: '/assets/aistudio/produk_gas_lpg_3kg_991f81d0.png',
      requirements: 'Wajib bawa KTP asli & fotokopi KK · Ambil di tempat · Tunai',
      description:
        'Tabung Gas LPG 3 kg bersubsidi untuk kebutuhan rumah tangga dan usaha mikro masyarakat. Tersedia di KDKMP SUDAJAYAGIRANG agar lebih mudah dan murah dijangkau.',
      specs: [
        'Isi bersih: 3 kg (tabung hijau bersubsidi)',
        'Harga resmi Koperasi: Rp 16.000 / tabung',
        'Pembayaran: Tunai di Koperasi',
        'Pengambilan: Ambil langsung di tempat',
      ],
      isDummyItem: false,
      isDummyStock: true,
      updated_at: SEED_TIMESTAMP,
      source: 'seed_dummy',
    },
    makePlannedProduct({
      sku: 'BRS-SPHP-5KG',
      name: 'Beras SPHP / Beras Medium (5 kg)',
      category: 'Sembako',
      unit: 'karung',
      imageUrl: '/assets/aistudio/produk_beras_sphp_5_kg_03cb8fba.jpg',
      description:
        'Beras SPHP / beras medium kemasan 5 kg (Stabilisasi Pasokan dan Harga Pangan). Harga dan stok diperbarui langsung oleh admin Koperasi.',
    }),
    makePlannedProduct({
      sku: 'PPK-NPK-01',
      name: 'Pupuk NPK Phonska',
      category: 'Pupuk & Pertanian',
      unit: 'karung',
      imageUrl: '/src/assets/images/pupuk_npk_phonska_1797606459625.jpg',
    }),
    makePlannedProduct({
      sku: 'PPK-UREA-01',
      name: 'Pupuk Urea N 46%',
      category: 'Pupuk & Pertanian',
      unit: 'karung',
      imageUrl: '/src/assets/images/pupuk_urea_n46_1797606460401.jpg',
    }),
    makePlannedProduct({
      sku: 'MYK-GRG-01',
      name: 'Minyak Goreng (Minyakita, Sunco, Fortune)',
      category: 'Sembako',
      unit: 'kemasan',
      imageUrl: '/src/assets/images/minyak_goreng_trio_1797607026202.jpg',
    }),
    makePlannedProduct({
      sku: 'GUL-1KG-01',
      name: 'Gula Pasir (1 kg)',
      category: 'Sembako',
      unit: 'kg',
      imageUrl: '/assets/products/gula-pasir-1kg.svg',
    }),
    makePlannedProduct({
      sku: 'TPG-TRG-01',
      name: 'Tepung Terigu',
      category: 'Sembako',
      unit: 'kemasan',
      imageUrl: '/assets/products/tepung-terigu.svg',
    }),
    makePlannedProduct({
      sku: 'MIE-INS-01',
      name: 'Mi Instan',
      category: 'Sembako',
      unit: 'bungkus',
      imageUrl: '/assets/products/mi-instan.svg',
    }),
    makePlannedProduct({
      sku: 'TLR-AYM-01',
      name: 'Telur Ayam',
      category: 'Sembako',
      unit: 'kg',
      imageUrl: '/src/assets/images/telur_ayam_segar_1797606461520.jpg',
    }),
    makePlannedProduct({
      sku: 'SUS-01',
      name: 'Susu',
      category: 'Sembako',
      unit: 'kaleng / kotak',
      imageUrl: '/assets/products/susu-kemasan.svg',
    }),
    makePlannedProduct({
      sku: 'BMB-KCP-01',
      name: 'Bumbu Dapur & Kecap',
      category: 'Sembako',
      unit: 'pcs',
      imageUrl: '/src/assets/images/bumbu_dapur_kecap_1797606461219.jpg',
    }),
    makePlannedProduct({
      sku: 'AIR-AMDK-01',
      name: 'Air Minum Dalam Kemasan (Botol & Gelas)',
      category: 'Sembako',
      unit: 'dus / botol',
      imageUrl: '/assets/products/air-minum-amdk.svg',
    }),
    makePlannedProduct({
      sku: 'SBN-CPR-01',
      name: 'Sabun Cuci Piring',
      category: 'Kebersihan Rumah',
      unit: 'botol / pouch',
      imageUrl: '/assets/products/sabun-cuci-piring.svg',
    }),
    makePlannedProduct({
      sku: 'DTR-01',
      name: 'Deterjen',
      category: 'Kebersihan Rumah',
      unit: 'kemasan',
      imageUrl: '/assets/products/deterjen.svg',
    }),
    makePlannedProduct({
      sku: 'UMKM-SNK-01',
      name: 'Makanan Ringan & Olahan UMKM Lokal',
      category: 'UMKM & Hasil Bumi',
      unit: 'bungkus',
      imageUrl: '/src/assets/images/makanan_ringan_umkm_1797606463246.jpg',
    }),
    makePlannedProduct({
      sku: 'HSL-BUM-01',
      name: 'Hasil Bumi Lokal (Rempah, Minyak Kelapa, dll.)',
      category: 'UMKM & Hasil Bumi',
      unit: 'kemasan',
      imageUrl: '/src/assets/images/hasil_bumi_rempah_1797606462098.jpg',
    }),
  ],
  transactions: [
    {
      id: 'TX-DUMMY-01',
      sku: 'LPG-3KG',
      productName: 'Gas LPG 3 kg',
      type: 'Masuk',
      delta: 20,
      previousStock: 0,
      newStock: 20,
      note: 'Contoh stok awal masuk [DATA DUMMY]',
      source: 'seed_dummy',
      createdAt: '2026-12-18T07:30:00+07:00',
      isDummy: true,
    },
    {
      id: 'TX-DUMMY-02',
      sku: 'LPG-3KG',
      productName: 'Gas LPG 3 kg',
      type: 'Keluar',
      delta: -2,
      previousStock: 20,
      newStock: 18,
      note: 'Contoh penjualan tunai [DATA DUMMY]',
      source: 'seed_dummy',
      createdAt: '2026-12-18T07:55:00+07:00',
      isDummy: true,
    },
  ],
};
