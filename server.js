// DIARIZ CLOTHING - Server Node.js tanpa dependency eksternal
// Jalankan: npm start  ->  http://localhost:3000
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
// ---------- database: Turso Cloud (libSQL) atau SQLite lokal ----------
// Bila TURSO_DATABASE_URL + TURSO_AUTH_TOKEN terisi (mis. Environment
// Variables di Vercel), data tersimpan permanen di Turso lewat HTTP API
// libSQL (/v2/pipeline) memakai fetch bawaan Node — tanpa dependency npm.
// Tanpa env itu, website memakai SQLite lokal seperti sebelumnya
// (file diariz.db, atau /tmp/diariz.db yang sementara di Vercel).
const TURSO_URL = (process.env.TURSO_DATABASE_URL || '').trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');
const TURSO_TOKEN = (process.env.TURSO_AUTH_TOKEN || '').trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');
const USE_TURSO = Boolean(TURSO_URL && TURSO_TOKEN);

function tursoArg(v) {
  if (v === null || v === undefined) return { type: 'null' };
  if (Buffer.isBuffer(v)) return { type: 'blob', base64: v.toString('base64') };
  if (typeof v === 'number') return Number.isInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: v };
  if (typeof v === 'bigint') return { type: 'integer', value: v.toString() };
  return { type: 'text', value: String(v) };
}
function tursoCell(cell) {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer' || cell.type === 'float') return Number(cell.value);
  if (cell.type === 'blob') return Buffer.from(cell.base64 || '', 'base64');
  return cell.value;
}
// Ringkas penyebab error jaringan fetch (DNS/TLS/koneksi/timeout) tanpa
// membocorkan token atau URL penuh, untuk ditampilkan di /api/health-db.
function fetchCause(e) {
  const c = (e && e.cause) || {};
  const code = c.code || (e && e.name === 'TimeoutError' ? 'TIMEOUT' : '');
  let msg = String(c.message || (e && e.message) || e || '');
  msg = msg.replace(/libsql:\/\/\S+/g, '[url]').replace(/https?:\/\/\S+/g, '[url]').slice(0, 160);
  return (code ? code + ': ' : '') + msg;
}
async function tursoPipeline(statements) {
  const base = TURSO_URL.replace(/^libsql:\/\//, 'https://').replace(/\/$/, '');
  const body = JSON.stringify({
    requests: [
      ...statements.map(st => ({ type: 'execute', stmt: { sql: st.sql, args: (st.args || []).map(tursoArg) } })),
      { type: 'close' },
    ],
  });
  // Retry terbatas khusus kegagalan jaringan fetch (bukan error HTTP/SQL
  // dari Turso), supaya gangguan sesaat Vercel<->Turso tidak langsung 500.
  let res, lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      res = await fetch(base + '/v2/pipeline', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + TURSO_TOKEN, 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(10000),
      });
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
      if (attempt < 2) await new Promise(r => setTimeout(r, attempt === 0 ? 300 : 900));
    }
  }
  if (lastErr) throw new Error('fetch failed (' + fetchCause(lastErr) + ')');
  if (!res.ok) throw new Error('Turso HTTP ' + res.status + ': ' + (await res.text()).slice(0, 300));
  const data = await res.json();
  return statements.map((_, i) => {
    const r = data.results && data.results[i];
    if (!r || r.type === 'error') throw new Error('Turso: ' + ((r && r.error && r.error.message) || 'respons tidak dikenal'));
    return r.response.result;
  });
}
function tursoRows(result) {
  const cols = (result.cols || []).map(c => c.name);
  return (result.rows || []).map(row => Object.fromEntries(row.map((cell, i) => [cols[i], tursoCell(cell)])));
}

const db = USE_TURSO ? {
  async get(sql, ...args) { const [r] = await tursoPipeline([{ sql, args }]); return tursoRows(r)[0]; },
  async all(sql, ...args) { const [r] = await tursoPipeline([{ sql, args }]); return tursoRows(r); },
  async run(sql, ...args) {
    const [r] = await tursoPipeline([{ sql, args }]);
    return { changes: r.affected_row_count || 0, lastInsertRowid: r.last_insert_rowid == null ? null : Number(r.last_insert_rowid) };
  },
  async exec(sql) {
    // schema.sql tidak mengandung ';' di dalam string, jadi aman dipecah
    // per statement di akhir baris lalu dikirim dalam satu pipeline.
    const statements = sql.split(/;\s*(?:\r?\n|$)/).map(x => x.trim()).filter(Boolean);
    if (statements.length) await tursoPipeline(statements.map(x => ({ sql: x })));
  },
  // Banyak statement dalam satu request pipeline. Penting untuk cold start
  // Vercel: inisialisasi tidak lagi mengirim ratusan request Turso satu-satu.
  async batch(statements) {
    for (let i = 0; i < statements.length; i += 100)
      await tursoPipeline(statements.slice(i, i + 100));
  },
} : (() => {
  const DB_PATH = process.env.DB_PATH || (process.env.VERCEL ? '/tmp/diariz.db' : path.join(ROOT, 'diariz.db'));
  try { fs.mkdirSync(path.dirname(DB_PATH), { recursive: true }); } catch {}
  const local = new DatabaseSync(DB_PATH);
  return {
    async get(sql, ...args) { return local.prepare(sql).get(...args); },
    async all(sql, ...args) { return local.prepare(sql).all(...args); },
    async run(sql, ...args) {
      const r = local.prepare(sql).run(...args);
      return { changes: Number(r.changes), lastInsertRowid: r.lastInsertRowid == null ? null : Number(r.lastInsertRowid) };
    },
    async exec(sql) { local.exec(sql); },
    async batch(statements) {
      local.exec('BEGIN');
      try {
        for (const st of statements) local.prepare(st.sql).run(...(st.args || []));
        local.exec('COMMIT');
      } catch (e) { try { local.exec('ROLLBACK'); } catch {} throw e; }
    },
  };
})();

// Cek semua kolom migrasi dalam SATU query (dulu satu PRAGMA per kolom,
// masing-masing satu request HTTP ke Turso). ALTER hanya untuk yang kurang.
async function ensureColumns(columns) {
  const tables = [...new Set(columns.map(c => c[0]))];
  const rows = await db.all(tables.map(t =>
    `SELECT '${t}' AS tbl, name FROM pragma_table_info('${t}')`).join(' UNION ALL '));
  const existing = new Set(rows.map(r => `${r.tbl}.${r.name}`));
  for (const [table, column, definition] of columns) {
    if (existing.has(`${table}.${column}`)) continue;
    try {
      await db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    } catch (e) {
      // Instance lain bisa menambahkan kolom yang sama di saat bersamaan
      // (mis. beberapa fungsi Vercel inisialisasi ke Turso yang sama).
      if (!/duplicate column|already exists/i.test(String((e && e.message) || e))) throw e;
    }
  }
}

