# Panduan Pengguna Admin — CMS Pages, Finance Orders & Store Logistics

Panduan operasional untuk menu Admin Panel berikut:

---

## 1. Content Page (`admin://view/cms-pages`)
1. Buka **Landing Page > Content Page** dari sidebar Admin.
2. Gunakan kolom pencarian untuk memfilter halaman berdasarkan judul, slug, atau pembuat.
3. Klik **Create New Page** untuk menambahkan halaman baru (mis. Syarat & Ketentuan, Kebijakan Privasi, Tentang Arkanin).
4. Isi **Title**, **Content**, dan lengkapi kartu **SEO & Metadata** (*Meta Title* dan *Meta Description*) di panel kanan.
5. Pilih **Save Draft** untuk menyimpan konsep atau **Publish** untuk menayangkan langsung.

---

## 2. Finance Orders, Invoices, Transactions & Reports
- **Orders (`admin://view/finance-orders`)**:
  - Menampilkan seluruh transaksi checkout program oleh siswa beserta nominal IDR dan item programnya.
  - Gunakan filter status (`Pending`, `Lunas`, `Kedaluwarsa`, `Gagal`) atau pencarian nama/email/referensi.
  - Untuk pembayaran transfer manual yang sudah masuk mutasi bank, klik **Konfirmasi Bayar**. Sistem otomatis menandai order `Lunas` dan langsung mengaktifkan akses program siswa terkait.
  - Untuk order yang kedaluwarsa, klik **Tandai Expired**.
- **Invoices (`admin://view/finance-invoices`)**: Menampilkan nomor tagihan, nama siswa, status tagihan, dan nominal tagihan.
- **Transactions (`admin://view/finance-transactions`)**: Buku besar pemasukan/pengeluaran beserta tombol **Refresh** dan paginasi mandiri.
- **Reports (`admin://view/finance-reports`)**: Pilih rentang tanggal (*Start/End Date*), tipe laporan (`Revenue` / `Transactions`), serta pengelompokan (`day`/`month`) lalu ekspor ke PDF.

---

## 3. Store Catalog & Shipments
- **E-Catalog (`admin://view/store-catalog`)**:
  - Tambah, ubah, atau hapus buku materi cetak, modul latihan, dan merchandise Arkanin.
  - Atur harga tukar poin (`price_points`), harga tunai (`price_cash`), stok gudang, kategori, serta visibilitas publik.
- **Shipment Logistics (`admin://view/store-shipments`)**:
  - Pantau pesanan fisik siswa, alamat pengiriman, serta total poin/rupiah.
  - Klik **Update Status** untuk memindahkan status ke **Shipped** dan masukkan nomor resi kurir (`JNE`/`SiCepat`/lainnya).
  - Mengubah status ke **Cancelled** secara otomatis mengembalikan poin ke dompet siswa dan memulihkan stok produk.
