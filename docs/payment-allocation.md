# Aturan alokasi pembayaran Pengecer + Diluar

Dokumen ini merangkum perilaku yang dipindahkan dari fungsi `alokasiInti()`, `alokasiNama()`, `simpanBayarOrang()`, dan `bayarStatus()` pada `index.html`.

## Model data

- Transaksi Pengecer dan Diluar milik nama yang sama digabung ke satu garis waktu.
- Transaksi diurutkan berdasarkan tanggal, kemudian ID.
- Pembayaran Pengecer dan Diluar milik orang yang sama juga diputar bersama berdasarkan tanggal dan ID.
- Identitas internal transaksi native memakai awalan `P` untuk Pengecer dan `D` untuk Diluar agar ID dari dua tabel tidak bertabrakan.

## Aturan TU

1. Pembayaran TU menjadi saldo/lot pembayaran, bukan langsung menandai transaksi Lunas.
2. Saldo TU dialokasikan ke tagihan terbuka yang paling lama terlebih dahulu.
3. Transaksi baru yang masuk ketika siklus TU masih terbuka ikut siklus tersebut.
4. Status satu siklus tetap TU sampai tagihan yang dipilih untuk pelunasan benar-benar ditutup.
5. Nominal TU tidak boleh melebihi jumlah sisa tagihan yang terbuka.

## Aturan Lunas

1. Pembayaran Lunas hanya menutup transaksi yang dipilih.
2. Saldo TU yang masih tersedia digunakan lebih dahulu.
3. Kekurangan berikutnya diambil dari nominal pembayaran Lunas yang baru.
4. Potongan hanya boleh menutup selisih positif di bawah Rp50.000 dan harus disetujui melalui pilihan potongan.
5. Transaksi yang sudah tertutup penuh oleh saldo TU dapat ditandai Lunas dengan pembayaran baru Rp0, asalkan transaksi itu dipilih.
6. Transaksi yang tidak dipilih tetap terbuka dan masuk ke siklus berikutnya bila siklus sebelumnya selesai.

## Skenario uji sebelum dipakai untuk data usaha

| Skenario | Hasil yang diharapkan |
| --- | --- |
| TU Rp300.000, tagihan tertua Rp200.000 dan berikutnya Rp250.000 | Tagihan pertama teralokasi Rp200.000; tagihan kedua Rp100.000; keduanya berstatus TU |
| Nama yang sama memiliki transaksi Pengecer dan Diluar | Kedua sisi memakai satu urutan alokasi; saldo TU tidak dihitung dua kali |
| Tagihan baru masuk saat siklus TU terbuka | Tagihan baru ikut siklus TU sesuai urutan tanggal |
| Pilih satu dari beberapa tagihan lalu bayar Lunas | Hanya tagihan terpilih yang ditutup; tagihan lain tetap terbuka |
| Sisa selisih Rp49.000 dan potongan disetujui | Transaksi dapat ditandai Lunas dengan potongan |
| Sisa selisih Rp50.000 atau lebih | Tidak boleh dipaksa Lunas melalui potongan |
| Saldo TU sudah menutup penuh transaksi | Transaksi dapat dipilih dan dilunasi dengan nominal Rp0 |

## Batas implementasi saat ini

Mesin alokasi dan alur input pembayaran dasar sudah ditambahkan ke aplikasi native. Sebelum digunakan untuk transaksi nyata, seluruh skenario di atas harus dijalankan otomatis/manual, termasuk edit dan hapus pembayaran serta pemulihan siklus setelah perubahan data lama.