// ---------- util ----------
const hash = (pw) => { const s = crypto.randomBytes(16).toString('hex'); return s + ':' + crypto.scryptSync(pw, s, 64).toString('hex'); };
const verify = (pw, stored) => { try { const [s,h]=String(stored).split(':'); return crypto.timingSafeEqual(Buffer.from(h,'hex'), crypto.scryptSync(pw,s,64)); } catch { return false; } };
const code = (p) => { const d=new Date(); const st=String(d.getFullYear()).slice(2)+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0'); return `${p}-${st}-${Math.floor(1000+Math.random()*9000)}`; };
const json = (res, status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };
const body = (req, maxBytes = 0) => new Promise((resolve) => {
  let d = '', size = 0, tooLarge = false;
  req.on('data', c => { size += c.length; if (maxBytes && size > maxBytes) { tooLarge = true; return; } d += c; });
  req.on('end', () => { if (tooLarge) return resolve(null); try { resolve(d ? JSON.parse(d) : {}); } catch { resolve({}); } });
  req.on('error', () => resolve(null));
});
// Token bertanda tangan (stateless): tetap valid walau request dilayani instance
// serverless lain yang databasenya baru, misalnya di Vercel.
const SESSION_SECRET = process.env.SESSION_SECRET || 'diariz-clothing-demo-secret';
function makeToken(user) {
  const payload = Buffer.from(JSON.stringify({ id: user.id, email: user.email, name: user.name || '', phone: user.phone || '', address: user.address || '', role: user.role || 'pelanggan', exp: Date.now() + 7 * 24 * 3600 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return payload + '.' + sig;
}
async function authUser(req) {
  const t = (req.headers.authorization || '').replace('Bearer ', '');
  if (!t) return null;
  if (t.includes('.')) {
    const [payload, sig] = t.split('.');
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    try {
      if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (!data.exp || data.exp < Date.now()) return null;
      const byEmail = data.email ? await db.get('SELECT * FROM users WHERE email=?', data.email) : null;
      if (byEmail) return byEmail;
      const byId = data.id ? await db.get('SELECT * FROM users WHERE id=?', data.id) : null;
      if (byId && (!data.email || byId.email === data.email)) return byId;
      // Akun hasil daftar dapat berada di instance serverless lain. Payload
      // sudah terverifikasi tanda tangannya, jadi sesi demo tetap dikenali
      // walaupun baris user belum/tidak ada di database instance ini.
      if (data.id && data.email) {
        const payloadUser = {
          id: data.id, email: data.email, name: data.name || data.email,
          phone: data.phone || '', address: data.address || '',
          role: data.role || 'pelanggan', password_hash: '!stateless-token',
        };
        try {
          // Materialisasikan akun terverifikasi ke instance ini agar FK
          // keranjang/pesanan tidak gagal dan admin instance ini dapat
          // melihatnya. Ini tetap bukan sinkronisasi antar-instance.
          const idTaken = await db.get('SELECT email FROM users WHERE id=?', data.id);
          if (!idTaken) {
            await db.run('INSERT INTO users(id,name,email,phone,address,password_hash,role) VALUES(?,?,?,?,?,?,?)', payloadUser.id, payloadUser.name, payloadUser.email, payloadUser.phone, payloadUser.address, payloadUser.password_hash, payloadUser.role);
          } else if (idTaken.email !== data.email) {
            const inserted = await db.run('INSERT INTO users(name,email,phone,address,password_hash,role) VALUES(?,?,?,?,?,?)', payloadUser.name, payloadUser.email, payloadUser.phone, payloadUser.address, payloadUser.password_hash, payloadUser.role);
            payloadUser.id = Number(inserted.lastInsertRowid);
          }
          return await db.get('SELECT * FROM users WHERE email=?', data.email) || payloadUser;
        } catch { return payloadUser; }
      }
      return null;
    } catch { return null; }
  }
  return await db.get('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?', t) || null;
}
const pubUser = (u) => u && ({ id: u.id, name: u.name, email: u.email, phone: u.phone, address: u.address, role: u.role });

// ---------- foto produk unggahan admin ----------
// Foto yang dipilih admin dari perangkatnya dikompresi di browser lalu
// disimpan permanen di database (Turso online / SQLite lokal) sebagai
// base64 pada tabel product_images. products.image diisi path
// foto/unggahan/<id>.jpg dan server menyajikan isinya dari database,
// jadi foto tidak hilang saat instance Vercel berganti.
const UPLOAD_IMAGE_MAX_BYTES = 1024 * 1024; // hasil kompresi browser < ~700 KB
const UPLOAD_IMAGE_TYPES = {
  'image/jpeg': { ext: 'jpg', magic: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { ext: 'png', magic: (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  'image/webp': { ext: 'webp', magic: (b) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' },
};
const uploadedImageId = (imagePath) => {
  const m = String(imagePath || '').match(/^foto\/unggahan\/(\d+)\.(?:jpg|png|webp)$/);
  return m ? Number(m[1]) : null;
};
async function cleanupUploadedImage(imagePath) {
  const id = uploadedImageId(imagePath);
  if (!id) return;
  const used = await db.get('SELECT id FROM products WHERE image=? LIMIT 1', imagePath);
  if (!used) await db.run('DELETE FROM product_images WHERE id=?', id);
}
async function validProductImage(imagePath) {
  const value = String(imagePath || '');
  const uploadedId = uploadedImageId(value);
  if (uploadedId) return Boolean(await db.get('SELECT id FROM product_images WHERE id=?', uploadedId));
  // Foto bawaan desain: path relatif sederhana di bawah foto/, tanpa '..'.
  return /^foto\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*\.(?:jpg|png|webp)$/.test(value) && !value.includes('..');
}

// ---------- Login dengan Google (OAuth 2.0) ----------
// Aktif hanya bila GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET diisi lewat
// environment (mis. Vercel). Secret tidak pernah ditulis di kode/README.
// Data pengguna tetap disimpan di Turso/SQLite; Google hanya memverifikasi
// identitas. GOOGLE_TOKEN_URL/GOOGLE_USERINFO_URL hanya untuk pengujian
// lokal dengan mock; default-nya endpoint Google asli.
const envClean = (name) => (process.env[name] || '').trim().replace(/^["']|["']$/g, '');
const GOOGLE_CLIENT_ID = envClean('GOOGLE_CLIENT_ID');
const GOOGLE_CLIENT_SECRET = envClean('GOOGLE_CLIENT_SECRET');
const GOOGLE_TOKEN_URL = envClean('GOOGLE_TOKEN_URL') || 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = envClean('GOOGLE_USERINFO_URL') || 'https://openidconnect.googleapis.com/v1/userinfo';
const googleConfigured = () => Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
function googleRedirectUri(req) {
  const override = envClean('GOOGLE_REDIRECT_URI');
  if (override) return override;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim()
    || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http' : 'https');
  return `${proto}://${host}/api/auth/google/callback`;
}
// State anti-CSRF: nonce + expiry, ditandatangani HMAC secret sesi.
function makeGoogleState() {
  const payload = Buffer.from(JSON.stringify({ n: crypto.randomBytes(16).toString('hex'), exp: Date.now() + 10 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update('google-state:' + payload).digest('base64url');
  return payload + '.' + sig;
}
function verifyGoogleState(state) {
  try {
    const [payload, sig] = String(state || '').split('.');
    if (!payload || !sig) return false;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update('google-state:' + payload).digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Boolean(data.n && data.exp > Date.now());
  } catch { return false; }
}
const redirect = (res, location) => { res.writeHead(302, { Location: location }); res.end(); };
const googleLoginError = (res, pesan) => redirect(res, '/#/masuk?pesan=' + encodeURIComponent(pesan));
function googleNotConfiguredPage(res) {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Login Google belum dikonfigurasi — DIARIZ CLOTHING</title></head>
<body style="margin:0;font-family:Arial,Helvetica,sans-serif;background:#f7f5ef;color:#17253d">
<main style="max-width:560px;margin:12vh auto;padding:36px;background:#fff;border:1px solid #e5e3dc;border-radius:16px">
<p style="color:#f58220;font-weight:700;letter-spacing:.08em;margin:0 0 10px">DIARIZ CLOTHING</p>
<h1 style="margin:0 0 14px;font-size:28px">Login Google belum dikonfigurasi</h1>
<p style="line-height:1.7;color:#606b7a">Fitur Masuk dengan Google sudah terpasang di website, tetapi admin
belum mengisi <b>GOOGLE_CLIENT_ID</b> dan <b>GOOGLE_CLIENT_SECRET</b> di Environment Variables Vercel.
Setelah kedua variabel itu diisi dan website di-redeploy, tombol ini langsung bisa dipakai.
Sementara itu, silakan masuk memakai email dan kata sandi seperti biasa.</p>
<p style="margin-top:26px"><a href="/#/masuk" style="display:inline-block;background:#17253d;color:#fff;
text-decoration:none;font-weight:700;padding:13px 24px;border-radius:999px">Kembali ke halaman masuk</a></p>
</main></body></html>`);
}
async function googleCallback(req, res, q) {
  if (q.get('error')) return googleLoginError(res, 'Masuk dengan Google dibatalkan. Kamu bisa mencoba lagi atau masuk memakai email.');
  if (!googleConfigured()) return googleNotConfiguredPage(res);
  if (!verifyGoogleState(q.get('state'))) return googleLoginError(res, 'Sesi masuk Google tidak valid atau sudah kedaluwarsa. Silakan coba lagi.');
  const codeParam = q.get('code');
  if (!codeParam) return googleLoginError(res, 'Google tidak mengirim kode masuk. Silakan coba lagi.');
  try {
    const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: codeParam, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: googleRedirectUri(req), grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(10000),
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) throw new Error('token exchange gagal');
    const profileRes = await fetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: 'Bearer ' + tokenData.access_token },
      signal: AbortSignal.timeout(10000),
    });
    const profile = await profileRes.json().catch(() => ({}));
    const email = String(profile.email || '').trim().toLowerCase();
    const emailVerified = profile.email_verified === true || profile.email_verified === 'true';
    if (!profileRes.ok || !profile.sub || !email || !emailVerified)
      return googleLoginError(res, 'Akun Google kamu belum memiliki email terverifikasi, jadi belum bisa dipakai masuk.');
    const googleId = String(profile.sub);
    let user = await db.get('SELECT * FROM users WHERE google_id=?', googleId);
    if (!user) {
      user = await db.get('SELECT * FROM users WHERE lower(email)=?', email);
      if (user) {
        // Akun email lama dihubungkan ke Google, bukan dibuatkan akun baru.
        await db.run('UPDATE users SET google_id=? WHERE id=?', googleId, user.id);
        user = await db.get('SELECT * FROM users WHERE id=?', user.id);
      } else {
        const name = String(profile.name || '').trim() || email.split('@')[0];
        // Password acak yang tidak diketahui siapa pun: akun Google tidak
        // bisa dimasuki lewat formulir email/kata sandi.
        const r = await db.run('INSERT INTO users(name,email,phone,address,password_hash,role,google_id) VALUES(?,?,?,?,?,?,?)',
          name, email, '', '', hash(crypto.randomBytes(32).toString('hex')), 'pelanggan', googleId);
        user = await db.get('SELECT * FROM users WHERE id=?', r.lastInsertRowid);
      }
    }
    return redirect(res, '/#/auth/google?token=' + encodeURIComponent(makeToken(user)));
  } catch (e) {
    console.error('Login Google gagal:', fetchCause(e));
    return googleLoginError(res, 'Masuk dengan Google gagal. Silakan coba lagi atau masuk memakai email.');
  }
}

// ---------- QR code (encoder sendiri, mode byte, koreksi error M) ----------
// Tanpa dependency dan tanpa layanan gambar pihak ketiga. Mendukung
// versi 1-20 (payload byte sampai 666 karakter), cukup untuk QRIS.
const QR_M_TABLE = [ // [total codeword, EC per blok, [[blok grup1, data/blok], [blok grup2, data/blok]]]
  [26, 10, [[1, 16]]], [44, 16, [[1, 28]]], [70, 26, [[1, 44]]], [100, 18, [[2, 32]]],
  [134, 24, [[2, 43]]], [172, 16, [[4, 27]]], [196, 18, [[4, 31]]], [242, 22, [[2, 38], [2, 39]]],
  [292, 22, [[3, 36], [2, 37]]], [346, 26, [[4, 43], [1, 44]]], [404, 30, [[1, 50], [4, 51]]],
  [466, 22, [[6, 36], [2, 37]]], [532, 22, [[8, 37], [1, 38]]], [581, 24, [[4, 40], [5, 41]]],
  [655, 24, [[5, 41], [5, 42]]], [733, 28, [[7, 45], [3, 46]]], [815, 28, [[10, 46], [1, 47]]],
  [901, 26, [[9, 43], [4, 44]]], [991, 26, [[3, 44], [11, 45]]], [1085, 26, [[3, 41], [13, 42]]],
];
const QR_ALIGNMENT = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38],
  [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62],
  [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82],
  [6, 30, 58, 86], [6, 34, 62, 90]];
const QR_REMAINDER = [0, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 3, 3, 3, 3];
const GF_EXP = new Array(512), GF_LOG = new Array(256);
for (let i = 0, x = 1; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
const gfMul = (a, b) => (a && b) ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0;
function rsGenerator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= gfMul(poly[j], GF_EXP[i]);
      next[j + 1] ^= poly[j];
    }
    poly = next;
  }
  return poly; // koefisien pangkat rendah ke tinggi, tanpa suku x^degree
}
function rsRemainder(data, gen) {
  // Sisa pembagian data * x^degree oleh polinomial generator (gen
  // berkoefisien pangkat rendah ke tinggi). Terverifikasi uji sindrom:
  // data+ecc dievaluasi di alpha^0..alpha^(degree-1) semuanya nol.
  const result = new Array(gen.length - 1).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift();
    result.push(0);
    for (let i = 0; i < result.length; i++) result[i] ^= gfMul(gen[gen.length - 2 - i], factor);
  }
  return result;
}
function qrDataCodewords(bytes, version) {
  const [, , groups] = QR_M_TABLE[version - 1];
  const dataCapacity = groups.reduce((s, [n, d]) => s + n * d, 0);
  const bits = [];
  const push = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  push(0b0100, 4);                       // mode byte
  push(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) push(b, 8);
  const capacityBits = dataCapacity * 8;
  push(0, Math.min(4, capacityBits - bits.length)); // terminator
  while (bits.length % 8) bits.push(0);
  const out = [];
  for (let i = 0; i < bits.length; i += 8) out.push(bits.slice(i, i + 8).reduce((v, bit) => (v << 1) | bit, 0));
  for (let pad = 0xec; out.length < dataCapacity; pad ^= 0xec ^ 0x11) out.push(pad);
  return out;
}
function qrInterleavedCodewords(bytes, version) {
  const [, ecPerBlock, groups] = QR_M_TABLE[version - 1];
  const data = qrDataCodewords(bytes, version);
  const gen = rsGenerator(ecPerBlock);
  const blocks = [];
  let offset = 0;
  for (const [count, size] of groups) for (let i = 0; i < count; i++) {
    const block = data.slice(offset, offset + size); offset += size;
    blocks.push({ data: block, ec: rsRemainder(block, gen) });
  }
  const out = [];
  const maxData = Math.max(...blocks.map(b => b.data.length));
  for (let i = 0; i < maxData; i++) for (const b of blocks) if (i < b.data.length) out.push(b.data[i]);
  for (let i = 0; i < ecPerBlock; i++) for (const b of blocks) out.push(b.ec[i]);
  return out;
}
function qrMatrix(text) {
  const bytes = [...Buffer.from(String(text), 'utf8')];
  let version = 0;
  for (let v = 1; v <= 20; v++) {
    const [, , groups] = QR_M_TABLE[v - 1];
    const capacity = groups.reduce((s, [n, d]) => s + n * d, 0);
    if (4 + (v <= 9 ? 8 : 16) + bytes.length * 8 <= capacity * 8) { version = v; break; }
  }
  if (!version) throw new Error('Payload QR terlalu panjang.');
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => new Array(size).fill(null));
  const isFunction = Array.from({ length: size }, () => new Array(size).fill(false));
  const setFn = (x, y, dark) => { if (x >= 0 && x < size && y >= 0 && y < size) { modules[y][x] = dark; isFunction[y][x] = true; } };
  // Pola timing
  for (let i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
  // Pola finder + separator di tiga sudut
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      setFn(cx + dx, cy + dy, dist !== 2 && dist !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  // Pola alignment
  const centers = QR_ALIGNMENT[version];
  for (const cy of centers) for (const cx of centers) {
    if ((cx === centers[0] && cy === centers[0]) || (cx === centers[0] && cy === centers[centers.length - 1])
      || (cx === centers[centers.length - 1] && cy === centers[0])) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // Cadangan area format info + modul gelap selalu
  for (let i = 0; i <= 5; i++) setFn(8, i, false);
  setFn(8, 7, false); setFn(8, 8, false); setFn(7, 8, false);
  for (let i = 9; i < 15; i++) setFn(14 - i, 8, false);
  for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, false);
  for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, false);
  setFn(8, size - 8, true);
  // Info versi untuk versi >= 7
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ (((rem >>> 11) & 1) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      setFn(Math.floor(i / 3), i % 3 + size - 11, dark);
      setFn(i % 3 + size - 11, Math.floor(i / 3), dark);
    }
  }
  // Tempatkan bit data (zigzag dari kanan bawah, lewati kolom 6)
  const codewords = qrInterleavedCodewords(bytes, version);
  const dataBits = [];
  for (const cw of codewords) for (let i = 7; i >= 0; i--) dataBits.push((cw >>> i) & 1);
  for (let i = 0; i < QR_REMAINDER[version]; i++) dataBits.push(0);
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunction[y][x]) modules[y][x] = bitIndex < dataBits.length ? dataBits[bitIndex++] === 1 : false;
      }
    }
  }
  const maskBit = (mask, x, y) => {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return (x * y) % 2 + (x * y) % 3 === 0;
      case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
      default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
    }
  };
  const drawFormat = (grid, mask) => {
    const data = mask; // bit level EC "M" = 00, jadi data = 00 << 3 | mask
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ (((rem >>> 9) & 1) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;
    const bit = (i) => ((bits >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) grid[i][8] = bit(i);
    grid[7][8] = bit(6); grid[8][8] = bit(7); grid[8][7] = bit(8);
    for (let i = 9; i < 15; i++) grid[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = bit(i);
    for (let i = 8; i < 15; i++) grid[size - 15 + i][8] = bit(i);
    grid[size - 8][8] = true;
  };
  const penalty = (grid) => {
    let score = 0;
    const lines = [...grid, ...grid[0].map((_, x) => grid.map(row => row[x]))];
    for (const line of lines) { // aturan 1: deretan modul sama >= 5
      let runColor = line[0], runLen = 1;
      for (let i = 1; i <= line.length; i++) {
        if (i < line.length && line[i] === runColor) runLen++;
        else { if (runLen >= 5) score += 3 + (runLen - 5); runColor = line[i]; runLen = 1; }
      }
      for (let i = 0; i + 11 <= line.length; i++) { // aturan 3: pola mirip finder
        const s = line.slice(i, i + 11).map(v => v ? '1' : '0').join('');
        if (s === '10111010000' || s === '00001011101') score += 40;
      }
    }
    for (let y = 0; y + 1 < size; y++) for (let x = 0; x + 1 < size; x++) // aturan 2: blok 2x2
      if (grid[y][x] === grid[y][x + 1] && grid[y][x] === grid[y + 1][x] && grid[y][x] === grid[y + 1][x + 1]) score += 3;
    const dark = grid.flat().filter(Boolean).length; // aturan 4: proporsi gelap
    const percent = dark * 100 / (size * size);
    score += Math.floor(Math.abs(percent - 50) / 5) * 10;
    return score;
  };
  let best = null, bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const grid = modules.map(row => row.slice());
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
      if (!isFunction[y][x] && maskBit(mask, x, y)) grid[y][x] = !grid[y][x];
    drawFormat(grid, mask);
    const score = penalty(grid);
    if (score < bestScore) { bestScore = score; best = grid; }
  }
  return { version, size, modules: best };
}
function qrSvg(text) {
  const { size, modules } = qrMatrix(text);
  const quiet = 4, total = size + quiet * 2;
  let pathData = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
    if (modules[y][x]) pathData += `M${x + quiet} ${y + quiet}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" role="img" aria-label="Kode QR pembayaran">`
    + `<rect width="${total}" height="${total}" fill="#ffffff"/>`
    + `<path d="${pathData}" fill="#17253d"/></svg>`;
}

// ---------- QRIS ----------
// QRIS asli hanya bila QRIS_PAYLOAD (payload statis merchant milik pemilik
// toko) diisi lewat environment; payload itu diubah jadi dinamis dengan
// nominal pesanan. Tanpa env itu, QR berisi teks demo berlabel simulasi —
// bukan tagihan aktif dan tidak bisa dipakai membayar sungguhan.
function crc16Ccitt(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
function parseEmvTlv(payload) {
  const tags = [];
  let i = 0;
  while (i < payload.length) {
    if (i + 4 > payload.length) return null;
    const tag = payload.slice(i, i + 2);
    const len = Number(payload.slice(i + 2, i + 4));
    if (!/^\d{2}$/.test(tag) || !Number.isInteger(len) || i + 4 + len > payload.length) return null;
    tags.push({ tag, value: payload.slice(i + 4, i + 4 + len) });
    i += 4 + len;
  }
  return tags.length ? tags : null;
}
function dynamicQrisPayload(staticPayload, amount) {
  const tags = parseEmvTlv(String(staticPayload || '').trim());
  if (!tags || !tags.some(t => t.tag === '00')) return null;
  const out = [];
  let amountInserted = false;
  for (const t of tags) {
    if (t.tag === '63' || t.tag === '54') continue; // CRC & nominal lama dibuang
    if (!amountInserted && t.tag > '54') {
      out.push({ tag: '54', value: String(amount) });
      amountInserted = true;
    }
    out.push(t.tag === '01' ? { tag: '01', value: '12' } : t); // 11 statis -> 12 dinamis
  }
  if (!amountInserted) out.push({ tag: '54', value: String(amount) });
  const body = out.map(t => t.tag + String(t.value.length).padStart(2, '0') + t.value).join('') + '6304';
  return body + crc16Ccitt(body);
}
function qrisInfo(amount, orderCode) {
  const merchant = envClean('QRIS_MERCHANT_NAME') || 'DIARIZ CLOTHING';
  const staticPayload = envClean('QRIS_PAYLOAD');
  const dynamic = staticPayload ? dynamicQrisPayload(staticPayload, amount) : null;
  if (dynamic) return { mode: 'asli', merchant, payload: dynamic };
  return {
    mode: 'simulasi', merchant,
    payload: `${merchant} - SIMULASI QRIS - ${orderCode} - Rp${Number(amount).toLocaleString('id-ID')}`,
  };
}

// ---------- seed ----------
async function seed() {
  if ((await db.get('SELECT COUNT(*) c FROM users')).c > 0) return;
  const insU = ((...args) => db.run('INSERT INTO users(name,email,phone,address,password_hash,role) VALUES(?,?,?,?,?,?)', ...args));
  await insU('Admin DIARIZ', 'admin@diariz.id', '0812-3456-7890', 'Tigaraksa,Tangerang', hash('admin123'), 'admin');
  await insU('Nurina Oktavia Ramadhanti', 'pelanggan@diariz.id', '0812-9087-6543', 'Jl. Talaga Maju Jaya No. 24, Kab.Tangerang, Banten 15710', hash('pelanggan123'), 'pelanggan');
  await insU('Riska Amelia', 'riska.amelia@email.com', '0812-9087-6543', 'Jl. Terusan Buah Batu No. 24, Bandung, Jawa Barat 40287', hash('pelanggan123'), 'pelanggan');
  await insU('Devon Prasetyo', 'devon@contoh.id', '0813-3333-4444', 'Jakarta', hash('pelanggan123'), 'pelanggan');
  await insU('Dina Putri', 'dina@contoh.id', '0813-5555-6666', 'Bandung, Jawa Barat', hash('pelanggan123'), 'pelanggan');
  await insU('Andi Saputra', 'andi@contoh.id', '0813-7777-8888', 'Tangerang', hash('pelanggan123'), 'pelanggan');
  await insU('Bima Santoso', 'bima@contoh.id', '0813-9999-0000', 'Jakarta', hash('pelanggan123'), 'pelanggan');
  await insU('Sari Wulandari', 'sari@contoh.id', '0812-1111-2222', 'Bogor', hash('pelanggan123'), 'pelanggan');

  const products = [
    ['DRZ-CT-NV','DIARIZ Classic Tee — Navy','Kaos Katun 30s','Kaos pria',99000,120000,'',332,'S,M,L,XL,XXL','Navy,Hitam,Maroon,Olive,Krem','foto/classic-navy-model.jpg','Terlaris',4.9,128,560,200,'DIARIZ Classic Tee berbahan Cotton Combed 30s yang lembut, ringan, dan menyerap keringat. Potongan reguler dengan kerah rib menjaga bentuk tetap rapi untuk aktivitas harian.'],
    ['DRZ-GT-WH','DIARIZ Geometric Tee — White','Kaos Grafis','Kaos pria',99000,0,'',170,'S,M,L,XL,XXL','Krem,Putih,Navy','foto/cream-tee-model.jpg','',4.8,128,410,200,'Kaos grafis geometris berbahan Cotton Combed 30s yang lembut, ringan, dan menyerap keringat. Potongan reguler dengan kerah rib menjaga bentuk tetap rapi untuk aktivitas harian.'],
    ['DRZ-SC-30','Sablon Custom Cotton 30s','Sablon Satuan','Sablon kustom',85000,0,'Mulai',360,'S,M,L,XL,XXL','Putih,Navy,Hitam,Maroon,Olive,Krem','foto/sablon-flatlay.jpg','Kustom',4.9,128,890,200,'Sablon kustom satuan hingga grosir di kaos Cotton Combed 30s. Unggah desainmu, tim kami memeriksa kualitas file sebelum produksi.'],
    ['DRZ-OP-WH','White Tee Orange Print','Kaos Grafis','Kaos wanita',99000,115000,'',100,'S,M,L,XL,XXL','Putih,Krem','foto/white-orange-model.jpg','',4.7,128,320,200,'Kaos putih dengan grafis oranye khas DIARIZ berbahan Cotton Combed 30s yang lembut, ringan, dan menyerap keringat. Potongan reguler dengan kerah rib menjaga bentuk tetap rapi untuk aktivitas harian.'],
    ['DRZ-HD-NV','Navy Hoodie Custom','Hoodie Premium','Hoodie',189000,0,'',69,'S,M,L,XL,XXL','Navy,Abu','foto/navy-hoodie-back.jpg','Baru',4.9,128,210,600,'Hoodie premium navy yang bisa dikustom dengan sablon atau bordir. Bahan fleece tebal dan hangat dengan kantong kanguru.'],
    ['DRZ-PK-30','Paket Sablon Komunitas','Sablon Grosir','Sablon kustom',69000,0,'Mulai',240,'S,M,L,XL,XXL','Putih,Navy,Hitam,Khaki,Army','foto/paket-komunitas.jpg','',5.0,128,1200,200,'Paket sablon grosir untuk komunitas, kelas, dan acara. Desain diperiksa tim produksi sebelum dicetak.'],
  ];
  const insP = ((...args) => db.run(`INSERT INTO products(sku,name,category,display_category,filter_category,price,compare_price,price_label,stock,sizes,colors,image,badge,rating,review_count,sold,weight,description) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, ...args));
  for (const p of products) await insP(p[0],p[1],p[2],p[2],p[3],p[4],p[5],p[6],p[7],p[8],p[9],p[10],p[11],p[12],p[13],p[14],p[15],p[16]);

  const insV = ((...args) => db.run('INSERT INTO product_variants(product_id,sku,color,size,stock) VALUES(?,?,?,?,?)', ...args));
  // Stok nyata per warna x ukuran. Foto tiap warna dipetakan di frontend
  // (PRODUCT_COLOR_IMAGES) dan warna terpilih ikut ke keranjang/pesanan.
  const variantSeed = [
    [1,'DRZ-CT',{Navy:[4,26,24,18,15],Hitam:[10,18,20,14,9],Maroon:[8,15,17,12,7],Olive:[7,13,15,11,6],Krem:[9,16,18,12,8]}],
    [2,'DRZ-GT',{Krem:[12,18,22,15,10],Putih:[8,3,16,11,7],Navy:[6,12,14,10,6]}],
    [3,'DRZ-SC',{Putih:[12,12,12,12,12],Navy:[12,12,12,12,12],Hitam:[12,12,12,12,12],Maroon:[12,12,12,12,12],Olive:[12,12,12,12,12],Krem:[12,12,12,12,12]}],
    [4,'DRZ-OP',{Putih:[0,10,18,14,8],Krem:[6,12,15,10,7]}],
    [5,'DRZ-HD',{Navy:[5,8,12,2,6],Abu:[4,9,11,7,5]}],
    [6,'DRZ-PK',{Putih:[0,0,48,0,0],Navy:[0,0,48,0,0],Hitam:[0,0,48,0,0],Khaki:[0,0,48,0,0],Army:[0,0,48,0,0]}],
  ];
  const COLOR_CODE = {Navy:'NV',Putih:'WH',Hitam:'BK',Maroon:'MR',Olive:'OL',Krem:'CR',Abu:'GY',Khaki:'KH',Army:'AR'};
  const SIZE_LIST = ['S','M','L','XL','XXL'];
  for (const [pid,prefix,byColor] of variantSeed) for (const [color,stocks] of Object.entries(byColor))
    for (let i = 0; i < stocks.length; i++) { if (pid !== 6 || SIZE_LIST[i] === 'L')
      await insV(pid,`${prefix}-${COLOR_CODE[color]}-${SIZE_LIST[i]}`,color,SIZE_LIST[i],stocks[i]); }
  await db.run('INSERT INTO stock_history(variant_sku,note,created_at) VALUES(?,?,?)', 'DRZ-CT-NV-L','Classic Tee L +12 pcs · Barang masuk · Admin DIARIZ','2026-10-20 08:45:00');

  const insR = ((...args) => db.run('INSERT INTO product_reviews(product_id,user_id,name,rating,title,comment,variant,helpful,created_at) VALUES(?,?,?,?,?,?,?,?,?)', ...args));
  await insR(1,3,'Riska Amelia',5,'Nyaman untuk sehari-hari','Bahannya adem dan lembut. Ukuran L pas sesuai panduan, warna navy juga sama dengan foto. Jahitan rapi!','Navy / L',12,'2026-10-20 09:00:00');
  await insR(1,4,'Devon Prasetyo',5,'','Sablon rapi, pengiriman cepat. Sudah dicuci beberapa kali dan warnanya tetap bagus.','Navy / L',4,'2026-10-18 09:00:00');
  await insR(1,6,'Andi Saputra',5,'','Kaos nyaman untuk dipakai harian. Potongan reguler dan tidak terlalu tipis.','Navy / L',4,'2026-10-16 09:00:00');
  await insR(3,3,'Riska Amelia',5,'','Hasil sablon kustom tajam, warna sesuai file.','Putih / L',6,'2026-10-19 09:00:00');
  await insR(5,4,'Devon Prasetyo',5,'','Hoodie tebal dan hangat, bordirnya rapi.','Navy / L',3,'2026-10-17 09:00:00');

  const insF = ((...args) => db.run('INSERT INTO faqs(question,answer,category) VALUES(?,?,?)', ...args));
  const faqsSeed = [['Bagaimana cara memilih ukuran yang tepat?','Gunakan panduan ukuran di halaman produk. Ukur lebar dan panjang kaos favoritmu, lalu cocokkan dengan tabel. Jika ragu, tim kami siap membantu lewat WhatsApp.','Produk'],
   ['Bagaimana cara melacak pesanan saya?','Masuk ke akunmu lalu buka halaman Pesanan. Di sana kamu bisa melihat progres produksi, status pembayaran, dan pengiriman setiap pesanan.','Pesanan'],
   ['Metode pembayaran apa saja yang tersedia?','Kami menerima QRIS, transfer bank, dan dompet digital. Detail pembayaran tampil setelah kamu menyelesaikan checkout.','Pembayaran'],
   ['Berapa lama proses pengiriman?','Produk siap pakai dikemas dalam 1 hari kerja setelah pembayaran. Pengiriman reguler umumnya 2–3 hari kerja, bergantung alamat tujuan.','Pengiriman'],
   ['Format file apa yang diterima untuk sablon?','PNG, JPG, PDF, atau AI dengan resolusi minimal 300 DPI dan ukuran maksimal 20 MB. Tim kami memeriksa kualitas file sebelum produksi.','Sablon Custom'],
   ['Apakah produk dapat ditukar?','Produk siap pakai dapat ditukar ukurannya maksimal 7 hari setelah diterima, selama label masih terpasang dan belum dicuci. Produk sablon kustom tidak dapat ditukar kecuali ada cacat produksi.','Penukaran']]
  for (const f of faqsSeed) await insF(...f);

  const insS = ((...args) => db.run('INSERT INTO store_settings(key,value) VALUES(?,?)', ...args));
  const settingsSeed = [['store_name','DIARIZ CLOTHING'],['email','info@diarizclothing.com'],['phone','+62 812-3456-7890'],
   ['address','Tangerang, Banten'],['instagram','@DIARIZ_CLOTHING'],
   ['promo','PROMO AKHIR TAHUN: DISKON HINGGA 40% UNTUK SABLON KUSTOM GROSIR'],['shipping','20000'],
   ['payment_method','BCA Virtual Account'],['courier','JNE REG · 2–3 hari kerja']];
  for (const s of settingsSeed) await insS(...s);

  const insO = ((...args) => db.run(`INSERT INTO orders(code,user_id,customer_name,phone,email,address,courier,subtotal,shipping,discount,total,status,payment_method,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now','localtime',?))`, ...args));
  const insI = ((...args) => db.run('INSERT INTO order_items(order_id,product_id,product_name,size,color,price,qty) VALUES(?,?,?,?,?,?,?)', ...args));
  const insPay = ((...args) => db.run('INSERT INTO payments(order_id,method,amount,status,reference) VALUES(?,?,?,?,?)', ...args));
  async function order(codeO,uid,name,phone,email,addr,sub,ship,disc,status,daysAgo,items,payStatus){
    const r=await insO(codeO,uid,name,phone,email,addr,'JNE REG',sub,ship,disc,sub+ship-disc,status,'BCA Virtual Account',`-${daysAgo} days`);
    for (const i of items) await insI(r.lastInsertRowid,i[0],i[1],i[2],i[3],i[4],i[5]);
    if(payStatus) await insPay(r.lastInsertRowid,'BCA Virtual Account',sub+ship-disc,payStatus,'PAY-'+codeO.replace('DRZ-',''));
  }
  await order('DRZ-260915-0774',2,'Nurina Oktavia Ramadhanti','0812-9087-6543','pelanggan@diariz.id','Jl. Talaga Maju Jaya No. 24, Kab.Tangerang, Banten 15710',198000,20000,0,'selesai',39,[[2,'DIARIZ Geometric Tee — White','M','Putih',99000,2]],'berhasil');
  await order('DRZ-260927-0988',2,'Nurina Oktavia Ramadhanti','0812-9087-6543','pelanggan@diariz.id','Jl. Talaga Maju Jaya No. 24, Kab.Tangerang, Banten 15710',378000,20000,0,'dikirim',27,[[5,'Navy Hoodie Custom','XL','Navy',189000,2]],'berhasil');
  await order('DRZ-261002-1120',2,'Nurina Oktavia Ramadhanti','0812-9087-6543','pelanggan@diariz.id','Jl. Talaga Maju Jaya No. 24, Kab.Tangerang, Banten 15710',996000,0,0,'diproses',22,[[3,'Sablon Custom Cotton 30s','L','Putih',83000,12]],'berhasil');
  await order('DRZ-261004-1182',2,'Nurina Oktavia Ramadhanti','0812-9087-6543','pelanggan@diariz.id','Jl. Talaga Maju Jaya No. 24, Kab.Tangerang, Banten 15710',297000,20000,25000,'menunggu_bayar',20,[[1,'DIARIZ Classic Tee — Navy','L','Navy',99000,3]],null);
  await order('DRZ-261018-1243',8,'Sari Wulandari','0812-1111-2222','sari@contoh.id','Bogor',99000,20000,0,'dibatalkan',6,[[1,'DIARIZ Classic Tee — Navy','M','Navy',99000,1]],'kedaluwarsa');
  await order('DRZ-261019-1244',7,'Bima Santoso','0813-9999-0000','bima@contoh.id','Jakarta',378000,20000,0,'selesai',5,[[5,'Navy Hoodie Custom','L','Navy',189000,2]],'berhasil');
  await order('DRZ-261019-1245',6,'Andi Saputra','0813-7777-8888','andi@contoh.id','Tangerang',109000,20000,0,'dikirim',5,[[4,'White Tee Orange Print','L','Putih',109000,1]],'berhasil');
  await order('DRZ-261020-1246',5,'Dina Putri','0813-5555-6666','dina@contoh.id','Bandung, Jawa Barat',189000,20000,0,'dikirim',4,[[5,'Navy Hoodie Custom','L','Navy',189000,1]],'berhasil');
  await order('DRZ-261020-1247',4,'Devon Prasetyo','0813-3333-4444','devon@contoh.id','Jakarta',198000,20000,0,'menunggu_bayar',4,[[1,'DIARIZ Classic Tee — Navy','M','Navy',99000,2]],null);
  await order('DRZ-261020-1248',3,'Riska Amelia','0812-9087-6543','riska.amelia@email.com','Jl. Terusan Buah Batu No. 24, Bandung, Jawa Barat 40287',99000,20000,0,'diproses',4,[[1,'DIARIZ Classic Tee — Navy','L','Navy',99000,1]],'berhasil');

  const insC = ((...args) => db.run(`INSERT INTO custom_print_requests(code,user_id,garment,print_type,color,size,qty,position,print_size,design_text,design_file,project_name,notes,unit_price,total,status,progress,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now','localtime',?))`, ...args));
  await insC('SBL-261016-027',5,'Kaos Cotton Combed 30s','DTF Premium','Putih','L',24,'Depan — Tengah','Sedang','DIARIZ KOMUNITAS','desain-komunitas.pdf','Komunitas Kreatif Bandung','Posisi cetak 8 cm dari kerah.',83000,1992000,'selesai',100,'-8 days');
  await insC('SBL-261017-028',6,'Kaos Cotton Combed 30s','DTF Premium','Navy','XL',12,'Depan — Tengah','Sedang','DIARIZ KOMUNITAS','desain-komunitas.pdf','','',83000,996000,'kontrol_kualitas',85,'-7 days');
  await insC('SBL-261018-029',4,'Kaos Cotton Combed 30s','DTF Premium','Putih','L',36,'Depan — Tengah','Sedang','DIARIZ KOMUNITAS','desain-komunitas.pdf','','',83000,2988000,'produksi',60,'-6 days');
  await insC('SBL-261019-030',8,'Kaos Cotton Combed 30s','DTF Premium','Putih','M',12,'Depan — Tengah','Sedang','DIARIZ KOMUNITAS','desain-komunitas.pdf','','',83000,996000,'persetujuan',25,'-5 days');
  await insC('SBL-261019-031',7,'Kaos Cotton Combed 30s','DTF Premium','Navy','L',24,'Depan — Tengah','Sedang','DIARIZ KOMUNITAS','desain-komunitas.pdf','','',83000,1992000,'menunggu_tinjauan',10,'-5 days');
  await insC('SBL-261020-032',2,'Kaos Cotton Combed 30s','DTF Premium','Putih','L',12,'Depan — Tengah','Sedang','DIARIZ KOMUNITAS','desain-komunitas.pdf','Komunitas Kreatif Bandung','Posisi cetak 8 cm dari kerah. Mohon konfirmasi warna sebelum produksi.',83000,996000,'produksi',60,'-4 days');

  const insFav = ((...args) => db.run('INSERT OR IGNORE INTO favorites(user_id,product_id) VALUES(?,?)', ...args));
  for (const pid of [1,4,5]) await insFav(2,pid);
}

// Migrasi ringan untuk database lama: pasang foto asli + varian warna baru
// tanpa menimpa editan admin (hanya mengganti nilai lama bawaan desain).
async function migratePhotosAndVariants() {
  const catalog = [
    ['DRZ-CT-NV','foto/classic-navy.jpg','foto/classic-navy-model.jpg','Navy,Putih,Hitam','Navy,Hitam,Maroon,Olive,Krem','DRZ-CT',{Navy:[4,26,24,18,15],Hitam:[10,18,20,14,9],Maroon:[8,15,17,12,7],Olive:[7,13,15,11,6],Krem:[9,16,18,12,8]}],
    ['DRZ-GT-WH','foto/geometric-white.jpg','foto/cream-tee-model.jpg','Putih,Navy,Hitam','Krem,Putih,Navy','DRZ-GT',{Krem:[12,18,22,15,10],Putih:[8,3,16,11,7],Navy:[6,12,14,10,6]}],
    ['DRZ-SC-30','foto/sablon-cotton.jpg','foto/sablon-flatlay.jpg','Putih,Navy,Hitam,Khaki,Army','Putih,Navy,Hitam,Maroon,Olive,Krem','DRZ-SC',{Putih:[12,12,12,12,12],Navy:[12,12,12,12,12],Hitam:[12,12,12,12,12],Maroon:[12,12,12,12,12],Olive:[12,12,12,12,12],Krem:[12,12,12,12,12]}],
    ['DRZ-OP-WH','foto/white-orange.jpg','foto/white-orange-model.jpg','Putih,Navy,Hitam','Putih,Krem','DRZ-OP',{Putih:[0,10,18,14,8],Krem:[6,12,15,10,7]}],
    ['DRZ-HD-NV','foto/navy-hoodie.jpg','foto/navy-hoodie-back.jpg','Navy,Hitam,Putih','Navy,Abu','DRZ-HD',{Navy:[5,8,12,2,6],Abu:[4,9,11,7,5]}],
  ];
  const COLOR_CODE = {Navy:'NV',Putih:'WH',Hitam:'BK',Maroon:'MR',Olive:'OL',Krem:'CR',Abu:'GY'};
  const SIZE_LIST = ['S','M','L','XL','XXL'];
  // Semua perubahan migrasi dikumpulkan lalu dikirim SEKALI lewat db.batch.
  // Dulu tiap varian/FAQ adalah request HTTP Turso tersendiri (~120 request
  // per cold start Vercel, terukur 19-31 detik); sekarang tinggal beberapa.
  const statements = [];
  const products = await db.all(
    `SELECT id,sku,image,colors FROM products WHERE sku IN (${catalog.map(() => '?').join(',')})`,
    ...catalog.map(c => c[0]));
  const bySku = Object.fromEntries(products.map(prod => [prod.sku, prod]));
  for (const [sku,oldImage,newImage,oldColors,newColors,prefix,byColor] of catalog) {
    const prod = bySku[sku];
    if (!prod) continue;
    if (prod.image === oldImage)
      statements.push({ sql: 'UPDATE products SET image=? WHERE id=?', args: [newImage, prod.id] });
    if (prod.colors === oldColors)
      statements.push({ sql: 'UPDATE products SET colors=? WHERE id=?', args: [newColors, prod.id] });
    for (const [color,stocks] of Object.entries(byColor)) for (let i = 0; i < stocks.length; i++)
      statements.push({
        sql: 'INSERT OR IGNORE INTO product_variants(product_id,sku,color,size,stock) VALUES(?,?,?,?,?)',
        args: [prod.id, `${prefix}-${COLOR_CODE[color]}-${SIZE_LIST[i]}`, color, SIZE_LIST[i], stocks[i]],
      });
  }
  // Samakan FAQ lama dengan pertanyaan pada desain halaman Kontak.
  const faqUpdates = [
    ['Bagaimana cara memilih ukuran yang tepat?','Produk','Gunakan panduan ukuran di halaman produk. Ukur lebar dan panjang kaos favoritmu, lalu cocokkan dengan tabel. Jika ragu, tim kami siap membantu lewat WhatsApp.'],
    ['Berapa lama proses pengiriman?','Pengiriman',null],
    ['Apakah bisa sablon satuan?','Sablon Custom',null],
    ['Format file apa yang diterima untuk sablon?','Sablon Custom',null],
    ['Apakah produk dapat ditukar?','Penukaran',null],
  ];
  for (const [q,cat,ans] of faqUpdates) {
    if (ans) statements.push({ sql: 'UPDATE faqs SET category=?,answer=? WHERE question=?', args: [cat,ans,q] });
    else statements.push({ sql: 'UPDATE faqs SET category=? WHERE question=?', args: [cat,q] });
  }
  statements.push({ sql: "UPDATE faqs SET question='Bagaimana cara melacak pesanan saya?',category='Pesanan' WHERE question='Bagaimana cara mengecek status pesanan?'" });
  statements.push({
    sql: `INSERT INTO faqs(question,answer,category)
          SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question=?)`,
    args: ['Metode pembayaran apa saja yang tersedia?',
      'Kami menerima QRIS, transfer bank, dan dompet digital. Detail pembayaran tampil setelah kamu menyelesaikan checkout.',
      'Pembayaran', 'Metode pembayaran apa saja yang tersedia?'],
  });
  statements.push({ sql: "UPDATE store_settings SET value='Tangerang, Banten' WHERE key='address' AND value='Tigaraksa,Tangerang'" });
  statements.push({ sql: "UPDATE products SET image = REPLACE(image, 'images/', 'foto/') WHERE image LIKE 'images/%'" });
  await db.batch(statements);
}


// Inisialisasi sekali: skema, migrasi kolom, seed (hanya bila users
// kosong), lalu migrasi foto/varian. Handler menunggu promise ini.
const initPromise = (async () => {
  await db.exec(fs.readFileSync(path.join(ROOT, 'database', 'schema.sql'), 'utf8'));
  await ensureColumns([
    ['products','review_count','INTEGER DEFAULT 0'],
    ['products','weight','INTEGER DEFAULT 0'],
    ['products','display_category',"TEXT DEFAULT ''"],
    ['products','filter_category',"TEXT DEFAULT ''"],
    ['product_reviews','title',"TEXT DEFAULT ''"],
    ['product_reviews','variant',"TEXT DEFAULT ''"],
    ['product_reviews','helpful','INTEGER DEFAULT 0'],
    ['product_reviews','reply',"TEXT DEFAULT ''"],
    ['orders','email',"TEXT DEFAULT ''"],
    ['orders','postal_code',"TEXT DEFAULT ''"],
    ['orders','note',"TEXT DEFAULT ''"],
    ['orders','payment_method',"TEXT DEFAULT 'BCA Virtual Account'"],
    ['custom_print_requests','design_file',"TEXT DEFAULT ''"],
    ['custom_print_requests','project_name',"TEXT DEFAULT ''"],
    ['users','google_id',"TEXT DEFAULT ''"],
    ['order_items','image',"TEXT DEFAULT ''"],
  ]);
  try {
    await db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id <> ''");
  } catch { /* indeks bantu saja; login Google tetap jalan tanpanya */ }
  await seed();
  await migratePhotosAndVariants();
})();
let initError = null;
initPromise.catch(e => { initError = e; console.error('Inisialisasi database gagal:', e); });

// Estimasi sablon persis desain: pakaian + sablon per pcs, tanpa diskon grosir
// (12 pcs Cotton 30s + DTF sedang = 12 x (58.000 + 25.000) = Rp996.000)
const GARMENT = { 'Kaos Cotton Combed 30s': 58000, 'Kaos Cotton Combed 24s': 65000, 'Hoodie Premium': 149000, 'Crewneck': 119000 };
const PRINT = { 'Kecil': 15000, 'Sedang': 25000, 'Besar': 35000, 'A3+': 45000 };
const PRINT_AREA = { 'Kecil': '10 × 10 cm', 'Sedang': '20 × 25 cm', 'Besar': '30 × 40 cm', 'A3+': '32 × 48 cm' };
function estimate(garment, printSize, qty) {
  const garmentPrice = GARMENT[garment] ?? 58000;
  const printPrice = PRINT[printSize] ?? 25000;
  const unit = garmentPrice + printPrice;
  return { garment_price: garmentPrice, print_price: printPrice, print_area: PRINT_AREA[printSize] || '20 × 25 cm',
    discount_percent: 0, unit_price: unit, total: unit * qty,
    garment_subtotal: garmentPrice * qty, print_subtotal: printPrice * qty };
}
const CUSTOM_PROGRESS = { menunggu_tinjauan: 10, persetujuan: 25, menunggu_pembayaran: 40, produksi: 60, kontrol_kualitas: 85, selesai: 100, ditolak: 0 };
const PROMO_DISCOUNT = 25000;

// ---------- API ----------
async function api(req, res, url) {
  const p = url.pathname, m = req.method, q = url.searchParams;
  const user = await authUser(req);
  const needLogin = () => { if (!user) { json(res, 401, { error: 'Silakan masuk terlebih dahulu.' }); return true; } return false; };
  const needAdmin = () => { if (!user || user.role !== 'admin') { json(res, 403, { error: 'Khusus admin.' }); return true; } return false; };

  if (p === '/api/settings') return json(res, 200, Object.fromEntries((await db.all('SELECT key,value FROM store_settings')).map(r => [r.key, r.value])));
  if (p === '/api/faqs' && m === 'GET') return json(res, 200, await db.all('SELECT * FROM faqs ORDER BY id'));
  if (p === '/api/contact' && m === 'POST') {
    const b = await body(req);
    if (!b.name || !b.email || !b.whatsapp || !b.category || !b.subject || !b.message)
      return json(res, 400, { error: 'Lengkapi isian wajib dan setujui kebijakan privasi.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) return json(res, 400, { error: 'Masukkan alamat email yang valid.' });
    if (!/^(\+62|62|0)8\d{7,12}$/.test(String(b.whatsapp).replace(/[\s-]/g, '')))
      return json(res, 400, { error: 'Masukkan nomor WhatsApp yang valid, contoh 0812 3456 7890.' });
    if (b.attachment_name && !/\.(png|jpe?g|pdf)$/i.test(b.attachment_name))
      return json(res, 400, { error: 'Lampiran harus berupa JPG, PNG, atau PDF.' });
    if (Number(b.attachment_size) > 20 * 1024 * 1024)
      return json(res, 400, { error: 'Ukuran lampiran maksimal 20 MB.' });
    const r = await db.run('INSERT INTO contact_messages(name,email,whatsapp,category,order_code,subject,message,attachment_name) VALUES(?,?,?,?,?,?,?,?)', b.name, b.email, b.whatsapp, b.category, b.order_code || '', b.subject, b.message, b.attachment_name || '');
    return json(res, 201, { id: r.lastInsertRowid, message: 'Pesan terkirim. Tim DIARIZ akan membalas melalui email atau WhatsApp.' });
  }

  if (p === '/api/auth/providers' && m === 'GET')
    return json(res, 200, { google: googleConfigured(), facebook: false });
  if (p === '/api/auth/google' && m === 'GET') {
    if (!googleConfigured()) return googleNotConfiguredPage(res);
    const params = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID, redirect_uri: googleRedirectUri(req),
      response_type: 'code', scope: 'openid email profile',
      access_type: 'online', prompt: 'select_account', state: makeGoogleState(),
    });
    return redirect(res, 'https://accounts.google.com/o/oauth2/v2/auth?' + params);
  }
  if (p === '/api/auth/google/callback' && m === 'GET') return googleCallback(req, res, q);
  if ((p === '/api/qris' || p === '/api/qris.svg') && m === 'GET') {
    const amount = Math.floor(Number(q.get('amount') || 0));
    const orderCode = String(q.get('code') || 'DIARIZ').replace(/[^A-Za-z0-9-]/g, '').slice(0, 32) || 'DIARIZ';
    if (!amount || amount < 1 || amount > 999999999)
      return json(res, 400, { error: 'Nominal QRIS tidak valid.' });
    const info = qrisInfo(amount, orderCode);
    if (p === '/api/qris.svg') {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(qrSvg(info.payload));
    }
    return json(res, 200, {
      mode: info.mode, merchant: info.merchant, amount, code: orderCode,
      svg_url: `/api/qris.svg?amount=${amount}&code=${encodeURIComponent(orderCode)}`,
    });
  }

  if (p === '/api/auth/register' && m === 'POST') {
    const b = await body(req);
    if (!b.name || !b.email || !b.password) return json(res, 400, { error: 'Nama, email, dan kata sandi wajib diisi.' });
    if (await db.get('SELECT id FROM users WHERE email=?', b.email)) return json(res, 409, { error: 'Email sudah terdaftar.' });
    const r = await db.run('INSERT INTO users(name,email,phone,address,password_hash,role) VALUES(?,?,?,?,?,?)', b.name, b.email, b.phone || '', b.address || '', hash(b.password), 'pelanggan');
    const newUser = await db.get('SELECT * FROM users WHERE id=?', r.lastInsertRowid);
    return json(res, 201, { token: makeToken(newUser), user: pubUser(newUser) });
  }
  if (p === '/api/auth/login' && m === 'POST') {
    const b = await body(req);
    const u = await db.get('SELECT * FROM users WHERE email=? OR name=?', b.email || '', b.email || '');
    if (!u || !verify(b.password || '', u.password_hash)) return json(res, 401, { error: 'Email atau kata sandi salah.' });
    return json(res, 200, { token: makeToken(u), user: pubUser(u) });
  }
  if (p === '/api/auth/forgot' && m === 'POST') {
    const b = await body(req);
    const u = await db.get('SELECT * FROM users WHERE email=? OR name=?', b.email || '', b.email || '');
    if (!u) return json(res, 404, { error: 'Email tidak terdaftar.' });
    if (b.new_password) {
      await db.run('UPDATE users SET password_hash=? WHERE id=?', hash(b.new_password), u.id);
      return json(res, 200, { message: 'Kata sandi berhasil diatur ulang. Silakan masuk.' });
    }
    return json(res, 200, { message: 'Tautan atur ulang (simulasi): isi kata sandi baru untuk melanjutkan.' });
  }
  if (p === '/api/auth/me') { if (needLogin()) return; return json(res, 200, pubUser(user)); }
  if (p === '/api/profile' && m === 'PUT') {
    if (needLogin()) return; const b = await body(req);
    const updated = { ...user, name: b.name || user.name, phone: b.phone ?? user.phone, address: b.address ?? user.address };
    const exists = await db.get('SELECT id FROM users WHERE id=? AND email=?', user.id, user.email);
    if (exists) await db.run('UPDATE users SET name=?,phone=?,address=? WHERE id=?', updated.name, updated.phone, updated.address, user.id);
    return json(res, 200, pubUser(exists ? await db.get('SELECT * FROM users WHERE id=?', user.id) : updated));
  }

  if (p === '/api/profile/password' && m === 'PUT') {
    if (needLogin()) return; const b = await body(req);
    if (!verify(b.current_password || '', user.password_hash)) return json(res, 401, { error: 'Kata sandi saat ini salah.' });
    if (String(b.new_password || '').length < 6) return json(res, 400, { error: 'Kata sandi baru minimal 6 karakter.' });
    await db.run('UPDATE users SET password_hash=? WHERE id=?', hash(b.new_password), user.id);
    return json(res, 200, { message: 'Kata sandi berhasil diubah.' });
  }

  if (p === '/api/products' && m === 'GET') {
    let rows = await db.all("SELECT * FROM products WHERE status='aktif' ORDER BY id");
    const search = (q.get('q') || '').toLowerCase(), cat = q.get('category'), size = q.get('size'), color = q.get('color');
    const minPrice = Number(q.get('min_price') || 0), maxPrice = Number(q.get('max_price') || 0), sort = q.get('sort') || 'populer';
    if (search) { const words = search.split(/\s+/).filter(Boolean);
      rows = rows.filter(r => { const hay = `${r.name} ${r.category} ${r.filter_category} ${r.colors}`.toLowerCase();
        return words.every(w => hay.includes(w)) || hay.includes(search); }); }
    if (cat && cat !== 'Semua') rows = rows.filter(r => r.filter_category === cat || r.category === cat || r.display_category === cat);
    if (size) rows = rows.filter(r => r.sizes.split(',').map(x => x.trim()).includes(size));
    if (color) rows = rows.filter(r => r.colors.split(',').map(x => x.trim()).includes(color));
    if (minPrice) rows = rows.filter(r => r.price >= minPrice);
    if (maxPrice) rows = rows.filter(r => r.price <= maxPrice);
    if (q.get('in_stock') === '1') rows = rows.filter(r => r.stock > 0);
    if (sort === 'termurah') rows.sort((a, b) => a.price - b.price);
    else if (sort === 'termahal') rows.sort((a, b) => b.price - a.price);
    else if (sort === 'rating') rows.sort((a, b) => b.rating - a.rating);
    else if (sort === 'relevan') { /* urutan katalog desain */ }
    else if (q.get('keep_order') !== '1') rows.sort((a, b) => b.sold - a.sold);
    return json(res, 200, rows);
  }
  const prodMatch = p.match(/^\/api\/products\/(\d+)$/);
  if (prodMatch && m === 'GET') {
    const prod = await db.get('SELECT * FROM products WHERE id=?', prodMatch[1]);
    if (!prod) return json(res, 404, { error: 'Produk tidak ditemukan.' });
    prod.reviews = await db.all("SELECT * FROM product_reviews WHERE product_id=? AND status='tampil' ORDER BY id DESC", prod.id);
    prod.related = await db.all("SELECT * FROM products WHERE status='aktif' AND id<>? ORDER BY id LIMIT 3", prod.id);
    prod.variants = await db.all('SELECT * FROM product_variants WHERE product_id=? ORDER BY id', prod.id);
    return json(res, 200, prod);
  }
  if (prodMatch && m === 'POST' && url.pathname.endsWith('/reviews')) return; // ditangani di bawah
  const revMatch = p.match(/^\/api\/products\/(\d+)\/reviews$/);
  if (revMatch && m === 'POST') {
    if (needLogin()) return; const b = await body(req);
    if (!b.title || !b.comment) return json(res, 400, { error: 'Judul dan isi ulasan wajib diisi.' });
    await db.run('INSERT INTO product_reviews(product_id,user_id,name,rating,title,comment,variant) VALUES(?,?,?,?,?,?,?)', revMatch[1], user.id, user.name, Math.min(5, Math.max(1, Number(b.rating) || 5)), b.title, b.comment, b.variant || '');
    await db.run('UPDATE products SET review_count=review_count+1 WHERE id=?', revMatch[1]);
    return json(res, 201, { message: 'Ulasan terkirim. Terima kasih sudah berbagi pengalaman.' });
  }

  const helpfulMatch = p.match(/^\/api\/reviews\/(\d+)\/helpful$/);
  if (helpfulMatch && m === 'POST') {
    await db.run('UPDATE product_reviews SET helpful=helpful+1 WHERE id=?', helpfulMatch[1]);
    const r = await db.get('SELECT helpful FROM product_reviews WHERE id=?', helpfulMatch[1]);
    return json(res, 200, { helpful: r ? r.helpful : 0 });
  }

  if (p === '/api/favorites' && m === 'GET') {
    if (needLogin()) return;
    return json(res, 200, await db.all('SELECT p.* FROM favorites f JOIN products p ON p.id=f.product_id WHERE f.user_id=?', user.id));
  }
  if (p === '/api/favorites' && m === 'POST') {
    if (needLogin()) return; const b = await body(req);
    const exist = await db.get('SELECT 1 FROM favorites WHERE user_id=? AND product_id=?', user.id, b.product_id);
    if (exist) { await db.run('DELETE FROM favorites WHERE user_id=? AND product_id=?', user.id, b.product_id); return json(res, 200, { favorite: false }); }
    await db.run('INSERT INTO favorites(user_id,product_id) VALUES(?,?)', user.id, b.product_id);
    return json(res, 201, { favorite: true });
  }

  if (p === '/api/cart' && m === 'GET') {
    if (needLogin()) return;
    return json(res, 200, await db.all('SELECT c.*,p.name,p.price,p.image FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=?', user.id));
  }
  if (p === '/api/cart' && m === 'POST') {
    if (needLogin()) return; const b = await body(req);
    const prod = await db.get('SELECT * FROM products WHERE id=?', b.product_id); if (!prod) return json(res,404,{error:'Produk tidak ditemukan.'}); const cSize=b.size||'L', cColor=b.color||(prod.colors.split(',')[0]||'Navy').trim(); if (!prod.sizes.split(',').map(x=>x.trim()).includes(cSize)) return json(res,400,{error:'Ukuran tidak tersedia untuk produk ini.'}); if (!prod.colors.split(',').map(x=>x.trim()).includes(cColor)) return json(res,400,{error:'Warna tidak tersedia untuk produk ini.'}); const exist = await db.get('SELECT * FROM cart_items WHERE user_id=? AND product_id=? AND size=? AND color=?', user.id, b.product_id, cSize, cColor);
    if (exist) await db.run('UPDATE cart_items SET qty=qty+? WHERE id=?', Number(b.qty) || 1, exist.id);
    else await db.run('INSERT INTO cart_items(user_id,product_id,size,color,qty) VALUES(?,?,?,?,?)', user.id, b.product_id, cSize, cColor, Number(b.qty) || 1);
    return json(res, 201, { message: 'Ditambahkan ke keranjang.' });
  }
  const cartMatch = p.match(/^\/api\/cart\/(\d+)$/);
  if (cartMatch && m === 'PUT') { if (needLogin()) return; const b = await body(req);
    const cur = await db.get('SELECT * FROM cart_items WHERE id=? AND user_id=?', cartMatch[1], user.id);
    if (!cur) return json(res, 404, { error: 'Item keranjang tidak ditemukan.' });
    await db.run('UPDATE cart_items SET qty=?,size=?,color=? WHERE id=?', Math.max(1, Number(b.qty ?? cur.qty) || 1), b.size || cur.size, b.color || cur.color, cartMatch[1]);
    return json(res, 200, { ok: true }); }
  if (cartMatch && m === 'DELETE') { if (needLogin()) return; await db.run('DELETE FROM cart_items WHERE id=? AND user_id=?', cartMatch[1], user.id); return json(res, 200, { ok: true }); }

  if (p === '/api/orders' && m === 'POST') {
    if (needLogin()) return; const b = await body(req);
    let items = await db.all('SELECT c.*,p.name,p.price,p.image FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=?', user.id);
    if (!items.length && Array.isArray(b.items)) {
      // Keranjang utama disimpan browser agar stabil di serverless. Harga dan
      // nama tetap diambil dari katalog server, bukan dipercaya dari client.
      items = [];
      for (const raw of b.items) {
        const prod = await db.get('SELECT * FROM products WHERE id=?', Number(raw.product_id));
        if (!prod) continue;
        const size = String(raw.size || 'L');
        const color = String(raw.color || (prod.colors.split(',')[0] || 'Navy').trim());
        if (!prod.sizes.split(',').map(x => x.trim()).includes(size)) continue;
        if (!prod.colors.split(',').map(x => x.trim()).includes(color)) continue;
        items.push({ product_id: prod.id, name: prod.name, price: prod.price, image: prod.image, size, color, qty: Math.max(1, Math.min(999, Number(raw.qty) || 1)) });
      }
    }
    if (!items.length) return json(res, 400, { error: 'Keranjang kosong.' });
    const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    const shipping = Number((await db.get("SELECT value FROM store_settings WHERE key='shipping'"))?.value || 20000);
    if (!b.name || !b.phone || !b.email || !b.address) return json(res, 400, { error: 'Lengkapi nama, nomor HP, email, dan alamat pengiriman.' });
    if (!/^\d{5}$/.test(String(b.postal_code || ''))) return json(res, 400, { error: 'Kode pos wajib diisi, 5 digit angka.' });
    const discount = (b.promo || '').toUpperCase() === 'DIARIZ40' ? Math.min(PROMO_DISCOUNT, subtotal) : 0;
    const total = subtotal + shipping - discount;
    const r = await db.run('INSERT INTO orders(code,user_id,customer_name,phone,email,address,postal_code,note,courier,subtotal,shipping,discount,total,status,payment_method) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', code('DRZ'), user.id, b.name, b.phone, b.email, b.address, b.postal_code, b.note || '', b.courier || 'JNE REG', subtotal, shipping, discount, total, 'menunggu_bayar', b.payment_method || 'BCA Virtual Account');
    const insI = ((...args) => db.run('INSERT INTO order_items(order_id,product_id,product_name,size,color,price,qty,image) VALUES(?,?,?,?,?,?,?,?)', ...args));
    for (const i of items) { await insI(r.lastInsertRowid, i.product_id, i.name, i.size, i.color, i.price, i.qty, i.image || ''); await db.run('UPDATE products SET stock=MAX(0,stock-?),sold=sold+? WHERE id=?', i.qty, i.qty, i.product_id); await db.run('UPDATE product_variants SET stock=MAX(0,stock-?) WHERE product_id=? AND size=? AND color=?', i.qty, i.product_id, i.size, i.color); }
    await db.run('DELETE FROM cart_items WHERE user_id=?', user.id);
    const created = await db.get('SELECT * FROM orders WHERE id=?', r.lastInsertRowid); created.items = await db.all("SELECT oi.*, COALESCE(NULLIF(oi.image,''), p.image, '') AS image FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?", created.id); return json(res, 201, created);
  }
  if (p === '/api/orders' && m === 'GET') {
    if (needLogin()) return;
    const rows = await db.all('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC', user.id);
    for (const o of rows) o.items = await db.all("SELECT oi.*, COALESCE(NULLIF(oi.image,''), p.image, '') AS image FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?", o.id);
    return json(res, 200, rows);
  }
  const orderMatch = p.match(/^\/api\/orders\/(\d+)$/);
  if (orderMatch && m === 'GET') {
    if (needLogin()) return;
    const o = await db.get('SELECT * FROM orders WHERE id=? AND (user_id=? OR ?=\'admin\')', orderMatch[1], user.id, user.role);
    if (!o) return json(res, 404, { error: 'Pesanan tidak ditemukan.' });
    o.items = await db.all("SELECT oi.*, COALESCE(NULLIF(oi.image,''), p.image, '') AS image FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?", o.id);
    o.payment = await db.get('SELECT * FROM payments WHERE order_id=? ORDER BY id DESC', o.id) || null;
    return json(res, 200, o);
  }
  const payMatch = p.match(/^\/api\/orders\/(\d+)\/pay$/);
  if (payMatch && m === 'POST') {
    if (needLogin()) return; const b = await body(req);
    const o = await db.get('SELECT * FROM orders WHERE id=? AND user_id=?', payMatch[1], user.id);
    if (!o) return json(res, 404, { error: 'Pesanan tidak ditemukan.' });
    const method = b.method || o.payment_method || 'BCA Virtual Account';
    const ref = 'PAY-' + o.code.replace('DRZ-', '');
    const va = '8808 ' + o.code.replace(/\D/g, '').padStart(12, '0').slice(-12).replace(/(\d{4})(\d{4})(\d{4})/, '$1 $2 $3');
    await db.run('INSERT INTO payments(order_id,method,amount,status,reference) VALUES(?,?,?,?,?)', o.id, method, o.total, 'berhasil', ref);
    await db.run("UPDATE orders SET status='diproses',payment_method=? WHERE id=?", method, o.id);
    return json(res, 200, { message: 'Pembayaran berhasil (simulasi).', reference: ref, va_number: va, order: await db.get('SELECT * FROM orders WHERE id=?', o.id) });
  }

  if (p === '/api/custom/estimate' && m === 'POST') {
    const b = await body(req);
    return json(res, 200, estimate(b.garment, b.print_size, Math.max(1, Number(b.qty) || 1)));
  }
  if (p === '/api/custom' && m === 'POST') {
    if (needLogin()) return; const b = await body(req);
    const qty = Math.max(1, Number(b.qty) || 1);
    const est = estimate(b.garment, b.print_size, qty);
    const r = await db.run('INSERT INTO custom_print_requests(code,user_id,garment,print_type,color,size,qty,position,print_size,design_text,design_file,project_name,notes,unit_price,total,status,progress) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', code('SBL'), user.id, b.garment || 'Kaos Cotton Combed 30s', b.print_type || 'DTF Premium', b.color || 'Putih', b.size || 'L', qty, b.position || 'Depan — Tengah', b.print_size || 'Sedang', b.design_text || '', b.design_file || '', b.project_name || '', b.notes || '', est.unit_price, est.total, 'menunggu_pembayaran', CUSTOM_PROGRESS.menunggu_pembayaran);
    return json(res, 201, await db.get('SELECT * FROM custom_print_requests WHERE id=?', r.lastInsertRowid));
  }
  if (p === '/api/custom' && m === 'GET') {
    if (needLogin()) return;
    return json(res, 200, await db.all('SELECT * FROM custom_print_requests WHERE user_id=? ORDER BY id DESC', user.id));
  }

  const customMatch = p.match(/^\/api\/custom\/(\d+)$/);
  if (customMatch && m === 'GET') {
    if (needLogin()) return;
    const c = await db.get("SELECT c.*,u.name customer,u.email customer_email FROM custom_print_requests c JOIN users u ON u.id=c.user_id WHERE c.id=? AND (c.user_id=? OR ?='admin')", customMatch[1], user.id, user.role);
    if (!c) return json(res, 404, { error: 'Permintaan sablon tidak ditemukan.' });
    c.estimate = estimate(c.garment, c.print_size, c.qty);
    c.payment = await db.get('SELECT * FROM payments WHERE custom_request_id=? ORDER BY id DESC', c.id) || null;
    return json(res, 200, c);
  }
  const customPayMatch = p.match(/^\/api\/custom\/(\d+)\/pay$/);
  if (customPayMatch && m === 'POST') {
    if (needLogin()) return; const b = await body(req);
    const c = await db.get('SELECT * FROM custom_print_requests WHERE id=? AND user_id=?', customPayMatch[1], user.id);
    if (!c) return json(res, 404, { error: 'Permintaan sablon tidak ditemukan.' });
    const method = b.method || 'BCA Virtual Account';
    const ref = 'PAY-' + c.code.replace('SBL-', '');
    await db.run('INSERT INTO payments(custom_request_id,method,amount,status,reference) VALUES(?,?,?,?,?)', c.id, method, c.total, 'berhasil', ref);
    await db.run("UPDATE custom_print_requests SET status='produksi',progress=? WHERE id=?", CUSTOM_PROGRESS.produksi, c.id);
    return json(res, 200, { message: 'Pembayaran berhasil (simulasi).', reference: ref, custom: await db.get('SELECT * FROM custom_print_requests WHERE id=?', c.id) });
  }

  // ---------- admin ----------
  if (p.startsWith('/api/admin/')) {
    if (needAdmin()) return;
    if (p === '/api/admin/product-images' && m === 'POST') {
      const b = await body(req, 2 * 1024 * 1024);
      if (!b) return json(res, 413, { error: 'Foto terlalu besar. Pilih gambar lain atau perkecil dulu, ya.' });
      let mime = String(b.mime || '').toLowerCase();
      let data = String(b.data || '');
      const dataUrl = String(b.data_url || '').match(/^data:([^;,]+);base64,([A-Za-z0-9+/=\s]+)$/);
      if (dataUrl) { mime = dataUrl[1].toLowerCase(); data = dataUrl[2]; }
      const type = UPLOAD_IMAGE_TYPES[mime];
      if (!type) return json(res, 400, { error: 'File harus berupa gambar JPG, PNG, atau WebP.' });
      data = data.replace(/\s+/g, '');
      if (!data || data.length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data))
        return json(res, 400, { error: 'Isi foto tidak terbaca. Coba pilih gambar lain.' });
      const bytes = Buffer.from(data, 'base64');
      if (bytes.length > UPLOAD_IMAGE_MAX_BYTES)
        return json(res, 413, { error: 'Foto hasil kompresi masih terlalu besar (maksimal 1 MB). Pilih gambar yang lebih kecil.' });
      if (!type.magic(bytes))
        return json(res, 400, { error: 'File itu bukan gambar yang valid. Pilih foto JPG, PNG, atau WebP.' });
      const r = await db.run('INSERT INTO product_images(mime,data,byte_size) VALUES(?,?,?)', mime, bytes.toString('base64'), bytes.length);
      return json(res, 201, { id: r.lastInsertRowid, path: `foto/unggahan/${r.lastInsertRowid}.${type.ext}`, mime, byte_size: bytes.length });
    }
    const uploadedMatch = p.match(/^\/api\/admin\/product-images\/(\d+)$/);
    if (uploadedMatch && m === 'DELETE') {
      const row = await db.get('SELECT id,mime FROM product_images WHERE id=?', uploadedMatch[1]);
      if (!row) return json(res, 404, { error: 'Foto unggahan tidak ditemukan.' });
      const ext = (UPLOAD_IMAGE_TYPES[row.mime] || {}).ext || 'jpg';
      const imagePath = `foto/unggahan/${row.id}.${ext}`;
      if (await db.get('SELECT id FROM products WHERE image=? LIMIT 1', imagePath))
        return json(res, 409, { error: 'Foto masih dipakai produk, jadi tidak dihapus.' });
      await db.run('DELETE FROM product_images WHERE id=?', row.id);
      return json(res, 200, { ok: true });
    }
    if (p === '/api/admin/dashboard') {
      const sales = (await db.get("SELECT COALESCE(SUM(total),0) s FROM orders WHERE status NOT IN ('menunggu_bayar','dibatalkan')")).s;
      const weekly = await db.all("SELECT date(created_at) d, SUM(total) s FROM orders WHERE status NOT IN ('menunggu_bayar','dibatalkan') AND date(created_at) >= date('now','localtime','-6 days') GROUP BY date(created_at) ORDER BY d");
      return json(res, 200, {
        sales_month: sales,
        orders_total: (await db.get('SELECT COUNT(*) c FROM orders')).c,
        orders_pending: (await db.get("SELECT COUNT(*) c FROM orders WHERE status IN ('menunggu_bayar','diproses')")).c,
        custom_total: (await db.get('SELECT COUNT(*) c FROM custom_print_requests')).c,
        custom_review: (await db.get("SELECT COUNT(*) c FROM custom_print_requests WHERE status='menunggu_tinjauan'")).c,
        critical_stock: await db.all('SELECT v.*,p.name product_name FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.stock<=v.threshold ORDER BY v.stock'),
        critical_count: (await db.get('SELECT COUNT(*) c FROM product_variants WHERE stock<=threshold')).c,
        orders_waiting: (await db.get("SELECT COUNT(*) c FROM orders WHERE status='menunggu_bayar'")).c,
        weekly,
        recent_orders: await db.all('SELECT * FROM orders ORDER BY id DESC LIMIT 6'),
      });
    }
    if (p === '/api/admin/products' && m === 'GET') return json(res, 200, await db.all('SELECT * FROM products ORDER BY id'));
    if (p === '/api/admin/products' && m === 'POST') {
      const b = await body(req);
      if (!b.name || !b.sku || !b.category || !Number(b.price)) return json(res, 400, { error: 'Nama, SKU, kategori, dan harga jual wajib diisi.' });
      if (!Number(b.weight)) return json(res, 400, { error: 'Berat wajib diisi untuk menghitung ongkos kirim.' });
      if (await db.get('SELECT id FROM products WHERE sku=?', b.sku)) return json(res, 409, { error: 'SKU sudah dipakai produk lain.' });
      if (b.image && !(await validProductImage(b.image))) return json(res, 400, { error: 'Foto produk tidak valid. Unggah ulang fotonya atau pilih foto bawaan.' });
      const r = await db.run('INSERT INTO products(sku,name,category,display_category,filter_category,price,compare_price,price_label,stock,sizes,colors,image,badge,description,status,weight,rating,review_count) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', b.sku, b.name, b.category, b.category, b.filter_category || b.category, Number(b.price), Number(b.compare_price) || 0, b.price_label || '', Number(b.stock) || 0, b.sizes || 'S,M,L,XL,XXL', b.colors || 'Navy,Putih,Hitam', b.image || 'foto/classic-navy-model.jpg', b.badge || '', b.description || '', b.status || 'aktif', Number(b.weight), 4.9, 0);
      return json(res, 201, await db.get('SELECT * FROM products WHERE id=?', r.lastInsertRowid));
    }
    const apMatch = p.match(/^\/api\/admin\/products\/(\d+)$/);
    if (apMatch && m === 'GET') {
      const prod = await db.get('SELECT * FROM products WHERE id=?', apMatch[1]);
      if (!prod) return json(res, 404, { error: 'Produk tidak ditemukan.' });
      prod.variants = await db.all('SELECT * FROM product_variants WHERE product_id=? ORDER BY id', prod.id);
      return json(res, 200, prod);
    }
    if (apMatch && m === 'PUT') {
      const b = await body(req); const cur = await db.get('SELECT * FROM products WHERE id=?', apMatch[1]);
      if (!cur) return json(res, 404, { error: 'Produk tidak ditemukan.' });
      if (b.weight !== undefined && !Number(b.weight)) return json(res, 400, { error: 'Berat wajib diisi untuk menghitung ongkos kirim.' });
      if (b.image !== undefined && !(await validProductImage(b.image))) return json(res, 400, { error: 'Foto produk tidak valid. Unggah ulang fotonya atau pilih foto bawaan.' });
      await db.run('UPDATE products SET sku=?,name=?,category=?,display_category=?,filter_category=?,price=?,compare_price=?,price_label=?,stock=?,sizes=?,colors=?,image=?,badge=?,description=?,status=?,weight=? WHERE id=?', b.sku ?? cur.sku, b.name ?? cur.name, b.category ?? cur.category, b.category ?? cur.display_category, b.filter_category ?? cur.filter_category, Number(b.price ?? cur.price), Number(b.compare_price ?? cur.compare_price), b.price_label ?? cur.price_label, Number(b.stock ?? cur.stock), b.sizes ?? cur.sizes, b.colors ?? cur.colors, b.image ?? cur.image, b.badge ?? cur.badge, b.description ?? cur.description, b.status ?? cur.status, Number(b.weight ?? cur.weight), apMatch[1]);
      const updated = await db.get('SELECT * FROM products WHERE id=?', apMatch[1]);
      if (cur.image !== updated.image) await cleanupUploadedImage(cur.image);
      return json(res, 200, updated);
    }
    if (apMatch && m === 'DELETE') {
      const cur = await db.get('SELECT image FROM products WHERE id=?', apMatch[1]);
      const ordered = (await db.get('SELECT COUNT(*) c FROM order_items WHERE product_id=?', apMatch[1])).c;
      if (ordered > 0) { await db.run("UPDATE products SET status='nonaktif' WHERE id=?", apMatch[1]);
        return json(res, 200, { ok: true, deactivated: true, message: 'Produk pernah dipesan, jadi dinonaktifkan agar riwayat transaksi tetap tersimpan.' }); }
      await db.run('DELETE FROM product_variants WHERE product_id=?', apMatch[1]);
      await db.run('DELETE FROM favorites WHERE product_id=?', apMatch[1]);
      await db.run('DELETE FROM cart_items WHERE product_id=?', apMatch[1]);
      await db.run('DELETE FROM products WHERE id=?', apMatch[1]);
      if (cur) await cleanupUploadedImage(cur.image);
      return json(res, 200, { ok: true, message: 'Produk dihapus.' });
    }
    if (p === '/api/admin/variants' && m === 'GET')
      return json(res, 200, await db.all('SELECT v.*,p.name product_name FROM product_variants v JOIN products p ON p.id=v.product_id ORDER BY v.id'));
    if (p === '/api/admin/stock/history') return json(res, 200, await db.all('SELECT * FROM stock_history ORDER BY id DESC LIMIT 8'));
    if (p === '/api/admin/stock' && m === 'PUT') {
      const b = await body(req);
      for (const i of (b.items || [])) {
        const v = await db.get('SELECT * FROM product_variants WHERE id=?', i.id);
        if (!v) continue;
        const next = Math.max(0, Number(i.stock) || 0);
        await db.run('UPDATE product_variants SET stock=? WHERE id=?', next, i.id);
        const diff = next - v.stock;
        await db.run('INSERT INTO stock_history(variant_sku,note) VALUES(?,?)', v.sku, `${v.sku} ${diff >= 0 ? '+' : ''}${diff} pcs · Penyesuaian stok · Admin DIARIZ`);
        await db.run('UPDATE products SET stock=(SELECT COALESCE(SUM(stock),0) FROM product_variants WHERE product_id=?) WHERE id=?', v.product_id, v.product_id);
      }
      return json(res, 200, { ok: true });
    }
    if (p === '/api/admin/orders' && m === 'GET') {
      const rows = await db.all('SELECT * FROM orders ORDER BY id DESC');
      for (const o of rows) { o.items = await db.all("SELECT oi.*, COALESCE(NULLIF(oi.image,''), p.image, '') AS image FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?", o.id); o.payment = await db.get('SELECT * FROM payments WHERE order_id=? ORDER BY id DESC', o.id) || null; }
      return json(res, 200, rows);
    }
    const aoMatch = p.match(/^\/api\/admin\/orders\/(\d+)\/status$/);
    if (aoMatch && m === 'PUT') { const b = await body(req); await db.run('UPDATE orders SET status=? WHERE id=?', b.status, aoMatch[1]); return json(res, 200, await db.get('SELECT * FROM orders WHERE id=?', aoMatch[1])); }
    if (p === '/api/admin/custom' && m === 'GET') return json(res, 200, await db.all('SELECT c.*,u.name customer,u.email customer_email FROM custom_print_requests c JOIN users u ON u.id=c.user_id ORDER BY c.id DESC'));
    const acMatch = p.match(/^\/api\/admin\/custom\/(\d+)\/status$/);
    if (acMatch && m === 'PUT') {
      const b = await body(req);
      const prog = CUSTOM_PROGRESS[b.status] ?? 10;
      await db.run('UPDATE custom_print_requests SET status=?,progress=? WHERE id=?', b.status, prog, acMatch[1]);
      return json(res, 200, await db.get('SELECT * FROM custom_print_requests WHERE id=?', acMatch[1]));
    }
    if (p === '/api/admin/customers') return json(res, 200, await db.all("SELECT id,name,email,phone,address,role,created_at FROM users WHERE role='pelanggan' ORDER BY id"));
    if (p === '/api/admin/reviews' && m === 'GET') return json(res, 200, await db.all('SELECT r.*,p.name product_name FROM product_reviews r JOIN products p ON p.id=r.product_id ORDER BY r.id DESC'));
    const arMatch = p.match(/^\/api\/admin\/reviews\/(\d+)$/);
    if (arMatch && m === 'PUT') { const b = await body(req);
      if (b.reply !== undefined) await db.run('UPDATE product_reviews SET reply=? WHERE id=?', b.reply, arMatch[1]);
      if (b.status) await db.run('UPDATE product_reviews SET status=? WHERE id=?', b.status, arMatch[1]);
      return json(res, 200, await db.get('SELECT * FROM product_reviews WHERE id=?', arMatch[1])); }
    if (p === '/api/admin/faqs' && m === 'POST') { const b = await body(req);
      if (!b.question || !b.answer) return json(res, 400, { error: 'Pertanyaan dan jawaban wajib diisi.' });
      const r = await db.run('INSERT INTO faqs(question,answer,category) VALUES(?,?,?)', b.question, b.answer, b.category || 'Umum');
      return json(res, 201, await db.get('SELECT * FROM faqs WHERE id=?', r.lastInsertRowid)); }
    const afMatch = p.match(/^\/api\/admin\/faqs\/(\d+)$/);
    if (afMatch && m === 'PUT') { const b = await body(req); const cur = await db.get('SELECT * FROM faqs WHERE id=?', afMatch[1]);
      if (!cur) return json(res, 404, { error: 'FAQ tidak ditemukan.' });
      await db.run('UPDATE faqs SET question=?,answer=?,category=? WHERE id=?', b.question ?? cur.question, b.answer ?? cur.answer, b.category ?? cur.category, afMatch[1]);
      return json(res, 200, await db.get('SELECT * FROM faqs WHERE id=?', afMatch[1])); }
    if (afMatch && m === 'DELETE') { await db.run('DELETE FROM faqs WHERE id=?', afMatch[1]); return json(res, 200, { ok: true }); }
    if (p === '/api/admin/settings' && m === 'PUT') {
      const b = await body(req);
      for (const [k, v] of Object.entries(b)) await db.run('INSERT INTO store_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, String(v));
      return json(res, 200, { ok: true });
    }
    if (p === '/api/admin/messages') return json(res, 200, await db.all('SELECT * FROM contact_messages ORDER BY id DESC'));
  }
  return json(res, 404, { error: 'Endpoint tidak ditemukan.' });
}

// ---------- static ----------
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = http.createServer(async (req, res) => {
  let url = new URL(req.url, 'http://localhost');
  const rewritten = url.searchParams.get('__path');
  if (rewritten) { url.searchParams.delete('__path'); const qs = url.searchParams.toString(); url = new URL(rewritten + (qs ? '?' + qs : ''), 'http://localhost'); req.url = url.pathname + url.search; }
  try {
    if (url.pathname === '/api/health-db') {
      let ok = true, error = null;
      try { await initPromise; } catch (e) { ok = false; error = String((e && e.message) || e).slice(0, 300); }
      return json(res, ok ? 200 : 500, { ok, mode: USE_TURSO ? 'turso' : 'sqlite-lokal', urlHost: USE_TURSO ? TURSO_URL.replace(/^libsql:\/\//, '').split('/')[0] : null, tokenLength: TURSO_TOKEN.length, error });
    }
    await initPromise;
    const uploadedFile = url.pathname.match(/^\/foto\/unggahan\/(\d+)\.(jpg|png|webp)$/);
    if (uploadedFile) {
      const row = await db.get('SELECT mime,data FROM product_images WHERE id=?', uploadedFile[1]);
      if (!row) return json(res, 404, { error: 'Foto produk tidak ditemukan.' });
      const bytes = Buffer.from(row.data, 'base64');
      res.writeHead(200, {
        'Content-Type': row.mime, 'Content-Length': bytes.length,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.end(req.method === 'HEAD' ? undefined : bytes);
    }
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    let file = url.pathname.startsWith('/foto/')
      ? path.join(ROOT, 'assets', 'images', url.pathname.slice('/foto/'.length))
      : path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname);
    if (!(file.startsWith(PUBLIC) || file.startsWith(path.join(ROOT, 'assets'))) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUBLIC, 'index.html');
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': (MIME[ext] || 'text/plain') + (ext === '.jpg' || ext === '.png' ? '' : '; charset=utf-8') });
    if (ext === '.jpg' || ext === '.png') {
      const data = fs.readFileSync(file);
      const isBinary = ext === '.jpg' ? (data[0] === 0xff && data[1] === 0xd8) : (data[0] === 0x89 && data[1] === 0x50);
      // Di repo GitHub foto disimpan sebagai teks base64; decode saat disajikan.
      return res.end(isBinary ? data : Buffer.from(data.toString('utf8').trim(), 'base64'));
    }
    fs.createReadStream(file).pipe(res);
  } catch (e) { console.error(e); json(res, 500, { error: 'Terjadi kesalahan server.' }); }
});
if (require.main === module) server.listen(PORT, () => console.log('DIARIZ CLOTHING berjalan di http://localhost:' + PORT));
module.exports = server;
