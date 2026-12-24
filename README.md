# DIARIZ CLOTHING — Website

Website DIARIZ CLOTHING yang dibuat mengikuti layar desain Figma Bagus:
toko kaos, hoodie, dan sablon kustom dengan database SQLite. Dibangun
dengan Node.js tanpa dependency eksternal, jadi tidak perlu `npm install`.

## Cara menjalankan

### Paling mudah di Windows

Klik dua kali **`Jalankan Website.bat`**. Browser akan terbuka otomatis.
Launcher memakai port `3000`; bila port itu sedang dipakai, launcher
berpindah ke `3001`. Biarkan jendela launcher terbuka selama website
dipakai, lalu tutup jendela itu atau tekan `Ctrl+C` untuk berhenti.

### Di VS Code

1. Buka folder `diariz-web` di VS Code (**File → Open Folder**).
2. Buka terminal (**Terminal → New Terminal**).
3. Jalankan:

   ```bash
   node server.js
   ```

4. Buka <http://localhost:3000> di browser.

Syarat: Node.js 22 ke atas, disarankan Node.js 24 karena database memakai
modul bawaan `node:sqlite`. Database `diariz.db` dibuat dan diisi data
contoh otomatis saat server pertama kali jalan. Struktur databasenya ada
di `database/schema.sql`.

## Database permanen dengan Turso Cloud (untuk Vercel)

Di Vercel, file SQLite lokal bersifat sementara, jadi akun/keranjang/
pesanan bisa hilang atau tidak terlihat admin. Agar data permanen dan
konsisten, website ini mendukung **Turso Cloud** (database libSQL/SQLite
online, ada paket gratis) lewat HTTP API — tetap tanpa dependency npm.

1. Buat akun di <https://turso.tech>, lalu buat database baru
   (mis. nama `diariz`).
2. Di halaman database itu, salin **Database URL**
   (bentuknya `libsql://...turso.io`) dan buat/salin **Auth Token**.
   Token ini rahasia: jangan ditulis di kode, GitHub, atau chat.
3. Di Vercel, buka proyek website → **Settings → Environment Variables**,
   tambahkan dua variabel untuk Production (dan Preview bila perlu):
   - `TURSO_DATABASE_URL` = Database URL dari Turso
   - `TURSO_AUTH_TOKEN` = Auth Token dari Turso
4. **Redeploy** proyek di Vercel (Deployments → ⋯ → Redeploy), karena
   environment variable baru hanya terbaca deployment berikutnya.

Saat pertama jalan dengan Turso, tabel dibuat otomatis dari
`database/schema.sql` dan data contoh (produk, akun demo, pesanan contoh)
diisi otomatis bila database masih kosong. Setelah itu akun baru,
keranjang, pesanan, dan perubahan admin tersimpan permanen di Turso dan
terlihat sama dari semua perangkat.

Tanpa kedua environment variable itu, website tetap jalan memakai
SQLite lokal seperti biasa (`diariz.db` di laptop; sementara di Vercel).
Untuk menjalankan mode Turso di laptop, isi kedua variabel yang sama di
terminal sebelum `node server.js`.

## Akun demo

| Peran | Email | Password |
|---|---|---|
| Admin | `admin@diariz.id` | `admin123` |
| Pelanggan | `pelanggan@diariz.id` | `pelanggan123` |

Akun pelanggan demo terisi sebagai Nurina Oktavia Ramadhanti agar halaman
profil, checkout, pesanan, favorit, dan sablon langsung menyerupai contoh
pada desain.

## Halaman pelanggan

- Beranda dengan hero, Quick Category, produk pilihan, dan testimoni.
- Katalog dan hasil pencarian: pencarian, filter kategori/ukuran/warna/
  rentang harga/stok, sortir, chip filter aktif, dan pagination.
- Detail produk memakai foto asli kiriman pemilik toko. Pilihan warna
  mengganti foto dan stok varian: Classic Tee Navy/Hitam/Maroon/Olive/Krem,
  Geometric Krem/Putih/Navy, Sablon Custom Putih/Navy/Hitam/Maroon/Olive/
  Krem, White Tee Putih/Krem, dan Hoodie Navy/Abu. Warna terpilih ikut ke
  keranjang dan pesanan; kartu katalog menampilkan titik warna tersedia.
- Ulasan produk: ringkasan rating, distribusi bintang, filter, tombol
  “membantu”, dan formulir ulasan untuk pelanggan yang masuk.
- Favorit, keranjang, checkout, pembayaran simulasi, pesanan berhasil,
  riwayat pesanan, serta detail/progres pesanan.
