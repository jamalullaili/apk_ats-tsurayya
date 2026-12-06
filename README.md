# ATS-TSURAYYA — React Native Android

Aplikasi Android native (bukan WebView) menggunakan Expo, React Native, TypeScript, dan SQLite.

## Modul yang sudah memiliki fungsi dasar
- Dashboard ringkasan harian
- Penjualan Pengecer dan Diluar: input transaksi, rincian barang/nominal, subtotal
- Bon: daftar tagihan gabungan Pengecer + Diluar, pembayaran TU/Lunas, pemilihan tagihan, Cash/Transfer, potongan, riwayat edit/hapus, dan hitung ulang alokasi
- Nota Pengirim: tambah/edit/hapus pengirim dan barang, hitung modal barang per tanggal, setoran TU/Lunas, potongan, riwayat pembayaran edit/hapus
- Laba: rekap bulanan dan rincian harian berdasarkan penjualan, modal barang, ongkos pengirim, pembayaran, sisa tagihan, dan uang makan
- Uang Makan: pencatatan uang makan
- Cetak Bon: halaman awal; ekspor PDF/gambar belum diaktifkan
- Pengaturan: konfigurasi Supabase belum diaktifkan

## Mesin alokasi pembayaran
Mesin `src/domain/allocation.ts` merupakan port dari `alokasiInti()` pada `index.html`.

- Pengecer dan Diluar dengan nama yang sama dihitung pada satu garis waktu.
- Pembayaran TU dialokasikan sebagai saldo ke tagihan tertua.
- Pembayaran Lunas menutup transaksi yang dipilih dengan saldo TU lebih dahulu.
- Potongan hanya berlaku untuk selisih positif di bawah Rp50.000 jika disetujui.
- Riwayat pembayaran dapat diedit atau dihapus; setelah perubahan, alokasi dihitung ulang.

## Database lokal
SQLite dibuat otomatis pada perangkat. Data tersimpan lokal/offline. Tabel utama meliputi pengirim, barang, transaksi, diluar, pembayaran, pembayaran_pengirim, uang_makan, dan app_meta.

## Menjalankan dan melihat aplikasi di Expo Go
Memerlukan Node.js 20 atau lebih baru dan komputer/terminal yang dapat menjalankan proyek.
```bash
npm install
npx expo start --tunnel
```
Setelah Metro/Expo menampilkan QR dan alamat `exp://...`, buka Expo Go di Android lalu scan QR tersebut. URL Expo Go baru tersedia saat server Expo benar-benar berjalan; alamat itu bukan URL permanen dan tidak dapat dibuat hanya dari tautan repositori.

## Pemeriksaan kode
```bash
npx tsc --noEmit
npm run test:allocation
``
GitHub Actions menjalankan pemeriksaan TypeScript dan tes regresi alokasi pada setiap push ke `main`.

## Build APK
```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
``
Profil preview pada `eas.json` menghasilkan APK untuk distribusi internal.

## Status dan batasan
Aplikasi ini **belum siap untuk transaksi produksi**. Beberapa modul inti sudah dibuat, tetapi masih perlu diuji pada perangkat nyata dan dibandingkan menyeluruh dengan web sumber. Fitur yang belum selesai antara lain cetak bon yang identik dengan web, backup/restore, migrasi data historis, sinkronisasi Supabase/offline queue, autentikasi, dan pengujian integrasi database. Perhitungan Laba saat ini mengikuti struktur data native yang tersedia; fitur uang makan yang kompleks dari sumber web belum seluruhnya dipindahkan.

Jangan masukkan Supabase service-role key ke repository. Gunakan anon key dengan kebijakan RLS yang benar saat integrasi cloud dikerjakan.
