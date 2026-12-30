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

## Login dengan Google (OAuth)

Tombol **Google** di halaman masuk/daftar memakai Google OAuth asli
(alur authorization code, tanpa dependency npm). Google hanya
memverifikasi identitas; akun dan data tetap disimpan di Turso/SQLite
seperti login email. Akun lama dengan email yang sama otomatis
dihubungkan ke Google, bukan dibuatkan akun baru. Tombol Facebook masih
tampilan saja.

Fitur ini aktif setelah pemilik website mengisi Client ID dan Client
Secret dari Google Cloud. Selama belum diisi, tombol Google menampilkan
halaman penjelasan, bukan error.

### Membuat OAuth Client di Google Cloud Console

1. Buka <https://console.cloud.google.com>, masuk dengan akun Google
   pemilik website, lalu buat proyek baru (mis. nama `DIARIZ CLOTHING`).
2. Buka **APIs & Services → OAuth consent screen** (di tampilan baru:
   **Google Auth Platform → Branding**). Pilih tipe pengguna
   **External**, isi nama aplikasi `DIARIZ CLOTHING`, email dukungan,
   dan email kontak pengembang, lalu simpan.
3. Buka **APIs & Services → Credentials → Create Credentials → OAuth
   client ID**. Application type: **Web application**, nama bebas
   (mis. `DIARIZ Website`).
4. Pada **Authorized redirect URIs**, tambahkan persis dua alamat ini:

   - `https://diariz-web.vercel.app/api/auth/google/callback`
   - `http://localhost:3000/api/auth/google/callback` (untuk uji lokal)

   Alamat harus sama persis, termasuk `https`/`http` dan tanpa garis
   miring di akhir.
5. Klik **Create**. Google menampilkan **Client ID** dan
   **Client Secret**. Client Secret bersifat rahasia: jangan ditulis di
   kode, GitHub, atau chat.

### Mengisi environment variable di Vercel

1. Di Vercel, buka proyek website → **Settings → Environment
   Variables**, tambahkan untuk Production:

   - `GOOGLE_CLIENT_ID` = Client ID dari Google Cloud
   - `GOOGLE_CLIENT_SECRET` = Client Secret dari Google Cloud

2. **Redeploy** proyek (Deployments → ⋯ → Redeploy), karena environment
   variable baru hanya terbaca deployment berikutnya.
3. Buka website → **Masuk** → **Google**. Pilih akun Google; setelah
   berhasil kamu langsung masuk dan akunmu tercatat di database (admin
   bisa melihatnya di menu Pelanggan).

Untuk uji lokal, isi kedua variabel yang sama di terminal sebelum
`node server.js`, lalu buka `http://localhost:3000`.

### Mode testing vs publish

Selama OAuth consent screen berstatus **Testing**, hanya akun Google
yang didaftarkan sebagai **Test users** di Google Cloud Console yang
bisa masuk. Agar semua orang bisa memakai Login Google, buka OAuth
consent screen lalu klik **Publish app** (status menjadi
**In production**). Untuk scope dasar `openid email profile` seperti
yang dipakai website ini, publikasi umumnya tidak memerlukan
verifikasi Google yang panjang. Bila nanti scope sensitif ditambah,
Google bisa meminta verifikasi tambahan.

## QRIS di halaman pembayaran

Saat metode **QRIS** dipilih di halaman pembayaran (produk maupun
sablon), website menampilkan kartu QRIS berisi nama merchant, kode QR
besar, nominal total, dan kode pesanan. Kode QR dibuat sendiri oleh
server (`GET /api/qris.svg`) tanpa dependency dan tanpa layanan gambar
pihak ketiga.

Saat ini pemilik toko belum memiliki QRIS merchant, jadi yang tampil
adalah **QRIS simulasi** berlabel jelas: kode QR-nya berisi teks demo
pesanan (bisa dipindai untuk melihat isinya), tetapi bukan tagihan
aktif dan tidak bisa dipakai membayar sungguhan. Tombol "Saya sudah
membayar" tetap menjalankan simulasi seperti metode lain.

### Mengaktifkan QRIS asli nanti

1. Daftar QRIS merchant (mis. lewat bank/e-wallet penyedia QRIS untuk
   usaha), lalu ambil **payload QRIS statis**-nya — string panjang yang
   biasanya diawali `00020101...`. Bila penyedia hanya memberi gambar,
   pindai gambar itu untuk membaca string payload-nya.
2. Di Vercel → **Settings → Environment Variables**, tambahkan untuk
   Production:

   - `QRIS_PAYLOAD` = string payload QRIS statis milik merchant
   - `QRIS_MERCHANT_NAME` = nama merchant yang ditampilkan (opsional,
     default `DIARIZ CLOTHING`)

3. **Redeploy**. Website otomatis mengubah payload statis menjadi QRIS
   dinamis dengan nominal sesuai pesanan (tag 01 menjadi `010212`,
   nominal di tag 54, CRC16 dihitung ulang), dan label pada kartu
   berubah menjadi **QRIS Asli**.

Catatan: dengan cara ini pembayaran pelanggan masuk langsung ke akun
merchant pemilik toko, tetapi website belum menerima pemberitahuan
otomatis (belum ada payment gateway/webhook), jadi konfirmasi status
pesanan masih manual lewat tombol "Saya sudah membayar" dan
pengecekan admin.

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
  serta preview kartu katalog. Saat tambah/edit produk, admin bisa
  mengunggah foto sendiri dari HP/laptop (klik area foto atau seret
  file-nya); foto diperkecil otomatis di browser (maks. sekitar 1200 px,
  JPEG, target di bawah 700 KB) lalu tersimpan permanen di database —
  Turso Cloud saat online, SQLite saat lokal — sehingga tampil di
  katalog, detail, keranjang, checkout, dan pesanan. Foto bawaan desain
  tetap bisa dipilih dari dropdown bila tidak mengunggah foto.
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

- Pembayaran Virtual Account, transfer bank, DANA, dan GoPay bersifat
  simulasi untuk demo/tugas; tidak ada tagihan aktif yang dibuat. QRIS
  menampilkan kode QR simulasi berlabel jelas selama `QRIS_PAYLOAD`
  belum diisi (lihat bagian QRIS di atas).
- File desain sablon dan lampiran kontak dicatat namanya di database.
  Preview gambar kecil dapat tampil selama sesi browser, tetapi file asli
  tidak disimpan permanen di server versi demo ini.
- Login Google memakai OAuth asli setelah `GOOGLE_CLIENT_ID` dan
  `GOOGLE_CLIENT_SECRET` diisi (lihat bagian Login dengan Google di
  atas). Login Facebook masih pilihan visual; autentikasi lain yang
  aktif adalah email/username dan kata sandi.
- Untuk mengosongkan data dan mulai dari awal, hentikan server, hapus
  `diariz.db`, lalu jalankan ulang `node server.js`.