- Sablon kustom: unggah file PNG/JPG/PDF/AI atau teks desain, pilihan
  pakaian/warna/ukuran/jumlah/posisi/area sablon, preview depan-belakang,
  editor posisi desain, estimasi, pembayaran, detail permintaan, progres
  produksi, dan halaman berhasil.
- Halaman Kontak mengikuti screenshot desain: kartu WhatsApp/email/lokasi/
  jam operasional, formulir pesan dengan lampiran JPG/PNG/PDF maks. 20 MB
  yang masuk ke admin, FAQ berkategori, peta ilustrasi Tigaraksa, dan tombol
  melayang “Chat dengan kami”. FAQ, profil, alamat, preferensi, keamanan,
  login, buat akun, lupa kata sandi, kebijakan, dan halaman 404.
- Menu mobile berbentuk drawer mengikuti layar “Menu responsif”.

## Halaman admin

Masuk dengan akun admin, lalu buka **Ruang Admin** dari menu nama atau
langsung ke `#/admin`.

- Ringkasan bisnis: penjualan tercatat, pesanan, permintaan sablon,
  varian stok kritis, grafik tujuh hari, dan pesanan terbaru.
- Manajemen produk: cari/filter, tambah, edit, lihat, hapus/nonaktifkan,
  serta preview kartu katalog.
- Manajemen stok per varian dan riwayat penyesuaian.
- Manajemen pesanan dan detail pesanan, termasuk ubah status.
- Manajemen sablon, detail permintaan, preview desain, persetujuan/revisi,
  dan ubah status produksi.
- Pelanggan dengan jumlah pesanan, permintaan sablon, dan total belanja.
- Pengaturan toko, pesan kontak, moderasi/balasan ulasan, kelola FAQ, dan
  profil admin.

## Angka contoh yang dipertahankan dari desain

- Enam produk katalog persis desain, termasuk Classic Tee Navy
  Rp99.000, White Tee Orange Print Rp99.000, dan Navy Hoodie Custom
  Rp189.000.
- Promo `DIARIZ40` memberi potongan tetap **Rp25.000**. Contohnya:
  3 × Rp99.000 + ongkir Rp20.000 − Rp25.000 = **Rp292.000**.
- Estimasi sablon 12 pcs Cotton Combed 30s + DTF sedang:
  12 × (Rp58.000 + Rp25.000) = **Rp996.000**.
- Harga pakaian sablon: Cotton Combed 30s Rp58.000, Cotton Combed 24s
  Rp65.000, Hoodie Premium Rp149.000, Crewneck Rp119.000.
- Harga sablon per pcs: Kecil Rp15.000, Sedang Rp25.000, Besar Rp35.000,
  A3+ Rp45.000.

Jumlah produk, pesanan, pelanggan, dan penjualan pada admin dihitung dari
database nyata. Karena itu angka agregat ilustrasi pada beberapa frame
Figma—misalnya 48 produk atau penjualan Rp28.416.000—tidak dipalsukan
dengan data karangan.

## Struktur folder

```text
diariz-web/
├── Jalankan Website.bat  # Launcher Windows, membuka browser otomatis
├── server.js             # Server HTTP, REST API, migrasi, dan seed SQLite
├── package.json          # Metadata proyek; start = node server.js
├── database/
│   └── schema.sql        # Struktur database SQLite
├── public/
│   ├── index.html        # Header, drawer mobile, footer, dan shell SPA
│   ├── favicon.svg       # Ikon tab browser
│   ├── styles.css        # Design system mengikuti warna/spasi Figma
│   ├── app.js            # Semua halaman pelanggan dan admin (SPA)
│   └── images/           # Potongan gambar dari export desain Figma
└── .vscode/
    └── mcp.json          # Konfigurasi MCP Figma untuk VS Code
```

## Catatan

- Pembayaran Virtual Account, transfer bank, QRIS, DANA, dan GoPay bersifat
  simulasi untuk demo/tugas; tidak ada tagihan aktif yang dibuat.
- File desain sablon dan lampiran kontak dicatat namanya di database.
  Preview gambar kecil dapat tampil selama sesi browser, tetapi file asli
  tidak disimpan permanen di server versi demo ini.
- Login Google/Facebook pada desain ditampilkan sebagai pilihan visual;
  autentikasi yang aktif adalah email/username dan kata sandi.
- Untuk mengosongkan data dan mulai dari awal, hentikan server, hapus
  `diariz.db`, lalu jalankan ulang `node server.js`.
