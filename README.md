# ATS-TSURAYYA — React Native Android

Aplikasi Android native (bukan WebView) menggunakan Expo, React Native, TypeScript, dan SQLite.

## Modul yang sudah memiliki fungsi dasar
- Dashboard ringkasan harian
- Penjualan Pengecer: input transaksi, subtotal, dan status hasil alokasi
- Penjualan Diluar: input beberapa rincian barang atau nominal langsung
- Bon: daftar tagihan gabungan Pengecer + Diluar, pembayaran TU/Lunas, pilihan tagihan Lunas, Cash/Transfer, potongan, serta riwayat pembayaran dengan edit/hapus
- Nota: ringkasan berdasarkan pengirim
- Laba: halaman awal; kalkulasi HPP/laba belum diaktifkan
- Uang Makan
- Cetak Bon: halaman awal; ekspor PDF/gambar belum diaktifkan
- Pengaturan: konfigurasi Supabase belum diaktifkan

## Mesin alokasi pembayaran
Mesin `src/domain/allocation.ts` merupakan port dari `alokasiInti()` pada `index.html`.

- Pengecer dan Diluar dengan nama yang sama dihitung pada satu garis waktu.
- ID transaksi Pengecer dan Diluar memakai satu urutan global agar transaksi pada tanggal yang sama tetap terurut.
- Pembayaran TU dialokasikan sebagai saldo ke tagihan tertua; transaksi baru yang masuk ke siklus TU ikut dihitung.
- Pembayaran Lunas hanya menutup transaksi yang dipilih, menggunakan saldo TU terlebih dahulu.
- Potongan hanya berlaku untuk selisih positif di bawah Rp50.000 jika disetujui.
- Riwayat pembayaran gabungan dapat diedit atau dihapus; setelah perubahan, alokasi dihitung ulang.

Skenario regresi alokasi ada di `tests/allocation.test.cjs`. GitHub Actions menjalankan pemeriksaan TypeScript dan tes alokasi.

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
Aplikasi ini **belum siap untuk transaksi produksi**. Pencatatan dasar Pengecer/Diluar dan alokasi pembayaran dasar sudah dibuat, tetapi migrasi data historis, edit/hapus transaksi, pengelolaan master pengirim/barang, pelunasan/setoran pengirim, kalkulasi HPP dan laba, cetak bon identik dengan web, backup/restore, autentikasi dan sinkronisasi Supabase, serta pengujian integrasi database masih perlu diselesaikan dan diverifikasi terhadap aplikasi sumber.

Jangan masukkan Supabase service-role key ke repository. Gunakan anon key dengan kebijakan RLS yang benar saat integrasi cloud dikerjakan.
