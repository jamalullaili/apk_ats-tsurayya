# ATS-TSURAYYA — React Native Android

Aplikasi Android native (bukan WebView) menggunakan Expo, React Native, TypeScript, dan SQLite.

## Modul yang tersedia
- Dashboard ringkasan harian
- Penjualan: input transaksi dasar dan status hasil alokasi
- Bon: daftar tagihan gabungan Pengecer + Diluar, input pembayaran TU/Lunas, pilihan transaksi Lunas, Cash/Transfer, dan potongan
- Nota: ringkasan berdasarkan pengirim
- Laba: halaman awal; kalkulasi HPP/laba belum diaktifkan
- Uang Makan
- Cetak Bon: halaman awal; ekspor PDF/gambar belum diaktifkan
- Pengaturan: konfigurasi Supabase belum diaktifkan

## Fondasi alokasi pembayaran yang sudah dipindahkan
Mesin `src/domain/allocation.ts` merupakan port dari `alokasiInti()` pada `index.html`. Pengecer dan Diluar untuk nama yang sama dihitung pada satu garis waktu. Pembayaran TU dialokasikan sebagai saldo ke tagihan tertua; pembayaran Lunas menutup transaksi yang dipilih dengan menggunakan saldo TU lebih dahulu. Potongan hanya berlaku untuk selisih positif di bawah Rp50.000 jika disetujui.

Repository menyertakan skenario regresi pada `tests/allocation.test.cjs` dan workflow GitHub Actions untuk TypeScript check serta tes alokasi. Pemeriksaan pada commit awal mesin alokasi telah berhasil.

## Database lokal
SQLite dibuat otomatis pada perangkat. Tabel meliputi pengirim, barang, transaksi, diluar, pembayaran, pembayaran_pengirim, uang_makan, dan app_meta. Migrasi skema awal dilakukan secara additive agar tabel starter sebelumnya tetap bisa dibuka.

## Menjalankan proyek
Memerlukan Node.js 20 atau lebih baru.
```bash
npm install
npx expo start
```

Jalankan pemeriksaan kode dan skenario alokasi:
```bash
npx tsc --noEmit
npm run test:allocation
```

## Build APK
```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
```
Profil preview pada `eas.json` menghasilkan APK untuk distribusi internal.

## Status dan batasan
Aplikasi ini **belum siap untuk transaksi produksi**. Mesin alokasi dasar dan form pembayaran awal sudah ada, tetapi fitur edit/hapus riwayat pembayaran, migrasi data historis, pelunasan/setoran pengirim, detail master barang/pengirim, kalkulasi HPP dan laba, cetak bon yang identik dengan web, backup/restore, autentikasi dan sinkronisasi Supabase, serta pengujian integrasi database masih perlu diselesaikan dan diverifikasi terhadap aplikasi sumber.

Jangan masukkan Supabase service-role key ke repository. Gunakan anon key dengan kebijakan RLS yang benar saat integrasi cloud dikerjakan.
