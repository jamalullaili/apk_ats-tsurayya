# ATS-TSURAYYA — React Native Android

Aplikasi Android native (bukan WebView) menggunakan Expo, React Native, TypeScript, dan SQLite.

## Modul
- Dashboard ringkasan harian.
- Penjualan Pengecer dan Diluar.
- Bon: tagihan gabungan Pengecer + Diluar, pembayaran TU/Lunas, pemilihan tagihan, Cash/Transfer, potongan, riwayat edit/hapus, dan hitung ulang alokasi.
- Nota Pengirim: pengirim, barang masuk, modal per tanggal, setoran TU/Lunas, potongan, dan riwayat pembayaran.
- Laba: rekap bulanan dan rincian harian.
- Uang Makan: pencatatan dasar.
- Cetak Bon: pratinjau native, Bon Pembelian Langsung, dan ekspor/bagikan PDF.
- Pengaturan: ringkasan isi SQLite, backup seluruh tabel ke JSON, pemulihan dari file backup dengan validasi, dan snapshot pengaman otomatis sebelum pemulihan.

## Mesin alokasi pembayaran
Mesin `src/domain/allocation.ts` merupakan port dari `alokasiInti()` pada `index.html`.
- Pengecer dan Diluar dengan nama sama dihitung dalam satu garis waktu.
- Saldo TU dialokasikan ke tagihan tertua.
- Pelunasan menggunakan saldo TU lebih dahulu.
- Potongan hanya berlaku untuk selisih positif di bawah Rp50.000 jika disetujui.
- Edit/hapus pembayaran memicu hitung ulang alokasi.

## Database lokal
SQLite menyimpan data secara lokal agar aplikasi dapat digunakan offline. Tabel utama: pengirim, barang, transaksi, diluar, pembayaran, pembayaran_pengirim, uang_makan, dan app_meta.

Trigger SQLite mencatat setiap INSERT/UPDATE/DELETE ke `sync_outbox`, termasuk perubahan dari modul yang menulis langsung ke database. Antrean lokal sudah disiapkan, tetapi pengiriman ke Supabase, retry jaringan, autentikasi, RLS, dan rekonsiliasi konflik belum diaktifkan.

### Alur layar Penjualan native
Layar Penjualan mengikuti alur sumber `index.html`: pilih tanggal, pilih Pengirim atau Diluar, navigasi cepat per pengirim, catat barang masuk, lalu tambahkan Pengecer dari barang terkait. Data Penjualan dikelompokkan berdasarkan tanggal dan pengirim. Dashboard menyediakan kalender bulanan dengan penanda tanggal yang memiliki transaksi.

## Melihat aplikasi melalui Expo Go

### Cara paling mudah: GitHub Codespaces
1. Buka repository ini di GitHub: https://github.com/jamalullaili/apk_ats-tsurayya
2. Tekan tombol **Code** → tab **Codespaces** → **Create codespace on main**.
3. Tunggu sampai VS Code di browser terbuka dan instalasi selesai.
4. Buka Terminal, jalankan:
   ```bash
   npm run start:tunnel
   ```
5. Tunggu sampai Expo menampilkan alamat `exp://...` dan QR.
6. Buka Expo Go di HP. Jika QR tampil di perangkat lain, scan QR. Jika Codespaces dibuka di HP yang sama, salin alamat `exp://...` dari terminal dan buka melalui Expo Go.

Jika Codespaces belum tersedia pada akun, gunakan komputer yang memiliki Node.js 20+:
```bash
npm install
npm run start:tunnel
``

**Catatan:** Expo Go membutuhkan server Metro yang sedang aktif. Tautan repository saja bukan tautan aplikasi yang bisa dibuka di Expo Go. Server perlu tetap berjalan selama aplikasi digunakan.

## Pemeriksaan kode
```bash
npx tsc --noEmit
npm run test:allocation
``
GitHub Actions menjalankan pemeriksaan TypeScript dan tes regresi alokasi setiap ada push ke `main`.

## Build APK
```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
``
Profil preview pada `eas.json` ditujukan untuk menghasilkan APK distribusi internal.

## Status dan batasan
Aplikasi belum siap untuk transaksi produksi. Fitur yang masih perlu dikerjakan dan diuji:
- Penyamaan tampilan dan hasil cetak dengan bon pada web sumber.
- Migrasi data historis dari web sumber.
- Sinkronisasi Supabase, antrean offline, serta penanganan konflik.
- Autentikasi dan kebijakan keamanan RLS.
- Pengujian integrasi database pada perangkat Android.
- Pemindahan penuh logika uang makan dan validasi seluruh perhitungan Laba.

Jangan masukkan Supabase service-role key ke repository. Gunakan anon key dengan kebijakan RLS yang benar saat integrasi cloud dikerjakan.


## Build APK melalui GitHub Actions

1. Buka tab **Actions** pada repository.
2. Pilih workflow **Build Android APK** lalu tekan **Run workflow**.
3. Tunggu job selesai, buka hasil run, lalu unduh artifact **ATS-TSURAYYA-debug-apk**.
4. Ekstrak ZIP artifact dan pasang `app-debug.apk` di perangkat Android. APK ini adalah build debug untuk pengujian, bukan rilis Play Store.

Workflow juga berjalan otomatis saat file aplikasi utama berubah di branch `main`. Proses build menggunakan Android SDK 36 (dipasang langsung melalui sdkmanager) dan menghasilkan APK debug yang dapat dipasang untuk uji coba. Jika repositori Maven membatasi unduhan dependensi sementara (HTTP 429), workflow mengulang proses Gradle sampai tiga kali. Build APK tetap harus berstatus sukses dan artifact tersedia sebelum APK dianggap siap dipasang.
