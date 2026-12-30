-- DIARIZ CLOTHING - Skema Database SQLite
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  password_hash TEXT NOT NULL,
  google_id TEXT DEFAULT '', -- terisi bila akun terhubung ke Login Google
  role TEXT NOT NULL DEFAULT 'pelanggan', -- pelanggan | admin
  created_at TEXT DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price INTEGER NOT NULL,
  compare_price INTEGER DEFAULT 0,
  price_label TEXT DEFAULT '',
  stock INTEGER NOT NULL DEFAULT 0,
  sizes TEXT DEFAULT 'S,M,L,XL,XXL',
  colors TEXT DEFAULT 'Navy,Putih,Hitam',
  image TEXT DEFAULT '',
  badge TEXT DEFAULT '',
  rating REAL DEFAULT 4.8,
  review_count INTEGER DEFAULT 0,
  sold INTEGER DEFAULT 0,
  weight INTEGER DEFAULT 0,
  display_category TEXT DEFAULT '',
  filter_category TEXT DEFAULT '',
  description TEXT DEFAULT '',
  status TEXT DEFAULT 'aktif', -- aktif | draf | nonaktif
  created_at TEXT DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS product_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mime TEXT NOT NULL,
  data TEXT NOT NULL, -- isi gambar terkompresi, dikodekan base64
  byte_size INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS product_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id),
  user_id INTEGER REFERENCES users(id),
  name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT DEFAULT '',
  title TEXT DEFAULT '',
  variant TEXT DEFAULT '',
  helpful INTEGER DEFAULT 0,
  status TEXT DEFAULT 'tampil',
  created_at TEXT DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS favorites (
  user_id INTEGER NOT NULL REFERENCES users(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  PRIMARY KEY (user_id, product_id)
);
CREATE TABLE IF NOT EXISTS cart_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  size TEXT DEFAULT 'L',
  color TEXT DEFAULT 'Navy',
  qty INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  customer_name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  courier TEXT DEFAULT 'JNE REG',
  email TEXT DEFAULT '',
  postal_code TEXT DEFAULT '',
  note TEXT DEFAULT '',
  payment_method TEXT DEFAULT 'BCA Virtual Account',
  subtotal INTEGER NOT NULL,
  shipping INTEGER NOT NULL DEFAULT 20000,
  discount INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu_bayar',
  created_at TEXT DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  product_id INTEGER REFERENCES products(id),
  product_name TEXT NOT NULL,
  size TEXT DEFAULT 'L',
  color TEXT DEFAULT 'Navy',
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  image TEXT DEFAULT '' -- foto produk saat pesanan dibuat
);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER REFERENCES orders(id),
  custom_request_id INTEGER REFERENCES custom_print_requests(id),
  method TEXT NOT NULL,
  amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'berhasil',
  reference TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS custom_print_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  garment TEXT NOT NULL,
  print_type TEXT NOT NULL,
  color TEXT NOT NULL,
  size TEXT NOT NULL,
  qty INTEGER NOT NULL,
  position TEXT NOT NULL,
  print_size TEXT NOT NULL,
  design_text TEXT DEFAULT '',
  design_file TEXT DEFAULT '',
  project_name TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  unit_price INTEGER NOT NULL,
  total INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu_tinjauan',
  progress INTEGER NOT NULL DEFAULT 10,
  created_at TEXT DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS faqs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  category TEXT DEFAULT 'Umum'
);
CREATE TABLE IF NOT EXISTS store_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS product_variants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id),
  sku TEXT UNIQUE NOT NULL,
  color TEXT NOT NULL,
  size TEXT NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  threshold INTEGER NOT NULL DEFAULT 5
);
CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, email TEXT NOT NULL, whatsapp TEXT NOT NULL,
  category TEXT NOT NULL, order_code TEXT DEFAULT '', subject TEXT NOT NULL,
  message TEXT NOT NULL, attachment_name TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS stock_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  variant_sku TEXT NOT NULL, note TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now','localtime'))
);
