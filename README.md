# ATS-TSURAYYA — React Native Android

Kerangka awal aplikasi Android native (bukan WebView) menggunakan Expo, React Native, TypeScript, dan SQLite.

## Modul yang tersedia pada kerangka awal
- Dashboard ringkasan harian
- Penjualan (input transaksi dasar)
- Bon (ringkasan tagihan belum lunas)
- Nota (ringkasan berdasarkan pengirim)
- Laba (halaman awal; kalkulasi belum diaktifkan)
- Uang Makan
- Cetak Bon (halaman awal; ekspor belum diaktifkan)
- Pengaturan (koneksi Supabase belum diaktifkan)

## Database lokal
SQLite dibuat otomatis pada perangkat. Tabel awal: pengirim, barang, transaksi, diluar, pembayaran, uang_makan, dan app_meta.

## Menjalankan proyek
Memerlukan Node.js 20 atau lebih baru.
```bash
npm install
npx expo start
```

## Build APK
```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
```
Profil preview pada `eas.json` menghasilkan APK untuk distribusi internal.

## Status penting
Repository ini berisi **starter/fondasi tahap awal**, belum merupakan port lengkap aplikasi web ATS-TSURAYYA dan belum boleh digunakan sebagai aplikasi produksi untuk data usaha sungguhan. Logika alokasi pembayaran TU/Lunas/Belum, alokasi lintas Pengecer-Diluar, pelunasan/setoran pengirim, HPP dan laba, pencetakan bon identik, backup/restore, serta sinkronisasi Supabase masih perlu dipindahkan, diuji, dan divalidasi terhadap aplikasi sumber.

Jangan masukkan Supabase service-role key ke repository. Gunakan anon key dengan kebijakan RLS yang benar saat integrasi cloud dikerjakan.
