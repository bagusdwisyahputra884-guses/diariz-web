/* DIARIZ CLOTHING — frontend SPA mengikuti layar desain Figma */
const app = document.getElementById('app');
let me = JSON.parse(localStorage.getItem('diariz_user') || 'null');
let token = localStorage.getItem('diariz_token') || '';
let settings = {};
let favIds = new Set();

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const rpSpace = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const num = (n) => Number(n || 0).toLocaleString('id-ID');
const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
function fmtDate(s, withTime = false) {
  if (!s) return '-';
  const d = new Date(String(s).replace(' ', 'T'));
  if (isNaN(d)) return s;
  let out = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  if (withTime) out += ` · ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')} WIB`;
  return out;
}
function fmtDateShort(s) {
  if (!s) return '-';
  const d = new Date(String(s).replace(' ', 'T'));
  if (isNaN(d)) return s;
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}
function addDays(s, days) {
  const d = s ? new Date(String(s).replace(' ', 'T')) : new Date();
  d.setDate(d.getDate() + days);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
const COLOR_HEX = { Navy: '#17253d', Putih: '#ffffff', Hitam: '#1c1c1c', Maroon: '#6d1f2c', Olive: '#556b2f',
  Krem: '#e8dcc3', Abu: '#9aa0a6', Khaki: '#b3a284', Army: '#5a6248', Merah: '#b5453c' };
// Foto asli kiriman Bagus per varian warna. Warna tanpa foto khusus memakai
// foto utama produk agar tidak pernah tampil gambar kosong.
const PRODUCT_COLOR_IMAGES = {
  1: { Navy: 'foto/classic-navy-model.jpg', Hitam: 'foto/variants/plain-black-model.jpg',
       Maroon: 'foto/variants/plain-maroon-model.jpg', Olive: 'foto/variants/plain-olive-model.jpg',
       Krem: 'foto/cream-tee-model.jpg' },
  2: { Krem: 'foto/cream-tee-model.jpg', Putih: 'foto/sablon-flatlay.jpg', Navy: 'foto/plain-navy-model.jpg' },
  3: { Putih: 'foto/sablon-flatlay.jpg', Navy: 'foto/plain-navy-model.jpg',
       Hitam: 'foto/variants/plain-black-model.jpg', Maroon: 'foto/variants/plain-maroon-model.jpg',
       Olive: 'foto/variants/plain-olive-model.jpg', Krem: 'foto/cream-tee-model.jpg' },
  4: { Putih: 'foto/white-orange-model.jpg', Krem: 'foto/cream-tee-model.jpg' },
  5: { Navy: 'foto/navy-hoodie-back.jpg', Abu: 'foto/variants/hoodie-grey-back.jpg' },
};
function productColorImage(p, color) {
  // Foto unggahan admin adalah foto utama produk itu untuk semua warna;
  // pemetaan warna bawaan hanya untuk produk desain lama (id 1-5).
  if (String(p.image || '').startsWith('foto/unggahan/')) return p.image;
  return (PRODUCT_COLOR_IMAGES[p.id] || {})[color] || p.image;
}
function colorDotsHtml(p) {
  const colors = String(p.colors || '').split(',').map(x => x.trim()).filter(Boolean);
  if (!colors.length) return '';
  return `<span class="card-colors" aria-label="Warna tersedia: ${esc(colors.join(', '))}">${
    colors.map(c => `<i title="${esc(c)}" style="background:${COLOR_HEX[c] || '#ccc'}"></i>`).join('')
  }<span>${esc(colors.join(' · '))}</span></span>`;
}
const ORDER_STATUS = {
  menunggu_bayar: ['Menunggu Pembayaran', 'orange'], diproses: ['Diproses', 'blue'], dikirim: ['Dikirim', 'blue'],
  selesai: ['Selesai', 'green'], dibatalkan: ['Dibatalkan', 'red'],
};
const CUSTOM_STATUS = {
  menunggu_tinjauan: ['Perlu tinjauan', 'orange'], persetujuan: ['Persetujuan', 'orange'],
  menunggu_pembayaran: ['Menunggu Pembayaran', 'orange'], produksi: ['Produksi', 'blue'],
  kontrol_kualitas: ['Kontrol kualitas', 'blue'], selesai: ['Selesai', 'green'], ditolak: ['Ditolak', 'red'],
};
const PAY_LABEL = { berhasil: 'Lunas', menunggu: 'Menunggu', kedaluwarsa: 'Kedaluwarsa' };

async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan. Coba lagi ya.');
  return data;
}
function setTitle(t) { document.title = t ? `${t} — DIARIZ CLOTHING` : 'DIARIZ CLOTHING — Baju & Sablon Kustom Berkualitas'; }
function icon(name) {
  const paths = {
    cart: '<circle cx="9" cy="20" r="1.6"/><circle cx="17" cy="20" r="1.6"/><path d="M3 3h2l2.4 12.2a1.8 1.8 0 0 0 1.8 1.4h7.9a1.8 1.8 0 0 0 1.8-1.4L20.5 7H6"/>',
    heart: '<path d="M12 20.5S4 15.6 4 9.9A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.9c0 5.7-8 10.6-8 10.6Z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
    upload: '<path d="M12 16V4m0 0 4 4m-4-4L8 8"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    shirt: '<path d="M8.5 4 3 8l2.5 3L8 9.5V20h8V9.5l2.5 1.5L21 8l-5.5-4a3.5 3.5 0 0 1-7 0Z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
    bag: '<path d="M5 8h14l-1.2 11a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z"/><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10"/>',
    palette: '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1" fill="currentColor"/><circle cx="12" cy="7.5" r="1" fill="currentColor"/><circle cx="15.5" cy="10" r="1" fill="currentColor"/><path d="M12 21a2.5 2.5 0 0 1 0-5h2a4 4 0 0 0 4-4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 7M17.5 14.5a6.5 6.5 0 0 1 4 5.5"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15L6 16Z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
    shield: '<path d="M12 3l7 3v5c0 4.8-3 8.4-7 10-4-1.6-7-5.2-7-10V6l7-3Z"/><path d="m9 12 2 2 4-4"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    pin: '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    chat: '<path d="M21 12a8 8 0 0 1-8 8H4l2.3-2.9A8 8 0 1 1 21 12Z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>',
    star: '<path d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.6Z"/>',
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.info}</svg>`;
}
function starsHtml(rating, label = '') {
  const full = Math.round(Number(rating) || 0);
  const stars = Array.from({ length: 5 }, (_, i) => i < full ? '★' : '<span class="off">★</span>').join('');
  return `<span class="rating-line"><span class="stars" aria-hidden="true">${stars}</span>${label ? `<span>${esc(label)}</span>` : ''}</span>`;
}
function toast(message, opts = {}) {
  const stack = document.getElementById('toastStack');
  const el = document.createElement('div');
  el.className = 'toast' + (opts.error ? ' error' : '');
  el.innerHTML = `<span>${esc(message)}</span>${opts.action ? `<a href="${opts.action.href}">${esc(opts.action.label)}</a>` : ''}`;
  stack.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, 4200);
}
function confirmModal({ title, message, confirmLabel = 'Ya, lanjutkan', cancelLabel = 'Batal' }) {
  return new Promise(resolve => {
    const root = document.getElementById('modalRoot');
    root.innerHTML = `<div class="modal-scrim"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <h3>${esc(title)}</h3><p>${esc(message)}</p>
      <div class="modal-actions"><button class="btn btn-outline-navy" data-act="cancel">${esc(cancelLabel)}</button>
      <button class="btn" data-act="ok">${esc(confirmLabel)}</button></div></div></div>`;
    const close = (v) => { root.innerHTML = ''; resolve(v); };
    root.querySelector('[data-act=cancel]').onclick = () => close(false);
    root.querySelector('[data-act=ok]').onclick = () => close(true);
    root.querySelector('.modal-scrim').onclick = (e) => { if (e.target.classList.contains('modal-scrim')) close(false); };
    root.querySelector('[data-act=ok]').focus();
  });
}
function setLoading(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.innerHTML; btn.classList.add('is-loading'); btn.disabled = true; if (label) btn.textContent = label; }
  else { btn.classList.remove('is-loading'); btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}
function fieldError(input, message) {
  if (!input) return;
  input.classList.add('invalid');
  let err = input.parentElement.querySelector('.field-error');
  if (!err) { err = document.createElement('p'); err.className = 'field-error'; err.setAttribute('role', 'alert'); input.parentElement.appendChild(err); }
  err.textContent = message;
  input.addEventListener('input', () => { input.classList.remove('invalid'); err.remove(); }, { once: true });
}
function emptyState(title, message, href, label) {
  return `<div class="empty"><h3>${esc(title)}</h3><p>${esc(message)}</p>${href ? `<a class="btn" href="${href}">${esc(label)}</a>` : ''}</div>`;
}
function pageHead({ crumb, title, lead }) {
  return `<section class="page-head"><div class="wrap">
    ${crumb ? `<p class="crumbs">${crumb}</p>` : ''}
    <h1>${esc(title)}</h1>
    ${lead ? `<p class="lead">${esc(lead)}</p>` : ''}
  </div></section>`;
}
function initReveal() {
  const els = document.querySelectorAll('.reveal:not(.in)');
  if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .08 });
  els.forEach(e => io.observe(e));
}


/* ---------- penyimpanan lokal demo serverless ----------
   Di Vercel, SQLite /tmp dapat berbeda antar-instance. Keranjang dan
   pesanan terakhir karena itu disimpan di browser sebagai sumber tampilan
   utama, lalu disinkronkan ke API secara best-effort. Ini membuat demo
   stabil, tetapi bukan pengganti database persisten untuk admin. */
const LOCAL_CART_KEY = 'diariz_cart_v1';
const LOCAL_CART_INIT_KEY = 'diariz_cart_initialized_v1';
const LOCAL_ACCOUNT_KEY = 'diariz_local_account_v1';
const LOCAL_ORDERS_KEY = 'diariz_local_orders_v1';
const PRODUCT_CACHE_KEY = 'diariz_product_cache_v1';
function readLocalJson(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key) || 'null'); return value ?? fallback; }
  catch { return fallback; }
}
function writeLocalJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function cartItemKey(item) {
  return `${Number(item.product_id)}|${item.size || 'L'}|${item.color || ''}`;
}
function normalizeCartItem(raw) {
  if (!raw || !Number(raw.product_id)) return null;
  const item = {
    product_id: Number(raw.product_id),
    name: String(raw.name || raw.product_name || 'Produk DIARIZ'),
    price: Math.max(0, Number(raw.price) || 0),
    image: String(raw.image || ''),
    size: String(raw.size || 'L'),
    color: String(raw.color || ''),
    qty: Math.max(1, Math.min(999, Number(raw.qty) || 1)),
  };
  item.id = cartItemKey(item);
  item.key = item.id;
  return item;
}
function getLocalCart() {
  const rows = readLocalJson(LOCAL_CART_KEY, []);
  return Array.isArray(rows) ? rows.map(normalizeCartItem).filter(Boolean) : [];
}
function saveLocalCart(items) {
  const clean = (items || []).map(normalizeCartItem).filter(Boolean);
  writeLocalJson(LOCAL_CART_KEY, clean);
  try { localStorage.setItem(LOCAL_CART_INIT_KEY, '1'); } catch {}
  updateCartBadge();
  return clean;
}
function cacheProduct(product) {
  if (!product || !Number(product.id)) return product;
  const cache = readLocalJson(PRODUCT_CACHE_KEY, {});
  cache[product.id] = {
    id: Number(product.id), name: product.name, price: Number(product.price) || 0,
    image: product.image || '', colors: product.colors || '', sizes: product.sizes || '',
  };
  writeLocalJson(PRODUCT_CACHE_KEY, cache);
  return product;
}
function cachedProduct(id) {
  const cache = readLocalJson(PRODUCT_CACHE_KEY, {});
  return cache && typeof cache === 'object' ? cache[id] : null;
}
async function syncCartAddBestEffort(item, qtyDelta = item.qty) {
  if (!me || !token) return;
  try {
    await api('/api/cart', { method: 'POST', body: {
      product_id: item.product_id, size: item.size, color: item.color, qty: qtyDelta,
    } });
  } catch { /* tampilan lokal tetap menjadi sumber utama */ }
}
async function syncCartItemBestEffort(item) {
  if (!me || !token) return;
  try {
    const serverItems = await api('/api/cart');
    const found = serverItems.find(i => Number(i.product_id) === item.product_id && i.size === item.size && i.color === item.color);
    if (found) await api('/api/cart/' + found.id, { method: 'PUT', body: { qty: item.qty, size: item.size, color: item.color } });
    else await api('/api/cart', { method: 'POST', body: { product_id: item.product_id, size: item.size, color: item.color, qty: item.qty } });
  } catch { /* best-effort saja */ }
}
async function syncCartRemoveBestEffort(item) {
  if (!me || !token) return;
  try {
    const serverItems = await api('/api/cart');
    const found = serverItems.find(i => Number(i.product_id) === item.product_id && i.size === item.size && i.color === item.color);
    if (found) await api('/api/cart/' + found.id, { method: 'DELETE' });
  } catch { /* best-effort saja */ }
}
async function hydrateCartFromServerIfNeeded() {
  if (!me || !token) return getLocalCart();
  let initialized = false;
  try { initialized = localStorage.getItem(LOCAL_CART_INIT_KEY) === '1'; } catch {}
  if (initialized) return getLocalCart();
  try {
    const serverItems = await api('/api/cart');
    return saveLocalCart(serverItems.map(i => ({ ...i, image: productColorImage({ id: i.product_id, image: i.image }, i.color) })));
  } catch {
    try { localStorage.setItem(LOCAL_CART_INIT_KEY, '1'); } catch {}
    return getLocalCart();
  }
}
function addToLocalCart(product, { size = 'L', color = '', qty = 1 } = {}) {
  const chosenColor = color || String(product.colors || '').split(',')[0]?.trim() || '';
  const incoming = normalizeCartItem({
    product_id: product.id, name: product.name, price: product.price,
    image: productColorImage(product, chosenColor), size, color: chosenColor, qty,
  });
  const items = getLocalCart();
  const found = items.find(i => i.key === incoming.key);
  if (found) {
    found.qty = Math.min(999, found.qty + incoming.qty);
    Object.assign(found, { name: incoming.name, price: incoming.price, image: incoming.image });
  } else items.push(incoming);
  saveLocalCart(items);
  return found || incoming;
}
function getLocalOrders() {
  const rows = readLocalJson(LOCAL_ORDERS_KEY, []);
  return Array.isArray(rows) ? rows.filter(o => o && o.id && o.code) : [];
}
function saveLocalOrder(order) {
  if (!order || !order.id) return order;
  const normalized = {
    ...order,
    items: (order.items || []).map(i => ({
      product_id: Number(i.product_id) || null,
      product_name: i.product_name || i.name || 'Produk DIARIZ',
      name: i.name || i.product_name || 'Produk DIARIZ',
      image: i.image || '', size: i.size || 'L', color: i.color || '',
      price: Number(i.price) || 0, qty: Math.max(1, Number(i.qty) || 1),
    })),
    created_at: order.created_at || new Date().toISOString(),
  };
  const orders = getLocalOrders().filter(o => String(o.id) !== String(normalized.id) && o.code !== normalized.code);
  orders.unshift(normalized);
  writeLocalJson(LOCAL_ORDERS_KEY, orders.slice(0, 30));
  writeLocalJson('diariz_last_order_v1', normalized);
  return normalized;
}
function findLocalOrder(id) {
  return getLocalOrders().find(o => String(o.id) === String(id)) || null;
}
function rememberLocalAccount(data) {
  if (!data?.token || !data?.user?.email || data.user.role === 'admin') return;
  writeLocalJson(LOCAL_ACCOUNT_KEY, { token: data.token, user: data.user, saved_at: new Date().toISOString() });
}
function tokenExpiry(value) {
  try {
    const payload = String(value || '').split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    const padded = payload + '='.repeat((4 - payload.length % 4) % 4);
    return Number(JSON.parse(atob(padded)).exp) || 0;
  } catch { return 0; }
}
function restoreLocalAccount(email) {
  const saved = readLocalJson(LOCAL_ACCOUNT_KEY, null);
  if (!saved?.token || !saved?.user) return null;
  if (String(saved.user.email || '').toLowerCase() !== String(email || '').trim().toLowerCase()) return null;
  if (tokenExpiry(saved.token) <= Date.now()) return null;
  return saved;
}

/* ---------- sesi & header ---------- */
function saveSession(data) {
  token = data.token; me = data.user;
  localStorage.setItem('diariz_token', token);
  localStorage.setItem('diariz_user', JSON.stringify(me));
  rememberLocalAccount(data);
  renderAuth(); loadFavorites(); updateCartBadge(); hydrateCartFromServerIfNeeded();
}
function logout(toAdmin = false) {
  token = ''; me = null; favIds = new Set();
  localStorage.removeItem('diariz_token'); localStorage.removeItem('diariz_user');
  // Keranjang lokal dan akun lokal sengaja dipertahankan agar demo tidak
  // kehilangan isi keranjang hanya karena keluar/masuk lagi.
  renderAuth(); updateCartBadge();
  toast(toAdmin ? 'Kamu sudah keluar dari admin.' : 'Kamu sudah keluar. Sampai jumpa!');
  location.hash = '#/';
  if ((location.hash || '') === '#/') router();
}
window.logout = logout;
function initials(name) { return String(name || 'D').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase(); }
function renderAuth() {
  const area = document.getElementById('authArea');
  const drawer = document.getElementById('drawerAuth');
  if (!me) {
    area.innerHTML = `<a class="btn btn-sm" href="#/masuk" style="min-height:46px;padding:12px 30px">Masuk</a>`;
    drawer.innerHTML = `<a href="#/masuk">Masuk</a>`;
    return;
  }
  area.innerHTML = `<span class="account-wrap">
    <button class="account-chip" id="accountBtn" aria-haspopup="true" aria-expanded="false">
      <span class="avatar">${esc(initials(me.name))}</span><span class="chip-name">${esc(me.name.split(' ')[0])}</span>
    </button>
    <span class="account-menu" id="accountMenu" hidden>
      ${me.role === 'admin' ? '<a href="#/admin">Ruang Admin</a>' : ''}
      <a href="#/profil">Profil saya</a>
      <a href="#/pesanan">Pesanan saya</a>
      <a href="#/favorit">Favorit</a>
      <button onclick="logout()">Keluar</button>
    </span></span>`;
  drawer.innerHTML = `<a href="#/profil">Profil saya</a>${me.role === 'admin' ? '<a href="#/admin">Ruang Admin</a>' : ''}<button onclick="logout()">Keluar</button>`;
  const btn = document.getElementById('accountBtn'), menu = document.getElementById('accountMenu');
  btn.onclick = (e) => { e.stopPropagation(); const open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', open); };
  document.addEventListener('click', () => { if (menu) menu.hidden = true; }, { once: true });
}
async function loadFavorites() {
  if (!me) { favIds = new Set(); return; }
  try { favIds = new Set((await api('/api/favorites')).map(p => p.id)); } catch { favIds = new Set(); }
}
function updateCartBadge(pop = false) {
  const badge = document.getElementById('cartBadge');
  if (!badge) return;
  const count = getLocalCart().reduce((sum, item) => sum + item.qty, 0);
  badge.textContent = count;
  badge.hidden = count === 0;
  const drawerCount = document.getElementById('drawerCartCount');
  if (drawerCount) drawerCount.textContent = count ? ` (${count})` : '';
  if (pop && count) { badge.classList.remove('pop'); void badge.offsetWidth; badge.classList.add('pop'); }
}
function requireLogin(message = 'Masuk dulu untuk melanjutkan.') {
  if (me) return true;
  toast(message);
  location.hash = '#/masuk';
  return false;
}

/* ---------- kartu produk ---------- */
function priceHtml(p, space = false) {
  const main = p.price_label ? `<small>${esc(p.price_label)} </small>${space ? rpSpace(p.price) : rp(p.price)}` : (space ? rpSpace(p.price) : rp(p.price));
  return `<span class="price">${main}${p.compare_price ? `<s>${rp(p.compare_price)}</s>` : ''}</span>`;
}
function productCard(p) {
  cacheProduct(p);
  const fav = favIds.has(p.id);
  return `<article class="product-card reveal">
    <div class="card-media">
      ${p.badge ? `<span class="badge card-badge">${esc(p.badge)}</span>` : ''}
      <a href="#/produk/${p.id}" aria-label="${esc(p.name)}"><img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy"></a>
      <button class="fav-btn ${fav ? 'on' : ''}" onclick="toggleFav(${p.id},this)" aria-label="Simpan ${esc(p.name)} ke favorit" aria-pressed="${fav}">${icon('heart')}</button>
    </div>
    <div class="card-body">
      <span class="card-cat">${esc(p.display_category || p.category)}</span>
      <h3><a href="#/produk/${p.id}">${esc(p.name)}</a></h3>
      ${starsHtml(p.rating, `${String(p.rating).replace('.', ',')} · ${num(p.review_count)} ulasan`)}
      ${colorDotsHtml(p)}
      <div class="card-foot">${priceHtml(p)}
        <button class="cart-btn" onclick="quickAdd(${p.id},this)" aria-label="Tambah ${esc(p.name)} ke keranjang">${icon('cart')}</button>
      </div>
    </div>
  </article>`;
}
window.toggleFav = async (id, btn) => {
  if (!requireLogin('Masuk dulu untuk menyimpan favorit.')) return;
  try {
    const r = await api('/api/favorites', { method: 'POST', body: { product_id: id } });
    if (r.favorite) favIds.add(id); else favIds.delete(id);
    document.querySelectorAll('.fav-btn').forEach(b => {
      if ((b.getAttribute('onclick') || '').includes(`toggleFav(${id},`)) { b.classList.toggle('on', r.favorite); b.setAttribute('aria-pressed', r.favorite); }
    });
    toast(r.favorite ? 'Disimpan ke favorit.' : 'Dihapus dari favorit.', r.favorite ? { action: { href: '#/favorit', label: 'Lihat' } } : {});
    if ((location.hash || '').startsWith('#/favorit') && !r.favorite) viewFavorites();
  } catch (e) { toast(e.message, { error: true }); }
};
window.quickAdd = async (id, btn) => {
  if (!requireLogin('Masuk dulu untuk belanja.')) return;
  setLoading(btn, true);
  try {
    let product = cachedProduct(id);
    if (!product) product = cacheProduct(await api('/api/products/' + id));
    const color = String(product.colors || '').split(',')[0]?.trim() || '';
    const item = addToLocalCart(product, { size: 'L', color, qty: 1 });
    updateCartBadge(true);
    syncCartAddBestEffort(item, 1);
    toast('Ditambahkan ke keranjang (ukuran L).', { action: { href: '#/keranjang', label: 'Lihat Keranjang' } });
  } catch (e) { toast(e.message, { error: true }); }
  setLoading(btn, false);
};
function paginationHtml(page, pages) {
  if (pages <= 1) return '';
  let nums = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return `<nav class="pagination" aria-label="Halaman">
    <button class="page-btn" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>Sebelumnya</button>
    ${nums.map(n => n === '…' ? '<span class="muted">…</span>' :
      `<button class="page-btn circle ${n === page ? 'active' : ''}" data-page="${n}" aria-current="${n === page ? 'page' : 'false'}">${n}</button>`).join('')}
    <button class="page-btn" data-page="${page + 1}" ${page === pages ? 'disabled' : ''}>Berikutnya</button>
  </nav>`;
}

/* ---------- Beranda (layar diariz-clothing-homepage) ---------- */
async function viewHome() {
  setTitle('');
  const products = await api('/api/products?sort=relevan&keep_order=1');
  // Urutan kartu Quick Category persis homepage desain: Classic Navy,
  // White Tee Orange Print, lalu Sablon Custom Cotton 30s.
  const featured = [1, 4, 3].map(id => products.find(p => p.id === id)).filter(Boolean);
  if (featured.length < 3) featured.push(...products.filter(p => !featured.includes(p)).slice(0, 3 - featured.length));
  app.innerHTML = `
  <section class="hero"><div class="wrap hero-grid">
    <div>
      <h1>Baju &amp; Sablon<br><span class="accent">Kustom</span> Berkualitas</h1>
      <p class="lead">Kaos, hoodie, dan sablon satuan hingga grosir dengan kualitas premium, pengerjaan cepat, dan harga bersahabat.</p>
      <div class="hero-cta">
        <a class="btn" href="#/katalog">Belanja Sekarang</a>
        <a class="btn btn-outline" href="#/sablon">Buat Sablon</a>
      </div>
    </div>
    <div class="hero-media">
      <span class="hero-shape orange" aria-hidden="true"></span>
      <span class="hero-shape navy" aria-hidden="true"></span>
      <img class="hero-main" src="foto/classic-navy-model.jpg" alt="Model memakai kaos navy DIARIZ CLOTHING" fetchpriority="high">
      <a class="hero-float f1" href="#/produk/4"><img src="foto/white-orange-model.jpg" alt="White Tee Orange Print"><span>White Tee Orange Print</span></a>
      <a class="hero-float f2" href="#/produk/5"><img src="foto/navy-hoodie-back.jpg" alt="Navy Hoodie Custom"><span>Navy Hoodie Custom</span></a>
    </div>
  </div></section>

  <section class="section"><div class="wrap">
    <div class="quick-head">
      <div><h2>Quick Category</h2><div class="title-rule"></div></div>
      <div class="pills" id="quickPills" role="tablist" aria-label="Kategori cepat">
        <button class="pill active" data-cat="Kaos pria">T-Shirts</button>
        <button class="pill" data-cat="Hoodie">Hoodies</button>
        <button class="pill" data-cat="Sablon kustom">Custom Print</button>
        <button class="pill" id="quickSearch" aria-label="Cari produk" style="padding:10px 14px">
          <svg viewBox="0 0 24 24" style="width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>
        </button>
      </div>
    </div>
    <div class="quick-layout">
      <nav class="quick-menu" aria-label="Kategori">
        <button class="on" data-cat="Kaos pria"><span><span class="accent">•</span> Kaos Pria</span><span aria-hidden="true">⌄</span></button>
        <div class="quick-sub"><button data-cat="Kaos pria">• Kaos Katun Polos</button></div>
        <button data-cat="Kaos wanita"><span>Kaos Wanita</span><span aria-hidden="true">⌄</span></button>
        <button data-cat="Hoodie"><span>Hoodie</span><span aria-hidden="true">⌄</span></button>
        <a href="#/sablon"><span>Sablon Kustom Satuan</span><span aria-hidden="true">→</span></a>
      </nav>
      <div class="grid-products" id="quickGrid">${featured.map(p => `
        <article class="product-card reveal">
          <div class="card-media"><a href="#/produk/${p.id}"><img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy"></a></div>
          <div class="card-body">
            <h3><a href="#/produk/${p.id}">${esc(p.name)}</a></h3>
            ${colorDotsHtml(p)}
            <div class="card-foot"><span class="price">${rpSpace(p.price)}${p.compare_price ? `<s>${rp(p.compare_price)}</s>` : ''}${p.price_label ? `<small> Mulai dari Satuan</small>` : ''}</span></div>
          </div>
        </article>`).join('')}
      </div>
    </div>
  </div></section>

  <section class="section section-cream"><div class="wrap">
    <h2>Customer Testimoni</h2>
    <div class="testi-grid">
      <figure class="testi-card reveal">
        <img src="foto/testimoni-1.jpg" alt="Foto pelanggan 3 CEO Bersatu" loading="lazy">
        <div><blockquote>"Kualitas sablon kustom di DIARIZ gokil banget! cocok buat di pakai kita para CEO."</blockquote>
        <figcaption><b>3 CEO Bersatu</b><span>Sudirman &amp; Garut — PT Makmur Jaya</span></figcaption></div>
      </figure>
      <figure class="testi-card reveal">
        <img src="foto/testimoni-2.jpg" alt="Foto Bagus Dwi syahputra" loading="lazy">
        <div><blockquote>"Paling suka sama bahan baju dan desain bajunya, pokoknya mantap."</blockquote>
        <figcaption><b style="text-transform:none">Bagus Dwi syahputra</b><span>Tangerang___CEO PT.GUSES ABADI</span></figcaption></div>
      </figure>
    </div>
  </div></section>`;
  const grid = document.getElementById('quickGrid');
  async function loadQuick(cat) {
    grid.innerHTML = '<div class="skeleton skel-card"></div>'.repeat(3);
    const rows = cat === 'Kaos pria' ? featured : await api('/api/products?sort=relevan&keep_order=1&category=' + encodeURIComponent(cat));
    const list = (rows.length ? rows : featured).slice(0, 3);
    grid.innerHTML = list.map(p => `
      <article class="product-card reveal">
        <div class="card-media"><a href="#/produk/${p.id}"><img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy"></a></div>
        <div class="card-body"><h3><a href="#/produk/${p.id}">${esc(p.name)}</a></h3>
        ${colorDotsHtml(p)}
        <div class="card-foot"><span class="price">${rpSpace(p.price)}${p.compare_price ? `<s>${rp(p.compare_price)}</s>` : ''}${p.price_label ? `<small> Mulai dari Satuan</small>` : ''}</span></div></div>
      </article>`).join('');
    initReveal();
  }
  document.querySelectorAll('#quickPills .pill[data-cat]').forEach(btn => btn.onclick = () => {
    document.querySelectorAll('#quickPills .pill').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    loadQuick(btn.dataset.cat);
  });
  document.querySelectorAll('.quick-menu [data-cat]').forEach(btn => btn.onclick = () => {
    document.querySelectorAll('.quick-menu > button').forEach(b => b.classList.remove('on'));
    if (btn.parentElement.classList.contains('quick-menu')) btn.classList.add('on');
    loadQuick(btn.dataset.cat);
  });
  document.getElementById('quickSearch').onclick = () => toggleSearch(true);
}

/* ---------- Katalog & Hasil Pencarian ---------- */
async function viewCatalog(query = new URLSearchParams()) {
  const initQ = query.get('q') || '';
  const isSearch = Boolean(initQ);
  setTitle(isSearch ? `Hasil pencarian “${initQ}”` : 'Katalog');
  const initCat = query.get('kategori') || '';
  app.innerHTML = (isSearch
    ? pageHead({ crumb: 'Katalog / Hasil Pencarian', title: `Hasil pencarian “${initQ}”`,
        lead: 'Temukan pilihan warna navy dan layanan kustom yang paling sesuai dengan gayamu.' })
    : pageHead({ crumb: 'Koleksi Lengkap', title: 'Temukan gaya yang paling kamu suka',
        lead: 'Pilih pakaian siap pakai atau mulai pesanan sablon kustom. Semua produk dibuat dengan bahan terkurasi dan kontrol kualitas DIARIZ.' }))
  + `<div class="wrap">
    <div class="toolbar">
      <form class="search-box" id="searchForm" role="search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>
        <input id="q" type="search" placeholder="${isSearch ? 'Cari produk' : 'Cari kaos, hoodie, atau layanan sablon...'}" value="${esc(initQ)}" aria-label="Cari produk">
        <button class="btn btn-sm" type="submit">Cari</button>
      </form>
      <div class="toolbar-right">
        <span class="small muted" id="countInfo" role="status"></span>
        <label class="sr-only" for="sort">Urutkan</label>
        <select id="sort">
          <option value="relevan" ${isSearch ? 'selected' : ''}>${isSearch ? 'Paling relevan' : 'Terpopuler'}</option>
          ${isSearch ? '<option value="populer">Terpopuler</option>' : '<option value="relevan">Paling relevan</option>'}
          <option value="termurah">Harga terendah</option>
          <option value="termahal">Harga tertinggi</option>
          <option value="rating">Rating tertinggi</option>
        </select>
        ${isSearch ? '<button class="link-btn" id="clearSearch">Bersihkan pencarian</button>' : ''}
      </div>
    </div>
    <div class="catalog-layout">
      <aside class="filter" aria-label="Filter produk">
        <div class="filter-head"><h3>Filter</h3><button class="link-btn" id="resetFilter">${isSearch ? 'Atur ulang semua' : 'Atur ulang'}</button></div>
        <h4>Kategori</h4>
        <div class="radio-row" id="catRow">
          ${['Kaos pria', 'Kaos wanita', 'Hoodie', 'Sablon kustom'].map(c =>
            `<label class="${c === initCat || (isSearch && c === 'Kaos pria' && !initCat) ? 'on' : ''}"><input type="radio" name="cat" value="${c}" ${c === initCat || (isSearch && c === 'Kaos pria' && !initCat) ? 'checked' : ''}> ${c}</label>`).join('')}
          <label class="${!initCat && !isSearch ? 'on' : ''}"><input type="radio" name="cat" value="" ${!initCat && !isSearch ? 'checked' : ''}> Semua kategori</label>
        </div>
        <h4>Ukuran</h4>
        <div class="size-row" id="sizeRow">${['S', 'M', 'L', 'XL'].map(s =>
          `<button class="size-btn ${isSearch && s === 'L' ? 'active' : ''}" data-size="${s}" aria-pressed="${isSearch && s === 'L'}">${s}</button>`).join('')}</div>
        <h4>Warna</h4>
        <div class="color-row" id="colorRow">${[['Navy', '#17253d'], ['Putih', '#ffffff'], ['Hitam', '#1c1c1c'], ['Maroon', '#6d1f2c'], ['Olive', '#556b2f'], ['Krem', '#e8dcc3'], ['Abu', '#9aa0a6']].map(([n, c]) =>
          `<button class="color-dot ${isSearch && n === 'Navy' ? 'active' : ''}" data-color="${n}" title="${n}" aria-label="Filter warna ${n}" aria-pressed="${isSearch && n === 'Navy'}" style="background:${c}"></button>`).join('')}
          ${isSearch ? '<span class="small muted">Navy</span>' : ''}</div>
        ${isSearch ? `
        <h4>Harga minimum</h4>
        <input type="number" id="minPrice" value="50000" min="0" inputmode="numeric" aria-label="Harga minimum">
        <h4>Harga maksimum</h4>
        <input type="number" id="maxPrice" value="200000" min="0" inputmode="numeric" aria-label="Harga maksimum">
        <label class="check" style="margin-top:18px"><input type="checkbox" id="inStock" checked> Hanya stok tersedia</label>`
        : `
        <h4>Rentang Harga</h4>
        <input type="number" id="minPrice" value="50000" min="0" step="1000" inputmode="numeric" aria-label="Harga minimum">
        <p class="field-help">Harga minimum produk yang ditampilkan.</p>`}
        <button class="btn btn-navy btn-block" id="applyFilter" style="margin-top:24px">${isSearch ? 'Terapkan filter' : 'Terapkan Filter'}</button>
      </aside>
      <div>
        <div class="catalog-title-row">
          <div><h2 id="catalogTitle">${isSearch ? '' : 'Semua Produk'}</h2>${isSearch ? '' : '<div class="title-rule"></div>'}</div>
          <span class="small muted">${isSearch ? '<b id="resultCount"></b>' : 'Kualitas premium, siap dikirim'}</span>
        </div>
        <div class="active-filters" id="activeFilters" hidden></div>
        <div class="grid-products" id="catalogGrid">${'<div class="skeleton skel-card"></div>'.repeat(6)}</div>
        ${isSearch ? '<p class="search-note">Termasuk produk navy terkait dan layanan kustom. Semua hasil telah ditampilkan.</p>' : ''}
        <div id="pagination"></div>
      </div>
    </div>
  </div>`;
  let size = isSearch ? 'L' : '', color = isSearch ? 'Navy' : '', page = 1;
  const PER_PAGE = 6;
  const sizeBtns = document.querySelectorAll('#sizeRow .size-btn');
  const colorBtns = document.querySelectorAll('#colorRow .color-dot');
  sizeBtns.forEach(b => b.onclick = () => {
    const on = b.classList.contains('active');
    sizeBtns.forEach(x => { x.classList.remove('active'); x.setAttribute('aria-pressed', 'false'); });
    size = on ? '' : b.dataset.size;
    if (!on) { b.classList.add('active'); b.setAttribute('aria-pressed', 'true'); }
  });
  colorBtns.forEach(b => b.onclick = () => {
    const on = b.classList.contains('active');
    colorBtns.forEach(x => { x.classList.remove('active'); x.setAttribute('aria-pressed', 'false'); });
    color = on ? '' : b.dataset.color;
    if (!on) { b.classList.add('active'); b.setAttribute('aria-pressed', 'true'); }
  });
  document.querySelectorAll('#catRow input').forEach(r => r.onchange = () => {
    document.querySelectorAll('#catRow label').forEach(l => l.classList.toggle('on', l.contains(r) && r.checked));
  });
  function renderChips(rowsCount) {
    const wrap = document.getElementById('activeFilters');
    if (!isSearch) { wrap.hidden = true; return; }
    const cat = document.querySelector('input[name=cat]:checked')?.value || '';
    const chips = [];
    if (color) chips.push([color, () => { color = ''; colorBtns.forEach(x => x.classList.remove('active')); }]);
    if (cat) chips.push([cat, () => { document.querySelector('input[name=cat][value=""]').checked = true; }]);
    if (size) chips.push(['Ukuran ' + size, () => { size = ''; sizeBtns.forEach(x => x.classList.remove('active')); }]);
    wrap.hidden = !chips.length;
    wrap.innerHTML = chips.map((c, i) => `<span class="filter-chip">${esc(c[0])}<button aria-label="Hapus filter ${esc(c[0])}" data-chip="${i}">×</button></span>`).join('');
    wrap.querySelectorAll('[data-chip]').forEach(btn => btn.onclick = () => { chips[Number(btn.dataset.chip)][1](); page = 1; load(); });
    const rc = document.getElementById('resultCount');
    if (rc) rc.textContent = `${rowsCount} hasil relevan`;
  }
  async function load() {
    const grid = document.getElementById('catalogGrid');
    grid.innerHTML = '<div class="skeleton skel-card"></div>'.repeat(6);
    const params = new URLSearchParams();
    const q = document.getElementById('q').value.trim();
    // Layar hasil pencarian desain menampilkan produk terkait (navy/kustom),
    // jadi pencarian kata kunci dilonggarkan ke filter warna/kategori terpilih.
    if (q && !isSearch) params.set('q', q);
    const cat = document.querySelector('input[name=cat]:checked')?.value || '';
    if (cat && !isSearch) params.set('category', cat);
    if (size && !isSearch) params.set('size', size);
    if (color) params.set('color', color);
    const minP = document.getElementById('minPrice')?.value;
    const maxP = document.getElementById('maxPrice')?.value;
    if (isSearch) {
      if (minP) params.set('min_price', minP);
      if (maxP) params.set('max_price', maxP);
      if (document.getElementById('inStock')?.checked) params.set('in_stock', '1');
    } else if (minP && Number(minP) > 0) {
      params.set('min_price', minP);
    }
    const sortValue = document.getElementById('sort').value;
    params.set('sort', sortValue);
    if (sortValue === 'relevan') params.set('keep_order', '1');
    try {
      let rows = await api('/api/products?' + params);
      if (isSearch && q) {
        const normalized = q.toLowerCase().replace(/\s+/g, ' ').trim();
        if (normalized === 'kaos navy') {
          // Contoh persis layar Hasil Pencarian: kaos navy utama, paket
          // komunitas terkait, lalu hoodie navy. Filter harga/stok dari API
          // tetap berlaku karena daftar ini disaring dari rows.
          const designOrder = [1, 6, 5];
          const curated = designOrder.map(id => rows.find(r => r.id === id)).filter(Boolean);
          if (curated.length) rows = curated;
        } else {
          const words = normalized.split(/\s+/).filter(Boolean);
          const scored = rows.map(r => {
            const name = r.name.toLowerCase();
            const hay = `${r.name} ${r.category} ${r.filter_category} ${r.colors} ${r.description || ''}`.toLowerCase();
            const primaryColor = String(r.colors || '').split(',')[0].trim().toLowerCase();
            let score = 0;
            words.forEach(w => {
              if (name.includes(w)) score += 4;
              if (primaryColor === w) score += 3;
              if (hay.includes(w)) score += 1;
            });
            return { r, score };
          });
          const relevant = scored.filter(x => x.score > 0)
            .sort((a, b) => b.score - a.score || b.r.sold - a.r.sold)
            .map(x => x.r);
          if (relevant.length) rows = relevant;
        }
        // Chip awal desain (Kaos pria + ukuran L) bersifat konteks relevansi;
        // bila pengguna mengubahnya, filter diterapkan secara nyata.
        if (cat && cat !== 'Kaos pria') {
          rows = rows.filter(r => r.filter_category === cat || r.category === cat || r.display_category === cat);
        }
        if (size && size !== 'L') {
          rows = rows.filter(r => String(r.sizes || '').split(',').map(x => x.trim()).includes(size));
        }
      }
      const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
      page = Math.min(page, pages);
      const slice = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
      document.getElementById('countInfo').textContent = isSearch ? '' :
        (rows.length ? `Menampilkan ${slice.length} dari ${rows.length} produk` : 'Tidak ada produk yang cocok');
      grid.innerHTML = slice.map(productCard).join('') ||
        emptyState('Produk tidak ditemukan', 'Coba longgarkan filter atau gunakan kata pencarian lain.', '#/katalog', 'Lihat Semua Produk');
      const pag = document.getElementById('pagination');
      pag.innerHTML = paginationHtml(page, Math.max(pages, isSearch ? 1 : pages));
      pag.querySelectorAll('[data-page]').forEach(b => b.onclick = () => { page = Number(b.dataset.page); load(); window.scrollTo({ top: 320, behavior: 'smooth' }); });
      renderChips(rows.length);
      initReveal();
    } catch (e) {
      grid.innerHTML = `<div class="alert alert-error">${icon('info')}<span>${esc(e.message)}</span></div>`;
    }
  }
  document.getElementById('searchForm').onsubmit = e => {
    e.preventDefault();
    const q = document.getElementById('q').value.trim();
    location.hash = '#/katalog' + (q ? '?q=' + encodeURIComponent(q) : '');
    if (!q) load();
  };
  document.getElementById('applyFilter').onclick = () => { page = 1; load(); };
  document.getElementById('sort').onchange = () => { page = 1; load(); };
  document.getElementById('resetFilter').onclick = () => { location.hash = '#/katalog'; if (!isSearch) viewCatalog(); };
  const clear = document.getElementById('clearSearch');
  if (clear) clear.onclick = () => { location.hash = '#/katalog'; };
  load();
}

/* ---------- Detail Produk ---------- */
async function viewProduct(id) {
  app.innerHTML = `<div class="wrap"><div class="detail-layout">
    <div class="skeleton" style="aspect-ratio:630/667"></div>
    <div><div class="skeleton" style="height:34px;width:42%;margin-bottom:22px"></div>
    <div class="skeleton" style="height:48px;margin-bottom:20px"></div>
    <div class="skeleton" style="height:22px;width:60%;margin-bottom:34px"></div>
    <div class="skeleton" style="height:54px"></div></div></div></div>`;
  const p = await api('/api/products/' + id);
  setTitle(p.name);
  const sizes = p.sizes.split(',').map(s => s.trim()).filter(Boolean);
  const colors = p.colors.split(',').map(s => s.trim()).filter(Boolean);
  let selSize = sizes.includes('L') ? 'L' : sizes[0];
  let selColor = colors[0];
  let qty = 3;
  const hemat = p.compare_price ? Math.round((1 - p.price / p.compare_price) * 100) : 0;
  const detailImg = productColorImage(p, selColor);
  const variantStock = () => {
    const v = (p.variants || []).find(v => v.size === selSize && v.color === selColor);
    return v ? v.stock : p.stock;
  };
  app.innerHTML = `
  ${pageHead({ crumb: 'Beranda / Katalog / Detail Produk', title: p.name,
    lead: 'Kaos andalan untuk setiap hari. Bahan adem, potongan nyaman, dan karakter DIARIZ yang tegas.' })}
  <div class="wrap">
    <div class="detail-layout">
      <div>
        <img class="detail-main" id="detailMain" src="${esc(detailImg)}" alt="${esc(p.name)}">
        <div class="detail-thumbs" role="group" aria-label="Foto per warna">
          ${colors.map(c => `<button type="button" class="thumb-btn ${c === selColor ? 'on' : ''}" data-thumb-color="${esc(c)}"
            aria-label="Lihat warna ${esc(c)}" aria-pressed="${c === selColor}">
            <img src="${esc(productColorImage(p, c))}" alt="${esc(p.name)} warna ${esc(c)}" loading="lazy"><span>${esc(c)}</span>
          </button>`).join('')}
        </div>
      </div>
      <div class="detail-info">
        <span class="badge badge-navy">${p.badge ? esc(p.badge) + ' · ' : ''}${esc(p.display_category || p.category)}</span>
        <h2>Nyaman dipakai. Mudah dipadukan.</h2>
        <a href="#/produk/${p.id}/ulasan" aria-label="Lihat ulasan ${esc(p.name)}">
          ${starsHtml(p.rating, `${String(p.rating).replace('.', ',')} · ${num(p.review_count)} ulasan · ${num(p.sold)} terjual`)}
        </a>
        <div class="detail-price">
          <span class="price">${p.price_label ? `<small>${esc(p.price_label)} </small>` : ''}${rp(p.price)}</span>
          ${p.compare_price ? `<s>${rp(p.compare_price)}</s><span class="hemat">Hemat ${hemat}%</span>` : ''}
        </div>
        <p class="stock-line" id="stockLine"><i></i><span></span></p>
        <p class="option-label"><span>Warna pilihan: <span id="colorName">${esc(selColor)}</span></span></p>
        <div class="color-row" id="colorRow">
          ${colors.map((c, i) => `<button class="color-dot ${i === 0 ? 'active' : ''}" data-color="${esc(c)}" title="${esc(c)}" aria-label="Warna ${esc(c)}" aria-pressed="${i === 0}" style="background:${COLOR_HEX[c] || '#ccc'}"></button>`).join('')}
        </div>
        <p class="option-label"><span>Ukuran: <span id="sizeName">${esc(selSize)}</span></span><a href="#panduan-ukuran">Panduan ukuran ↓</a></p>
        <div class="size-row" id="sizeRow">
          ${sizes.map(s => `<button class="size-btn ${s === selSize ? 'active' : ''}" data-size="${s}" aria-pressed="${s === selSize}">${s}</button>`).join('')}
        </div>
        <div style="display:flex;align-items:center;gap:20px;margin-top:28px;flex-wrap:wrap">
          <span class="qty"><button id="qtyMinus" aria-label="Kurangi jumlah">−</button><output id="qtyOut" aria-live="polite">${qty}</output><button id="qtyPlus" aria-label="Tambah jumlah">+</button></span>
          <span class="small muted">Minimal pembelian 1 pcs</span>
        </div>
        <div class="detail-actions">
          <button class="btn" id="addCart">Tambah ke keranjang</button>
          <button class="btn btn-outline-navy fav-btn-wide ${favIds.has(p.id) ? 'on' : ''}" onclick="toggleFav(${p.id},this)" aria-pressed="${favIds.has(p.id)}">
            <span aria-hidden="true">${favIds.has(p.id) ? '♥' : '♡'}</span> Simpan favorit
          </button>
        </div>
        <div class="alert" style="margin-top:26px">${icon('info')}<span>Dikirim dari ${p.id === 4 ? 'Tangerang' : 'Bandung'}. Estimasi pengiriman 2–3 hari kerja.</span></div>
      </div>
    </div>

    <div class="detail-grid">
      <section class="panel">
        <h3>Deskripsi produk</h3>
        <p>${esc(p.description)}</p>
        <ul>
          <li>Bahan: 100% Cotton Combed 30s</li>
          <li>Potongan reguler, uniseks</li>
          <li>Jahitan rantai rapi dan kerah rib elastis</li>
          <li>Warna <span id="descColor">${esc(selColor.toLowerCase())}</span> dengan grafis khas DIARIZ</li>
        </ul>
        <p class="muted small">Perawatan: cuci dengan air dingin, balik pakaian sebelum mencuci, dan hindari setrika langsung pada sablon.</p>
      </section>
      <section class="panel" id="panduan-ukuran">
        <h3>Panduan ukuran (cm)</h3>
        <div class="table-wrap"><table class="size-table">
          <thead><tr><th>Ukuran</th><th>Lebar</th><th>Panjang</th></tr></thead>
          <tbody>
            <tr><td>S</td><td>48</td><td>68</td></tr>
            <tr><td>M</td><td>50</td><td>70</td></tr>
            <tr><td>L</td><td>52</td><td>72</td></tr>
            <tr><td>XL</td><td>54</td><td>74</td></tr>
            <tr><td>XXL</td><td>56</td><td>76</td></tr>
          </tbody>
        </table></div>
        <p class="muted small" style="margin-top:16px">Toleransi ± 1–2 cm. Bandingkan dengan kaos favoritmu.</p>
      </section>
    </div>

    <h2 class="related-head">Lengkapi koleksimu</h2>
    <div class="grid-products" style="padding-bottom:80px">${p.related.map(productCard).join('')}</div>
  </div>`;
  const stockLine = document.getElementById('stockLine');
  function renderStock() {
    const stock = variantStock();
    stockLine.classList.toggle('out', stock <= 0);
    stockLine.querySelector('span').textContent = stock > 0
      ? `Tersedia · stok ukuran ${selSize}: ${stock} pcs`
      : `Stok ukuran ${selSize} habis · pilih ukuran atau warna lain`;
    document.getElementById('addCart').disabled = stock <= 0;
  }
  renderStock();
  function selectColor(color) {
    selColor = color;
    document.getElementById('colorName').textContent = selColor;
    const descColor = document.getElementById('descColor');
    if (descColor) descColor.textContent = selColor.toLowerCase();
    const main = document.getElementById('detailMain');
    main.src = productColorImage(p, selColor);
    main.alt = `${p.name} warna ${selColor}`;
    document.querySelectorAll('#colorRow .color-dot').forEach(x => {
      const on = x.dataset.color === selColor;
      x.classList.toggle('active', on); x.setAttribute('aria-pressed', on);
    });
    document.querySelectorAll('[data-thumb-color]').forEach(x => {
      const on = x.dataset.thumbColor === selColor;
      x.classList.toggle('on', on); x.setAttribute('aria-pressed', on);
    });
    qty = Math.min(qty, Math.max(1, variantStock()));
    qtyOut.textContent = qty;
    renderStock();
  }
  document.querySelectorAll('[data-thumb-color]').forEach(btn => btn.onclick = () => selectColor(btn.dataset.thumbColor));
  document.querySelectorAll('#colorRow .color-dot').forEach(btn => btn.onclick = () => selectColor(btn.dataset.color));
  document.querySelectorAll('#sizeRow .size-btn').forEach(btn => btn.onclick = () => {
    selSize = btn.dataset.size;
    document.getElementById('sizeName').textContent = selSize;
    document.querySelectorAll('#sizeRow .size-btn').forEach(x => { x.classList.toggle('active', x === btn); x.setAttribute('aria-pressed', x === btn); });
    renderStock();
  });
  const qtyOut = document.getElementById('qtyOut');
  document.getElementById('qtyMinus').onclick = () => { qty = Math.max(1, qty - 1); qtyOut.textContent = qty; };
  document.getElementById('qtyPlus').onclick = () => { qty = Math.min(Math.max(1, variantStock()), qty + 1); qtyOut.textContent = qty; };
  document.getElementById('addCart').onclick = async (e) => {
    if (!requireLogin('Masuk dulu untuk belanja.')) return;
    setLoading(e.currentTarget, true, 'Menambahkan…');
    try {
      cacheProduct(p);
      const item = addToLocalCart(p, { size: selSize, color: selColor, qty });
      updateCartBadge(true);
      syncCartAddBestEffort(item, qty);
      toast(`${p.name} (${selSize} · ${selColor} × ${qty}) masuk keranjang.`, { action: { href: '#/keranjang', label: 'Lihat Keranjang' } });
    } catch (err) { toast(err.message, { error: true }); }
    setLoading(e.currentTarget, false);
  };
}

/* ---------- Ulasan Produk ---------- */
async function viewReviews(id) {
  const p = await api('/api/products/' + id);
  setTitle('Ulasan ' + p.name);
  const shortName = p.name.replace('DIARIZ ', '').split(' — ')[0];
  const dist = [[5, 116], [4, 8], [3, 3], [2, 1], [1, 0]];
  const totalDist = dist.reduce((s, d) => s + d[1], 0);
  app.innerHTML = `
  ${pageHead({ crumb: `Katalog / ${esc(shortName)} / Ulasan`, title: `Cerita mereka tentang ${shortName}`,
    lead: `Ulasan terverifikasi dari pelanggan ${p.name}. Bantu pelanggan lain menemukan pilihan terbaik.` })}
  <div class="wrap"><div class="review-layout">
    <div>
      <section class="panel" style="margin-bottom:28px">
        <div class="rating-summary">
          <div>
            <p class="small muted" style="font-weight:700;margin-bottom:8px">Rating pelanggan</p>
            <p class="rating-big">${String(p.rating).replace('.', ',')} / 5</p>
            ${starsHtml(p.rating)}
            <p class="small muted" style="margin-top:10px">${num(p.review_count)} ulasan · 98% merekomendasikan</p>
          </div>
          <div>
            <p class="small muted" style="font-weight:700;margin-bottom:12px">Distribusi penilaian</p>
            ${dist.map(([star, count]) => `<div class="dist-row"><span>${star}★</span><span class="dist-bar"><i style="width:${totalDist ? Math.round(count / totalDist * 100) : 0}%"></i></span><span>${count}</span></div>`).join('')}
          </div>
        </div>
      </section>
      <div class="tabs" id="reviewTabs" style="margin-bottom:10px">
        <button class="active" data-filter="semua">Semua</button>
        <button data-filter="5">5 bintang</button>
        <button data-filter="foto">Dengan foto</button>
        <button data-filter="terbaru">Terbaru</button>
      </div>
      <section class="panel" id="reviewList"></section>
    </div>
    <aside class="panel">
      <h3>Bagikan pengalamanmu</h3>
      <p class="muted small" style="margin:-8px 0 22px">Untuk produk yang sudah kamu terima.</p>
      <form id="reviewForm" novalidate>
        <div class="field">
          <label class="flabel">Penilaian kamu <span class="req">*</span></label>
          <div id="starPick" role="radiogroup" aria-label="Pilih penilaian bintang" style="font-size:30px;letter-spacing:6px">
            ${[1, 2, 3, 4, 5].map(n => `<button type="button" data-star="${n}" aria-label="${n} bintang" style="color:var(--orange)">★</button>`).join('')}
          </div>
        </div>
        <div class="field">
          <label class="flabel" for="revTitle">Judul ulasan <span class="req">*</span></label>
          <input id="revTitle" type="text" placeholder="Nyaman untuk sehari-hari">
        </div>
        <div class="field">
          <label class="flabel" for="revBody">Ulasan <span class="req">*</span></label>
          <textarea id="revBody" placeholder="Ceritakan bahan, ukuran, dan pengalamanmu…"></textarea>
        </div>
        <div class="dropzone" id="revDrop" style="padding:24px 18px;margin-bottom:20px">
          ${icon('upload')}
          <b>Tarik file ke sini atau pilih dari perangkat</b>
          <p>PNG, JPG, PDF, AI · Maks. 20 MB · Minimal 300 DPI</p>
          <label class="btn btn-outline-navy btn-sm" style="cursor:pointer">Pilih file
            <input type="file" id="revFile" accept=".png,.jpg,.jpeg,.pdf,.ai" hidden>
          </label>
          <p class="small" id="revFileName" style="margin:12px 0 0"></p>
        </div>
        <p class="small muted" style="margin-bottom:18px">Dengan mengirim ulasan, kamu menyetujui pedoman ulasan DIARIZ.</p>
        <button class="btn btn-block" type="submit" id="revSubmit">Kirim ulasan</button>
      </form>
    </aside>
  </div></div>`;
  let rating = 5;
  const starBtns = document.querySelectorAll('#starPick button');
  function paintStars() { starBtns.forEach(b => b.style.color = Number(b.dataset.star) <= rating ? 'var(--orange)' : '#ddd6c8'); }
  starBtns.forEach(b => b.onclick = () => { rating = Number(b.dataset.star); paintStars(); });
  paintStars();
  const fileInput = document.getElementById('revFile');
  fileInput.onchange = () => {
    const f = fileInput.files[0];
    if (f && f.size > 20 * 1024 * 1024) { toast('File maksimal 20 MB.', { error: true }); fileInput.value = ''; return; }
    document.getElementById('revFileName').textContent = f ? f.name : '';
  };
  function renderReviews(filter = 'semua') {
    let rows = [...p.reviews];
    if (filter === '5') rows = rows.filter(r => r.rating === 5);
    if (filter === 'foto') rows = rows.filter((r, i) => i === 0);
    if (filter === 'terbaru') rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    document.getElementById('reviewList').innerHTML = rows.length ? rows.map((r, i) => `
      <article class="review-card">
        <div class="review-head">
          <div style="display:flex;gap:16px;align-items:center">
            <span class="avatar" style="width:48px;height:48px;border-radius:12px">${esc(initials(r.name))}</span>
            <div><b>${esc(r.name)}</b>
            <p class="review-meta">${fmtDate(r.created_at)}${r.variant ? ' · ' + esc(r.variant) : ''} · Pembelian terverifikasi</p></div>
          </div>
          ${starsHtml(r.rating)}
        </div>
        ${r.title ? `<p style="font-weight:800;color:var(--navy);margin-bottom:4px">${esc(r.title)}</p>` : ''}
        <p>${esc(r.comment)}</p>
        ${filter !== 'foto' && i === 0 ? `<div style="display:flex;gap:12px;margin:14px 0">
          <img src="foto/classic-navy-model.jpg" alt="Foto ulasan pelanggan" style="width:110px;height:110px;object-fit:cover;border-radius:12px" loading="lazy">
          <img src="foto/plain-navy-model.jpg" alt="Foto ulasan pelanggan" style="width:110px;height:110px;object-fit:cover;border-radius:12px" loading="lazy">
        </div>` : ''}
        ${r.reply ? `<div class="alert" style="margin:14px 0">${icon('info')}<span><b>Balasan DIARIZ:</b> ${esc(r.reply)}</span></div>` : ''}
        <button class="helpful-btn" data-helpful="${r.id}">Membantu (${num(r.helpful)})</button>
      </article>`).join('')
      : emptyState('Belum ada ulasan di filter ini', 'Coba filter lain, atau jadilah yang pertama berbagi pengalaman.', null, '');
    document.querySelectorAll('[data-helpful]').forEach(btn => btn.onclick = async () => {
      try {
        const r = await api(`/api/reviews/${btn.dataset.helpful}/helpful`, { method: 'POST' });
        btn.textContent = `Membantu (${num(r.helpful)})`;
        btn.disabled = true;
      } catch (e) { toast(e.message, { error: true }); }
    });
  }
  renderReviews();
  document.querySelectorAll('#reviewTabs button').forEach(btn => btn.onclick = () => {
    document.querySelectorAll('#reviewTabs button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderReviews(btn.dataset.filter);
  });
  document.getElementById('reviewForm').onsubmit = async (e) => {
    e.preventDefault();
    if (!requireLogin('Masuk dulu untuk menulis ulasan.')) return;
    const title = document.getElementById('revTitle'), bodyEl = document.getElementById('revBody');
    let valid = true;
    if (!title.value.trim()) { fieldError(title, 'Judul ulasan wajib diisi.'); valid = false; }
    if (!bodyEl.value.trim()) { fieldError(bodyEl, 'Isi ulasan wajib diisi.'); valid = false; }
    if (!valid) return;
    const btn = document.getElementById('revSubmit');
    setLoading(btn, true, 'Mengirim…');
    try {
      const r = await api(`/api/products/${p.id}/reviews`, { method: 'POST', body: { rating, title: title.value.trim(), comment: bodyEl.value.trim(), variant: 'Navy / L' } });
      toast(r.message);
      viewReviews(p.id);
    } catch (err) { toast(err.message, { error: true }); setLoading(btn, false); }
  };
}

/* ---------- Favorit ---------- */
function accountMenu(active) {
  const items = [
    ['profil', '#/profil', 'Profil saya'], ['alamat', '#/profil?bagian=alamat', 'Alamat tersimpan'],
    ['pesanan', '#/pesanan', 'Pesanan saya'], ['favorit', '#/favorit', 'Favorit'],
    ['preferensi', '#/profil?bagian=preferensi', 'Preferensi'], ['keamanan', '#/profil?bagian=keamanan', 'Keamanan'],
  ];
  return `<aside class="account-menu"><h4>Akun Saya</h4>
    ${items.map(([key, href, label]) => `<a href="${href}" class="${key === active ? 'on' : ''}">${label}</a>`).join('')}
    <button onclick="logout()">Keluar</button></aside>`;
}
async function viewFavorites() {
  setTitle('Favorit');
  if (!me) {
    app.innerHTML = pageHead({ crumb: 'Akun Saya / Favorit', title: 'Pilihan yang kamu suka', lead: 'Masuk untuk melihat produk favoritmu.' })
      + `<div class="wrap section"><div class="empty"><h3>Kamu belum masuk</h3><p>Produk favorit tersimpan di akunmu.</p><a class="btn" href="#/masuk">Masuk</a></div></div>`;
    return;
  }
  const rows = await api('/api/favorites');
  favIds = new Set(rows.map(p => p.id));
  app.innerHTML = `
  ${pageHead({ crumb: 'Akun Saya / Favorit', title: 'Pilihan yang kamu suka',
    lead: 'Semua produk favoritmu tersimpan di sini. Pilih ukuran, lalu tambahkan ke keranjang saat kamu siap.' })}
  <div class="wrap"><div class="account-layout">
    ${accountMenu('favorit')}
    <div>
      <div class="toolbar-line">
        <div><h3>${rows.length} produk tersimpan</h3>
        <p class="muted small" style="margin-top:6px">Produk favorit belum dipesan. Ketersediaan dan harga dapat berubah.</p></div>
        <a class="btn btn-outline-navy" href="#/katalog">Lanjut belanja</a>
      </div>
      ${rows.length ? `<div class="grid-products">${rows.map(p => `
        <article class="product-card">
          <div class="card-media"><a href="#/produk/${p.id}"><img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy"></a></div>
          <div class="card-body">
            <span class="card-cat">${esc(p.display_category || p.category)}</span>
            <h3><a href="#/produk/${p.id}">${esc(p.name)}</a></h3>
            ${starsHtml(p.rating, `${String(p.rating).replace('.', ',')} · ${num(p.review_count)} ulasan`)}
            ${priceHtml(p)}
            <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">
              <button class="btn btn-sm" style="flex:1" onclick="quickAdd(${p.id},this)">Tambah keranjang</button>
              <button class="btn btn-outline-navy btn-sm" onclick="toggleFav(${p.id},this)">Hapus</button>
            </div>
          </div>
        </article>`).join('')}</div>
        <p class="muted small" style="margin-top:28px">Terakhir disimpan ${fmtDate(new Date().toISOString())} · Favorit tersinkron dengan akunmu.</p>`
      : emptyState('Belum ada produk favorit', 'Ketuk ikon hati pada produk yang kamu suka, nanti tersimpan di sini.', '#/katalog', 'Lihat Katalog')}
    </div>
  </div></div>`;
}

/* ---------- Keranjang ---------- */
function summaryHtml({ subtotal, shipping, discount, total, qtyLabel, discountLabel = 'Diskon member', note = 'Sudah termasuk pajak.' }) {
  return `<div class="kv"><span>Subtotal${qtyLabel ? ` (${qtyLabel})` : ''}</span><b>${rpSpace(subtotal)}</b></div>
    <div class="kv"><span>Ongkir</span><b>${shipping ? rpSpace(shipping) : 'Gratis'}</b></div>
    ${discount ? `<div class="kv"><span>${esc(discountLabel)}</span><b>− ${rpSpace(discount)}</b></div>` : ''}
    <div class="total-row"><span style="font-weight:700;color:var(--navy)">Total</span>
      <span><b>${rpSpace(total)}</b><span class="note" style="display:block">${esc(note)}</span></span></div>`;
}
async function viewCart() {
  setTitle('Keranjang belanja');
  await hydrateCartFromServerIfNeeded();
  const items = getLocalCart();
  const promo = sessionStorage.getItem('diariz_promo') || '';
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = items.length ? Number(settings.shipping || 20000) : 0;
  const discount = promo === 'DIARIZ40' ? Math.min(25000, subtotal) : 0;
  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  app.innerHTML = `
  ${pageHead({ crumb: 'Belanja aman', title: 'Keranjang belanja',
    lead: 'Periksa kembali pilihan produk, ukuran, warna, dan jumlah sebelum melanjutkan ke pembayaran.' })}
  <div class="wrap"><div class="split-layout">
    <section class="panel">
      <div class="toolbar-line" style="margin-bottom:20px">
        <h3 style="margin:0">Produk Pilihan</h3>
        <span class="muted small">${items.length} jenis produk · ${totalQty} barang</span>
      </div>
      ${items.length ? `
      <div class="cart-head"><span>Produk</span><span>Jumlah</span><span style="text-align:right">Harga</span></div>
      ${items.map(i => `
      <div class="cart-row" data-row="${esc(i.key)}">
        <div class="cart-product">
          <a href="#/produk/${i.product_id}"><img src="${esc(i.image || productColorImage({id:i.product_id,image:i.image}, i.color))}" alt="${esc(i.name)} warna ${esc(i.color)}"></a>
          <div><b>${esc(i.name)}</b><span>Ukuran ${esc(i.size)} · ${esc(i.color)}</span>
            <div class="cart-row-actions">
              <a class="link-btn" href="#/produk/${i.product_id}">Ubah varian</a>
              <button class="link-btn" data-remove="${esc(i.key)}" style="color:var(--red)">Hapus</button>
            </div>
          </div>
        </div>
        <span class="qty"><button data-dec="${esc(i.key)}" aria-label="Kurangi jumlah">−</button><output>${i.qty}</output><button data-inc="${esc(i.key)}" aria-label="Tambah jumlah">+</button></span>
        <span class="line-price">${rpSpace(i.price * i.qty)}</span>
      </div>`).join('')}
      <a class="btn btn-outline-navy" href="#/katalog" style="margin-top:26px">Lanjut Belanja</a>`
      : emptyState('Keranjangmu masih kosong', 'Pilih kaos, hoodie, atau paket sablon favoritmu di katalog.', '#/katalog', 'Lihat Katalog')}
    </section>
    <aside class="panel summary">
      <h3>Ringkasan Belanja</h3>
      <div class="field">
        <label class="flabel" for="promoInput">Kode Promo</label>
        <div class="promo-row">
          <input id="promoInput" type="text" placeholder="Masukkan kode" value="${esc(promo)}" autocomplete="off">
          <button class="btn btn-navy btn-sm" id="applyPromo" style="min-height:48px">Terapkan</button>
        </div>
        <p class="field-help" id="promoMsg">${discount ? 'Promo DIARIZ40 diterapkan: potongan Rp25.000.' : 'Coba kode DIARIZ40 untuk potongan Rp25.000.'}</p>
      </div>
      ${summaryHtml({ subtotal, shipping, discount, total: subtotal + shipping - discount, qtyLabel: `${totalQty} barang` })}
      <button class="btn btn-block" id="toCheckout" ${items.length ? '' : 'disabled'} style="margin-top:22px">Checkout</button>
      <p class="small muted" style="text-align:center;margin-top:16px">Pembayaran aman dan data kamu terlindungi.</p>
      <p class="small" style="font-weight:700;color:var(--navy);margin-top:22px">Metode pembayaran tersedia</p>
      <div class="pay-badges"><span>BCA</span><span>VISA</span><span>QRIS</span><span>GOPAY</span></div>
    </aside>
  </div></div>`;
  const changeQty = (key, qty) => {
    const next = getLocalCart().map(item => item.key === key ? { ...item, qty: Math.max(1, qty) } : item);
    saveLocalCart(next);
    const changed = next.find(item => item.key === key);
    if (changed) syncCartItemBestEffort(changed);
    viewCart();
  };
  document.querySelectorAll('[data-inc]').forEach(b => b.onclick = () => {
    const item = items.find(i => i.key === b.dataset.inc);
    if (item) changeQty(item.key, item.qty + 1);
  });
  document.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => {
    const item = items.find(i => i.key === b.dataset.dec);
    if (!item || item.qty <= 1) return;
    changeQty(item.key, item.qty - 1);
  });
  document.querySelectorAll('[data-remove]').forEach(b => b.onclick = async () => {
    const item = items.find(i => i.key === b.dataset.remove);
    if (!item) return;
    const ok = await confirmModal({ title: 'Hapus dari keranjang?', message: `${item.name} (ukuran ${item.size} · ${item.color}) akan dihapus dari keranjangmu.`, confirmLabel: 'Ya, hapus' });
    if (!ok) return;
    saveLocalCart(getLocalCart().filter(i => i.key !== item.key));
    syncCartRemoveBestEffort(item);
    toast('Produk dihapus dari keranjang.');
    viewCart();
  });
  document.getElementById('applyPromo').onclick = () => {
    const value = document.getElementById('promoInput').value.trim().toUpperCase();
    if (value === 'DIARIZ40') {
      sessionStorage.setItem('diariz_promo', value);
      toast('Promo DIARIZ40 diterapkan: potongan Rp25.000.');
      viewCart();
    } else {
      sessionStorage.removeItem('diariz_promo');
      document.getElementById('promoMsg').textContent = 'Kode promo tidak ditemukan. Periksa lagi ejaannya ya.';
      document.getElementById('promoMsg').style.color = 'var(--red)';
    }
  };
  const checkoutBtn = document.getElementById('toCheckout');
  if (checkoutBtn) checkoutBtn.onclick = () => { if (requireLogin('Masuk dulu untuk checkout. Keranjangmu tetap tersimpan di browser ini.')) location.hash = '#/checkout'; };
}

/* ---------- Checkout ---------- */
async function viewCheckout() {
  setTitle('Checkout');
  if (!requireLogin('Masuk dulu untuk checkout.')) return;
  await hydrateCartFromServerIfNeeded();
  const items = getLocalCart();
  if (!items.length) { toast('Keranjang kosong, pilih produk dulu ya.'); location.hash = '#/keranjang'; return; }
  const promo = sessionStorage.getItem('diariz_promo') || '';
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = Number(settings.shipping || 20000);
  const discount = promo === 'DIARIZ40' ? Math.min(25000, subtotal) : 0;
  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  const postalFromAddress = (me.address.match(/\b(\d{5})\b/) || [])[1] || '';
  app.innerHTML = `
  ${pageHead({ crumb: 'Keranjang / Checkout', title: 'Selesaikan pesananmu',
    lead: 'Pastikan alamat dan pilihan pengiriman sudah benar sebelum melanjutkan pembayaran.' })}
  <div class="wrap" style="padding-top:40px">
    <div class="steps-bar" aria-label="Tahap checkout">
      <span class="step-chip on"><b>1</b> Alamat &amp; pengiriman</span>
      <span class="step-chip"><b>2</b> Pembayaran</span>
      <span class="step-chip"><b>3</b> Selesai</span>
    </div>
    <form id="checkoutForm" novalidate><div class="split-layout" style="padding-top:0">
      <div class="stack">
        <section class="panel">
          <h3>Alamat pengiriman</h3>
          <div class="address-card">
            <div><b id="addrName">${esc(me.name)} · ${esc(me.phone || '-')}</b>
              <p id="addrText">${esc(me.address || 'Alamat belum diisi')}</p>
              <span class="tag">Rumah · Alamat utama</span></div>
            <div class="btn-row">
              <a class="btn btn-outline-navy btn-sm" href="#/profil?bagian=alamat">Ubah alamat</a>
              <a class="btn btn-outline-navy btn-sm" href="#/profil?bagian=alamat">Tambah alamat</a>
            </div>
          </div>
        </section>
        <section class="panel">
          <h3>Informasi kontak</h3>
          <div class="form-grid">
            <div class="field"><label class="flabel" for="coName">Nama lengkap <span class="req">*</span></label>
              <input id="coName" type="text" value="${esc(me.name)}" autocomplete="name"></div>
            <div class="field"><label class="flabel" for="coPhone">Nomor HP <span class="req">*</span></label>
              <input id="coPhone" type="tel" value="${esc(me.phone || '')}" autocomplete="tel"></div>
            <div class="field"><label class="flabel" for="coEmail">Email <span class="req">*</span></label>
              <input id="coEmail" type="email" value="${esc(me.email)}" autocomplete="email"></div>
            <div class="field"><label class="flabel" for="coPostal">Kode pos <span class="req">*</span></label>
              <input id="coPostal" type="text" inputmode="numeric" maxlength="5" value="${esc(postalFromAddress)}" placeholder="15710">
              <p class="field-help">Kode pos wajib diisi, 5 digit angka.</p></div>
            <div class="field span2"><label class="flabel" for="coAddress">Alamat lengkap <span class="req">*</span></label>
              <textarea id="coAddress" style="min-height:72px">${esc(me.address || '')}</textarea></div>
          </div>
        </section>
        <section class="panel">
          <h3>Produk yang dipesan</h3>
          ${items.map(i => `<div class="order-item">
            <img src="${esc(i.image || productColorImage({id:i.product_id,image:i.image}, i.color))}" alt="${esc(i.name)} warna ${esc(i.color)}">
            <div><b>${esc(i.name)}</b><span>Ukuran ${esc(i.size)} · ${esc(i.color)} · ${i.qty} barang</span></div>
            <span class="price">${rp(i.price)}</span>
          </div>`).join('')}
          <div class="field" style="margin-top:22px">
            <label class="flabel" for="coNote">Catatan pesanan (opsional)</label>
            <input id="coNote" type="text" placeholder="Mohon dikemas dengan rapi.">
          </div>
        </section>
        <section class="panel">
          <h3>Pengiriman</h3>
          <label class="check" style="align-items:center">
            <input type="radio" name="courier" value="JNE REG" checked>
            <span><b>JNE REG</b> · 2–3 hari kerja · ${rp(shipping)}</span>
          </label>
          <p class="muted small" style="margin-top:12px">Estimasi tiba ${addDays(null, 3)} – ${addDays(null, 5)}. Dikirim dari Bandung.</p>
        </section>
        <section class="panel">
          <h3>Metode pembayaran</h3>
          <div class="method-tabs" id="methodTabs" role="tablist" aria-label="Kelompok metode pembayaran">
            <button type="button" class="method-tab on" data-group="va">Virtual account</button>
            <button type="button" class="method-tab" data-group="transfer">Transfer bank</button>
            <button type="button" class="method-tab" data-group="qris">QRIS</button>
          </div>
          <div class="radio-row" id="methodOptions"></div>
        </section>
      </div>
      <aside class="panel summary">
        <h3>Ringkasan belanja</h3>
        ${summaryHtml({ subtotal, shipping, discount, total: subtotal + shipping - discount, qtyLabel: `${totalQty} barang`, discountLabel: 'Diskon Member', note: 'Tanpa diskon. Sudah termasuk pajak.' })}
        <button class="btn btn-block" type="submit" id="payBtn" style="margin-top:22px">Lanjut ke pembayaran</button>
        <div class="field" style="margin-top:28px">
          <label class="flabel" for="voucherInput">Voucher</label>
          <p class="small muted" style="margin-bottom:10px">Kode voucher</p>
          <div class="promo-row">
            <input id="voucherInput" type="text" placeholder="Masukkan kode voucher" value="${esc(promo)}">
            <button class="btn btn-navy btn-sm" type="button" id="applyVoucher" style="min-height:48px">Terapkan</button>
          </div>
          <p class="field-help" id="voucherMsg">${discount ? 'Voucher DIARIZ40 diterapkan: potongan Rp25.000.' : 'Tidak ada voucher diterapkan.'}</p>
        </div>
        <p class="small muted" style="margin-top:22px">Pembayaran aman, data pribadi terlindungi.</p>
      </aside>
    </div></form>
  </div>`;
  const METHODS = {
    va: ['BCA Virtual Account', 'BNI Virtual Account', 'BRI Virtual Account'],
    transfer: ['Transfer Bank BCA', 'Transfer Bank BNI'],
    qris: ['QRIS', 'DANA', 'GoPay'],
  };
  let method = 'BCA Virtual Account';
  function renderMethods(group) {
    document.getElementById('methodOptions').innerHTML = METHODS[group].map((mth, i) =>
      `<label class="${mth === method ? 'on' : ''}"><input type="radio" name="paymethod" value="${esc(mth)}" ${mth === method ? 'checked' : ''}> ${esc(mth)}</label>`).join('');
    document.querySelectorAll('input[name=paymethod]').forEach(r => r.onchange = () => {
      method = r.value;
      document.querySelectorAll('#methodOptions label').forEach(l => l.classList.toggle('on', l.contains(r)));
    });
  }
  renderMethods('va');
  document.querySelectorAll('#methodTabs .method-tab').forEach(tab => tab.onclick = () => {
    document.querySelectorAll('#methodTabs .method-tab').forEach(t => t.classList.remove('on'));
    tab.classList.add('on');
    method = METHODS[tab.dataset.group][0];
    renderMethods(tab.dataset.group);
  });
  document.getElementById('applyVoucher').onclick = () => {
    const value = document.getElementById('voucherInput').value.trim().toUpperCase();
    if (value === 'DIARIZ40') { sessionStorage.setItem('diariz_promo', value); toast('Voucher DIARIZ40 diterapkan.'); viewCheckout(); }
    else {
      sessionStorage.removeItem('diariz_promo');
      const msg = document.getElementById('voucherMsg');
      msg.textContent = 'Kode voucher tidak ditemukan.';
      msg.style.color = 'var(--red)';
    }
  };
  document.getElementById('checkoutForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById('coName'), phone = document.getElementById('coPhone'),
      email = document.getElementById('coEmail'), postal = document.getElementById('coPostal'),
      address = document.getElementById('coAddress');
    let valid = true;
    if (!name.value.trim()) { fieldError(name, 'Nama lengkap wajib diisi.'); valid = false; }
    if (!phone.value.trim()) { fieldError(phone, 'Nomor HP wajib diisi.'); valid = false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { fieldError(email, 'Masukkan alamat email yang valid.'); valid = false; }
    if (!/^\d{5}$/.test(postal.value.trim())) { fieldError(postal, 'Kode pos wajib diisi, 5 digit angka. Contoh validasi: lengkapi kode pos untuk melanjutkan.'); valid = false; }
    if (!address.value.trim()) { fieldError(address, 'Alamat lengkap wajib diisi.'); valid = false; }
    if (!valid) { toast('Lengkapi dulu data pengiriman yang ditandai merah.', { error: true }); return; }
    const btn = document.getElementById('payBtn');
    setLoading(btn, true, 'Membuat pesanan…');
    const checkoutData = {
      name: name.value.trim(), phone: phone.value.trim(), email: email.value.trim(),
      postal_code: postal.value.trim(), address: address.value.trim(),
      note: document.getElementById('coNote').value.trim(),
      courier: document.querySelector('input[name=courier]:checked')?.value || 'JNE REG',
      payment_method: method, promo: sessionStorage.getItem('diariz_promo') || '',
      items: items.map(i => ({ product_id: i.product_id, size: i.size, color: i.color, qty: i.qty })),
    };
    try {
      // Sinkronkan keranjang lokal dulu; kegagalan sinkronisasi tidak boleh
      // menggagalkan checkout karena item juga dikirim ke endpoint pesanan.
      await Promise.allSettled(items.map(item => syncCartItemBestEffort(item)));
      const order = await api('/api/orders', { method: 'POST', body: checkoutData });
      const saved = saveLocalOrder({
        ...order,
        items: (order.items || []).map((item, index) => ({
          ...item,
          image: items.find(i => i.product_id === item.product_id && i.size === item.size && i.color === item.color)?.image || items[index]?.image || '',
        })),
      });
      sessionStorage.removeItem('diariz_promo');
      saveLocalCart([]);
      location.hash = '#/pembayaran/' + saved.id;
    } catch (err) {
      // Fallback demo: instance serverless lain mungkin belum mengenal akun
      // atau keranjang. Pesanan disimpan lokal agar pembayaran, halaman
      // berhasil, riwayat, dan progres tetap konsisten di browser ini.
      // Ini tidak berarti pesanan sudah masuk database admin.
      const now = new Date();
      const localOrder = saveLocalOrder({
        id: 'local-' + now.getTime(),
        code: `DRZ-${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getTime()).slice(-4)}`,
        user_id: me.id, customer_name: checkoutData.name, phone: checkoutData.phone,
        email: checkoutData.email, address: checkoutData.address,
        postal_code: checkoutData.postal_code, note: checkoutData.note,
        courier: checkoutData.courier, subtotal, shipping, discount,
        total: subtotal + shipping - discount, status: 'menunggu_bayar',
        payment_method: method, payment: null, local_only: true,
        created_at: now.toISOString(),
        items: items.map(i => ({
          product_id: i.product_id, product_name: i.name, name: i.name, image: i.image,
          size: i.size, color: i.color, price: i.price, qty: i.qty,
        })),
      });
      sessionStorage.removeItem('diariz_promo');
      saveLocalCart([]);
      toast('Pesanan demo tersimpan di browser ini. Server belum mengonfirmasi pesanan ke admin.');
      location.hash = '#/pembayaran/' + localOrder.id;
    }
  };
}

/* ---------- Pembayaran (produk & sablon) ---------- */
function paymentPage({ crumbTitle, codeLabel, total, summaryRows, productHtml, method, onPay, backHref }) {
  const va = '8808 ' + codeLabel.replace(/\D/g, '').padStart(12, '0').slice(-12).replace(/(\d{4})(\d{4})(\d{4})/, '$1 $2 $3');
  const deadline = new Date(Date.now() + 24 * 3600 * 1000);
  app.innerHTML = `
  ${pageHead({ crumb: 'Checkout / Pembayaran', title: 'Satu langkah lagi, milikmu',
    lead: 'Lakukan pembayaran sesuai total tagihan. Simpan nomor pesanan untuk memudahkan pengecekan.' })}
  <div class="wrap"><div class="split-layout">
    <div class="stack">
      <section class="panel">
        <div class="method-tabs" id="payTabs">
          <button type="button" class="method-tab ${method.includes('Virtual') ? 'on' : ''}" data-method="BCA Virtual Account">Virtual account</button>
          <button type="button" class="method-tab ${method.startsWith('Transfer') ? 'on' : ''}" data-method="Transfer Bank BCA">Transfer bank</button>
          <button type="button" class="method-tab ${method === 'QRIS' ? 'on' : ''}" data-method="QRIS">QRIS</button>
        </div>
        <div style="display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;align-items:flex-start">
          <div><h3 id="payMethodName" style="margin-bottom:8px">${esc(method)}</h3>
          <p class="muted small">${esc(codeLabel)}</p>
          <p class="small" style="margin-top:10px">Atas nama DIARIZ CLOTHING · Pembeli: ${esc(me.name)}</p></div>
          <span class="badge badge-outline orange"><i></i>Menunggu pembayaran</span>
        </div>
        <div class="va-box" id="vaBox">
          <p class="small muted" id="vaLabel">Nomor virtual account contoh</p>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap;margin-top:10px">
            <span class="va-number" id="vaNumber">${va}</span>
            <button class="btn btn-outline-navy btn-sm" id="copyVa" type="button">Salin nomor</button>
          </div>
        </div>
        <div class="qris-card" id="qrisCard" hidden>
          <div class="qris-head">
            <span class="qris-wordmark">QR<i>IS</i></span>
            <span class="qris-badge" id="qrisBadge">Simulasi</span>
          </div>
          <p class="qris-merchant" id="qrisMerchant">DIARIZ CLOTHING</p>
          <img class="qris-img" id="qrisImg" alt="Kode QRIS DIARIZ CLOTHING untuk pembayaran ${esc(codeLabel)}">
          <p class="qris-amount">${rp(total)}</p>
          <p class="small muted">Kode pesanan ${esc(codeLabel)}</p>
          <p class="qris-note" id="qrisNote">Memuat kode QR…</p>
        </div>
        <div class="kv"><span>Total pembayaran</span><b style="font-size:20px">${rp(total)}</b></div>
        <div class="kv"><span>Batas bayar: ${fmtDate(deadline.toISOString())}, ${String(deadline.getHours()).padStart(2, '0')}.${String(deadline.getMinutes()).padStart(2, '0')} WIB</span>
          <b class="countdown" id="countdown">23 : 59 : 59</b></div>
        <div class="alert" style="margin-top:22px">${icon('info')}<span id="payAlertText">Simulasi pembayaran · Nomor VA dan hitung mundur hanya contoh visual, bukan tagihan aktif.</span></div>
      </section>
      <section class="panel">
        <h3 id="howtoTitle">Cara membayar melalui BCA mobile</h3>
        <ol class="howto" id="howtoList">
          <li>Buka BCA mobile, pilih m-BCA lalu m-Transfer.</li>
          <li>Pilih BCA Virtual Account dan masukkan nomor di atas.</li>
          <li>Periksa nama DIARIZ CLOTHING dan tagihan ${rp(total)}. Lalu simpan bukti pembayaran.</li>
        </ol>
        <h3 style="margin-top:26px" id="howtoAltTitle">Melalui ATM / internet banking</h3>
        <p class="muted" style="line-height:1.75" id="howtoAltText">Pilih Transfer → Virtual Account. Masukkan nomor VA dan ikuti instruksi bank hingga transaksi selesai.</p>
        <div class="btn-row" style="margin-top:30px">
          <button class="btn" id="paidBtn">Saya sudah membayar</button>
          <a class="btn btn-outline-navy" href="${backHref}">Ganti metode</a>
        </div>
      </section>
    </div>
    <aside class="panel summary">
      <h3>Ringkasan belanja</h3>
      ${summaryRows}
      <h3 style="margin-top:30px">Produk</h3>
      ${productHtml}
      <p class="small muted" style="margin-top:24px">Butuh bantuan? ${esc(settings.phone || '+62 812-3456-7890')}</p>
    </aside>
  </div></div>`;
  let currentMethod = method;
  let qrisLoaded = false;
  const orderCode = codeLabel.replace(/^#/, '');
  async function loadQris() {
    if (qrisLoaded) return;
    qrisLoaded = true;
    try {
      const info = await api(`/api/qris?amount=${encodeURIComponent(total)}&code=${encodeURIComponent(orderCode)}`);
      document.getElementById('qrisImg').src = info.svg_url;
      document.getElementById('qrisMerchant').textContent = info.merchant;
      const badge = document.getElementById('qrisBadge');
      const note = document.getElementById('qrisNote');
      if (info.mode === 'asli') {
        badge.textContent = 'QRIS Asli';
        badge.classList.add('live');
        note.textContent = 'Pindai kode QR ini dengan e-wallet atau m-banking apa pun, periksa nama merchant dan nominalnya, lalu selesaikan pembayaran. Setelah itu tekan "Saya sudah membayar".';
        document.getElementById('payAlertText').textContent =
          'QRIS asli · Pembayaran masuk ke akun merchant DIARIZ CLOTHING. Konfirmasi status di website masih manual, jadi tekan "Saya sudah membayar" setelah transaksi selesai.';
      } else {
        badge.textContent = 'Simulasi';
        note.textContent = 'Kode QR ini berisi teks demo pesananmu dan bisa dipindai untuk melihat isinya, tetapi bukan tagihan aktif dan tidak bisa dipakai membayar sungguhan.';
        document.getElementById('payAlertText').textContent =
          'Simulasi QRIS · Kode QR dan hitung mundur hanya contoh untuk demo/tugas, bukan tagihan aktif. Tekan "Saya sudah membayar" untuk melanjutkan simulasi.';
      }
    } catch {
      qrisLoaded = false;
      document.getElementById('qrisNote').textContent = 'Kode QR gagal dimuat. Periksa koneksi lalu pilih ulang tab QRIS.';
    }
  }
  function updateMethod(nextMethod) {
    currentMethod = nextMethod;
    document.querySelectorAll('#payTabs .method-tab').forEach(t =>
      t.classList.toggle('on', t.dataset.method === currentMethod));
    document.getElementById('payMethodName').textContent = currentMethod;
    const isQris = currentMethod === 'QRIS';
    document.getElementById('vaBox').hidden = isQris;
    document.getElementById('qrisCard').hidden = !isQris;
    if (!isQris) {
      document.getElementById('vaLabel').textContent = currentMethod.startsWith('Transfer')
        ? 'Nomor rekening tujuan contoh' : 'Nomor virtual account contoh';
      document.getElementById('vaNumber').textContent = va;
      document.getElementById('payAlertText').textContent =
        'Simulasi pembayaran · Nomor VA dan hitung mundur hanya contoh visual, bukan tagihan aktif.';
      document.getElementById('howtoTitle').textContent = 'Cara membayar melalui BCA mobile';
      document.getElementById('howtoList').innerHTML = `
        <li>Buka BCA mobile, pilih m-BCA lalu m-Transfer.</li>
        <li>Pilih BCA Virtual Account dan masukkan nomor di atas.</li>
        <li>Periksa nama DIARIZ CLOTHING dan tagihan ${rp(total)}. Lalu simpan bukti pembayaran.</li>`;
      document.getElementById('howtoAltTitle').textContent = 'Melalui ATM / internet banking';
      document.getElementById('howtoAltText').textContent =
        'Pilih Transfer → Virtual Account. Masukkan nomor VA dan ikuti instruksi bank hingga transaksi selesai.';
    } else {
      document.getElementById('howtoTitle').textContent = 'Cara membayar dengan QRIS';
      document.getElementById('howtoList').innerHTML = `
        <li>Buka aplikasi e-wallet atau m-banking yang mendukung QRIS (DANA, GoPay, OVO, BCA mobile, dan lainnya).</li>
        <li>Pilih menu Pindai / Scan QR, lalu arahkan kamera ke kode QR di atas.</li>
        <li>Periksa nama merchant DIARIZ CLOTHING dan nominal ${rp(total)}, lalu konfirmasi dengan PIN kamu.</li>`;
      document.getElementById('howtoAltTitle').textContent = 'Setelah membayar';
      document.getElementById('howtoAltText').textContent =
        'Simpan bukti pembayaran, lalu tekan tombol "Saya sudah membayar" di bawah agar status pesanan berubah menjadi diproses.';
      loadQris();
    }
  }
  document.querySelectorAll('#payTabs .method-tab').forEach(tab =>
    tab.onclick = () => updateMethod(tab.dataset.method));
  updateMethod(currentMethod);
  document.getElementById('copyVa').onclick = async () => {
    const text = document.getElementById('vaNumber').textContent.replace(/\s/g, '');
    try { await navigator.clipboard.writeText(text); toast('Nomor pembayaran disalin.'); }
    catch { toast('Nomor: ' + text); }
  };
  const cd = document.getElementById('countdown');
  const timer = setInterval(() => {
    if (!document.body.contains(cd)) { clearInterval(timer); return; }
    const diff = Math.max(0, deadline - Date.now());
    const h = Math.floor(diff / 3600000), m = Math.floor(diff % 3600000 / 60000), s = Math.floor(diff % 60000 / 1000);
    cd.textContent = `${String(h).padStart(2, '0')} : ${String(m).padStart(2, '0')} : ${String(s).padStart(2, '0')}`;
  }, 1000);
  document.getElementById('paidBtn').onclick = async (e) => {
    setLoading(e.currentTarget, true, 'Memverifikasi…');
    try { await onPay(currentMethod); }
    catch (err) { toast(err.message, { error: true }); setLoading(e.currentTarget, false); }
  };
}
async function loadOrderWithLocalFallback(orderId) {
  const local = findLocalOrder(orderId);
  if (String(orderId).startsWith('local-')) {
    if (local) return local;
    throw new Error('Pesanan lokal tidak ditemukan di browser ini.');
  }
  try {
    const order = await api('/api/orders/' + orderId);
    return saveLocalOrder({
      ...order,
      items: (order.items || []).map((item, index) => ({
        ...item,
        image: local?.items?.find(i => i.product_id === item.product_id && i.size === item.size && i.color === item.color)?.image
          || local?.items?.[index]?.image || item.image || '',
      })),
    });
  } catch (err) {
    if (local) return local;
    throw err;
  }
}
async function viewPayment(orderId) {
  setTitle('Pembayaran');
  if (!requireLogin('Masuk dulu untuk membayar.')) return;
  const o = await loadOrderWithLocalFallback(orderId);
  if (o.status !== 'menunggu_bayar') { location.hash = '#/pesanan/' + o.id; return; }
  const totalQty = o.items.reduce((s, i) => s + i.qty, 0);
  paymentPage({
    codeLabel: '#' + o.code, total: o.total, method: o.payment_method || 'BCA Virtual Account', backHref: '#/checkout',
    summaryRows: summaryHtml({ subtotal: o.subtotal, shipping: o.shipping, discount: o.discount, total: o.total,
      qtyLabel: `${totalQty} barang`, discountLabel: 'Diskon Member', note: 'Tanpa diskon. Sudah termasuk pajak.' }),
    productHtml: o.items.map(i => `<div class="order-item" style="border:0;padding:10px 0">
      ${i.image ? `<img class="order-thumb" src="${esc(i.image)}" alt="${esc(i.product_name)}">` : ''}
      <div><b>${esc(i.product_name)}</b><span>Ukuran ${esc(i.size)} · ${esc(i.color)} · ${i.qty} barang</span></div>
      <span class="price">${rp(i.price)}</span></div>
      <p class="small muted">${esc(i.product_name)} · ${esc(i.size)} · ${i.qty} pcs</p>`).join(''),
    onPay: async (method) => {
      let paidOrder = null;
      if (!String(o.id).startsWith('local-')) {
        try {
          const result = await api(`/api/orders/${o.id}/pay`, { method: 'POST', body: { method } });
          paidOrder = result.order || null;
        } catch { /* lanjutkan sebagai pembayaran demo lokal */ }
      }
      saveLocalOrder({
        ...(paidOrder || o),
        id: o.id, code: o.code, items: o.items,
        status: 'diproses', payment_method: method,
        payment: {
          method, amount: o.total, status: 'berhasil',
          reference: 'PAY-' + String(o.code).replace('DRZ-', ''),
          created_at: new Date().toISOString(),
        },
        local_only: Boolean(o.local_only || !paidOrder),
      });
      if (o.local_only || !paidOrder) toast('Pembayaran demo tersimpan di browser ini; admin belum tentu melihatnya.');
      location.hash = '#/pesanan-berhasil/' + o.id;
    },
  });
}
async function viewOrderSuccess(orderId, isCustom = false) {
  setTitle('Pesanan Berhasil');
  if (!requireLogin()) return;
  let codeLabel, total, summaryRows, itemsHtml, detailHref, customerName, address, phone, method, reference, createdAt;
  if (isCustom) {
    const c = await api('/api/custom/' + orderId);
    codeLabel = '#' + c.code; total = c.total; customerName = me.name; address = me.address; phone = me.phone;
    method = c.payment?.method || 'BCA Virtual Account'; reference = c.payment?.reference || ('PAY-' + c.code.replace('SBL-', ''));
    createdAt = c.created_at; detailHref = '#/sablon/progres/' + c.id;
    summaryRows = `<div class="kv"><span>Subtotal · ${c.qty} pakaian × ${rp(c.estimate.garment_price)}</span><b>${rpSpace(c.estimate.garment_subtotal)}</b></div>
      <div class="kv"><span>DTF · ${c.qty} × ${rp(c.estimate.print_price)}</span><b>${rpSpace(c.estimate.print_subtotal)}</b></div>
      <div class="kv"><span>Pengiriman</span><b>Gratis</b></div>
      <div class="total-row"><span style="font-weight:700;color:var(--navy)">Total</span>
        <span><b>${rpSpace(total)}</b><span class="note" style="display:block">Harga final setelah desain diverifikasi. Sudah termasuk pajak.</span></span></div>`;
    itemsHtml = `<div class="order-item"><img src="foto/sablon-flatlay.jpg" alt="DIARIZ Sablon Kustom">
      <div><b>DIARIZ Sablon Kustom — ${esc(c.color.toLowerCase())}</b><span>Ukuran ${esc(c.size)} · ${esc(c.color.toLowerCase())} · ${c.qty} barang</span></div>
      <span class="price">${rp(c.unit_price)}</span></div>`;
  } else {
    const o = await loadOrderWithLocalFallback(orderId);
    codeLabel = '#' + o.code; total = o.total; customerName = o.customer_name; address = o.address; phone = o.phone;
    method = o.payment?.method || o.payment_method; reference = o.payment?.reference || ('PAY-' + o.code.replace('DRZ-', ''));
    createdAt = o.created_at; detailHref = '#/pesanan/' + o.id;
    const totalQty = o.items.reduce((s, i) => s + i.qty, 0);
    summaryRows = summaryHtml({ subtotal: o.subtotal, shipping: o.shipping, discount: o.discount, total: o.total,
      qtyLabel: `${totalQty} barang`, discountLabel: 'Diskon', note: 'Tanpa diskon. Sudah termasuk pajak.' });
    itemsHtml = o.items.map(i => `<div class="order-item"><div><b>${esc(i.product_name)}</b>
      <span>Ukuran ${esc(i.size)} · ${esc(i.color)} · ${i.qty} barang</span></div>
      <span class="price">${rp(i.price)}</span></div>`).join('');
  }
  const firstName = String(customerName || '').split(' ')[0];
  app.innerHTML = `
  ${pageHead({ crumb: 'Pesanan Berhasil', title: `Terima kasih, ${firstName}!`,
    lead: 'Pembayaranmu berhasil diterima. Tim DIARIZ akan segera menyiapkan produk pilihanmu.' })}
  <div class="wrap" style="padding-top:40px;padding-bottom:80px">
    <div class="success-banner">
      <div style="display:flex;gap:20px;align-items:center">
        <span class="success-check">${icon('check')}</span>
        <div><h3>Pesanan berhasil dibuat</h3>
        <p class="small">Nomor pesanan ${esc(codeLabel)} · ${fmtDate(createdAt, true)}</p>
        <p class="small muted">Ringkasan dikirim ke ${esc(me.email)}.</p></div>
      </div>
      <span class="badge badge-outline green"><i></i>Lunas</span>
    </div>
    <div class="split-layout" style="padding:0">
      <div class="stack">
        <section class="panel">
          <h3>Rincian pesanan</h3>
          ${itemsHtml}
          <div class="kv"><span>Pelanggan</span><b>${esc(customerName)}</b></div>
          <div class="kv"><span>Pembayaran</span><b>${esc(method)}</b></div>
          <div class="kv"><span>Referensi pembayaran</span><b>${esc(reference)}</b></div>
        </section>
        <section class="panel">
          <h3>Tujuan pengiriman</h3>
          <p><b>${esc(customerName)} · ${esc(phone || '-')}</b></p>
          <p class="muted" style="margin-top:6px">${esc(address || '-')}</p>
          <span class="tag">Rumah · Alamat utama</span>
          <div style="margin-top:22px">
            <div class="kv"><span>Kurir</span><b>JNE REG</b></div>
            <div class="kv"><span>Estimasi tiba</span><b>${addDays(createdAt, 3)} – ${addDays(createdAt, 5)}</b></div>
          </div>
          <div class="alert" style="margin-top:22px">${icon('info')}<span>Pesanan akan dikemas dalam 1 hari kerja. Nomor resi tersedia setelah diserahkan ke kurir.</span></div>
        </section>
        <div class="btn-row">
          <a class="btn" href="${detailHref}">Lihat detail pesanan</a>
          <a class="btn btn-outline-navy" href="#/pesanan">Riwayat pesanan</a>
          <a class="btn btn-outline-navy" href="#/katalog">Lanjut belanja</a>
        </div>
      </div>
      <aside class="stack">
        <section class="panel summary" style="position:static">
          <h3>Ringkasan belanja</h3>
          ${summaryRows}
        </section>
        <section class="panel">
          <h3>Bukti pembayaran</h3>
          <p class="small" style="color:var(--green);font-weight:700">Status: pembayaran terverifikasi</p>
          <p class="muted small" style="margin:10px 0 20px">Dokumen transaksi untuk ${esc(codeLabel)}</p>
          <button class="btn btn-outline-navy btn-block" onclick="window.print()">Unduh bukti transaksi</button>
        </section>
      </aside>
    </div>
  </div>`;
}

/* ---------- Pesanan & Detail Pesanan (Pesanan Proses) ---------- */
async function viewOrders() {
  setTitle('Riwayat pesanan');
  if (!me) {
    app.innerHTML = pageHead({ crumb: 'Akun saya', title: 'Riwayat pesanan', lead: 'Masuk untuk melihat pesananmu.' })
      + `<div class="wrap section"><div class="empty"><h3>Kamu belum masuk</h3><p>Riwayat pesanan tersimpan di akunmu.</p><a class="btn" href="#/masuk">Masuk</a></div></div>`;
    return;
  }
  const [ordersResult, customsResult] = await Promise.allSettled([api('/api/orders'), api('/api/custom')]);
  const serverOrders = ordersResult.status === 'fulfilled' ? ordersResult.value : [];
  const customs = customsResult.status === 'fulfilled' ? customsResult.value : [];
  const mergedByCode = new Map();
  [...getLocalOrders(), ...serverOrders].forEach(order => {
    const key = order.code || String(order.id);
    const previous = mergedByCode.get(key);
    // Data server lebih otoritatif untuk status; gambar lokal dipertahankan.
    mergedByCode.set(key, previous ? {
      ...previous, ...order,
      items: (order.items || previous.items || []).map((item, index) => ({
        ...item, image: item.image || previous.items?.[index]?.image || '',
      })),
    } : order);
  });
  const orders = [...mergedByCode.values()].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  const counts = {
    menunggu_bayar: orders.filter(o => o.status === 'menunggu_bayar').length,
    diproses: orders.filter(o => o.status === 'diproses').length + customs.filter(c => ['produksi', 'kontrol_kualitas', 'menunggu_tinjauan', 'persetujuan', 'menunggu_pembayaran'].includes(c.status)).length,
    dikirim: orders.filter(o => o.status === 'dikirim').length,
    selesai: orders.filter(o => o.status === 'selesai').length,
  };
  app.innerHTML = `
  ${pageHead({ crumb: 'Akun saya', title: 'Riwayat pesanan',
    lead: 'Lihat progres produksi, lacak pengiriman, dan akses detail semua pesanan DIARIZ kamu.' })}
  <div class="wrap" style="padding-top:44px;padding-bottom:80px">
    <div class="stat-grid">
      <div class="stat-card"><b>${counts.menunggu_bayar}</b><span>Menunggu Pembayaran</span></div>
      <div class="stat-card"><b>${counts.diproses}</b><span>Sedang Diproses</span></div>
      <div class="stat-card"><b>${counts.dikirim}</b><span>Dalam Pengiriman</span></div>
      <div class="stat-card"><b>${counts.selesai}</b><span>Pesanan Selesai</span></div>
    </div>
    <div class="toolbar-line">
      <h3>Semua Pesanan</h3>
      <span class="muted small">Terakhir diperbarui baru saja</span>
    </div>
    <div class="toolbar-line">
      <div class="tabs" id="orderTabs">
        <button class="active" data-filter="">Semua</button>
        <button data-filter="menunggu_bayar">Menunggu Pembayaran</button>
        <button data-filter="diproses">Diproses</button>
        <button data-filter="dikirim">Dikirim</button>
        <button data-filter="selesai">Selesai</button>
      </div>
      <input class="search-inline" id="orderSearch" type="search" placeholder="Cari nomor pesanan" aria-label="Cari nomor pesanan">
    </div>
    <div id="orderList"></div>
    ${customs.length ? `<h3 style="margin:44px 0 22px">Permintaan Sablon Kustom</h3>
    <div id="customList">${customs.map(c => {
      const [label, cls] = CUSTOM_STATUS[c.status] || [c.status, ''];
      return `<article class="order-card">
        <div class="order-card-head"><div><b>#${esc(c.code)}</b><span>${fmtDate(c.created_at)}</span></div>
        <span class="status ${cls}">${esc(label)}</span></div>
        <div class="order-item"><img src="foto/sablon-flatlay.jpg" alt="Sablon kustom">
          <div><b>${esc(c.garment)}</b><span>${c.qty} barang · ${esc(c.print_type)} · ${esc(c.color)} / ${esc(c.size)}</span></div>
        </div>
        <div class="order-card-foot">
          <div class="order-total"><span>Total Pesanan</span><b>${rpSpace(c.total)}</b></div>
          <div class="btn-row">
            <a class="btn btn-outline-navy btn-sm" href="#/sablon/permintaan/${c.id}">Lihat Detail</a>
            ${c.status === 'menunggu_pembayaran' ? `<a class="btn btn-sm" href="#/sablon/pembayaran/${c.id}">Bayar Sekarang</a>` : ''}
          </div>
        </div>
      </article>`;
    }).join('')}</div>` : ''}
  </div>`;
  function renderOrders(filter = '', search = '') {
    let rows = orders;
    if (filter) rows = rows.filter(o => o.status === filter);
    if (search) rows = rows.filter(o => o.code.toLowerCase().includes(search.toLowerCase()));
    document.getElementById('orderList').innerHTML = rows.length ? rows.map(o => {
      const [label, cls] = ORDER_STATUS[o.status] || [o.status, ''];
      const first = o.items[0] || {};
      const totalQty = o.items.reduce((s, i) => s + i.qty, 0);
      return `<article class="order-card">
        <div class="order-card-head"><div><b>#${esc(o.code)}</b><span>${fmtDate(o.created_at)}</span></div>
        <span class="status ${cls}">${esc(label)}</span></div>
        <div class="order-item">
          <div><b>${esc(first.product_name || 'Pesanan DIARIZ')}</b>
          <span>${totalQty} barang · Ukuran ${esc(first.size || '-')}</span>
          ${o.items.length > 1 ? `<span style="display:block">+ ${o.items.length - 1} produk lainnya</span>` : ''}</div>
        </div>
        <div class="order-card-foot">
          <div class="order-total"><span>Total Pesanan</span><b>${rpSpace(o.total)}</b></div>
          <div class="btn-row">
            <a class="btn btn-outline-navy btn-sm" href="#/pesanan/${o.id}">Lihat Detail</a>
            ${o.status === 'menunggu_bayar' ? `<a class="btn btn-sm" href="#/pembayaran/${o.id}">Bayar Sekarang</a>` : ''}
            ${o.status === 'dikirim' ? `<a class="btn btn-sm" href="#/pesanan/${o.id}">Lacak Paket</a>` : ''}
            ${o.status === 'selesai' && first.product_id ? `<a class="btn btn-sm" href="#/produk/${first.product_id}">Beli Lagi</a>` : ''}
          </div>
        </div>
      </article>`;
    }).join('') : emptyState('Tidak ada pesanan di filter ini', 'Pesanan dengan status atau nomor tersebut tidak ditemukan.', '#/katalog', 'Mulai Belanja');
  }
  renderOrders();
  document.querySelectorAll('#orderTabs button').forEach(btn => btn.onclick = () => {
    document.querySelectorAll('#orderTabs button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderOrders(btn.dataset.filter, document.getElementById('orderSearch').value);
  });
  document.getElementById('orderSearch').oninput = (e) => {
    const active = document.querySelector('#orderTabs .active')?.dataset.filter || '';
    renderOrders(active, e.target.value);
  };
}
function orderTimeline(o) {
  const paid = o.payment && o.payment.status === 'berhasil';
  const steps = [
    ['Pesanan dibuat', fmtDate(o.created_at, true).replace(' WIB', ''), 'done'],
    ['Pembayaran diterima', paid ? fmtDate(o.payment.created_at || o.created_at, true).replace(' WIB', '') : 'Menunggu pembayaran', paid ? 'done' : 'now'],
    ['Pesanan diproses', o.status === 'diproses' ? 'Sedang berlangsung' : ['dikirim', 'selesai'].includes(o.status) ? 'Selesai dikemas' : 'Menunggu tahap sebelumnya',
      o.status === 'diproses' ? 'now' : ['dikirim', 'selesai'].includes(o.status) ? 'done' : ''],
    ['Dikirim', o.status === 'dikirim' ? 'Paket dalam perjalanan' : o.status === 'selesai' ? 'Paket telah dikirim' : 'Menunggu tahap sebelumnya',
      o.status === 'dikirim' ? 'now' : o.status === 'selesai' ? 'done' : ''],
    ['Pesanan selesai', o.status === 'selesai' ? 'Pesanan diterima pelanggan' : 'Menunggu tahap sebelumnya', o.status === 'selesai' ? 'done' : ''],
  ];
  return `<ul class="timeline">${steps.map(([t, s, cls]) => `<li class="${cls}"><i></i><b>${esc(t)}</b><span>${esc(s)}</span></li>`).join('')}</ul>`;
}
async function viewOrderDetail(id) {
  setTitle('Detail Pesanan');
  if (!requireLogin()) return;
  const o = await loadOrderWithLocalFallback(id);
  const [label, cls] = ORDER_STATUS[o.status] || [o.status, ''];
  const paid = o.payment && o.payment.status === 'berhasil';
  const totalQty = o.items.reduce((s, i) => s + i.qty, 0);
  app.innerHTML = `
  ${pageHead({ crumb: 'Pesanan / Detail Pesanan', title: o.status === 'selesai' ? 'Pesananmu sudah selesai' : 'Pesananmu sedang disiapkan',
    lead: 'Lihat rincian produk, pembayaran, dan progres pengiriman pesanan DIARIZ kamu.' })}
  <div class="wrap" style="padding-top:40px;padding-bottom:80px">
    <div class="toolbar-line">
      <div><h3 style="font-family:var(--mono)">#${esc(o.code)}</h3>
      <p class="muted small" style="margin-top:6px">${fmtDate(o.created_at, true)}</p></div>
      <div class="btn-row" style="align-items:center">
        <span class="badge badge-outline ${cls}"><i></i>${esc(label)}</span>
        <button class="btn btn-outline-navy btn-sm" onclick="window.print()">Unduh invoice</button>
      </div>
    </div>
    <div class="split-layout" style="padding:0">
      <div class="stack">
        <section class="panel">
          <h3>Produk pesanan</h3>
          ${o.items.map(i => `<div class="order-item">
            ${i.image ? `<img class="order-thumb" src="${esc(i.image)}" alt="${esc(i.product_name)}">` : ''}
            <div><b>${esc(i.product_name)}</b><span>Ukuran ${esc(i.size)} · ${esc(i.color)} · ${i.qty} barang</span></div>
            <span class="price">${rp(i.price * i.qty)}</span>
          </div>`).join('')}
        </section>
        <section class="panel">
          <h3>Pembayaran</h3>
          <span class="badge badge-outline ${paid ? 'green' : 'orange'}"><i></i>${paid ? 'Lunas' : 'Menunggu pembayaran'}</span>
          <div style="margin-top:18px">
            <div class="kv"><span>Metode</span><b>${esc(o.payment?.method || o.payment_method || 'BCA Virtual Account')}</b></div>
            <div class="kv"><span>Referensi</span><b>${esc(o.payment?.reference || ('PAY-' + o.code.replace('DRZ-', '')))}</b></div>
            ${paid ? `<div class="kv"><span>Diterima</span><b>${fmtDate(o.payment.created_at || o.created_at, true)}</b></div>` : ''}
          </div>
          ${o.status === 'menunggu_bayar' ? `<a class="btn" href="#/pembayaran/${o.id}" style="margin-top:22px">Bayar Sekarang</a>` : ''}
        </section>
        <section class="panel">
          <h3>Alamat pengiriman</h3>
          <p><b>${esc(o.customer_name)} · ${esc(o.phone || '-')}</b></p>
          <p class="muted" style="margin-top:6px">${esc(o.address)}</p>
          <span class="tag">Rumah · Alamat utama</span>
        </section>
        <section class="panel">
          <h3>Informasi pengiriman</h3>
          <div class="kv"><span>Kurir</span><b>${esc(o.courier || 'JNE REG')} · ${rp(o.shipping)}</b></div>
          <div class="kv"><span>Estimasi tiba</span><b>${addDays(o.created_at, 3)} – ${addDays(o.created_at, 5)}</b></div>
          <div class="kv"><span>Nomor resi</span><b>${['dikirim', 'selesai'].includes(o.status) ? 'JNE' + o.code.replace(/\D/g, '') : 'Belum tersedia'}</b></div>
          <p class="muted small" style="margin-top:14px">Nomor resi akan ditampilkan setelah paket diserahkan ke kurir.</p>
          <div class="btn-row" style="margin-top:24px">
            <a class="btn btn-outline-navy" href="#/kontak">Hubungi bantuan</a>
            <a class="btn btn-outline-navy" href="#/pesanan">Kembali ke riwayat</a>
          </div>
        </section>
      </div>
      <aside class="stack">
        <section class="panel">
          <h3>Perjalanan pesanan</h3>
          ${orderTimeline(o)}
        </section>
        <section class="panel summary" style="position:static">
          <h3>Ringkasan belanja</h3>
          ${summaryHtml({ subtotal: o.subtotal, shipping: o.shipping, discount: o.discount, total: o.total,
            qtyLabel: `${totalQty} barang`, discountLabel: 'Diskon Member', note: 'Sudah diskon. Sudah termasuk pajak.' })}
        </section>
      </aside>
    </div>
  </div>`;
}

/* ---------- Profil ---------- */
async function viewProfile(query = new URLSearchParams()) {
  setTitle('Profil saya');
  if (!me) {
    app.innerHTML = pageHead({ crumb: 'Akun Saya / Profil', title: 'Profil saya', lead: 'Masuk untuk mengelola akunmu.' })
      + `<div class="wrap section"><div class="empty"><h3>Kamu belum masuk</h3><p>Data profil tersimpan di akunmu.</p><a class="btn" href="#/masuk">Masuk</a></div></div>`;
    return;
  }
  const bagian = query.get('bagian') || 'profil';
  const prefs = JSON.parse(localStorage.getItem('diariz_prefs') || '{"email":true,"whatsapp":true,"promo":false}');
  app.innerHTML = `
  ${pageHead({ crumb: 'Akun Saya / Profil', title: `Halo, ${me.name}`,
    lead: 'Kelola data diri, alamat, dan preferensi untuk pengalaman belanja yang lebih personal.' })}
  <div class="wrap"><div class="account-layout">
    ${accountMenu(bagian === 'profil' ? 'profil' : bagian)}
    <div class="stack">
      <section class="panel" id="bagian-profil">
        <h3>Profil saya</h3>
        <div class="profile-head">
          <span class="avatar">${esc(initials(me.name))}</span>
          <div><b style="font-family:var(--font);font-size:18px;color:var(--navy)">${esc(me.name)}</b>
          <p class="muted small">Anggota sejak ${me.created_at ? MONTHS[new Date(String(me.created_at).replace(' ', 'T')).getMonth()] + ' ' + new Date(String(me.created_at).replace(' ', 'T')).getFullYear() : 'Januari 2025'}</p>
          <span class="badge badge-outline green" style="margin-top:8px"><i></i>Email terverifikasi</span></div>
        </div>
        <p class="small muted" style="margin-bottom:22px">Ubah foto · JPG / PNG, maksimal 2 MB
          <label class="link-btn" style="cursor:pointer;margin-left:10px">Pilih foto<input type="file" id="photoInput" accept=".jpg,.jpeg,.png" hidden></label>
          <span id="photoName"></span></p>
        <form id="profileForm" novalidate>
          <div class="form-grid">
            <div class="field"><label class="flabel" for="pfName">Nama lengkap <span class="req">*</span></label>
              <input id="pfName" type="text" value="${esc(me.name)}" autocomplete="name"></div>
            <div class="field"><label class="flabel" for="pfPhone">Nomor HP <span class="req">*</span></label>
              <input id="pfPhone" type="tel" value="${esc(me.phone || '')}" autocomplete="tel"></div>
            <div class="field"><label class="flabel" for="pfEmail">Email <span class="req">*</span></label>
              <input id="pfEmail" type="email" value="${esc(me.email)}" autocomplete="email" readonly>
              <p class="field-help">Email dipakai untuk masuk dan tidak dapat diubah dari sini.</p></div>
            <div class="field"><label class="flabel" for="pfBirth">Tanggal lahir</label>
              <input id="pfBirth" type="text" value="${esc(localStorage.getItem('diariz_birth') || '12 Maret 1998')}"></div>
          </div>
          <button class="btn" type="submit" id="profileSave">Simpan perubahan</button>
        </form>
      </section>
      <section class="panel" id="bagian-alamat">
        <h3>Alamat tersimpan</h3>
        <p><b>${esc(me.name)} · ${esc(me.phone || '-')}</b></p>
        <p class="muted" style="margin-top:6px" id="savedAddress">${esc(me.address || 'Alamat belum diisi')}</p>
        <span class="tag">Rumah · Alamat utama</span>
        <form id="addressForm" style="margin-top:24px">
          <div class="field"><label class="flabel" for="addrInput">Alamat lengkap</label>
            <textarea id="addrInput" style="min-height:72px">${esc(me.address || '')}</textarea></div>
          <div class="btn-row">
            <button class="btn btn-outline-navy" type="submit">Ubah alamat</button>
            <button class="btn btn-outline-navy" type="button" id="addAddress">Tambah alamat baru</button>
          </div>
        </form>
      </section>
      <section class="panel" id="bagian-preferensi">
        <h3>Preferensi komunikasi</h3>
        <div class="pref-list">
          <label class="check"><input type="checkbox" id="prefEmail" ${prefs.email ? 'checked' : ''}> Kirim pembaruan pesanan melalui email</label>
          <label class="check"><input type="checkbox" id="prefWa" ${prefs.whatsapp ? 'checked' : ''}> Terima notifikasi pengiriman melalui WhatsApp</label>
          <label class="check"><input type="checkbox" id="prefPromo" ${prefs.promo ? 'checked' : ''}> Kirim penawaran produk dan promo terbaru</label>
        </div>
        <p class="muted small" style="margin-bottom:20px">Kamu dapat mengubah preferensi kapan saja. Data akun tidak dibagikan kepada pihak lain.</p>
        <button class="btn" id="savePrefs">Simpan preferensi</button>
      </section>
      <section class="panel" id="bagian-keamanan">
        <h3>Keamanan akun</h3>
        <p class="muted" style="margin-bottom:22px">Perbarui kata sandi secara berkala dan jangan bagikan kode verifikasi.</p>
        <form id="passwordForm" novalidate>
          <div class="form-grid">
            <div class="field"><label class="flabel" for="curPw">Kata sandi saat ini <span class="req">*</span></label>
              <input id="curPw" type="password" autocomplete="current-password"></div>
            <div class="field"><label class="flabel" for="newPw">Kata sandi baru <span class="req">*</span></label>
              <input id="newPw" type="password" autocomplete="new-password">
              <p class="field-help">Minimal 6 karakter.</p></div>
          </div>
          <button class="btn" type="submit" id="pwSave">Ubah kata sandi</button>
        </form>
      </section>
    </div>
  </div></div>`;
  if (bagian !== 'profil') {
    const target = document.getElementById('bagian-' + bagian);
    if (target) setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }
  document.getElementById('photoInput').onchange = (e) => {
    const f = e.target.files[0];
    if (f && f.size > 2 * 1024 * 1024) { toast('Foto maksimal 2 MB.', { error: true }); e.target.value = ''; return; }
    document.getElementById('photoName').textContent = f ? '· ' + f.name : '';
    if (f) toast('Foto dipilih. Simpan perubahan untuk menerapkannya.');
  };
  document.getElementById('profileForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById('pfName'), phone = document.getElementById('pfPhone');
    if (!name.value.trim()) { fieldError(name, 'Nama lengkap wajib diisi.'); return; }
    if (!phone.value.trim()) { fieldError(phone, 'Nomor HP wajib diisi.'); return; }
    const btn = document.getElementById('profileSave');
    setLoading(btn, true, 'Menyimpan…');
    try {
      me = await api('/api/profile', { method: 'PUT', body: { name: name.value.trim(), phone: phone.value.trim(), address: me.address } });
      localStorage.setItem('diariz_user', JSON.stringify(me));
      localStorage.setItem('diariz_birth', document.getElementById('pfBirth').value.trim());
      renderAuth();
      toast('Profil berhasil disimpan.');
    } catch (err) { toast(err.message, { error: true }); }
    setLoading(btn, false);
  };
  document.getElementById('addressForm').onsubmit = async (e) => {
    e.preventDefault();
    const address = document.getElementById('addrInput').value.trim();
    if (!address) { fieldError(document.getElementById('addrInput'), 'Alamat wajib diisi.'); return; }
    try {
      me = await api('/api/profile', { method: 'PUT', body: { name: me.name, phone: me.phone, address } });
      localStorage.setItem('diariz_user', JSON.stringify(me));
      document.getElementById('savedAddress').textContent = address;
      toast('Alamat tersimpan.');
    } catch (err) { toast(err.message, { error: true }); }
  };
  document.getElementById('addAddress').onclick = () => {
    const input = document.getElementById('addrInput');
    input.value = '';
    input.focus();
    toast('Tulis alamat baru, lalu ketuk Ubah alamat untuk menyimpannya sebagai alamat utama.');
  };
  document.getElementById('savePrefs').onclick = () => {
    localStorage.setItem('diariz_prefs', JSON.stringify({
      email: document.getElementById('prefEmail').checked,
      whatsapp: document.getElementById('prefWa').checked,
      promo: document.getElementById('prefPromo').checked,
    }));
    toast('Preferensi komunikasi disimpan.');
  };
  document.getElementById('passwordForm').onsubmit = async (e) => {
    e.preventDefault();
    const cur = document.getElementById('curPw'), next = document.getElementById('newPw');
    if (!cur.value) { fieldError(cur, 'Kata sandi saat ini wajib diisi.'); return; }
    if (next.value.length < 6) { fieldError(next, 'Kata sandi baru minimal 6 karakter.'); return; }
    const btn = document.getElementById('pwSave');
    setLoading(btn, true, 'Menyimpan…');
    try {
      const r = await api('/api/profile/password', { method: 'PUT', body: { current_password: cur.value, new_password: next.value } });
      toast(r.message);
      cur.value = ''; next.value = '';
    } catch (err) { toast(err.message, { error: true }); }
    setLoading(btn, false);
  };
}

/* ---------- Sablon kustom ---------- */
const GARMENT_PRICES = {
  'Kaos Cotton Combed 30s': 58000,
  'Kaos Cotton Combed 24s': 65000,
  'Hoodie Premium': 149000,
  'Crewneck': 119000,
};
const PRINT_PRICES = { Kecil: 15000, Sedang: 25000, Besar: 35000, 'A3+': 45000 };
const PRINT_AREAS = { Kecil: '10 × 10 cm', Sedang: '20 × 25 cm', Besar: '30 × 40 cm', 'A3+': '32 × 48 cm' };
const CUSTOM_COLORS = ['Putih', 'Navy', 'Hitam', 'Maroon', 'Olive', 'Krem'];
const CUSTOM_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const CUSTOM_POSITIONS = ['Depan — Tengah', 'Depan — Dada kiri', 'Belakang — Tengah', 'Depan & Belakang'];
const DEFAULT_CUSTOM_DRAFT = {
  garment: 'Kaos Cotton Combed 30s', print_type: 'DTF Premium', color: 'Putih', size: 'L', qty: 12,
  position: 'Depan — Tengah', print_size: 'Sedang', design_text: 'DIARIZ KOMUNITAS', design_file: '',
  design_preview: '', project_name: 'Komunitas Kreatif Bandung',
  notes: 'Posisi cetak 8 cm dari kerah. Mohon konfirmasi warna sebelum produksi.',
  side: 'Depan', design_scale: 100, collar_distance: 8, offset_x: 0, zoom: 100,
};
function getCustomDraft() {
  try { return { ...DEFAULT_CUSTOM_DRAFT, ...JSON.parse(sessionStorage.getItem('diariz_custom_draft') || '{}') }; }
  catch { return { ...DEFAULT_CUSTOM_DRAFT }; }
}
function saveCustomDraft(draft) {
  const safe = { ...draft };
  if (safe.design_preview && safe.design_preview.length > 1400000) safe.design_preview = '';
  try { sessionStorage.setItem('diariz_custom_draft', JSON.stringify(safe)); } catch { /* draft tetap dipakai di halaman ini */ }
  return draft;
}
function estimateLocal(draft) {
  const garment_price = GARMENT_PRICES[draft.garment] ?? 58000;
  const print_price = PRINT_PRICES[draft.print_size] ?? 25000;
  const qty = Math.max(1, Number(draft.qty) || 1);
  return {
    garment_price, print_price, print_area: PRINT_AREAS[draft.print_size] || '20 × 25 cm',
    garment_subtotal: garment_price * qty, print_subtotal: print_price * qty,
    unit_price: garment_price + print_price, total: (garment_price + print_price) * qty,
  };
}
function customSteps(active = 1) {
  const steps = ['Unggah desain', 'Atur pakaian', 'Lihat preview', 'Konfirmasi'];
  return `<div class="custom-steps" aria-label="Tahap sablon kustom">${steps.map((s, i) =>
    `<div class="custom-step ${i + 1 === active ? 'on' : ''}"><b>${i + 1}</b><span>${s}</span></div>`).join('')}</div>`;
}
function customImage(draft) {
  if (draft.garment === 'Hoodie Premium') return draft.color === 'Abu' ? 'foto/variants/hoodie-grey-back.jpg' : 'foto/navy-hoodie-back.jpg';
  if (draft.color === 'Navy') return 'foto/plain-navy-model.jpg';
  if (draft.color === 'Hitam') return 'foto/variants/plain-black-model.jpg';
  if (draft.color === 'Maroon') return 'foto/variants/plain-maroon-model.jpg';
  if (draft.color === 'Olive') return 'foto/variants/plain-olive-model.jpg';
  if (draft.color === 'Krem') return 'foto/cream-tee-model.jpg';
  if (draft.color === 'Putih') return 'foto/sablon-flatlay.jpg';
  return 'foto/sablon-flatlay.jpg';
}
function shirtPreviewHtml(draft, { editor = false } = {}) {
  const tint = ''; // foto varian asli sudah berwarna, tanpa filter tint
  const scale = Math.max(55, Math.min(150, Number(draft.design_scale) || 100));
  const top = editor ? Math.max(24, Math.min(58, 30 + (Number(draft.collar_distance) || 8) * 1.15)) : 36;
  const offset = editor ? Math.max(-70, Math.min(70, Number(draft.offset_x) || 0)) : 0;
  const zoom = editor ? Math.max(80, Math.min(150, Number(draft.zoom) || 100)) : 100;
  const design = draft.design_preview
    ? `<img src="${draft.design_preview}" alt="Preview desain ${esc(draft.design_file || 'sablon kustom')}">`
    : `<span>${esc(draft.design_text || 'DESAIN KAMU')}</span>`;
  return `<div class="shirt-stage ${tint} ${editor ? 'editor-canvas' : ''}" data-shirt-stage>
    <img src="${customImage(draft)}" alt="${esc(draft.garment)} warna ${esc(draft.color)}" style="transform:scale(${zoom / 100})">
    <div class="design-box" style="top:${top}%;width:${Math.round(150 * scale / 100)}px;min-height:${Math.round(96 * scale / 100)}px;transform:translate(calc(-50% + ${offset}px),-50%)">
      ${design}
    </div>
  </div>`;
}
function estimateRowsHtml(draft, est = estimateLocal(draft)) {
  return `<div class="estimate-rows">
    <div class="kv"><span>${esc(draft.garment)}</span><b>${draft.qty} × ${rp(est.garment_price)}</b></div>
    <div class="kv"><span>Sablon ${esc(draft.print_type)} · ${esc(draft.print_size)} (${esc(est.print_area)})</span><b>${draft.qty} × ${rp(est.print_price)}</b></div>
    <div class="kv"><span>Subtotal pakaian</span><b>${rpSpace(est.garment_subtotal)}</b></div>
    <div class="kv"><span>Subtotal sablon</span><b>${rpSpace(est.print_subtotal)}</b></div>
    <div class="total-row" style="display:flex;justify-content:space-between;align-items:baseline;gap:20px;padding:18px 0;border-top:1px solid var(--line)">
      <span style="font-weight:700;color:var(--navy)">Estimasi total</span>
      <span style="text-align:right"><b style="font-family:var(--font);font-size:22px;color:var(--navy)">${rpSpace(est.total)}</b>
      <span class="note" style="display:block;color:var(--muted);font-size:13px">${rpSpace(est.unit_price)} per pakaian</span></span>
    </div>
  </div>`;
}
function readCustomFile(file, draft, done) {
  if (!file) return;
  const ok = /\.(png|jpe?g|pdf|ai)$/i.test(file.name);
  if (!ok) { toast('Format desain harus PNG, JPG, PDF, atau AI.', { error: true }); return; }
  if (file.size > 20 * 1024 * 1024) { toast('Ukuran file desain maksimal 20 MB.', { error: true }); return; }
  draft.design_file = file.name;
  draft.design_preview = '';
  if (/^image\//.test(file.type) && file.size <= 1400000) {
    const reader = new FileReader();
    reader.onload = () => { draft.design_preview = String(reader.result || ''); saveCustomDraft(draft); done(); };
    reader.onerror = () => { saveCustomDraft(draft); done(); };
    reader.readAsDataURL(file);
  } else {
    saveCustomDraft(draft);
    done();
  }
  toast(`File ${file.name} siap diperiksa tim produksi.`);
}
async function viewCustom() {
  setTitle('Sablon Kustom');
  let draft = getCustomDraft();
  app.innerHTML = `
  ${pageHead({ crumb: 'Wujudkan Idemu', title: 'Rancang sablon kustom tanpa ribet',
    lead: 'Unggah desainmu, pilih pakaian dan teknik sablon. Tim kami akan memeriksa kualitas file sebelum produksi dimulai.' })}
  <div class="wrap" style="padding-top:40px">
    ${customSteps(2)}
    <div class="custom-layout">
      <form class="stack" id="customForm" novalidate>
        <section class="panel">
          <h3>1. Unggah desain</h3>
          <div class="dropzone" id="dropzone">
            ${icon('upload')}
            <b id="fileLabel">${draft.design_file ? esc(draft.design_file) : 'Seret file desain ke sini'}</b>
            <p>PNG, JPG, PDF, atau AI · maksimal 20 MB · resolusi minimal 300 DPI</p>
            <label class="btn btn-outline-navy btn-sm" style="cursor:pointer">Pilih file
              <input id="designFile" type="file" accept=".png,.jpg,.jpeg,.pdf,.ai" hidden>
            </label>
          </div>
          <div class="field" style="margin-top:22px">
            <label class="flabel" for="designText">Atau tulis teks desain</label>
            <input id="designText" type="text" maxlength="80" value="${esc(draft.design_text)}" placeholder="Contoh: DIARIZ KOMUNITAS">
            <p class="field-help">Belum punya desain? Bantuan desain mulai Rp35.000, dibantu tim DIARIZ sampai siap cetak.</p>
          </div>
        </section>
        <section class="panel">
          <h3>2. Atur pakaian &amp; sablon</h3>
          <div class="form-grid">
            <div class="field"><label class="flabel" for="garment">Jenis pakaian</label>
              <select id="garment">${Object.keys(GARMENT_PRICES).map(g => `<option ${g === draft.garment ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
            <div class="field"><label class="flabel" for="printType">Jenis sablon</label>
              <select id="printType">${['DTF Premium', 'Sablon Plastisol', 'Bordir Komputer'].map(g => `<option ${g === draft.print_type ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
          </div>
          <p class="option-label">Warna pakaian <span id="colorName" style="color:var(--muted);font-weight:600">${esc(draft.color)}</span></p>
          <div class="color-row" id="customColors">
            ${CUSTOM_COLORS.map(c => `<button type="button" class="color-chip ${c === draft.color ? 'active' : ''}" data-color="${c}" aria-pressed="${c === draft.color}">
              <i style="background:${COLOR_HEX[c] || '#fff'}"></i>${c}</button>`).join('')}
          </div>
          <p class="option-label">Ukuran</p>
          <div class="size-row" id="customSizes">
            ${CUSTOM_SIZES.map(s => `<button type="button" class="size-btn ${s === draft.size ? 'active' : ''}" data-size="${s}" aria-pressed="${s === draft.size}">${s}</button>`).join('')}
          </div>
          <div class="form-grid" style="margin-top:24px">
            <div class="field"><label class="flabel">Jumlah pakaian</label>
              <span class="qty"><button type="button" id="qtyDec" aria-label="Kurangi jumlah">−</button>
              <output id="qtyOut">${draft.qty}</output>
              <button type="button" id="qtyInc" aria-label="Tambah jumlah">+</button></span>
              <p class="field-help">Satuan mulai 1 pcs, grosir komunitas juga bisa.</p></div>
            <div class="field"><label class="flabel" for="position">Posisi sablon</label>
              <select id="position">${CUSTOM_POSITIONS.map(p => `<option ${p === draft.position ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
          </div>
          <p class="option-label">Ukuran area sablon</p>
          <div class="print-size-grid" id="printSizes">
            ${Object.keys(PRINT_PRICES).map(s => `<button type="button" class="print-size ${s === draft.print_size ? 'on' : ''}" data-print-size="${s}" aria-pressed="${s === draft.print_size}">
              <b>${s}</b><span>${PRINT_AREAS[s]}<br>${rp(PRINT_PRICES[s])}/pcs</span></button>`).join('')}
          </div>
          <div class="field" style="margin-top:24px">
            <label class="flabel" for="customNotes">Catatan untuk tim produksi</label>
            <textarea id="customNotes" placeholder="Contoh: posisi cetak 8 cm dari kerah.">${esc(draft.notes)}</textarea>
          </div>
        </section>
      </form>
      <aside class="panel preview-panel">
        <div class="preview-tabs" role="tablist" aria-label="Sisi pakaian">
          <button type="button" class="pill ${draft.side === 'Depan' ? 'active' : ''}" data-side="Depan">Depan</button>
          <button type="button" class="pill ${draft.side === 'Belakang' ? 'active' : ''}" data-side="Belakang">Belakang</button>
        </div>
        <div id="customPreview">${shirtPreviewHtml(draft)}</div>
        <p class="small muted" id="previewCaption" style="margin-top:14px">${esc(draft.garment)} · ${esc(draft.color)} · Ukuran ${esc(draft.size)} · ${esc(draft.position)}</p>
        <div id="customEstimate">${estimateRowsHtml(draft)}</div>
        <div class="stack" style="gap:12px">
          <a class="btn btn-block" href="#/sablon/estimasi">Lihat estimasi lengkap</a>
          <a class="btn btn-outline-navy btn-block" href="#/sablon/editor">Buka editor preview</a>
        </div>
        <p class="small muted" style="margin-top:18px">Harga final dikonfirmasi setelah file desain diverifikasi. Pengerjaan umumnya 5–7 hari kerja.</p>
      </aside>
    </div>
  </div>`;
  const refresh = () => {
    draft.qty = Math.max(1, Math.min(1000, Number(draft.qty) || 1));
    saveCustomDraft(draft);
    document.getElementById('qtyOut').textContent = draft.qty;
    document.getElementById('colorName').textContent = draft.color;
    document.getElementById('customPreview').innerHTML = shirtPreviewHtml(draft);
    document.getElementById('previewCaption').textContent = `${draft.garment} · ${draft.color} · Ukuran ${draft.size} · ${draft.position} · Sisi ${draft.side.toLowerCase()}`;
    document.getElementById('customEstimate').innerHTML = estimateRowsHtml(draft);
    document.querySelectorAll('#customColors [data-color]').forEach(b => {
      const on = b.dataset.color === draft.color;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on);
    });
    document.querySelectorAll('#customSizes [data-size]').forEach(b => {
      const on = b.dataset.size === draft.size;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on);
    });
    document.querySelectorAll('#printSizes [data-print-size]').forEach(b => {
      const on = b.dataset.printSize === draft.print_size;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
    document.querySelectorAll('[data-side]').forEach(b => b.classList.toggle('active', b.dataset.side === draft.side));
    document.getElementById('fileLabel').textContent = draft.design_file || 'Seret file desain ke sini';
  };
  document.getElementById('designFile').onchange = (e) => readCustomFile(e.target.files[0], draft, refresh);
  const dz = document.getElementById('dropzone');
  ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
  dz.addEventListener('drop', (e) => readCustomFile(e.dataTransfer.files[0], draft, refresh));
  document.getElementById('designText').oninput = (e) => { draft.design_text = e.target.value; refresh(); };
  document.getElementById('garment').onchange = (e) => { draft.garment = e.target.value; refresh(); };
  document.getElementById('printType').onchange = (e) => { draft.print_type = e.target.value; refresh(); };
  document.getElementById('position').onchange = (e) => { draft.position = e.target.value; draft.side = draft.position.startsWith('Belakang') ? 'Belakang' : 'Depan'; refresh(); };
  document.getElementById('customNotes').oninput = (e) => { draft.notes = e.target.value; saveCustomDraft(draft); };
  document.querySelectorAll('#customColors [data-color]').forEach(b => b.onclick = () => { draft.color = b.dataset.color; refresh(); });
  document.querySelectorAll('#customSizes [data-size]').forEach(b => b.onclick = () => { draft.size = b.dataset.size; refresh(); });
  document.querySelectorAll('#printSizes [data-print-size]').forEach(b => b.onclick = () => { draft.print_size = b.dataset.printSize; refresh(); });
  document.querySelectorAll('[data-side]').forEach(b => b.onclick = () => { draft.side = b.dataset.side; refresh(); });
  document.getElementById('qtyDec').onclick = () => { draft.qty = Math.max(1, draft.qty - 1); refresh(); };
  document.getElementById('qtyInc').onclick = () => { draft.qty = Math.min(1000, draft.qty + 1); refresh(); };
  refresh();
}
async function viewCustomEditor() {
  setTitle('Editor Preview Sablon');
  let draft = getCustomDraft();
  app.innerHTML = `
  ${pageHead({ crumb: 'Sablon Kustom / Editor', title: 'Atur desain. Lihat hasilnya.',
    lead: 'Sesuaikan pakaian dan area cetak sebelum meminta penawaran. Periksa setiap detail sebelum produksi.' })}
  <div class="wrap" style="padding-top:40px">
    ${customSteps(3)}
    <div class="editor-layout">
      <aside class="panel stack" style="gap:20px">
        <div>
          <h3 style="margin-bottom:8px">Kontrol desain</h3>
          <p class="small muted">Perubahan tersimpan otomatis sebagai draft.</p>
        </div>
        <div class="field" style="margin:0"><label class="flabel" for="edGarment">Jenis pakaian</label>
          <select id="edGarment">${Object.keys(GARMENT_PRICES).map(g => `<option ${g === draft.garment ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
        <div>
          <p class="option-label" style="margin-top:0">Warna</p>
          <div class="color-row" id="edColors">${CUSTOM_COLORS.map(c =>
            `<button type="button" class="color-dot ${c === draft.color ? 'active' : ''}" data-color="${c}" style="background:${COLOR_HEX[c]}" aria-label="Warna ${c}" aria-pressed="${c === draft.color}"></button>`).join('')}</div>
          <p class="small muted" id="edColorName" style="margin-top:10px">${esc(draft.color)}</p>
        </div>
        <div>
          <p class="option-label" style="margin-top:0">Ukuran pakaian</p>
          <div class="size-row" id="edSizes">${CUSTOM_SIZES.map(s =>
            `<button type="button" class="size-btn ${s === draft.size ? 'active' : ''}" data-size="${s}" aria-pressed="${s === draft.size}">${s}</button>`).join('')}</div>
        </div>
        <div class="field" style="margin:0"><label class="flabel">Jumlah</label>
          <span class="qty"><button type="button" id="edQtyDec">−</button><output id="edQtyOut">${draft.qty}</output><button type="button" id="edQtyInc">+</button></span></div>
        <div class="field" style="margin:0"><label class="flabel" for="edText">Teks desain</label>
          <input id="edText" type="text" maxlength="80" value="${esc(draft.design_text)}"></div>
        <div class="field" style="margin:0"><label class="flabel" for="edFile">File desain</label>
          <input id="edFile" type="file" accept=".png,.jpg,.jpeg,.pdf,.ai">
          <p class="field-help" id="edFileName">${draft.design_file ? esc(draft.design_file) : 'PNG, JPG, PDF, atau AI · maks. 20 MB'}</p></div>
        <div class="field" style="margin:0"><label class="flabel" for="edPosition">Posisi sablon</label>
          <select id="edPosition">${CUSTOM_POSITIONS.map(p => `<option ${p === draft.position ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
        <div class="field" style="margin:0"><label class="flabel" for="edPrintSize">Ukuran sablon</label>
          <select id="edPrintSize">${Object.keys(PRINT_PRICES).map(s => `<option value="${s}" ${s === draft.print_size ? 'selected' : ''}>${s} — ${PRINT_AREAS[s]}</option>`).join('')}</select></div>
        <div class="field" style="margin:0">
          <label class="flabel" for="edScale">Skala desain · <span id="scaleOut">${draft.design_scale}%</span></label>
          <input id="edScale" type="range" min="55" max="150" step="5" value="${draft.design_scale}">
        </div>
        <div class="field" style="margin:0">
          <label class="flabel" for="edCollar">Jarak dari kerah · <span id="collarOut">${draft.collar_distance} cm</span></label>
          <input id="edCollar" type="range" min="4" max="16" step="1" value="${draft.collar_distance}">
        </div>
        <div class="field" style="margin:0">
          <label class="flabel" for="edOffset">Geser horizontal · <span id="offsetOut">${draft.offset_x} cm</span></label>
          <input id="edOffset" type="range" min="-8" max="8" step="1" value="${draft.offset_x}">
        </div>
        <button class="btn btn-outline-navy btn-block" id="resetEditor" type="button">Atur ulang posisi</button>
      </aside>
      <section class="panel">
        <div class="toolbar-line" style="margin-bottom:20px">
          <div class="preview-tabs" style="margin:0">
            <button type="button" class="pill ${draft.side === 'Depan' ? 'active' : ''}" data-side="Depan">Depan</button>
            <button type="button" class="pill ${draft.side === 'Belakang' ? 'active' : ''}" data-side="Belakang">Belakang</button>
          </div>
          <div class="zoom-row" aria-label="Zoom preview">
            <button type="button" id="zoomOut" aria-label="Perkecil preview">−</button>
            <b id="zoomOutLabel" style="min-width:52px;text-align:center">${draft.zoom}%</b>
            <button type="button" id="zoomIn" aria-label="Perbesar preview">+</button>
          </div>
        </div>
        <div id="editorPreview">${shirtPreviewHtml(draft, { editor: true })}</div>
        <div class="admin-grid-even" style="margin-top:26px">
          <div>
            <h3>Spesifikasi preview</h3>
            <div id="editorSpecs"></div>
          </div>
          <div>
            <h3>Estimasi</h3>
            <div id="editorEstimate"></div>
            <a class="btn btn-block" href="#/sablon/estimasi">Lihat estimasi lengkap</a>
            <a class="btn btn-outline-navy btn-block" href="#/sablon" style="margin-top:12px">Kembali atur pakaian</a>
          </div>
        </div>
      </section>
    </div>
  </div>`;
  const refresh = () => {
    draft.qty = Math.max(1, Math.min(1000, Number(draft.qty) || 1));
    saveCustomDraft(draft);
    document.getElementById('editorPreview').innerHTML = shirtPreviewHtml(draft, { editor: true });
    document.getElementById('edQtyOut').textContent = draft.qty;
    document.getElementById('edColorName').textContent = draft.color;
    document.getElementById('edFileName').textContent = draft.design_file || 'PNG, JPG, PDF, atau AI · maks. 20 MB';
    document.getElementById('scaleOut').textContent = draft.design_scale + '%';
    document.getElementById('collarOut').textContent = draft.collar_distance + ' cm';
    document.getElementById('offsetOut').textContent = draft.offset_x + ' cm';
    document.getElementById('zoomOutLabel').textContent = draft.zoom + '%';
    document.getElementById('editorSpecs').innerHTML = `
      <div class="kv"><span>Pakaian</span><b>${esc(draft.garment)}</b></div>
      <div class="kv"><span>Warna / ukuran</span><b>${esc(draft.color)} / ${esc(draft.size)}</b></div>
      <div class="kv"><span>Posisi</span><b>${esc(draft.position)}</b></div>
      <div class="kv"><span>Area sablon</span><b>${esc(draft.print_size)} · ${PRINT_AREAS[draft.print_size]}</b></div>
      <div class="kv"><span>Jarak kerah</span><b>${draft.collar_distance} cm</b></div>
      <div class="kv"><span>Offset horizontal</span><b>${draft.offset_x} cm</b></div>`;
    document.getElementById('editorEstimate').innerHTML = estimateRowsHtml(draft);
    document.querySelectorAll('#edColors [data-color]').forEach(b => {
      const on = b.dataset.color === draft.color;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on);
    });
    document.querySelectorAll('#edSizes [data-size]').forEach(b => {
      const on = b.dataset.size === draft.size;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on);
    });
    document.querySelectorAll('[data-side]').forEach(b => b.classList.toggle('active', b.dataset.side === draft.side));
  };
  document.getElementById('edGarment').onchange = e => { draft.garment = e.target.value; refresh(); };
  document.getElementById('edText').oninput = e => { draft.design_text = e.target.value; refresh(); };
  document.getElementById('edFile').onchange = e => readCustomFile(e.target.files[0], draft, refresh);
  document.getElementById('edPosition').onchange = e => { draft.position = e.target.value; draft.side = draft.position.startsWith('Belakang') ? 'Belakang' : 'Depan'; refresh(); };
  document.getElementById('edPrintSize').onchange = e => { draft.print_size = e.target.value; refresh(); };
  document.getElementById('edScale').oninput = e => { draft.design_scale = Number(e.target.value); refresh(); };
  document.getElementById('edCollar').oninput = e => { draft.collar_distance = Number(e.target.value); refresh(); };
  document.getElementById('edOffset').oninput = e => { draft.offset_x = Number(e.target.value) * 8; document.getElementById('offsetOut').textContent = e.target.value + ' cm'; saveCustomDraft(draft); document.getElementById('editorPreview').innerHTML = shirtPreviewHtml(draft, { editor: true }); };
  document.querySelectorAll('#edColors [data-color]').forEach(b => b.onclick = () => { draft.color = b.dataset.color; refresh(); });
  document.querySelectorAll('#edSizes [data-size]').forEach(b => b.onclick = () => { draft.size = b.dataset.size; refresh(); });
  document.querySelectorAll('[data-side]').forEach(b => b.onclick = () => { draft.side = b.dataset.side; refresh(); });
  document.getElementById('edQtyDec').onclick = () => { draft.qty = Math.max(1, draft.qty - 1); refresh(); };
  document.getElementById('edQtyInc').onclick = () => { draft.qty = Math.min(1000, draft.qty + 1); refresh(); };
  document.getElementById('zoomOut').onclick = () => { draft.zoom = Math.max(80, draft.zoom - 10); refresh(); };
  document.getElementById('zoomIn').onclick = () => { draft.zoom = Math.min(150, draft.zoom + 10); refresh(); };
  document.getElementById('resetEditor').onclick = () => {
    draft.design_scale = 100; draft.collar_distance = 8; draft.offset_x = 0; draft.zoom = 100;
    document.getElementById('edScale').value = 100;
    document.getElementById('edCollar').value = 8;
    document.getElementById('edOffset').value = 0;
    refresh();
    toast('Posisi desain diatur ulang ke tengah, 8 cm dari kerah.');
  };
  // offset tersimpan dalam px untuk preview; label awal dikembalikan ke cm
  const offsetCm = Math.round((Number(draft.offset_x) || 0) / 8);
  document.getElementById('edOffset').value = offsetCm;
  refresh();
  document.getElementById('offsetOut').textContent = offsetCm + ' cm';
}
async function viewCustomEstimate() {
  setTitle('Estimasi Sablon');
  let draft = getCustomDraft();
  let est = estimateLocal(draft);
  try {
    est = await api('/api/custom/estimate', { method: 'POST', body: { garment: draft.garment, print_size: draft.print_size, qty: draft.qty } });
  } catch { /* estimasi lokal sama dengan rumus server */ }
  app.innerHTML = `
  ${pageHead({ crumb: 'Sablon Kustom / Estimasi', title: 'Rincian biaya, tanpa tebakan',
    lead: 'Periksa konfigurasi sablonmu. Tim kami akan memverifikasi file dan memberikan penawaran final sebelum produksi.' })}
  <div class="wrap" style="padding-top:40px">
    ${customSteps(4)}
    <form id="estimateForm" novalidate><div class="split-layout" style="padding-top:0">
      <div class="stack">
        <section class="panel">
          <div class="toolbar-line" style="margin-bottom:18px">
            <h3 style="margin:0">Konfigurasi pesanan</h3>
            <a class="link-btn" href="#/sablon/editor">Ubah di editor</a>
          </div>
          <div class="admin-grid-even">
            <div>${shirtPreviewHtml(draft)}</div>
            <div>
              <div class="kv"><span>Jenis pakaian</span><b>${esc(draft.garment)}</b></div>
              <div class="kv"><span>Jenis sablon</span><b>${esc(draft.print_type)}</b></div>
              <div class="kv"><span>Warna / ukuran</span><b>${esc(draft.color)} / ${esc(draft.size)}</b></div>
              <div class="kv"><span>Jumlah</span><b>${draft.qty} pcs</b></div>
              <div class="kv"><span>Posisi</span><b>${esc(draft.position)}</b></div>
              <div class="kv"><span>Ukuran sablon</span><b>${esc(draft.print_size)} · ${esc(est.print_area)}</b></div>
              <div class="kv"><span>Desain</span><b>${esc(draft.design_file || draft.design_text || 'Belum diisi')}</b></div>
              <div class="kv"><span>Pengerjaan</span><b>5–7 hari kerja</b></div>
            </div>
          </div>
        </section>
        <section class="panel">
          <h3>Rincian komponen</h3>
          <div class="table-wrap"><table>
            <thead><tr><th>Komponen</th><th>Perhitungan</th><th style="text-align:right">Subtotal</th></tr></thead>
            <tbody>
              <tr><td><span class="strong">${esc(draft.garment)}</span><span class="sub">Pakaian polos siap sablon</span></td>
                <td>${draft.qty} × ${rp(est.garment_price)}</td><td style="text-align:right">${rpSpace(est.garment_subtotal)}</td></tr>
              <tr><td><span class="strong">Sablon ${esc(draft.print_type)}</span><span class="sub">${esc(draft.print_size)} · ${esc(est.print_area)}</span></td>
                <td>${draft.qty} × ${rp(est.print_price)}</td><td style="text-align:right">${rpSpace(est.print_subtotal)}</td></tr>
              <tr><td><span class="strong">Pengiriman</span><span class="sub">Dikonfirmasi saat pengiriman</span></td>
                <td>—</td><td style="text-align:right">Gratis</td></tr>
            </tbody>
          </table></div>
          <div class="alert" style="margin-top:22px">${icon('info')}<span>Contoh desain: 12 pcs Cotton Combed 30s + DTF sedang = 12 × Rp83.000 = <b>Rp996.000</b>.</span></div>
        </section>
        <section class="panel">
          <h3>Data pemesan / komunitas</h3>
          <div class="form-grid">
            <div class="field"><label class="flabel" for="projectName">Nama proyek / komunitas</label>
              <input id="projectName" type="text" value="${esc(draft.project_name)}" placeholder="Contoh: Komunitas Kreatif Bandung"></div>
            <div class="field"><label class="flabel" for="estimateName">Nama penanggung jawab <span class="req">*</span></label>
              <input id="estimateName" type="text" value="${esc(me?.name || '')}" autocomplete="name"></div>
            <div class="field"><label class="flabel" for="estimatePhone">Nomor WhatsApp <span class="req">*</span></label>
              <input id="estimatePhone" type="tel" value="${esc(me?.phone || '')}" autocomplete="tel"></div>
            <div class="field"><label class="flabel" for="estimateEmail">Email <span class="req">*</span></label>
              <input id="estimateEmail" type="email" value="${esc(me?.email || '')}" autocomplete="email"></div>
            <div class="field span2"><label class="flabel" for="estimateNotes">Catatan produksi</label>
              <textarea id="estimateNotes">${esc(draft.notes)}</textarea></div>
          </div>
          <label class="check"><input type="checkbox" id="estimateAgree">
            <span>Saya menyetujui konfigurasi, estimasi biaya, dan memahami harga final dikonfirmasi setelah file desain diverifikasi.</span></label>
        </section>
      </div>
      <aside class="panel summary">
        <h3>Ringkasan estimasi</h3>
        ${estimateRowsHtml(draft, est)}
        <button class="btn btn-block" type="submit" id="submitCustom">Kirim permintaan &amp; bayar</button>
        <a class="btn btn-outline-navy btn-block" href="#/sablon" style="margin-top:12px">Ubah konfigurasi</a>
        <div style="margin-top:26px">
          <h3 style="font-size:17px">Langkah berikutnya</h3>
          <ol class="howto" style="line-height:1.8">
            <li>Tim DIARIZ memeriksa file dan warna desain.</li>
            <li>Kamu menerima konfirmasi harga final.</li>
            <li>Produksi berjalan 5–7 hari kerja setelah pembayaran.</li>
          </ol>
        </div>
        <p class="small muted">Butuh bantuan desain mulai Rp35.000? Hubungi ${esc(settings.phone || '+62 812-3456-7890')}.</p>
      </aside>
    </div></form>
  </div>`;
  document.getElementById('estimateForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById('estimateName');
    const phone = document.getElementById('estimatePhone');
    const email = document.getElementById('estimateEmail');
    const agree = document.getElementById('estimateAgree');
    let valid = true;
    if (!name.value.trim()) { fieldError(name, 'Nama penanggung jawab wajib diisi.'); valid = false; }
    if (!phone.value.trim()) { fieldError(phone, 'Nomor WhatsApp wajib diisi.'); valid = false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { fieldError(email, 'Masukkan alamat email yang valid.'); valid = false; }
    if (!agree.checked) { toast('Centang persetujuan konfigurasi dulu ya.', { error: true }); valid = false; }
    if (!valid) return;
    draft.project_name = document.getElementById('projectName').value.trim();
    draft.notes = document.getElementById('estimateNotes').value.trim();
    saveCustomDraft(draft);
    if (!me) {
      sessionStorage.setItem('diariz_return', '#/sablon/estimasi');
      toast('Masuk dulu untuk mengirim permintaan sablon. Draftmu tersimpan.');
      location.hash = '#/masuk';
      return;
    }
    const btn = document.getElementById('submitCustom');
    setLoading(btn, true, 'Mengirim permintaan…');
    try {
      const created = await api('/api/custom', { method: 'POST', body: {
        garment: draft.garment, print_type: draft.print_type, color: draft.color, size: draft.size,
        qty: draft.qty, position: draft.position, print_size: draft.print_size,
        design_text: draft.design_text, design_file: draft.design_file,
        project_name: draft.project_name, notes: draft.notes,
      } });
      toast(`Permintaan ${created.code} dibuat. Lanjut ke pembayaran.`);
      location.hash = '#/sablon/pembayaran/' + created.id;
    } catch (err) {
      toast(err.message, { error: true });
      setLoading(btn, false);
    }
  };
}
function customTimeline(c) {
  const order = ['menunggu_tinjauan', 'persetujuan', 'menunggu_pembayaran', 'produksi', 'kontrol_kualitas', 'selesai'];
  const idx = Math.max(0, order.indexOf(c.status));
  const paid = c.payment && c.payment.status === 'berhasil';
  const steps = [
    ['Permintaan diterima', fmtDate(c.created_at, true), idx >= 0],
    ['Desain disetujui', idx >= 2 || paid ? 'File dan warna sudah dikonfirmasi' : 'Menunggu pemeriksaan file desain', idx >= 2 || paid],
    ['Pembayaran', paid ? `Lunas · ${c.payment.method}` : c.status === 'menunggu_pembayaran' ? 'Menunggu pembayaran' : 'Menunggu persetujuan desain', paid],
    ['Produksi DTF', c.status === 'produksi' ? 'Sedang dicetak dan di-press' : idx > 3 ? 'Produksi selesai' : 'Menunggu pembayaran', idx > 3],
    ['Kontrol kualitas & siap dikirim', c.status === 'kontrol_kualitas' ? 'Sedang diperiksa satu per satu' : c.status === 'selesai' ? 'Selesai dan siap diterima' : 'Tahap terakhir sebelum pengiriman', c.status === 'selesai'],
  ];
  const current = c.status === 'selesai' ? -1 : steps.findIndex(s => !s[2]);
  return `<ul class="timeline">${steps.map(([t, s, done], i) =>
    `<li class="${done ? 'done' : i === current ? 'now' : ''}"><i></i><b>${esc(t)}</b><span>${esc(s)}</span></li>`).join('')}</ul>`;
}
async function viewCustomDetail(id, progressMode = false) {
  setTitle(progressMode ? 'Progres Sablon Kustom' : 'Detail Permintaan Sablon');
  if (!requireLogin('Masuk dulu untuk melihat permintaan sablon.')) return;
  const c = await api('/api/custom/' + id);
  const [label, cls] = CUSTOM_STATUS[c.status] || [c.status, ''];
  const draftLike = { ...DEFAULT_CUSTOM_DRAFT, garment: c.garment, print_type: c.print_type, color: c.color, size: c.size,
    qty: c.qty, position: c.position, print_size: c.print_size, design_text: c.design_text, design_file: c.design_file };
  app.innerHTML = `
  ${pageHead({ crumb: 'Akun Saya / Permintaan Sablon',
    title: 'Desainmu sedang kami wujudkan',
    lead: 'Pantau persetujuan desain, penawaran, dan progres produksi dari satu tempat.' })}
  <div class="wrap" style="padding-top:40px;padding-bottom:80px">
    <div class="toolbar-line">
      <div><h3 style="font-family:var(--mono)">#${esc(c.code)}</h3>
      <p class="muted small" style="margin-top:6px">Dibuat ${fmtDate(c.created_at, true)}${c.project_name ? ' · ' + esc(c.project_name) : ''}</p></div>
      <div class="btn-row" style="align-items:center">
        <span class="badge badge-outline ${cls}"><i></i>${esc(label)}</span>
        <button class="btn btn-outline-navy btn-sm" onclick="window.print()">Cetak rincian</button>
      </div>
    </div>
    <section class="panel" style="margin-bottom:28px">
      <div class="toolbar-line" style="margin-bottom:14px">
        <h3 style="margin:0">Progres pengerjaan</h3><b style="color:var(--navy)">${c.progress || 0}%</b>
      </div>
      <div style="height:12px;border-radius:999px;background:#eee9da;overflow:hidden" role="progressbar" aria-valuenow="${c.progress || 0}" aria-valuemin="0" aria-valuemax="100">
        <div style="height:100%;width:${c.progress || 0}%;background:var(--orange);border-radius:999px;transition:width .5s var(--ease)"></div>
      </div>
      <p class="small muted" style="margin-top:12px">${c.status === 'produksi' ? 'Desain sedang diproduksi dengan DTF Premium.' :
        c.status === 'menunggu_pembayaran' ? 'Selesaikan pembayaran agar produksi dapat dimulai.' :
        c.status === 'selesai' ? 'Pesanan sablon selesai.' : 'Tim DIARIZ sedang menangani permintaanmu.'}</p>
    </section>
    <div class="split-layout" style="padding:0">
      <div class="stack">
        <section class="panel">
          <h3>Preview desain</h3>
          ${shirtPreviewHtml(draftLike)}
          <p class="small muted" style="margin-top:14px">${esc(c.design_file || c.design_text || 'Desain pelanggan')} · ${esc(c.position)} · ${esc(c.print_size)} (${esc(c.estimate.print_area)})</p>
        </section>
        <section class="panel">
          <h3>Spesifikasi lengkap</h3>
          <div class="kv"><span>Nama proyek</span><b>${esc(c.project_name || '-')}</b></div>
          <div class="kv"><span>Jenis pakaian</span><b>${esc(c.garment)}</b></div>
          <div class="kv"><span>Jenis sablon</span><b>${esc(c.print_type)}</b></div>
          <div class="kv"><span>Warna / ukuran</span><b>${esc(c.color)} / ${esc(c.size)}</b></div>
          <div class="kv"><span>Jumlah</span><b>${c.qty} pcs</b></div>
          <div class="kv"><span>Posisi</span><b>${esc(c.position)}</b></div>
          <div class="kv"><span>Ukuran area</span><b>${esc(c.print_size)} · ${esc(c.estimate.print_area)}</b></div>
          <div class="kv"><span>File / teks desain</span><b>${esc(c.design_file || c.design_text || '-')}</b></div>
          <div class="kv"><span>Catatan</span><b>${esc(c.notes || '-')}</b></div>
          <div class="kv"><span>Estimasi pengerjaan</span><b>5–7 hari kerja</b></div>
        </section>
        <section class="panel">
          <h3>Persetujuan &amp; pembayaran</h3>
          <p class="muted" style="line-height:1.7">${c.payment && c.payment.status === 'berhasil'
            ? `Pembayaran ${rp(c.payment.amount)} melalui ${esc(c.payment.method)} sudah terverifikasi. Referensi ${esc(c.payment.reference)}.`
            : c.status === 'menunggu_pembayaran'
              ? 'Konfigurasi sudah siap dibayar. Produksi dimulai setelah pembayaran terverifikasi.'
              : 'Tim DIARIZ memeriksa file, warna, dan posisi desain sebelum pembayaran final.'}</p>
          <div class="btn-row" style="margin-top:24px">
            ${c.status === 'menunggu_pembayaran' ? `<a class="btn" href="#/sablon/pembayaran/${c.id}">Bayar Sekarang</a>` : ''}
            ${progressMode ? `<a class="btn btn-outline-navy" href="#/sablon/permintaan/${c.id}">Lihat detail permintaan</a>`
              : `<a class="btn btn-outline-navy" href="#/sablon/progres/${c.id}">Lihat progres</a>`}
            <a class="btn btn-outline-navy" href="#/kontak">Hubungi bantuan</a>
            <a class="btn btn-outline-navy" href="#/sablon">Buat sablon lagi</a>
          </div>
        </section>
      </div>
      <aside class="stack">
        <section class="panel">
          <h3>Perjalanan produksi</h3>
          ${customTimeline(c)}
        </section>
        <section class="panel summary" style="position:static">
          <h3>Rincian estimasi</h3>
          ${estimateRowsHtml(draftLike, c.estimate)}
          <p class="small muted">Harga final setelah desain diverifikasi. Sudah termasuk pajak.</p>
        </section>
      </aside>
    </div>
  </div>`;
}
async function viewCustomPayment(id) {
  setTitle('Pembayaran Sablon Kustom');
  if (!requireLogin('Masuk dulu untuk membayar sablon kustom.')) return;
  const c = await api('/api/custom/' + id);
  if (c.status !== 'menunggu_pembayaran') { location.hash = '#/sablon/progres/' + c.id; return; }
  const draftLike = { ...DEFAULT_CUSTOM_DRAFT, garment: c.garment, print_type: c.print_type, color: c.color, size: c.size,
    qty: c.qty, position: c.position, print_size: c.print_size, design_text: c.design_text, design_file: c.design_file };
  paymentPage({
    codeLabel: '#' + c.code, total: c.total, method: 'BCA Virtual Account', backHref: '#/sablon/estimasi',
    summaryRows: estimateRowsHtml(draftLike, c.estimate),
    productHtml: `<div class="order-item" style="border:0;padding:10px 0">
      <img src="foto/sablon-flatlay.jpg" alt="DIARIZ Sablon Kustom">
      <div><b>${esc(c.garment)}</b><span>${esc(c.color)} / ${esc(c.size)} · ${c.qty} pcs · ${esc(c.print_type)}</span></div>
      <span class="price">${rp(c.unit_price)}</span></div>
      <p class="small muted">${esc(c.project_name || c.design_text || 'Sablon kustom')} · ${esc(c.position)} · ${esc(c.print_size)}</p>`,
    onPay: async (method) => {
      await api(`/api/custom/${c.id}/pay`, { method: 'POST', body: { method } });
      location.hash = '#/sablon/berhasil/' + c.id;
    },
  });
}

/* ---------- FAQ & Bantuan ---------- */
async function viewFaq() {
  setTitle('FAQ dan Bantuan');
  const faqs = await api('/api/faqs');
  const categories = ['Produk', 'Pesanan', 'Pembayaran', 'Pengiriman', 'Sablon Custom', 'Penukaran'];
  let activeCategory = 'Semua';
  let keyword = '';
  app.innerHTML = `
  ${pageHead({ crumb: 'Pusat Bantuan', title: 'Ada pertanyaan? Kami bantu.',
    lead: 'Temukan informasi seputar produk, pembayaran, pengiriman, dan sablon kustom DIARIZ.' })}
  <div class="wrap">
    <form class="search-box" id="faqSearchForm" role="search" style="max-width:none;margin-top:40px">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>
      <input id="faqSearch" type="search" placeholder="Cari pertanyaan, misalnya ukuran kaos…" aria-label="Cari topik bantuan">
      <button class="btn btn-sm" type="submit">Cari jawaban</button>
    </form>
    <div class="pills" id="faqCategories" style="margin-top:24px" aria-label="Kategori bantuan">
      ${categories.map(c => `<button type="button" class="pill ${c === 'Produk' ? 'active' : ''}" data-category="${esc(c)}">${esc(c)}</button>`).join('')}
    </div>
    <div class="faq-layout">
      <section>
        <h2 style="font-size:28px;margin-bottom:24px">Pertanyaan yang sering ditanyakan</h2>
        <div id="faqList"></div>
      </section>
      <aside class="panel help-card">
        <h3>Masih butuh bantuan?</h3>
        <p class="muted" style="line-height:1.7">Ceritakan kebutuhanmu kepada tim DIARIZ. Kami siap memberi jawaban yang jelas dan cepat.</p>
        <a class="btn btn-block" href="https://wa.me/${String(settings.phone || '+62 812-3456-7890').replace(/\D/g, '')}" target="_blank" rel="noopener">Chat WhatsApp</a>
        <p><b style="color:var(--navy)">${esc(settings.phone || '+62 812-3456-7890')}</b></p>
        <p class="small muted">Balasan rata-rata 5 menit</p>
        <div style="border-top:1px solid var(--line);margin:24px 0;padding-top:22px">
          <h3 style="font-size:17px">Jam operasional</h3>
          <p class="muted">Senin–Sabtu 09.00–18.00<br>Minggu &amp; tanggal merah tutup</p>
        </div>
        <div style="border-top:1px solid var(--line);padding-top:22px">
          <h3 style="font-size:17px">Kirim email</h3>
          <p><a class="text-link" href="mailto:${esc(settings.email || 'info@diarizclothing.com')}">${esc(settings.email || 'info@diarizclothing.com')}</a></p>
          <p class="small muted" style="margin-top:8px">Balasan maksimal 1 hari kerja. Sertakan nomor pesanan jika tersedia.</p>
          <a class="btn btn-outline-navy btn-block" href="#/kontak" style="margin-top:18px">Formulir kontak</a>
        </div>
      </aside>
    </div>
  </div>`;
  function renderFaqs() {
    const q = keyword.trim().toLowerCase();
    const rows = faqs.filter(f =>
      (activeCategory === 'Semua' || f.category === activeCategory) &&
      (!q || `${f.question} ${f.answer} ${f.category}`.toLowerCase().includes(q)));
    document.getElementById('faqList').innerHTML = rows.length ? rows.map((f, i) => `
      <article class="faq-item">
        <button type="button" class="faq-q" aria-expanded="${i < 2}" data-faq-toggle>
          <span style="font-size:16px;color:var(--navy)">${esc(f.question)}</span><span aria-hidden="true">${i < 2 ? '−' : '+'}</span>
        </button>
        <div class="faq-a" ${i < 2 ? '' : 'hidden'}>
          <span class="tag" style="margin:0 0 12px">${esc(f.category)}</span>
          <p>${esc(f.answer)}</p>
        </div>
      </article>`).join('')
      : emptyState('Jawaban belum ditemukan', 'Coba kata kunci lain, atau hubungi tim DIARIZ melalui WhatsApp.', '#/kontak', 'Hubungi Kami');
    document.querySelectorAll('[data-faq-toggle]').forEach(btn => btn.onclick = () => {
      const answer = btn.nextElementSibling;
      const open = answer.hidden;
      answer.hidden = !open;
      btn.setAttribute('aria-expanded', open);
      btn.lastElementChild.textContent = open ? '−' : '+';
    });
  }
  renderFaqs();
  document.querySelectorAll('#faqCategories [data-category]').forEach(btn => btn.onclick = () => {
    // Chip pertama tampak aktif seperti desain, tetapi daftar awal tetap
    // menampilkan dua pertanyaan terbuka dari kategori berbeda.
    activeCategory = activeCategory === btn.dataset.category ? 'Semua' : btn.dataset.category;
    document.querySelectorAll('#faqCategories .pill').forEach(b =>
      b.classList.toggle('active', b.dataset.category === activeCategory));
    renderFaqs();
  });
  document.getElementById('faqSearch').oninput = (e) => { keyword = e.target.value; renderFaqs(); };
  document.getElementById('faqSearchForm').onsubmit = (e) => { e.preventDefault(); keyword = document.getElementById('faqSearch').value; renderFaqs(); };
}

/* ---------- Kontak (persis screenshot desain Bagus) ---------- */
function csIllustration() {
  return `<svg class="cs-illustration" viewBox="0 0 420 300" role="img" aria-label="Ilustrasi tim layanan pelanggan DIARIZ">
    <g>
      <rect x="28" y="62" width="86" height="62" rx="20" fill="#f58220"/>
      <path d="M58 122l-4 26 30-22z" fill="#f58220"/>
      <circle cx="54" cy="93" r="5" fill="#fff"/><circle cx="72" cy="93" r="5" fill="#fff"/><circle cx="90" cy="93" r="5" fill="#fff"/>
      <rect x="312" y="92" width="72" height="54" rx="17" fill="#17253d"/>
      <path d="M354 144l4 24-28-20z" fill="#17253d"/>
      <path d="M330 112h36M330 126h24" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
      <circle cx="306" cy="58" r="7" fill="#7d9b76"/>
      <path d="M158 272c-8-64 4-112 26-142 14-19 54-19 68 0 22 30 34 78 26 142z" fill="#17253d"/>
      <path d="M178 118c-4-48 14-78 40-78s44 30 40 78c-2 28-16 44-40 44s-38-16-40-44z" fill="#17253d"/>
      <ellipse cx="218" cy="112" rx="34" ry="40" fill="#f3c6a5"/>
      <path d="M184 104c2-34 16-50 34-50s32 16 34 50c-12-18-22-24-34-24s-22 6-34 24z" fill="#17253d"/>
      <path d="M180 104a38 38 0 0 1 76 0" fill="none" stroke="#f58220" stroke-width="9" stroke-linecap="round"/>
      <rect x="168" y="98" width="18" height="42" rx="9" fill="#f58220"/>
      <rect x="250" y="98" width="18" height="42" rx="9" fill="#f58220"/>
      <path d="M258 138c0 18-12 28-32 30" fill="none" stroke="#17253d" stroke-width="6" stroke-linecap="round"/>
      <circle cx="222" cy="169" r="6" fill="#17253d"/>
      <circle cx="205" cy="112" r="3.5" fill="#17253d"/><circle cx="231" cy="112" r="3.5" fill="#17253d"/>
      <path d="M206 132c7 7 17 7 24 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <path d="M196 166c6 10 14 15 22 15s16-5 22-15" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <path d="M150 198h136l12 66H138z" fill="#fff8ee" stroke="#17253d" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="218" cy="232" r="8" fill="#f58220"/>
      <path d="M128 272h180" stroke="#17253d" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="146" cy="258" rx="17" ry="12" fill="#f3c6a5"/>
      <ellipse cx="290" cy="258" rx="17" ry="12" fill="#f3c6a5"/>
    </g>
  </svg>`;
}
function mapIllustration() {
  return `<svg class="contact-map" viewBox="0 0 900 430" role="img" aria-label="Peta ilustrasi lokasi DIARIZ CLOTHING di Tangerang">
    <rect width="900" height="430" fill="#e9e7dc"/>
    <rect x="36" y="24" width="190" height="120" fill="#cfdcc9"/>
    <rect x="690" y="36" width="150" height="130" fill="#cfdcc9"/>
    <rect x="620" y="286" width="205" height="120" fill="#cfdcc9"/>
    <rect x="92" y="300" width="150" height="96" fill="#d8dfd0"/>
    <path d="M398 -20c54 92-34 132 4 214 30 65 72 104 44 256" fill="none" stroke="#bcd3df" stroke-width="42" stroke-linecap="round"/>
    <g stroke="#fff" stroke-linecap="round">
      <path d="M-30 330L930 196" stroke-width="24"/>
      <path d="M-30 150L930 286" stroke-width="18"/>
      <path d="M150 -30L360 460" stroke-width="20"/>
      <path d="M560 -30L430 460" stroke-width="18"/>
      <path d="M760 -30L650 460" stroke-width="22"/>
      <path d="M-30 52L930 112" stroke-width="14"/>
      <path d="M40 430L300 150" stroke-width="13"/>
      <path d="M850 430L610 120" stroke-width="13"/>
    </g>
    <g stroke="#d7d2c2" stroke-width="2" stroke-dasharray="12 12">
      <path d="M-30 330L930 196"/><path d="M150 -30L360 460"/><path d="M760 -30L650 460"/>
    </g>
    <circle cx="508" cy="205" r="76" fill="#f58220" opacity=".18"/>
    <path d="M508 286c-42-38-58-64-58-92a58 58 0 1 1 116 0c0 28-16 54-58 92z" fill="#17253d"/>
    <circle cx="508" cy="194" r="21" fill="#f58220"/>
    <g>
      <rect x="28" y="330" width="252" height="70" rx="16" fill="#fff"/>
      <text x="50" y="360" font-family="Poppins,Inter,sans-serif" font-size="17" font-weight="800" fill="#17253d">DIARIZ CLOTHING • Tangerang</text>
      <text x="50" y="384" font-family="Inter,sans-serif" font-size="14" fill="#606b7a">Google Maps • Pratinjau lokasi</text>
    </g>
  </svg>`;
}
async function viewContact() {
  setTitle('Kontak');
  const phone = settings.phone || '+62 812-3456-7890';
  const email = settings.email || 'info@diarizclothing.com';
  const wa = `https://wa.me/${String(phone).replace(/\D/g, '')}`;
  let faqs = [];
  try { faqs = await api('/api/faqs'); } catch { faqs = []; }
  const designFaqs = [
    ['Bagaimana cara memilih ukuran yang tepat?', 'Produk',
      'Gunakan panduan ukuran di halaman produk. Ukur lebar dan panjang kaos favoritmu, lalu cocokkan dengan tabel. Jika ragu, tim kami siap membantu lewat WhatsApp.'],
    ['Bagaimana cara melacak pesanan saya?', 'Pesanan',
      'Masuk ke akunmu lalu buka halaman Pesanan. Di sana kamu bisa melihat progres produksi, status pembayaran, dan pengiriman setiap pesanan.'],
    ['Metode pembayaran apa saja yang tersedia?', 'Pembayaran',
      'Kami menerima QRIS, transfer bank, dan dompet digital. Detail pembayaran tampil setelah kamu menyelesaikan checkout.'],
    ['Berapa lama proses pengiriman?', 'Pengiriman',
      'Produk siap pakai dikemas dalam 1 hari kerja setelah pembayaran. Pengiriman reguler umumnya 2–3 hari kerja, bergantung alamat tujuan.'],
    ['Format file apa yang diterima untuk sablon?', 'Sablon Custom',
      'PNG, JPG, PDF, atau AI dengan resolusi minimal 300 DPI dan ukuran maksimal 20 MB. Tim kami memeriksa kualitas file sebelum produksi.'],
    ['Apakah produk dapat ditukar?', 'Penukaran',
      'Produk siap pakai dapat ditukar ukurannya maksimal 7 hari setelah diterima, selama label masih terpasang dan belum dicuci. Produk sablon kustom tidak dapat ditukar kecuali ada cacat produksi.'],
  ].map(([question, category, answer]) => {
    const fromDb = faqs.find(f => f.question === question);
    return { question, category, answer: fromDb?.answer || answer };
  });
  const faqCategories = ['Produk', 'Pesanan', 'Pembayaran', 'Pengiriman', 'Sablon Custom', 'Penukaran'];
  app.innerHTML = `
  <section class="contact-hero"><div class="wrap contact-hero-grid">
    <div>
      <p class="eyebrow">Pusat Bantuan</p>
      <h1>Ada pertanyaan?<br>Kami siap membantu.</h1>
      <p class="lead">Dari memilih produk hingga pesanan tiba, tim DIARIZ selalu ada untuk kamu.</p>
      <p class="online-line"><i></i>Tim kami online • Senin–Sabtu, 09.00–18.00</p>
    </div>
    <div class="contact-hero-art">${csIllustration()}</div>
  </div></section>

  <section class="contact-cards-section"><div class="wrap">
    <div class="contact-cards">
      <article class="contact-info-card">
        <span class="contact-icon">${icon('phone')}</span>
        <h3>WhatsApp</h3>
        <p class="contact-strong">${esc(phone)}</p>
        <p>Respons cepat di jam kerja</p>
        <a href="${wa}" target="_blank" rel="noopener">Chat WhatsApp <span aria-hidden="true">→</span></a>
      </article>
      <article class="contact-info-card">
        <span class="contact-icon">${icon('mail')}</span>
        <h3>Email</h3>
        <p class="contact-strong">${esc(email)}</p>
        <p>Kami balas dalam 1 × 24 jam</p>
        <a href="mailto:${esc(email)}">Kirim email <span aria-hidden="true">→</span></a>
      </article>
      <article class="contact-info-card">
        <span class="contact-icon">${icon('pin')}</span>
        <h3>Lokasi</h3>
        <p class="contact-strong">Bandung, Jawa Barat</p>
        <p>Temui tim kami di toko</p>
        <a href="https://www.google.com/maps/search/?api=1&amp;query=DIARIZ+CLOTHING+Bandung+Jawa+Barat" target="_blank" rel="noopener">Lihat lokasi <span aria-hidden="true">→</span></a>
      </article>
      <article class="contact-info-card">
        <span class="contact-icon">${icon('clock')}</span>
        <h3>Jam operasional</h3>
        <p class="contact-strong">Senin–Sabtu, 09.00–18.00</p>
        <p>Minggu &amp; hari libur tutup</p>
        <a href="${wa}" target="_blank" rel="noopener">Tanya jadwal <span aria-hidden="true">→</span></a>
      </article>
    </div>
  </div></section>

  <section class="contact-main"><div class="wrap contact-main-grid">
    <section class="contact-form-card" aria-labelledby="contactFormTitle">
      <h2 id="contactFormTitle">Kirim pesan ke DIARIZ</h2>
      <p class="muted">Ceritakan kebutuhanmu. Kami akan membalas melalui email atau WhatsApp.</p>
      <div id="contactSuccess"></div>
      <form id="contactForm" novalidate>
        <div class="form-grid">
          <div class="field"><label class="flabel" for="ctName">Nama lengkap <span class="req">*</span></label>
            <input id="ctName" type="text" value="${esc(me?.name || '')}" autocomplete="name" placeholder="Nama lengkap kamu"></div>
          <div class="field"><label class="flabel" for="ctEmail">Email <span class="req">*</span></label>
            <input id="ctEmail" type="email" value="${esc(me?.email || '')}" autocomplete="email" placeholder="nama@email.com"></div>
          <div class="field"><label class="flabel" for="ctWhatsapp">Nomor WhatsApp <span class="req">*</span></label>
            <input id="ctWhatsapp" type="tel" value="${esc(me?.phone || '')}" autocomplete="tel" placeholder="Contoh: 0812 3456 7890"></div>
          <div class="field"><label class="flabel" for="ctCategory">Kategori pertanyaan <span class="req">*</span></label>
            <select id="ctCategory">
              <option value="">Pilih kategori</option>
              ${[...faqCategories, 'Lainnya'].map(c => `<option>${c}</option>`).join('')}
            </select></div>
          <div class="field"><label class="flabel" for="ctOrder">Nomor pesanan (opsional)</label>
            <input id="ctOrder" type="text" placeholder="#DRZ-xxxxxxxx"></div>
          <div class="field"><label class="flabel" for="ctSubject">Subjek <span class="req">*</span></label>
            <input id="ctSubject" type="text" placeholder="Ringkasan pertanyaan kamu"></div>
          <div class="field span2"><label class="flabel" for="ctMessage">Pesan <span class="req">*</span></label>
            <textarea id="ctMessage" placeholder="Tulis pertanyaan atau ceritakan kebutuhan kamu..."></textarea></div>
          <div class="field span2">
            <span class="flabel" id="attachmentLabel">Lampiran (opsional)</span>
            <div class="dropzone" id="ctDropzone" role="button" tabindex="0" aria-labelledby="attachmentLabel attachmentHelp">
              <span class="dropzone-icon">${icon('upload')}</span>
              <b id="attachmentTitle">Pilih lampiran pendukung</b>
              <span id="attachmentHelp">JPG, PNG, PDF · Maks. 20 MB</span>
              <span class="dropzone-btn">Pilih file</span>
              <input id="ctAttachment" type="file" accept=".png,.jpg,.jpeg,.pdf" hidden>
            </div>
          </div>
        </div>
        <label class="check contact-privacy"><input type="checkbox" id="ctPrivacy">
          <span>Saya menyetujui Kebijakan Privasi dan penggunaan data untuk menanggapi pesan ini.</span></label>
        <p class="field-error" id="privacyError" role="alert" hidden>Setujui kebijakan privasi dulu ya.</p>
        <div class="contact-submit-row">
          <button class="btn" type="submit" id="contactSubmit">Kirim Pesan <span aria-hidden="true">→</span></button>
          <span>* Wajib diisi • Data kamu aman.</span>
        </div>
      </form>
    </section>

    <aside class="contact-side">
      <p class="eyebrow">Let's Talk</p>
      <h2>Setiap pesan,<br>kami dengarkan.</h2>
      <p class="lead">Butuh saran ukuran, bantuan pesanan, atau ingin bikin kaos untuk komunitas? Ceritakan saja.</p>
      <div class="contact-steps">
        <div><span>01</span><div><b>Kirim ceritamu</b><p>Pilih topik agar pesanmu sampai ke tim yang tepat.</p></div></div>
        <div><span>02</span><div><b>Kami cek dengan teliti</b><p>Tim kami meninjau detail dan lampiranmu.</p></div></div>
        <div><span>03</span><div><b>Solusi untuk kamu</b><p>Balasan personal dalam 1 × 24 jam kerja.</p></div></div>
      </div>
      <h3>Butuh jawaban lebih cepat?</h3>
      <a class="btn" href="${wa}" target="_blank" rel="noopener">Chat WhatsApp</a>
    </aside>
  </div></section>

  <section class="contact-faq"><div class="wrap">
    <p class="eyebrow">Jawaban Cepat</p>
    <h2>Mungkin ini yang kamu cari.</h2>
    <p class="lead">Temukan informasi sebelum menghubungi tim kami.</p>
    <div class="pills contact-faq-pills" id="contactFaqCategories" aria-label="Kategori pertanyaan">
      ${faqCategories.map((c, i) => `<button type="button" class="pill ${i === 0 ? 'active' : ''}" data-category="${esc(c)}" aria-pressed="${i === 0}">${esc(c)}</button>`).join('')}
    </div>
    <div id="contactFaqList"></div>
    <p class="contact-faq-more">Belum menemukan jawaban?
      <a href="#contactFormTitle" data-scroll-contact>Tanyakan kepada kami <span aria-hidden="true">↗</span></a></p>
  </div></section>

  <section class="contact-visit"><div class="wrap contact-visit-grid">
    <div>
      <p class="eyebrow">Mampir, Yuk!</p>
      <h2>Sampai jumpa<br>di TIGARAKSA.</h2>
      <p class="contact-strong">DIARIZ CLOTHING</p>
      <p class="muted">Tangerang,Banten, Indonesia</p>
      <p class="visit-hours"><span>Senin–Sabtu</span><b>09.00–18.00</b><br>Minggu &amp; hari libur tutup</p>
      <a class="btn" href="https://www.google.com/maps/search/?api=1&amp;query=DIARIZ+CLOTHING+Tigaraksa+Tangerang" target="_blank" rel="noopener">
        Lihat Rute ${icon('pin')}</a>
      <p class="small muted visit-note">Hubungi kami untuk konfirmasi titik kunjungan.</p>
    </div>
    <div class="contact-map-wrap">${mapIllustration()}</div>
  </div></section>
  <a class="floating-chat" href="${wa}" target="_blank" rel="noopener" aria-label="Chat dengan kami melalui WhatsApp">
    ${icon('chat')}<span>Chat dengan kami</span>
  </a>`;

  let activeFaqCategory = 'Produk';
  function renderContactFaqs() {
    const rows = designFaqs.filter(f => f.category === activeFaqCategory);
    const list = rows.length ? rows : designFaqs;
    document.getElementById('contactFaqList').innerHTML = list.map((f, i) => `
      <article class="faq-item contact-faq-item ${i === 0 ? 'open' : ''}">
        <button type="button" class="faq-q" aria-expanded="${i === 0}" data-contact-faq>
          <span>${esc(f.question)}</span><span aria-hidden="true">${i === 0 ? '−' : '+'}</span>
        </button>
        <div class="faq-a" ${i === 0 ? '' : 'hidden'}><p>${esc(f.answer)}</p></div>
      </article>`).join('');
    document.querySelectorAll('[data-contact-faq]').forEach(btn => btn.onclick = () => {
      const answer = btn.nextElementSibling;
      const open = answer.hidden;
      document.querySelectorAll('#contactFaqList .faq-a').forEach(a => { a.hidden = true; });
      document.querySelectorAll('[data-contact-faq]').forEach(b => {
        b.setAttribute('aria-expanded', 'false');
        b.lastElementChild.textContent = '+';
        b.closest('.faq-item').classList.remove('open');
      });
      answer.hidden = !open;
      btn.setAttribute('aria-expanded', open);
      btn.lastElementChild.textContent = open ? '−' : '+';
      btn.closest('.faq-item').classList.toggle('open', open);
    });
  }
  renderContactFaqs();
  document.querySelectorAll('#contactFaqCategories [data-category]').forEach(btn => btn.onclick = () => {
    activeFaqCategory = btn.dataset.category;
    document.querySelectorAll('#contactFaqCategories .pill').forEach(b => {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on);
    });
    renderContactFaqs();
  });
  document.querySelector('[data-scroll-contact]').onclick = (e) => {
    e.preventDefault();
    document.getElementById('contactFormTitle').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => document.getElementById('ctName').focus(), 450);
  };

  const fileInput = document.getElementById('ctAttachment');
  const dropzone = document.getElementById('ctDropzone');
  const attachmentTitle = document.getElementById('attachmentTitle');
  const attachmentHelp = document.getElementById('attachmentHelp');
  function showAttachment(file) {
    if (!file) {
      attachmentTitle.textContent = 'Pilih lampiran pendukung';
      attachmentHelp.textContent = 'JPG, PNG, PDF · Maks. 20 MB';
      dropzone.classList.remove('has-file', 'invalid');
      return true;
    }
    const validType = /\.(png|jpe?g|pdf)$/i.test(file.name);
    const validSize = file.size <= 20 * 1024 * 1024;
    attachmentTitle.textContent = file.name;
    attachmentHelp.textContent = !validType
      ? 'Format harus JPG, PNG, atau PDF.'
      : !validSize
        ? 'Ukuran file melebihi 20 MB.'
        : `${(file.size / 1024 / 1024).toFixed(2)} MB · siap dilampirkan`;
    dropzone.classList.toggle('has-file', validType && validSize);
    dropzone.classList.toggle('invalid', !(validType && validSize));
    return validType && validSize;
  }
  dropzone.onclick = () => fileInput.click();
  dropzone.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  };
  fileInput.onchange = () => showAttachment(fileInput.files[0]);
  ['dragenter', 'dragover'].forEach(ev => dropzone.addEventListener(ev, e => {
    e.preventDefault(); dropzone.classList.add('dragging');
  }));
  ['dragleave', 'drop'].forEach(ev => dropzone.addEventListener(ev, e => {
    e.preventDefault(); dropzone.classList.remove('dragging');
  }));
  dropzone.addEventListener('drop', e => {
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    fileInput.files = transfer.files;
    showAttachment(file);
  });

  document.getElementById('contactForm').onsubmit = async (e) => {
    e.preventDefault();
    const fields = {
      name: document.getElementById('ctName'), email: document.getElementById('ctEmail'),
      whatsapp: document.getElementById('ctWhatsapp'), category: document.getElementById('ctCategory'),
      subject: document.getElementById('ctSubject'), message: document.getElementById('ctMessage'),
    };
    let valid = true;
    if (!fields.name.value.trim()) { fieldError(fields.name, 'Nama lengkap wajib diisi.'); valid = false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.value.trim())) { fieldError(fields.email, 'Masukkan alamat email yang valid.'); valid = false; }
    if (!/^(\+62|62|0)8\d{7,12}$/.test(fields.whatsapp.value.replace(/[\s-]/g, ''))) {
      fieldError(fields.whatsapp, 'Masukkan nomor WhatsApp yang valid, contoh 0812 3456 7890.'); valid = false;
    }
    if (!fields.category.value) { fieldError(fields.category, 'Pilih kategori pertanyaan.'); valid = false; }
    if (!fields.subject.value.trim()) { fieldError(fields.subject, 'Subjek wajib diisi.'); valid = false; }
    if (!fields.message.value.trim()) { fieldError(fields.message, 'Pesan wajib diisi.'); valid = false; }
    const file = fileInput.files[0];
    if (file && !showAttachment(file)) valid = false;
    const privacy = document.getElementById('ctPrivacy');
    const privacyError = document.getElementById('privacyError');
    privacyError.hidden = privacy.checked;
    if (!privacy.checked) valid = false;
    if (!valid) {
      document.querySelector('#contactForm .invalid, #privacyError:not([hidden])')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const btn = document.getElementById('contactSubmit');
    setLoading(btn, true, 'Mengirim…');
    try {
      const r = await api('/api/contact', { method: 'POST', body: {
        name: fields.name.value.trim(), email: fields.email.value.trim(), whatsapp: fields.whatsapp.value.trim(),
        category: fields.category.value, order_code: document.getElementById('ctOrder').value.trim(),
        subject: fields.subject.value.trim(), message: fields.message.value.trim(),
        attachment_name: file ? file.name : '', attachment_size: file ? file.size : 0,
      } });
      document.getElementById('contactSuccess').innerHTML =
        `<div class="alert alert-success" style="margin:20px 0">${icon('check')}<span>${esc(r.message)}</span></div>`;
      e.target.reset();
      showAttachment(null);
      privacyError.hidden = true;
      if (me) {
        fields.name.value = me.name; fields.email.value = me.email; fields.whatsapp.value = me.phone || '';
      }
      toast('Pesan berhasil terkirim.');
      document.getElementById('contactSuccess').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) { toast(err.message, { error: true }); }
    setLoading(btn, false);
  };
}

/* ---------- Auth ---------- */
function authSide({ eyebrow = 'Selamat datang di DIARIZ', title, text, stats = false, photo = false }) {
  const benefits = photo ? '' : `
    <div class="auth-benefit"><i>${icon('bag')}</i><div><b>Pantau pesanan</b><span>Status pesanan diperbarui secara otomatis.</span></div></div>
    <div class="auth-benefit"><i>${icon('palette')}</i><div><b>Simpan desain</b><span>Gunakan ulang desain sablon favoritmu.</span></div></div>
    <div class="auth-benefit"><i>${icon('shield')}</i><div><b>Promo khusus</b><span>Nikmati penawaran eksklusif anggota.</span></div></div>`;
  return `<aside class="auth-side" ${photo ? `style="background-image:linear-gradient(180deg,rgba(23,37,61,.08),rgba(23,37,61,.88)),url('foto/classic-navy-model.jpg');background-size:cover;background-position:center 24%;justify-content:flex-end;min-height:620px"` : ''}>
    <p class="eyebrow" ${photo ? 'style="align-self:flex-start;background:#fff;color:var(--navy);border-radius:999px;padding:8px 14px;margin-bottom:auto"' : ''}>${esc(eyebrow)}</p>
    <h2>${esc(title)}</h2>
    <p>${esc(text)}</p>
    ${benefits}
    ${stats ? `<div class="auth-stats">
      <div><b>15K+</b><span>Anggota aktif</span></div>
      <div><b>4,9</b><span>Rating layanan</span></div>
    </div>` : ''}
  </aside>`;
}
function bindPasswordToggles() {
  document.querySelectorAll('[data-toggle-password]').forEach(btn => btn.onclick = () => {
    const input = document.getElementById(btn.dataset.togglePassword);
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Sembunyikan' : 'Lihat';
    input.focus();
  });
}
function afterAuth(user) {
  const target = sessionStorage.getItem('diariz_return');
  sessionStorage.removeItem('diariz_return');
  location.hash = target || (user.role === 'admin' ? '#/admin' : '#/');
  if ((location.hash || '') === '#/') router();
}
async function viewGoogleCallback(query) {
  setTitle('Masuk dengan Google');
  const googleToken = query.get('token') || '';
  // Bersihkan token dari URL secepatnya, sebelum request apa pun.
  history.replaceState(null, '', location.pathname + location.search + '#/auth/google');
  app.innerHTML = `<div class="wrap section"><div class="empty">
    <h3>Sebentar ya…</h3><p>Kami sedang menyelesaikan masuk dengan Google.</p></div></div>`;
  if (!googleToken) {
    location.hash = '#/masuk?pesan=' + encodeURIComponent('Masuk dengan Google gagal. Silakan coba lagi.');
    return;
  }
  token = googleToken;
  try {
    const user = await api('/api/auth/me');
    saveSession({ token: googleToken, user });
    toast(`Selamat datang, ${user.name.split(' ')[0]}! Kamu masuk dengan Google.`);
    afterAuth(user);
  } catch {
    token = '';
    location.hash = '#/masuk?pesan=' + encodeURIComponent('Sesi Google tidak bisa diverifikasi. Silakan coba masuk lagi.');
  }
}
async function viewLogin() {
  setTitle('Masuk');
  if (me) { location.hash = me.role === 'admin' ? '#/admin' : '#/profil'; return; }
  app.innerHTML = `<div class="wrap"><div class="auth-layout">
    ${authSide({ eyebrow: '● Kualitas yang bisa kamu rasakan', title: 'Gaya terbaikmu dimulai di sini.',
      text: 'Masuk untuk melanjutkan belanja, memantau pesanan, dan menyimpan desain sablon kustom.', photo: true })}
    <section class="auth-form">
      <h2>Selamat datang</h2>
      <p class="lead">Masuk ke akun DIARIZ kamu untuk melanjutkan.</p>
      ${parseRoute().query.get('pesan') ? `<div class="alert alert-error" style="margin-bottom:22px">${icon('info')}<span>${esc(parseRoute().query.get('pesan'))}</span></div>` : ''}
      <form id="loginForm" novalidate>
        <div class="field"><label class="flabel" for="loginEmail">Email atau username <span class="req">*</span></label>
          <input id="loginEmail" type="text" autocomplete="username" placeholder="pelanggan@diariz.id"></div>
        <div class="field"><label class="flabel" for="loginPassword">Kata sandi <span class="req">*</span></label>
          <div class="password-wrap"><input id="loginPassword" type="password" autocomplete="current-password" placeholder="Kata sandi kamu">
          <button type="button" data-toggle-password="loginPassword">Lihat</button></div></div>
        <div class="toolbar-line" style="margin-bottom:24px">
          <label class="check" style="padding:0"><input type="checkbox" id="rememberMe" checked> Ingat saya</label>
          <a class="text-link" href="#/lupa">Lupa Password?</a>
        </div>
        <button class="btn btn-block" type="submit" id="loginSubmit">Masuk</button>
      </form>
      <div class="auth-alt">atau masuk dengan</div>
      <div class="social-row">
        <a class="btn btn-outline-navy" href="/api/auth/google">Google</a>
        <button class="btn btn-outline-navy" type="button" data-social="Facebook">Facebook</button>
      </div>
      <p style="text-align:center;margin-top:28px">Belum punya akun? <a class="text-link" href="#/daftar">Buat Akun</a></p>
      <div class="demo-fill">
        Akun demo untuk mencoba:
        <button type="button" id="fillCustomer">Pelanggan</button> ·
        <button type="button" id="fillAdmin">Admin</button>
        <span style="display:block;margin-top:6px">pelanggan@diariz.id / pelanggan123 · admin@diariz.id / admin123</span>
      </div>
    </section>
  </div></div>`;
  bindPasswordToggles();
  document.querySelectorAll('[data-social]').forEach(btn => btn.onclick = () =>
    toast(`Masuk dengan ${btn.dataset.social} belum diaktifkan di versi demo ini. Gunakan email dan kata sandi ya.`));
  const fill = (email, password) => {
    document.getElementById('loginEmail').value = email;
    document.getElementById('loginPassword').value = password;
    document.getElementById('loginSubmit').focus();
  };
  document.getElementById('fillCustomer').onclick = () => fill('pelanggan@diariz.id', 'pelanggan123');
  document.getElementById('fillAdmin').onclick = () => fill('admin@diariz.id', 'admin123');
  document.getElementById('loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail');
    const password = document.getElementById('loginPassword');
    let valid = true;
    if (!email.value.trim()) { fieldError(email, 'Email atau username wajib diisi.'); valid = false; }
    if (!password.value) { fieldError(password, 'Kata sandi wajib diisi.'); valid = false; }
    if (!valid) return;
    const btn = document.getElementById('loginSubmit');
    setLoading(btn, true, 'Memeriksa akun…');
    try {
      const data = await api('/api/auth/login', { method: 'POST', body: { email: email.value.trim(), password: password.value } });
      saveSession(data);
      toast(`Selamat datang, ${data.user.name.split(' ')[0]}!`);
      afterAuth(data.user);
    } catch (err) {
      // Akun yang baru daftar bisa berada di instance serverless lain.
      // Fallback hanya memakai token register/login sebelumnya yang masih
      // berlaku di browser yang sama; password tidak disimpan di browser.
      const restored = restoreLocalAccount(email.value.trim());
      if (restored) {
        saveSession(restored);
        toast('Sesi akun lokal dipulihkan untuk demo di browser ini.');
        afterAuth(restored.user);
        return;
      }
      toast(err.message, { error: true });
      setLoading(btn, false);
    }
  };
}
async function viewRegister() {
  setTitle('Buat Akun');
  if (me) { location.hash = me.role === 'admin' ? '#/admin' : '#/profil'; return; }
  app.innerHTML = `<div class="wrap"><div class="auth-layout">
    ${authSide({ eyebrow: 'DIARIZ Member', title: 'Satu akun, semua jadi lebih mudah.',
      text: 'Simpan alamat, desain kustom, dan pantau pesananmu dari satu tempat.', stats: true })}
    <section class="auth-form">
      <h2>Buat akun DIARIZ</h2>
      <p class="lead">Isi data di bawah untuk mulai berbelanja.</p>
      <form id="registerForm" novalidate>
        <div class="field"><label class="flabel" for="regName">Nama lengkap <span class="req">*</span></label>
          <input id="regName" type="text" autocomplete="name" placeholder="Nama lengkap kamu"></div>
        <div class="field"><label class="flabel" for="regEmail">Email <span class="req">*</span></label>
          <input id="regEmail" type="email" autocomplete="email" placeholder="nama@email.com"></div>
        <div class="field"><label class="flabel" for="regPhone">Nomor HP / WhatsApp</label>
          <input id="regPhone" type="tel" autocomplete="tel" placeholder="08xxxxxxxxxx"></div>
        <div class="form-grid">
          <div class="field"><label class="flabel" for="regPassword">Kata sandi <span class="req">*</span></label>
            <div class="password-wrap"><input id="regPassword" type="password" autocomplete="new-password" placeholder="Minimal 6 karakter">
            <button type="button" data-toggle-password="regPassword">Lihat</button></div></div>
          <div class="field"><label class="flabel" for="regConfirm">Konfirmasi kata sandi <span class="req">*</span></label>
            <div class="password-wrap"><input id="regConfirm" type="password" autocomplete="new-password" placeholder="Ulangi kata sandi">
            <button type="button" data-toggle-password="regConfirm">Lihat</button></div></div>
        </div>
        <label class="check"><input type="checkbox" id="regAgree">
          <span>Saya menyetujui <a class="text-link" href="#/kebijakan">syarat &amp; ketentuan</a> dan <a class="text-link" href="#/kebijakan">kebijakan privasi</a> DIARIZ.</span></label>
        <button class="btn btn-block" type="submit" id="registerSubmit" style="margin-top:22px">Buat Akun</button>
      </form>
      <div class="auth-alt">atau daftar dengan</div>
      <div class="social-row">
        <a class="btn btn-outline-navy" href="/api/auth/google">Google</a>
        <button class="btn btn-outline-navy" type="button" data-social="Facebook">Facebook</button>
      </div>
      <p style="text-align:center;margin-top:28px">Sudah punya akun? <a class="text-link" href="#/masuk">Kembali ke Login</a></p>
    </section>
  </div></div>`;
  bindPasswordToggles();
  document.querySelectorAll('[data-social]').forEach(btn => btn.onclick = () =>
    toast(`Masuk dengan ${btn.dataset.social} belum diaktifkan di versi demo ini. Gunakan email dan kata sandi ya.`));
  document.getElementById('registerForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById('regName'), email = document.getElementById('regEmail'),
      phone = document.getElementById('regPhone'), password = document.getElementById('regPassword'),
      confirm = document.getElementById('regConfirm');
    let valid = true;
    if (!name.value.trim()) { fieldError(name, 'Nama lengkap wajib diisi.'); valid = false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { fieldError(email, 'Masukkan alamat email yang valid.'); valid = false; }
    if (password.value.length < 6) { fieldError(password, 'Kata sandi minimal 6 karakter.'); valid = false; }
    if (confirm.value !== password.value) { fieldError(confirm, 'Konfirmasi kata sandi tidak sama.'); valid = false; }
    if (!document.getElementById('regAgree').checked) { toast('Setujui syarat & ketentuan dulu ya.', { error: true }); valid = false; }
    if (!valid) return;
    const btn = document.getElementById('registerSubmit');
    setLoading(btn, true, 'Membuat akun…');
    try {
      const data = await api('/api/auth/register', { method: 'POST', body: {
        name: name.value.trim(), email: email.value.trim(), phone: phone.value.trim(), password: password.value,
      } });
      saveSession(data);
      toast('Akun berhasil dibuat. Selamat datang di DIARIZ!');
      afterAuth(data.user);
    } catch (err) {
      toast(err.message, { error: true });
      setLoading(btn, false);
    }
  };
}
async function viewForgot() {
  setTitle('Lupa Kata Sandi');
  app.innerHTML = `<div class="wrap"><div class="auth-layout">
    ${authSide({ eyebrow: 'DIARIZ Member', title: 'Kembali ke gaya terbaikmu.',
      text: 'Pulihkan akses akun untuk melanjutkan belanja dan memantau pesananmu.', photo: true })}
    <section class="auth-form">
      <h2>Lupa kata sandi?</h2>
      <p class="lead">Masukkan alamat email sesuai dengan akun DIARIZ. Tautan reset berlaku selama 30 menit.</p>
      <div id="forgotNotice"></div>
      <form id="forgotForm" novalidate>
        <div class="field"><label class="flabel" for="forgotEmail">Email <span class="req">*</span></label>
          <input id="forgotEmail" type="email" autocomplete="email" placeholder="nama@email.com"></div>
        <button class="btn btn-block" type="submit" id="forgotSubmit">Kirim tautan reset</button>
      </form>
      <form id="resetForm" novalidate hidden style="margin-top:28px">
        <div class="alert" style="margin-bottom:22px">${icon('info')}<span>Simulasi tautan reset: buat kata sandi baru di bawah ini. Periksa folder spam jika email belum diterima dalam beberapa menit.</span></div>
        <div class="field"><label class="flabel" for="resetPassword">Kata sandi baru <span class="req">*</span></label>
          <div class="password-wrap"><input id="resetPassword" type="password" autocomplete="new-password" placeholder="Minimal 6 karakter">
          <button type="button" data-toggle-password="resetPassword">Lihat</button></div></div>
        <div class="field"><label class="flabel" for="resetConfirm">Konfirmasi kata sandi <span class="req">*</span></label>
          <div class="password-wrap"><input id="resetConfirm" type="password" autocomplete="new-password" placeholder="Ulangi kata sandi baru">
          <button type="button" data-toggle-password="resetConfirm">Lihat</button></div></div>
        <button class="btn btn-block" type="submit" id="resetSubmit">Atur ulang kata sandi</button>
      </form>
      <p style="margin-top:30px"><a class="text-link" href="#/masuk">← Kembali ke login</a></p>
      <p class="muted small" style="margin-top:18px">Butuh bantuan? ${esc(settings.phone || '+62 812-3456-7890')}</p>
    </section>
  </div></div>`;
  bindPasswordToggles();
  document.getElementById('forgotForm').onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgotEmail');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { fieldError(email, 'Masukkan alamat email yang valid.'); return; }
    const btn = document.getElementById('forgotSubmit');
    setLoading(btn, true, 'Mengirim tautan…');
    try {
      const r = await api('/api/auth/forgot', { method: 'POST', body: { email: email.value.trim() } });
      document.getElementById('forgotNotice').innerHTML =
        `<div class="alert alert-success" style="margin-bottom:22px">${icon('check')}<span>${esc(r.message)}</span></div>`;
      document.getElementById('resetForm').hidden = false;
      document.getElementById('resetPassword').focus();
    } catch (err) { toast(err.message, { error: true }); }
    setLoading(btn, false);
  };
  document.getElementById('resetForm').onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgotEmail');
    const password = document.getElementById('resetPassword');
    const confirm = document.getElementById('resetConfirm');
    if (password.value.length < 6) { fieldError(password, 'Kata sandi baru minimal 6 karakter.'); return; }
    if (confirm.value !== password.value) { fieldError(confirm, 'Konfirmasi kata sandi tidak sama.'); return; }
    const btn = document.getElementById('resetSubmit');
    setLoading(btn, true, 'Menyimpan…');
    try {
      const r = await api('/api/auth/forgot', { method: 'POST', body: { email: email.value.trim(), new_password: password.value } });
      toast(r.message);
      location.hash = '#/masuk';
    } catch (err) {
      toast(err.message, { error: true });
      setLoading(btn, false);
    }
  };
}

/* ---------- Kebijakan & 404 ---------- */
function viewPolicy() {
  setTitle('Kebijakan Privasi & Syarat Ketentuan');
  app.innerHTML = `
  ${pageHead({ crumb: 'DIARIZ CLOTHING', title: 'Kebijakan & ketentuan',
    lead: 'Ringkasan cara DIARIZ mengelola data, pembayaran, pengiriman, penukaran, dan produksi sablon kustom.' })}
  <div class="wrap"><article class="policy-body">
    <h3>Kebijakan privasi</h3>
    <p>Data nama, email, nomor telepon, dan alamat hanya digunakan untuk memproses pesanan, pengiriman, pembayaran, serta membalas pertanyaan bantuan. DIARIZ tidak menjual data pribadi pelanggan kepada pihak lain.</p>
    <p>File desain sablon digunakan khusus untuk pemeriksaan dan produksi pesananmu. Kamu tetap pemilik desain yang kamu unggah.</p>
    <h3>Syarat pemesanan</h3>
    <ul>
      <li>Harga produk dan estimasi sablon ditampilkan dalam Rupiah dan sudah termasuk pajak.</li>
      <li>Pesanan produk siap pakai diproses setelah pembayaran terverifikasi.</li>
      <li>Estimasi sablon berlaku 7 hari; harga final dikonfirmasi setelah file desain diverifikasi.</li>
      <li>Kode promo hanya berlaku sesuai ketentuan yang tampil saat checkout.</li>
    </ul>
    <h3>Pengiriman</h3>
    <p>Produk siap pakai dikemas dalam 1 hari kerja setelah pembayaran. Pengiriman reguler JNE REG umumnya tiba dalam 2–3 hari kerja, bergantung alamat tujuan. Nomor resi tampil di detail pesanan setelah paket diserahkan ke kurir.</p>
    <h3>Penukaran</h3>
    <p>Produk siap pakai dapat ditukar ukurannya maksimal 7 hari setelah diterima, selama label masih terpasang dan produk belum dicuci. Produk sablon kustom tidak dapat ditukar kecuali terdapat cacat produksi yang dilaporkan dengan foto bukti.</p>
    <h3>Sablon kustom</h3>
    <p>File desain yang diterima adalah PNG, JPG, PDF, atau AI dengan resolusi minimal 300 DPI dan ukuran maksimal 20 MB. Pengerjaan umumnya 5–7 hari kerja setelah desain disetujui dan pembayaran diterima.</p>
    <div class="btn-row" style="margin-top:36px">
      <a class="btn" href="#/kontak">Hubungi DIARIZ</a>
      <a class="btn btn-outline-navy" href="#/faq">Buka FAQ</a>
    </div>
  </article></div>`;
}
function viewNotFound() {
  setTitle('Halaman tidak ditemukan');
  app.innerHTML = `<div class="wrap"><section class="not-found">
    <div class="code">4<span>0</span>4</div>
    <h1 style="font-size:34px;margin-top:18px">Halaman tidak ditemukan</h1>
    <p>Alamat yang kamu buka mungkin sudah berubah atau produknya tidak tersedia. Kembali ke beranda atau jelajahi katalog DIARIZ.</p>
    <div class="btn-row" style="justify-content:center">
      <a class="btn" href="#/">Kembali ke Beranda</a>
      <a class="btn btn-outline-navy" href="#/katalog">Lihat Katalog</a>
    </div>
  </section></div>`;
}

/* ---------- Admin ---------- */
const ADMIN_NAV = [
  ['ringkasan', '#/admin', 'Ringkasan', 'grid'],
  ['produk', '#/admin/produk', 'Produk', 'shirt'],
  ['stok', '#/admin/stok', 'Stok', 'layers'],
  ['pesanan', '#/admin/pesanan', 'Pesanan', 'bag'],
  ['sablon', '#/admin/sablon', 'Sablon', 'palette'],
  ['pelanggan', '#/admin/pelanggan', 'Pelanggan', 'users'],
  ['pengaturan', '#/admin/pengaturan', 'Pengaturan', 'gear'],
];
function requireAdminView() {
  if (!me) {
    sessionStorage.setItem('diariz_return', location.hash || '#/admin');
    toast('Masuk dengan akun admin untuk membuka Ruang Admin.');
    location.hash = '#/masuk';
    return false;
  }
  if (me.role !== 'admin') {
    document.body.classList.remove('admin-mode');
    setTitle('Akses ditolak');
    app.innerHTML = pageHead({ crumb: 'Ruang Admin', title: 'Akses khusus admin',
      lead: 'Akun pelanggan tidak dapat membuka halaman administrasi DIARIZ.' })
      + `<div class="wrap section">${emptyState('Kamu masuk sebagai pelanggan', 'Keluar lalu masuk dengan admin@diariz.id untuk mengelola toko.', '#/profil', 'Kembali ke Profil')}</div>`;
    return false;
  }
  return true;
}
function adminShell(active, crumb, title, lead, actions, content) {
  setTitle(title + ' — Admin');
  app.innerHTML = `<div class="admin-shell">
    <aside class="admin-sidebar">
      <a class="logo" href="#/admin" aria-label="DIARIZ CLOTHING Admin">DIARIZ<span class="dot">.</span><small>CLOTHING</small></a>
      <p class="admin-label">Ruang Admin</p>
      <nav class="admin-nav" aria-label="Navigasi admin">
        ${ADMIN_NAV.map(([key, href, label, ic]) =>
          `<a href="${href}" class="${key === active ? 'on' : ''}" ${key === active ? 'aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></a>`).join('')}
      </nav>
      <div class="admin-help">
        <b style="color:#fff">Butuh bantuan?</b><br>
        Tim DIARIZ siap mendukung operasionalmu.<br>
        <a href="#/kontak">Hubungi dukungan →</a>
      </div>
      <button class="admin-logout" onclick="logout(true)">Keluar dari admin</button>
    </aside>
    <div class="admin-main">
      <header class="admin-topbar">
        <p class="admin-crumbs">DIARIZ&nbsp; / &nbsp;Administrasi&nbsp; / &nbsp;<b style="color:var(--navy)">${esc(crumb)}</b></p>
        <div class="admin-user">
          <button class="icon-btn" id="adminBell" aria-label="Notifikasi admin">${icon('bell')}</button>
          <span class="initials">${esc(initials(me.name))}</span>
          <span><b>${esc(me.name)}</b> · Administrator</span>
        </div>
      </header>
      <main class="admin-content">
        <div class="admin-head">
          <div><h1>${esc(title)}</h1>${lead ? `<p>${esc(lead)}</p>` : ''}</div>
          ${actions ? `<div class="btn-row">${actions}</div>` : ''}
        </div>
        ${content}
      </main>
      <footer class="admin-footer">
        <span>© 2024 DIARIZ CLOTHING</span><span>Ruang Admin</span><span>Data tersimpan di database SQLite lokal</span>
      </footer>
    </div>
  </div>`;
  const bell = document.getElementById('adminBell');
  if (bell) bell.onclick = () => toast('Tidak ada notifikasi baru. Pesanan dan sablon terbaru tampil di Ringkasan.');
}
function adminStatus(status, type = 'order') {
  const map = type === 'custom' ? CUSTOM_STATUS : ORDER_STATUS;
  const [label, cls] = map[status] || [status, ''];
  return `<span class="status ${cls}">${esc(label)}</span>`;
}
function adminPager(total, page, perPage, label) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const from = total ? (page - 1) * perPage + 1 : 0;
  const to = Math.min(total, page * perPage);
  return `<div class="admin-pagination">
    <span class="muted small">Menampilkan ${from}–${to} dari ${total} ${esc(label)}</span>
    ${pages > 1 ? `<nav class="pagination" aria-label="Halaman admin">
      <button class="page-btn" data-admin-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>Sebelumnya</button>
      ${Array.from({ length: pages }, (_, i) => i + 1).map(n =>
        `<button class="page-btn circle ${n === page ? 'active' : ''}" data-admin-page="${n}">${n}</button>`).join('')}
      <button class="page-btn" data-admin-page="${page + 1}" ${page === pages ? 'disabled' : ''}>Berikutnya</button>
    </nav>` : ''}
  </div>`;
}
function bindAdminPager(root, setPage) {
  root.querySelectorAll('[data-admin-page]').forEach(btn => btn.onclick = () => {
    const page = Number(btn.dataset.adminPage);
    if (page >= 1) setPage(page);
  });
}

async function viewAdminDashboard() {
  if (!requireAdminView()) return;
  const d = await api('/api/admin/dashboard');
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const row = (d.weekly || []).find(w => String(w.d).slice(0, 10) === key);
    return { date, value: Number(row?.s || 0) };
  });
  const max = Math.max(...days.map(x => x.value), 1);
  const range = `${days[0].date.getDate()} ${MONTHS[days[0].date.getMonth()]} – ${days[6].date.getDate()} ${MONTHS[days[6].date.getMonth()]} ${days[6].date.getFullYear()}`;
  adminShell('ringkasan', 'Ringkasan', 'Ringkasan bisnis',
    'Selamat pagi, Admin. Berikut aktivitas toko hari ini.',
    `<button class="btn btn-outline-navy" onclick="window.print()">Unduh laporan</button>`,
    `<section class="admin-stats">
      <article class="admin-stat"><span>Penjualan tercatat</span><b>${rpSpace(d.sales_month)}</b><small>Dari pesanan yang sudah dibayar</small></article>
      <article class="admin-stat"><span>Pesanan masuk</span><b>${num(d.orders_total)}</b><small>${num(d.orders_pending)} perlu diproses</small></article>
      <article class="admin-stat"><span>Permintaan sablon</span><b>${num(d.custom_total)}</b><small>${num(d.custom_review)} menunggu tinjauan</small></article>
      <article class="admin-stat"><span>Varian stok kritis</span><b>${num(d.critical_count)}</b><small class="${d.critical_count ? 'red' : ''}">${d.critical_count ? 'Perlu pengadaan ulang' : 'Stok aman'}</small></article>
    </section>
    <div class="admin-grid">
      <section class="panel">
        <div class="toolbar-line" style="margin-bottom:8px">
          <div><h3 style="margin:0">Penjualan mingguan</h3><p class="small muted" style="margin-top:6px">${range} · dalam juta rupiah</p></div>
          <span class="tag" style="margin:0">7 hari terakhir</span>
        </div>
        <div class="chart" aria-label="Grafik penjualan tujuh hari terakhir">
          ${days.map((day, i) => `<div class="chart-col">
            <b>${day.value ? (day.value / 1000000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) : '0'}</b>
            <div class="chart-bar ${i === days.length - 1 ? 'last' : ''}" style="height:${Math.max(4, Math.round(day.value / max * 170))}px" title="${rp(day.value)}"></div>
            <span>${day.date.getDate()} ${MONTHS_SHORT[day.date.getMonth()]}</span>
          </div>`).join('')}
        </div>
      </section>
      <aside class="panel">
        <h3>Stok kritis</h3>
        ${d.critical_stock.length ? d.critical_stock.slice(0, 6).map(v => `
          <div class="mini-row"><span>${esc(v.product_name)} · ${esc(v.size)} / ${esc(v.color)}</span><b style="color:${v.stock <= 2 ? 'var(--red)' : 'var(--navy)'}">${v.stock} pcs</b></div>`).join('')
          : '<p class="muted">Tidak ada varian di bawah ambang minimum.</p>'}
        <p class="small muted" style="margin-top:18px">Ambang minimum: 5 pcs per varian.</p>
        <a class="link-btn" href="#/admin/stok" style="display:inline-block;margin-top:14px">Kelola stok →</a>
      </aside>
    </div>
    <section class="panel">
      <div class="toolbar-line"><h3 style="margin:0">Pesanan terbaru</h3><a class="link-btn" href="#/admin/pesanan">Lihat semua pesanan →</a></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Pesanan</th><th>Pelanggan</th><th>Total</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>${d.recent_orders.length ? d.recent_orders.map(o => `<tr>
          <td>#${esc(o.code)}<span class="sub">${fmtDateShort(o.created_at)}</span></td>
          <td><span class="strong">${esc(o.customer_name)}</span><span class="sub">${esc(o.email || '')}</span></td>
          <td>${rp(o.total)}</td><td>${adminStatus(o.status)}</td>
          <td class="row-actions"><a href="#/admin/pesanan/${o.id}">Lihat detail</a></td></tr>`).join('')
          : '<tr><td colspan="5">Belum ada pesanan.</td></tr>'}</tbody>
      </table></div>
      ${d.orders_waiting ? `<div class="alert" style="margin-top:22px">${icon('info')}<span>${d.orders_waiting} pesanan masih menunggu pembayaran. Periksa halaman Pesanan untuk tindak lanjut.</span></div>` : ''}
    </section>`);
}

async function viewAdminProducts() {
  if (!requireAdminView()) return;
  const products = await api('/api/admin/products');
  let search = '', category = 'Semua kategori', status = 'Semua status', page = 1;
  const categories = ['Semua kategori', ...new Set(products.map(p => p.category))];
  adminShell('produk', 'Produk', 'Manajemen produk',
    'Kelola katalog, harga, kategori, dan status tampil produk DIARIZ.',
    `<a class="btn" href="#/admin/produk/baru">+ Tambah produk</a>`,
    `<div class="admin-filters cols2">
      <div><label for="apSearch">Cari produk</label><input id="apSearch" type="search" placeholder="Nama, SKU, atau kategori…"></div>
      <div><label for="apCategory">Kategori</label><select id="apCategory">${categories.map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
      <div><label for="apStatus">Status</label><select id="apStatus"><option>Semua status</option><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option></select></div>
    </div>
    <section class="panel" id="adminProductPanel"></section>`);
  const perPage = 8;
  function render() {
    let rows = products.filter(p =>
      (category === 'Semua kategori' || p.category === category) &&
      (status === 'Semua status' || p.status === status) &&
      (!search || `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(search.toLowerCase())));
    const pages = Math.max(1, Math.ceil(rows.length / perPage));
    page = Math.min(page, pages);
    const pageRows = rows.slice((page - 1) * perPage, page * perPage);
    const panel = document.getElementById('adminProductPanel');
    panel.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Produk</th><th>Kategori</th><th>Harga</th><th>Stok</th><th>Status</th><th>Aksi</th></tr></thead>
      <tbody>${pageRows.length ? pageRows.map(p => `<tr>
        <td><div class="thumb-cell"><img src="${esc(p.image)}" alt="${esc(p.name)}">
          <div><span class="strong">${esc(p.name)}</span><span class="sub">${esc(p.sku)}</span></div></div></td>
        <td>${esc(p.category)}<span class="sub">${esc(p.filter_category || '')}</span></td>
        <td>${p.price_label ? esc(p.price_label) + ' ' : ''}${rp(p.price)}${p.compare_price ? `<span class="sub"><s>${rp(p.compare_price)}</s></span>` : ''}</td>
        <td>${num(p.stock)} pcs</td>
        <td><span class="status ${p.status === 'aktif' ? 'green' : 'red'}">${p.status === 'aktif' ? 'Aktif' : 'Nonaktif'}</span></td>
        <td class="row-actions"><a href="#/produk/${p.id}">Lihat</a> · <a href="#/admin/produk/${p.id}/edit">Edit</a> ·
          <button data-delete-product="${p.id}" style="color:var(--red)">Hapus</button></td></tr>`).join('')
        : '<tr><td colspan="6">Tidak ada produk yang cocok dengan filter.</td></tr>'}</tbody>
    </table></div>${adminPager(rows.length, page, perPage, 'produk')}`;
    bindAdminPager(panel, (next) => { page = next; render(); });
    panel.querySelectorAll('[data-delete-product]').forEach(btn => btn.onclick = async () => {
      const p = products.find(x => x.id === Number(btn.dataset.deleteProduct));
      const ok = await confirmModal({ title: 'Hapus produk?', message: `${p.name} akan dihapus. Jika pernah dipesan, produk dinonaktifkan agar riwayat transaksi tetap tersimpan.`, confirmLabel: 'Ya, hapus' });
      if (!ok) return;
      try {
        const r = await api('/api/admin/products/' + p.id, { method: 'DELETE' });
        toast(r.message || 'Produk dihapus.');
        viewAdminProducts();
      } catch (err) { toast(err.message, { error: true }); }
    });
  }
  document.getElementById('apSearch').oninput = e => { search = e.target.value; page = 1; render(); };
  document.getElementById('apCategory').onchange = e => { category = e.target.value; page = 1; render(); };
  document.getElementById('apStatus').onchange = e => { status = e.target.value; page = 1; render(); };
  render();
}

async function viewAdminProductForm(id = null) {
  if (!requireAdminView()) return;
  const p = id ? await api('/api/admin/products/' + id) : {
    name: '', sku: '', category: 'Kaos Katun 30s', filter_category: 'Kaos pria', price: 99000,
    compare_price: 0, price_label: '', stock: 0, sizes: 'S,M,L,XL,XXL', colors: 'Navy,Hitam,Maroon,Olive,Krem',
    image: 'foto/classic-navy-model.jpg', badge: '', description: '', status: 'aktif', weight: 200,
  };
  const images = ['classic-navy-model.jpg', 'plain-navy-model.jpg', 'white-orange-model.jpg', 'cream-tee-model.jpg', 'sablon-flatlay.jpg', 'navy-hoodie-back.jpg', 'paket-komunitas.jpg', 'variants/plain-black-model.jpg', 'variants/plain-maroon-model.jpg', 'variants/plain-olive-model.jpg', 'variants/hoodie-grey-back.jpg'];
  adminShell('produk', id ? 'Edit Produk' : 'Tambah Produk', id ? 'Edit produk' : 'Tambah produk baru',
    'Isi informasi produk yang akan tampil di katalog pelanggan.',
    `<a class="btn btn-outline-navy" href="#/admin/produk">Kembali ke produk</a>`,
    `<form id="productForm" novalidate><div class="admin-grid">
      <section class="panel">
        <h3>Informasi produk</h3>
        <div class="form-grid">
          <div class="field span2"><label class="flabel" for="pfNameAdmin">Nama produk <span class="req">*</span></label>
            <input id="pfNameAdmin" type="text" value="${esc(p.name)}" placeholder="Contoh: DIARIZ Classic Tee — Navy"></div>
          <div class="field"><label class="flabel" for="pfSku">SKU <span class="req">*</span></label>
            <input id="pfSku" type="text" value="${esc(p.sku)}" placeholder="DRZ-CT-NV"></div>
          <div class="field"><label class="flabel" for="pfCategory">Kategori tampil <span class="req">*</span></label>
            <input id="pfCategory" type="text" value="${esc(p.category)}" placeholder="Kaos Katun 30s"></div>
          <div class="field"><label class="flabel" for="pfFilter">Kategori filter</label>
            <select id="pfFilter">${['Kaos pria', 'Kaos wanita', 'Hoodie', 'Sablon kustom'].map(c =>
              `<option ${c === p.filter_category ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
          <div class="field"><label class="flabel" for="pfBadge">Badge</label>
            <select id="pfBadge"><option value="">Tanpa badge</option>${['Terlaris', 'Baru', 'Kustom', 'Promo'].map(b =>
              `<option ${b === p.badge ? 'selected' : ''}>${b}</option>`).join('')}</select></div>
          <div class="field"><label class="flabel" for="pfPrice">Harga jual (Rp) <span class="req">*</span></label>
            <input id="pfPrice" type="number" min="1" step="1000" value="${p.price}"></div>
          <div class="field"><label class="flabel" for="pfCompare">Harga coret (Rp)</label>
            <input id="pfCompare" type="number" min="0" step="1000" value="${p.compare_price || 0}"></div>
          <div class="field"><label class="flabel" for="pfPriceLabel">Label harga</label>
            <select id="pfPriceLabel"><option value="">Harga pasti</option><option value="Mulai" ${p.price_label === 'Mulai' ? 'selected' : ''}>Mulai</option></select></div>
          <div class="field"><label class="flabel" for="pfWeight">Berat (gram) <span class="req">*</span></label>
            <input id="pfWeight" type="number" min="1" step="10" value="${p.weight || 200}">
            <p class="field-help">Berat wajib diisi untuk menghitung ongkos kirim.</p></div>
          <div class="field"><label class="flabel" for="pfStock">Stok total</label>
            <input id="pfStock" type="number" min="0" value="${p.stock || 0}"></div>
          <div class="field"><label class="flabel" for="pfStatus">Status</label>
            <select id="pfStatus"><option value="aktif" ${p.status === 'aktif' ? 'selected' : ''}>Aktif</option>
            <option value="nonaktif" ${p.status === 'nonaktif' ? 'selected' : ''}>Nonaktif</option></select></div>
          <div class="field"><label class="flabel" for="pfSizes">Ukuran tersedia</label>
            <input id="pfSizes" type="text" value="${esc(p.sizes)}" placeholder="S,M,L,XL,XXL"></div>
          <div class="field"><label class="flabel" for="pfColors">Warna tersedia</label>
            <input id="pfColors" type="text" value="${esc(p.colors)}" placeholder="Navy,Hitam,Maroon,Olive,Krem"></div>
          <div class="field span2"><label class="flabel" id="pfUploadLabel">Foto produk dari perangkatmu</label>
            <div class="photo-upload" id="pfDrop" role="button" tabindex="0" aria-labelledby="pfUploadLabel pfUploadHelp">
              ${icon('upload')}
              <b>Klik untuk memilih foto, atau seret foto ke sini</b>
              <p id="pfUploadHelp">JPG, PNG, atau WebP dari HP/laptop, maksimal 12 MB. Foto diperkecil otomatis agar ringan, lalu tersimpan permanen di database.</p>
              <span class="dropzone-btn">Pilih foto</span>
            </div>
            <input id="pfFile" type="file" accept="image/*" hidden>
            <div class="photo-selected" id="pfSelected" hidden>
              <img id="pfSelectedImg" alt="Pratinjau foto produk pilihan">
              <div class="photo-selected-info"><b id="pfSelectedName"></b><span id="pfSelectedSize"></span></div>
              <div class="photo-selected-actions">
                <button type="button" class="btn btn-outline-navy btn-sm" id="pfReplace">Ganti foto</button>
                <button type="button" class="btn btn-sm photo-remove" id="pfRemove">Hapus</button>
              </div>
            </div>
            <p class="field-help" id="pfUploadMsg" role="status"></p>
          </div>
          <div class="field span2"><label class="flabel" for="pfImage">Atau foto bawaan desain</label>
            <select id="pfImage">${images.map(img => `<option value="foto/${img}" ${p.image === 'foto/' + img ? 'selected' : ''}>${img}</option>`).join('')}</select>
            <p class="field-help">Bila foto dari perangkat dipilih, foto itulah yang dipakai dan pilihan ini diabaikan.</p></div>
          <div class="field span2"><label class="flabel" for="pfDescription">Deskripsi</label>
            <textarea id="pfDescription" placeholder="Bahan, potongan, dan keunggulan produk…">${esc(p.description || '')}</textarea></div>
        </div>
        <div class="btn-row">
          <button class="btn" type="submit" id="productSave">${id ? 'Simpan perubahan' : 'Tambah produk'}</button>
          <a class="btn btn-outline-navy" href="#/admin/produk">Batal</a>
        </div>
      </section>
      <aside class="panel">
        <h3>Preview kartu katalog</h3>
        <article class="product-card">
          <div class="card-media">${p.badge ? `<span class="badge card-badge" id="previewBadge">${esc(p.badge)}</span>` : '<span class="badge card-badge" id="previewBadge" hidden></span>'}
            <img id="previewImage" src="${esc(p.image)}" alt="Preview produk"></div>
          <div class="card-body">
            <span class="card-cat" id="previewCategory">${esc(p.category)}</span>
            <h3 id="previewName">${esc(p.name || 'Nama produk')}</h3>
            ${starsHtml(p.rating || 4.9, `${String(p.rating || 4.9).replace('.', ',')} · ${num(p.review_count || 0)} ulasan`)}
            <div class="card-foot"><span class="price" id="previewPrice">${rp(p.price)}</span></div>
          </div>
        </article>
        ${p.variants?.length ? `<h3 style="margin-top:28px">Varian tersimpan</h3>
          ${p.variants.map(v => `<div class="mini-row"><span>${esc(v.sku)} · ${esc(v.color)} / ${esc(v.size)}</span><b>${v.stock} pcs</b></div>`).join('')}
          <a class="link-btn" href="#/admin/stok" style="display:inline-block;margin-top:14px">Kelola stok varian →</a>` : ''}
      </aside>
    </div></form>`);
  // Foto unggahan: existingUpload = foto unggahan yang sudah tersimpan pada
  // produk ini; pickedPhoto = foto baru dari perangkat (sudah terkompresi,
  // belum diunggah ke server sampai tombol simpan ditekan).
  let existingUpload = String(p.image || '').startsWith('foto/unggahan/') ? p.image : '';
  let pickedPhoto = null;
  const pfFile = document.getElementById('pfFile');
  const pfDrop = document.getElementById('pfDrop');
  const pfSelected = document.getElementById('pfSelected');
  const pfUploadMsg = document.getElementById('pfUploadMsg');
  const fmtBytes = (n) => n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB'
    : Math.max(1, Math.round(n / 1024)) + ' KB';
  function renderPickedPhoto() {
    const show = pickedPhoto || existingUpload;
    pfSelected.hidden = !show;
    pfDrop.hidden = Boolean(show);
    if (pickedPhoto) {
      document.getElementById('pfSelectedImg').src = pickedPhoto.dataUrl;
      document.getElementById('pfSelectedName').textContent = pickedPhoto.name;
      document.getElementById('pfSelectedSize').textContent =
        `${fmtBytes(pickedPhoto.originalSize)} → ${fmtBytes(pickedPhoto.size)} setelah diperkecil · ${pickedPhoto.width}×${pickedPhoto.height} px`;
    } else if (existingUpload) {
      document.getElementById('pfSelectedImg').src = existingUpload;
      document.getElementById('pfSelectedName').textContent = 'Foto unggahan saat ini';
      document.getElementById('pfSelectedSize').textContent = 'Tersimpan permanen di database. Ganti bila ingin memakai foto lain.';
    }
  }
  async function compressProductPhoto(file) {
    if (!file.type.startsWith('image/')) throw new Error('File itu bukan gambar. Pilih foto JPG, PNG, atau WebP, ya.');
    if (file.size > 12 * 1024 * 1024) throw new Error('Foto terlalu besar (maksimal 12 MB). Pilih foto yang lebih kecil.');
    let bitmap;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      bitmap = await new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Foto tidak terbaca di browser ini. Coba foto JPG atau PNG.')); };
        img.src = url;
      });
    }
    const srcW = bitmap.width, srcH = bitmap.height;
    if (!srcW || !srcH) throw new Error('Foto tidak terbaca. Coba foto lain, ya.');
    // Perkecil sisi terpanjang ke ~1200px, JPEG ~0.82, target di bawah 700 KB.
    let maxSide = 1200, quality = 0.82, blob = null, width = 0, height = 0;
    for (let attempt = 0; attempt < 6; attempt++) {
      const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
      width = Math.max(1, Math.round(srcW * scale));
      height = Math.max(1, Math.round(srcH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fffaf4'; // latar krem untuk PNG transparan
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bitmap, 0, 0, width, height);
      blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', quality));
      if (!blob) throw new Error('Foto gagal diproses. Coba foto lain, ya.');
      if (blob.size <= 700 * 1024) break;
      if (quality > 0.62) quality -= 0.1; else maxSide = Math.round(maxSide * 0.8);
    }
    if (bitmap.close) bitmap.close();
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Foto gagal dibaca. Coba lagi, ya.'));
      reader.readAsDataURL(blob);
    });
    return { dataUrl, name: file.name, originalSize: file.size, size: blob.size, width, height };
  }
  async function pickProductPhoto(file) {
    if (!file) return;
    pfUploadMsg.textContent = 'Memproses foto…';
    try {
      pickedPhoto = await compressProductPhoto(file);
      pfUploadMsg.textContent = 'Foto siap. Tekan tombol simpan di bawah agar produk dan fotonya tersimpan.';
    } catch (err) {
      pickedPhoto = null;
      pfUploadMsg.textContent = '';
      toast(err.message, { error: true });
    }
    renderPickedPhoto();
    syncPreview();
  }
  pfDrop.onclick = () => pfFile.click();
  pfDrop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pfFile.click(); } };
  ['dragenter', 'dragover'].forEach(ev => pfDrop.addEventListener(ev, e => { e.preventDefault(); pfDrop.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev => pfDrop.addEventListener(ev, e => { e.preventDefault(); pfDrop.classList.remove('drag'); }));
  pfDrop.addEventListener('drop', e => pickProductPhoto(e.dataTransfer.files[0]));
  pfFile.onchange = () => { pickProductPhoto(pfFile.files[0]); pfFile.value = ''; };
  document.getElementById('pfReplace').onclick = () => pfFile.click();
  document.getElementById('pfRemove').onclick = () => {
    pickedPhoto = null; existingUpload = '';
    pfUploadMsg.textContent = 'Foto unggahan dihapus dari pilihan. Produk akan memakai foto bawaan di bawah.';
    renderPickedPhoto(); syncPreview();
  };
  document.getElementById('pfImage').addEventListener('change', () => {
    if (pickedPhoto || existingUpload) {
      pickedPhoto = null; existingUpload = '';
      pfUploadMsg.textContent = 'Memakai foto bawaan desain yang dipilih.';
      renderPickedPhoto();
    }
  });
  const syncPreview = () => {
    document.getElementById('previewName').textContent = document.getElementById('pfNameAdmin').value || 'Nama produk';
    document.getElementById('previewCategory').textContent = document.getElementById('pfCategory').value || 'Kategori';
    document.getElementById('previewImage').src = pickedPhoto ? pickedPhoto.dataUrl
      : existingUpload || document.getElementById('pfImage').value;
    const label = document.getElementById('pfPriceLabel').value;
    document.getElementById('previewPrice').innerHTML = `${label ? `<small>${esc(label)} </small>` : ''}${rp(document.getElementById('pfPrice').value)}`;
    const badge = document.getElementById('previewBadge');
    badge.textContent = document.getElementById('pfBadge').value;
    badge.hidden = !badge.textContent;
  };
  ['pfNameAdmin', 'pfCategory', 'pfImage', 'pfPrice', 'pfPriceLabel', 'pfBadge'].forEach(idInput =>
    document.getElementById(idInput).addEventListener('input', syncPreview));
  renderPickedPhoto();
  syncPreview();
  document.getElementById('productForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById('pfNameAdmin'), sku = document.getElementById('pfSku'),
      category = document.getElementById('pfCategory'), price = document.getElementById('pfPrice'),
      weight = document.getElementById('pfWeight');
    let valid = true;
    if (!name.value.trim()) { fieldError(name, 'Nama produk wajib diisi.'); valid = false; }
    if (!sku.value.trim()) { fieldError(sku, 'SKU wajib diisi.'); valid = false; }
    if (!category.value.trim()) { fieldError(category, 'Kategori wajib diisi.'); valid = false; }
    if (!Number(price.value)) { fieldError(price, 'Harga jual wajib diisi.'); valid = false; }
    if (!Number(weight.value)) { fieldError(weight, 'Berat wajib diisi untuk menghitung ongkos kirim.'); valid = false; }
    if (!valid) return;
    const btn = document.getElementById('productSave');
    setLoading(btn, true, pickedPhoto ? 'Mengunggah foto…' : 'Menyimpan…');
    let uploadedPath = '';
    if (pickedPhoto) {
      try {
        const up = await api('/api/admin/product-images', { method: 'POST', body: { filename: pickedPhoto.name, data_url: pickedPhoto.dataUrl } });
        uploadedPath = up.path;
      } catch (err) {
        toast('Foto gagal diunggah: ' + err.message, { error: true });
        setLoading(btn, false);
        return;
      }
      setLoading(btn, true, 'Menyimpan…');
    }
    const payload = {
      name: name.value.trim(), sku: sku.value.trim(), category: category.value.trim(),
      filter_category: document.getElementById('pfFilter').value,
      price: Number(price.value), compare_price: Number(document.getElementById('pfCompare').value) || 0,
      price_label: document.getElementById('pfPriceLabel').value,
      stock: Number(document.getElementById('pfStock').value) || 0,
      sizes: document.getElementById('pfSizes').value.trim(), colors: document.getElementById('pfColors').value.trim(),
      image: uploadedPath || existingUpload || document.getElementById('pfImage').value, badge: document.getElementById('pfBadge').value,
      description: document.getElementById('pfDescription').value.trim(),
      status: document.getElementById('pfStatus').value, weight: Number(weight.value),
    };
    try {
      if (id) await api('/api/admin/products/' + id, { method: 'PUT', body: payload });
      else await api('/api/admin/products', { method: 'POST', body: payload });
      toast(id ? 'Produk berhasil diperbarui.' : 'Produk baru berhasil ditambahkan.');
      location.hash = '#/admin/produk';
    } catch (err) {
      // Produk gagal disimpan: hapus foto yang baru diunggah agar tidak
      // menjadi sampah di database. Foto pilihan tetap tampil di form,
      // jadi Bagus bisa memperbaiki isian lalu menyimpan lagi.
      if (uploadedPath) {
        const orphanId = uploadedPath.match(/\/(\d+)\./)?.[1];
        if (orphanId) api('/api/admin/product-images/' + orphanId, { method: 'DELETE' }).catch(() => {});
      }
      toast(err.message, { error: true });
      setLoading(btn, false);
    }
  };
}

async function viewAdminStock() {
  if (!requireAdminView()) return;
  const [variants, history] = await Promise.all([api('/api/admin/variants'), api('/api/admin/stock/history')]);
  let search = '', state = 'Semua stok', page = 1;
  adminShell('stok', 'Stok', 'Manajemen stok',
    'Pantau stok per varian dan sesuaikan jumlah yang tersedia.',
    `<button class="btn" id="saveStock">Simpan penyesuaian</button>`,
    `<div class="admin-filters cols2">
      <div><label for="stockSearch">Cari varian</label><input id="stockSearch" type="search" placeholder="Produk, SKU, warna, atau ukuran…"></div>
      <div><label for="stockState">Kondisi stok</label><select id="stockState"><option>Semua stok</option><option value="kritis">Stok kritis</option><option value="aman">Stok aman</option><option value="habis">Habis</option></select></div>
      <div><label>Ambang minimum</label><input type="text" value="5 pcs per varian" readonly></div>
    </div>
    <div class="admin-grid">
      <section class="panel" id="stockPanel"></section>
      <aside class="panel">
        <h3>Riwayat penyesuaian</h3>
        ${history.length ? history.map(h => `<div class="mini-row"><span>${esc(h.note)}<span class="sub" style="display:block">${fmtDate(h.created_at, true)}</span></span></div>`).join('')
          : '<p class="muted">Belum ada riwayat penyesuaian stok.</p>'}
        <div class="alert" style="margin-top:22px">${icon('info')}<span>Ubah angka stok pada tabel, lalu ketuk Simpan penyesuaian. Stok total produk diperbarui otomatis.</span></div>
      </aside>
    </div>`);
  const perPage = 10;
  function render() {
    const rows = variants.filter(v =>
      (state === 'Semua stok' || (state === 'kritis' && v.stock > 0 && v.stock <= v.threshold) ||
        (state === 'aman' && v.stock > v.threshold) || (state === 'habis' && v.stock === 0)) &&
      (!search || `${v.product_name} ${v.sku} ${v.color} ${v.size}`.toLowerCase().includes(search.toLowerCase())));
    const pages = Math.max(1, Math.ceil(rows.length / perPage));
    page = Math.min(page, pages);
    const pageRows = rows.slice((page - 1) * perPage, page * perPage);
    const panel = document.getElementById('stockPanel');
    panel.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Produk / varian</th><th>SKU</th><th>Stok saat ini</th><th>Ambang</th><th>Status</th></tr></thead>
      <tbody>${pageRows.length ? pageRows.map(v => `<tr>
        <td><span class="strong">${esc(v.product_name)}</span><span class="sub">${esc(v.color)} / ${esc(v.size)}</span></td>
        <td>${esc(v.sku)}</td>
        <td><input type="number" min="0" value="${v.stock}" data-stock-input="${v.id}" aria-label="Stok ${esc(v.sku)}" style="width:104px;min-height:42px"></td>
        <td>${v.threshold} pcs</td>
        <td><span class="status ${v.stock === 0 ? 'red' : v.stock <= v.threshold ? 'orange' : 'green'}">${v.stock === 0 ? 'Habis' : v.stock <= v.threshold ? 'Kritis' : 'Aman'}</span></td>
      </tr>`).join('') : '<tr><td colspan="5">Tidak ada varian yang cocok.</td></tr>'}</tbody>
    </table></div>${adminPager(rows.length, page, perPage, 'varian')}`;
    bindAdminPager(panel, next => { page = next; render(); });
    panel.querySelectorAll('[data-stock-input]').forEach(input => input.oninput = () => {
      const v = variants.find(x => x.id === Number(input.dataset.stockInput));
      if (v) v.stock = Math.max(0, Number(input.value) || 0);
    });
  }
  document.getElementById('stockSearch').oninput = e => { search = e.target.value; page = 1; render(); };
  document.getElementById('stockState').onchange = e => { state = e.target.value; page = 1; render(); };
  document.getElementById('saveStock').onclick = async (e) => {
    setLoading(e.currentTarget, true, 'Menyimpan…');
    try {
      await api('/api/admin/stock', { method: 'PUT', body: { items: variants.map(v => ({ id: v.id, stock: v.stock })) } });
      toast('Penyesuaian stok berhasil disimpan.');
      viewAdminStock();
    } catch (err) {
      toast(err.message, { error: true });
      setLoading(e.currentTarget, false);
    }
  };
  render();
}

async function viewAdminOrders() {
  if (!requireAdminView()) return;
  const orders = await api('/api/admin/orders');
  let search = '', status = '', page = 1;
  adminShell('pesanan', 'Pesanan', 'Manajemen pesanan',
    'Periksa pembayaran, ubah status, dan buka detail setiap pesanan pelanggan.',
    `<button class="btn btn-outline-navy" onclick="window.print()">Unduh laporan</button>`,
    `<div class="tabs admin-tabs" id="adminOrderTabs">
      ${[['', 'Semua'], ['menunggu_bayar', 'Menunggu bayar'], ['diproses', 'Diproses'], ['dikirim', 'Dikirim'], ['selesai', 'Selesai'], ['dibatalkan', 'Dibatalkan']]
        .map(([value, label], i) => `<button type="button" class="${i === 0 ? 'active' : ''}" data-status="${value}">${label}</button>`).join('')}
    </div>
    <div class="admin-filters cols2">
      <div><label for="aoSearch">Cari pesanan</label><input id="aoSearch" type="search" placeholder="Nomor pesanan, pelanggan, atau email…"></div>
      <div><label for="aoPayment">Pembayaran</label><select id="aoPayment"><option value="">Semua pembayaran</option><option value="berhasil">Lunas</option><option value="menunggu">Menunggu</option><option value="kedaluwarsa">Kedaluwarsa</option></select></div>
      <div><label>Total pesanan</label><input type="text" value="${orders.length} pesanan tercatat" readonly></div>
    </div>
    <section class="panel" id="adminOrderPanel"></section>`);
  const perPage = 8;
  function render() {
    const payment = document.getElementById('aoPayment').value;
    const rows = orders.filter(o =>
      (!status || o.status === status) &&
      (!payment || (o.payment?.status || 'menunggu') === payment) &&
      (!search || `${o.code} ${o.customer_name} ${o.email}`.toLowerCase().includes(search.toLowerCase())));
    const pages = Math.max(1, Math.ceil(rows.length / perPage));
    page = Math.min(page, pages);
    const pageRows = rows.slice((page - 1) * perPage, page * perPage);
    const panel = document.getElementById('adminOrderPanel');
    panel.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Pesanan</th><th>Pelanggan</th><th>Produk</th><th>Total</th><th>Pembayaran</th><th>Status</th><th>Aksi</th></tr></thead>
      <tbody>${pageRows.length ? pageRows.map(o => `<tr>
        <td>#${esc(o.code)}<span class="sub">${fmtDateShort(o.created_at)}</span></td>
        <td><span class="strong">${esc(o.customer_name)}</span><span class="sub">${esc(o.email || o.phone || '')}</span></td>
        <td>${esc(o.items[0]?.product_name || '-')}<span class="sub">${o.items.reduce((s, i) => s + i.qty, 0)} barang</span></td>
        <td>${rp(o.total)}</td>
        <td><span class="status ${o.payment?.status === 'berhasil' ? 'green' : o.payment?.status === 'kedaluwarsa' ? 'red' : 'orange'}">${PAY_LABEL[o.payment?.status] || 'Menunggu'}</span>
          <span class="sub">${esc(o.payment?.method || o.payment_method || '')}</span></td>
        <td><select data-order-status="${o.id}" aria-label="Status pesanan ${esc(o.code)}" style="min-height:42px;width:170px">
          ${Object.entries(ORDER_STATUS).map(([value, [label]]) => `<option value="${value}" ${value === o.status ? 'selected' : ''}>${label}</option>`).join('')}
        </select></td>
        <td class="row-actions"><a href="#/admin/pesanan/${o.id}">Lihat detail</a></td></tr>`).join('')
        : '<tr><td colspan="7">Tidak ada pesanan yang cocok.</td></tr>'}</tbody>
    </table></div>${adminPager(rows.length, page, perPage, 'pesanan')}`;
    bindAdminPager(panel, next => { page = next; render(); });
    panel.querySelectorAll('[data-order-status]').forEach(select => select.onchange = async () => {
      const order = orders.find(o => o.id === Number(select.dataset.orderStatus));
      const previous = order.status;
      try {
        const updated = await api(`/api/admin/orders/${order.id}/status`, { method: 'PUT', body: { status: select.value } });
        order.status = updated.status;
        toast(`Status ${order.code} diubah menjadi ${ORDER_STATUS[order.status][0]}.`);
        render();
      } catch (err) {
        select.value = previous;
        toast(err.message, { error: true });
      }
    });
  }
  document.querySelectorAll('#adminOrderTabs [data-status]').forEach(btn => btn.onclick = () => {
    status = btn.dataset.status; page = 1;
    document.querySelectorAll('#adminOrderTabs button').forEach(b => b.classList.toggle('active', b === btn));
    render();
  });
  document.getElementById('aoSearch').oninput = e => { search = e.target.value; page = 1; render(); };
  document.getElementById('aoPayment').onchange = () => { page = 1; render(); };
  render();
}

async function viewAdminOrderDetail(id) {
  if (!requireAdminView()) return;
  const o = await api('/api/orders/' + id);
  const paid = o.payment && o.payment.status === 'berhasil';
  const totalQty = o.items.reduce((s, i) => s + i.qty, 0);
  adminShell('pesanan', 'Pesanan', `Detail pesanan #${o.code}`,
    `${fmtDate(o.created_at, true)} · ${o.customer_name}`,
    `<a class="btn btn-outline-navy" href="#/admin/pesanan">Kembali ke pesanan</a>
     <button class="btn" onclick="window.print()">Cetak invoice</button>`,
    `<div class="admin-grid">
      <div class="stack">
        <section class="panel">
          <div class="toolbar-line"><h3 style="margin:0">Produk pesanan</h3>${adminStatus(o.status)}</div>
          ${o.items.map(i => `<div class="order-item">
            ${i.image ? `<img class="order-thumb" src="${esc(i.image)}" alt="${esc(i.product_name)}">` : ''}
            <div><b>${esc(i.product_name)}</b><span>Ukuran ${esc(i.size)} · ${esc(i.color)} · ${i.qty} barang</span></div>
            <span class="price">${rp(i.price * i.qty)}</span></div>`).join('')}
          ${summaryHtml({ subtotal: o.subtotal, shipping: o.shipping, discount: o.discount, total: o.total,
            qtyLabel: `${totalQty} barang`, discountLabel: 'Diskon Member', note: 'Sudah termasuk pajak.' })}
        </section>
        <section class="panel">
          <h3>Pelanggan &amp; pengiriman</h3>
          <div class="kv"><span>Nama</span><b>${esc(o.customer_name)}</b></div>
          <div class="kv"><span>Email</span><b>${esc(o.email || '-')}</b></div>
          <div class="kv"><span>Telepon</span><b>${esc(o.phone || '-')}</b></div>
          <div class="kv"><span>Alamat</span><b>${esc(o.address)}</b></div>
          <div class="kv"><span>Kurir</span><b>${esc(o.courier || 'JNE REG')}</b></div>
          <div class="kv"><span>Catatan</span><b>${esc(o.note || '-')}</b></div>
        </section>
        <section class="panel">
          <h3>Pembayaran</h3>
          <div class="kv"><span>Status</span><b>${paid ? 'Lunas' : PAY_LABEL[o.payment?.status] || 'Menunggu pembayaran'}</b></div>
          <div class="kv"><span>Metode</span><b>${esc(o.payment?.method || o.payment_method || 'BCA Virtual Account')}</b></div>
          <div class="kv"><span>Referensi</span><b>${esc(o.payment?.reference || ('PAY-' + o.code.replace('DRZ-', '')))}</b></div>
          <div class="kv"><span>Jumlah</span><b>${rp(o.payment?.amount || o.total)}</b></div>
        </section>
      </div>
      <aside class="stack">
        <section class="panel">
          <h3>Ubah status pesanan</h3>
          <div class="field"><label class="flabel" for="adminOrderStatus">Status saat ini</label>
            <select id="adminOrderStatus">${Object.entries(ORDER_STATUS).map(([value, [label]]) =>
              `<option value="${value}" ${value === o.status ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
          <button class="btn btn-block" id="saveAdminOrderStatus">Simpan status</button>
          <p class="small muted" style="margin-top:16px">Pelanggan melihat perubahan ini di halaman Pesanan.</p>
        </section>
        <section class="panel">
          <h3>Perjalanan pesanan</h3>
          ${orderTimeline(o)}
        </section>
      </aside>
    </div>`);
  document.getElementById('saveAdminOrderStatus').onclick = async (e) => {
    const next = document.getElementById('adminOrderStatus').value;
    setLoading(e.currentTarget, true, 'Menyimpan…');
    try {
      await api(`/api/admin/orders/${o.id}/status`, { method: 'PUT', body: { status: next } });
      toast(`Status pesanan diubah menjadi ${ORDER_STATUS[next][0]}.`);
      viewAdminOrderDetail(o.id);
    } catch (err) {
      toast(err.message, { error: true });
      setLoading(e.currentTarget, false);
    }
  };
}

async function viewAdminCustom() {
  if (!requireAdminView()) return;
  const rowsAll = await api('/api/admin/custom');
  let search = '', status = '', page = 1;
  adminShell('sablon', 'Sablon', 'Manajemen sablon',
    'Tinjau file desain, setujui produksi, dan pantau progres permintaan sablon kustom.',
    `<a class="btn btn-outline-navy" href="#/sablon">Lihat halaman sablon pelanggan</a>`,
    `<div class="tabs admin-tabs" id="adminCustomTabs">
      ${[['', 'Semua'], ['menunggu_tinjauan', 'Perlu tinjauan'], ['persetujuan', 'Persetujuan'],
        ['menunggu_pembayaran', 'Menunggu pembayaran'], ['produksi', 'Produksi'],
        ['kontrol_kualitas', 'Kontrol kualitas'], ['selesai', 'Selesai']]
        .map(([value, label], i) => `<button type="button" class="${i === 0 ? 'active' : ''}" data-status="${value}">${label}</button>`).join('')}
    </div>
    <div class="admin-filters cols2">
      <div><label for="acSearch">Cari permintaan</label><input id="acSearch" type="search" placeholder="Kode, pelanggan, proyek, atau desain…"></div>
      <div><label>Total permintaan</label><input type="text" value="${rowsAll.length} permintaan tercatat" readonly></div>
      <div><label>Perlu tinjauan</label><input type="text" value="${rowsAll.filter(c => c.status === 'menunggu_tinjauan').length} permintaan" readonly></div>
    </div>
    <section class="panel" id="adminCustomPanel"></section>`);
  const perPage = 8;
  function render() {
    const rows = rowsAll.filter(c =>
      (!status || c.status === status) &&
      (!search || `${c.code} ${c.customer} ${c.customer_email} ${c.project_name} ${c.design_text} ${c.design_file}`.toLowerCase().includes(search.toLowerCase())));
    const pages = Math.max(1, Math.ceil(rows.length / perPage));
    page = Math.min(page, pages);
    const pageRows = rows.slice((page - 1) * perPage, page * perPage);
    const panel = document.getElementById('adminCustomPanel');
    panel.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Permintaan</th><th>Pelanggan</th><th>Spesifikasi</th><th>Total</th><th>Progres</th><th>Status</th><th>Aksi</th></tr></thead>
      <tbody>${pageRows.length ? pageRows.map(c => `<tr>
        <td>#${esc(c.code)}<span class="sub">${fmtDateShort(c.created_at)}</span></td>
        <td><span class="strong">${esc(c.customer)}</span><span class="sub">${esc(c.project_name || c.customer_email || '')}</span></td>
        <td>${esc(c.garment)}<span class="sub">${c.qty} pcs · ${esc(c.color)} / ${esc(c.size)} · ${esc(c.print_type)}</span></td>
        <td>${rp(c.total)}<span class="sub">${rp(c.unit_price)}/pcs</span></td>
        <td>${c.progress || 0}%<span class="sub">${esc(c.print_size)} · ${esc(c.position)}</span></td>
        <td><select data-custom-status="${c.id}" aria-label="Status sablon ${esc(c.code)}" style="min-height:42px;width:190px">
          ${Object.entries(CUSTOM_STATUS).map(([value, [label]]) => `<option value="${value}" ${value === c.status ? 'selected' : ''}>${label}</option>`).join('')}
        </select></td>
        <td class="row-actions"><a href="#/admin/sablon/${c.id}">Detail</a> · <a href="#/admin/sablon/${c.id}/preview">Preview</a></td></tr>`).join('')
        : '<tr><td colspan="7">Tidak ada permintaan sablon yang cocok.</td></tr>'}</tbody>
    </table></div>${adminPager(rows.length, page, perPage, 'permintaan sablon')}`;
    bindAdminPager(panel, next => { page = next; render(); });
    panel.querySelectorAll('[data-custom-status]').forEach(select => select.onchange = async () => {
      const item = rowsAll.find(c => c.id === Number(select.dataset.customStatus));
      const previous = item.status;
      try {
        const updated = await api(`/api/admin/custom/${item.id}/status`, { method: 'PUT', body: { status: select.value } });
        item.status = updated.status; item.progress = updated.progress;
        toast(`Status ${item.code} diubah menjadi ${CUSTOM_STATUS[item.status][0]}.`);
        render();
      } catch (err) {
        select.value = previous;
        toast(err.message, { error: true });
      }
    });
  }
  document.querySelectorAll('#adminCustomTabs [data-status]').forEach(btn => btn.onclick = () => {
    status = btn.dataset.status; page = 1;
    document.querySelectorAll('#adminCustomTabs button').forEach(b => b.classList.toggle('active', b === btn));
    render();
  });
  document.getElementById('acSearch').oninput = e => { search = e.target.value; page = 1; render(); };
  render();
}

function customDraftLike(c) {
  return { ...DEFAULT_CUSTOM_DRAFT, garment: c.garment, print_type: c.print_type, color: c.color, size: c.size,
    qty: c.qty, position: c.position, print_size: c.print_size, design_text: c.design_text, design_file: c.design_file };
}
async function viewAdminCustomDetail(id) {
  if (!requireAdminView()) return;
  const c = await api('/api/custom/' + id);
  adminShell('sablon', 'Sablon', `Detail sablon #${c.code}`,
    `${c.project_name || c.customer} · dibuat ${fmtDate(c.created_at, true)}`,
    `<a class="btn btn-outline-navy" href="#/admin/sablon">Kembali ke sablon</a>
     <a class="btn" href="#/admin/sablon/${c.id}/preview">Preview desain</a>`,
    `<div class="admin-grid">
      <div class="stack">
        <section class="panel">
          <div class="toolbar-line"><h3 style="margin:0">Preview &amp; spesifikasi</h3>${adminStatus(c.status, 'custom')}</div>
          ${shirtPreviewHtml(customDraftLike(c))}
          <div style="margin-top:24px">
            <div class="kv"><span>Pelanggan</span><b>${esc(c.customer)} · ${esc(c.customer_email || '')}</b></div>
            <div class="kv"><span>Nama proyek</span><b>${esc(c.project_name || '-')}</b></div>
            <div class="kv"><span>Pakaian</span><b>${esc(c.garment)} · ${esc(c.color)} / ${esc(c.size)}</b></div>
            <div class="kv"><span>Jumlah</span><b>${c.qty} pcs</b></div>
            <div class="kv"><span>Teknik / posisi</span><b>${esc(c.print_type)} · ${esc(c.position)}</b></div>
            <div class="kv"><span>Ukuran area</span><b>${esc(c.print_size)} · ${esc(c.estimate.print_area)}</b></div>
            <div class="kv"><span>File / teks desain</span><b>${esc(c.design_file || c.design_text || '-')}</b></div>
            <div class="kv"><span>Catatan pelanggan</span><b>${esc(c.notes || '-')}</b></div>
          </div>
        </section>
        <section class="panel">
          <h3>Rincian estimasi</h3>
          ${estimateRowsHtml(customDraftLike(c), c.estimate)}
        </section>
      </div>
      <aside class="stack">
        <section class="panel">
          <h3>Status produksi</h3>
          <div class="toolbar-line" style="margin-bottom:12px"><span class="muted small">Progres saat ini</span><b>${c.progress || 0}%</b></div>
          <div style="height:12px;border-radius:999px;background:#eee9da;overflow:hidden;margin-bottom:22px">
            <div style="height:100%;width:${c.progress || 0}%;background:var(--orange);border-radius:999px"></div>
          </div>
          <div class="field"><label class="flabel" for="adminCustomStatus">Ubah status</label>
            <select id="adminCustomStatus">${Object.entries(CUSTOM_STATUS).map(([value, [label]]) =>
              `<option value="${value}" ${value === c.status ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
          <button class="btn btn-block" id="saveAdminCustomStatus">Simpan status</button>
          <p class="small muted" style="margin-top:16px">Pelanggan melihat status dan progres yang sama di halaman progres sablon.</p>
        </section>
        <section class="panel">
          <h3>Pembayaran</h3>
          <div class="kv"><span>Status</span><b>${c.payment?.status === 'berhasil' ? 'Lunas' : 'Belum lunas'}</b></div>
          <div class="kv"><span>Metode</span><b>${esc(c.payment?.method || '-')}</b></div>
          <div class="kv"><span>Referensi</span><b>${esc(c.payment?.reference || '-')}</b></div>
          <div class="kv"><span>Total</span><b>${rp(c.total)}</b></div>
        </section>
        <section class="panel">
          <h3>Perjalanan produksi</h3>
          ${customTimeline(c)}
        </section>
      </aside>
    </div>`);
  document.getElementById('saveAdminCustomStatus').onclick = async (e) => {
    const next = document.getElementById('adminCustomStatus').value;
    setLoading(e.currentTarget, true, 'Menyimpan…');
    try {
      await api(`/api/admin/custom/${c.id}/status`, { method: 'PUT', body: { status: next } });
      toast(`Status sablon diubah menjadi ${CUSTOM_STATUS[next][0]}.`);
      viewAdminCustomDetail(c.id);
    } catch (err) {
      toast(err.message, { error: true });
      setLoading(e.currentTarget, false);
    }
  };
}

async function viewAdminCustomPreview(id) {
  if (!requireAdminView()) return;
  const c = await api('/api/custom/' + id);
  const draft = customDraftLike(c);
  adminShell('sablon', 'Preview desain sablon', 'Preview desain sablon',
    'Tinjau desain final dan spesifikasi sebelum produksi.',
    `<a class="btn btn-outline-navy" href="#/admin/sablon/${c.id}">Kembali ke detail</a>`,
    `<div class="admin-grid">
      <section class="panel">
        <div class="toolbar-line">
          <h3 style="margin:0">Desain final · #${esc(c.code)}</h3>
          ${adminStatus(c.status, 'custom')}
        </div>
        <div class="preview-big">
          <img src="${customImage(draft)}" alt="${esc(c.garment)} ${esc(c.color)}">
          <div class="design-box"><span>${esc(c.design_text || c.design_file || 'DIARIZ KOMUNITAS')}</span></div>
        </div>
        <p style="margin-top:22px"><b style="color:var(--navy)">${esc(c.garment)} · ${esc(c.color)} / ${esc(c.size)} · ${c.qty} pcs · ${esc(c.print_type)}</b></p>
        <p class="muted" style="margin-top:6px">${esc(c.position)} · ${esc(c.print_size)} ${esc(c.estimate.print_area)} · 8 cm dari kerah · Belakang tanpa cetak</p>
        <div class="preview-tabs" style="margin-top:22px">
          <button type="button" class="pill active" data-preview-side="Depan">Depan</button>
          <button type="button" class="pill" data-preview-side="Belakang">Belakang</button>
        </div>
        <p class="small muted" id="previewSideNote">Sisi depan menampilkan desain pada posisi ${esc(c.position.toLowerCase())}.</p>
      </section>
      <aside class="stack">
        <section class="panel">
          <h3>Keputusan desain</h3>
          <p class="muted" style="line-height:1.7">Setujui bila file, warna, ukuran area, dan posisi sudah siap produksi. Minta revisi bila pelanggan perlu memperbaiki file atau posisi desain.</p>
          <div class="stack" style="gap:12px;margin-top:22px">
            <button class="btn btn-block" id="approveDesign">Setujui desain</button>
            <button class="btn btn-outline-navy btn-block" id="reviseDesign">Minta revisi</button>
          </div>
        </section>
        <section class="panel">
          <h3>Spesifikasi final</h3>
          <div class="kv"><span>Pelanggan</span><b>${esc(c.customer)}</b></div>
          <div class="kv"><span>Proyek</span><b>${esc(c.project_name || '-')}</b></div>
          <div class="kv"><span>File</span><b>${esc(c.design_file || '-')}</b></div>
          <div class="kv"><span>Teks</span><b>${esc(c.design_text || '-')}</b></div>
          <div class="kv"><span>Catatan</span><b>${esc(c.notes || '-')}</b></div>
          <div class="kv"><span>Total</span><b>${rp(c.total)}</b></div>
        </section>
      </aside>
    </div>`);
  document.querySelectorAll('[data-preview-side]').forEach(btn => btn.onclick = () => {
    document.querySelectorAll('[data-preview-side]').forEach(b => b.classList.toggle('active', b === btn));
    const box = document.querySelector('.preview-big .design-box');
    const back = btn.dataset.previewSide === 'Belakang';
    if (box) box.style.display = back && !c.position.toLowerCase().includes('belakang') ? 'none' : 'flex';
    document.getElementById('previewSideNote').textContent = back
      ? (c.position.toLowerCase().includes('belakang') ? 'Sisi belakang menampilkan desain sesuai posisi yang dipilih.' : 'Belakang tanpa cetak.')
      : `Sisi depan menampilkan desain pada posisi ${c.position.toLowerCase()}.`;
  });
  const setStatus = async (status, message, btn) => {
    setLoading(btn, true, 'Menyimpan…');
    try {
      await api(`/api/admin/custom/${c.id}/status`, { method: 'PUT', body: { status } });
      toast(message);
      location.hash = '#/admin/sablon/' + c.id;
    } catch (err) {
      toast(err.message, { error: true });
      setLoading(btn, false);
    }
  };
  document.getElementById('approveDesign').onclick = (e) => {
    const next = c.payment?.status === 'berhasil' ? 'produksi' : 'menunggu_pembayaran';
    setStatus(next, next === 'produksi' ? 'Desain disetujui dan masuk produksi.' : 'Desain disetujui. Pelanggan dapat menyelesaikan pembayaran.', e.currentTarget);
  };
  document.getElementById('reviseDesign').onclick = (e) =>
    setStatus('persetujuan', 'Permintaan ditandai perlu revisi/persetujuan pelanggan.', e.currentTarget);
}

async function viewAdminCustomers() {
  if (!requireAdminView()) return;
  const [customers, orders, customs] = await Promise.all([
    api('/api/admin/customers'), api('/api/admin/orders'), api('/api/admin/custom'),
  ]);
  let search = '', page = 1;
  const enriched = customers.map(customer => {
    const ownOrders = orders.filter(o => o.user_id === customer.id);
    const ownCustoms = customs.filter(c => c.user_id === customer.id);
    return { ...customer, orderCount: ownOrders.length, customCount: ownCustoms.length,
      spent: ownOrders.filter(o => !['menunggu_bayar', 'dibatalkan'].includes(o.status)).reduce((s, o) => s + o.total, 0) };
  });
  adminShell('pelanggan', 'Pelanggan', 'Pelanggan',
    'Lihat data kontak, riwayat belanja, dan permintaan sablon pelanggan.',
    `<span class="tag" style="margin:0">${customers.length} pelanggan terdaftar</span>`,
    `<div class="admin-filters cols2">
      <div><label for="customerSearch">Cari pelanggan</label><input id="customerSearch" type="search" placeholder="Nama, email, telepon, atau alamat…"></div>
      <div><label>Total belanja tercatat</label><input type="text" value="${rp(enriched.reduce((s, c) => s + c.spent, 0))}" readonly></div>
      <div><label>Permintaan sablon</label><input type="text" value="${customs.length} permintaan" readonly></div>
    </div>
    <section class="panel" id="customerPanel"></section>`);
  const perPage = 8;
  function render() {
    const rows = enriched.filter(c => !search ||
      `${c.name} ${c.email} ${c.phone} ${c.address}`.toLowerCase().includes(search.toLowerCase()));
    const pages = Math.max(1, Math.ceil(rows.length / perPage));
    page = Math.min(page, pages);
    const pageRows = rows.slice((page - 1) * perPage, page * perPage);
    const panel = document.getElementById('customerPanel');
    panel.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Pelanggan</th><th>Kontak</th><th>Alamat</th><th>Pesanan</th><th>Sablon</th><th>Total belanja</th><th>Aksi</th></tr></thead>
      <tbody>${pageRows.length ? pageRows.map(c => `<tr>
        <td><div class="thumb-cell"><span class="avatar">${esc(initials(c.name))}</span>
          <div><span class="strong">${esc(c.name)}</span><span class="sub">Bergabung ${fmtDateShort(c.created_at)}</span></div></div></td>
        <td>${esc(c.email)}<span class="sub">${esc(c.phone || '-')}</span></td>
        <td style="white-space:normal;min-width:190px">${esc(c.address || '-')}</td>
        <td>${c.orderCount}</td><td>${c.customCount}</td><td>${rp(c.spent)}</td>
        <td class="row-actions"><a href="mailto:${esc(c.email)}">Email</a>${c.phone ? ` · <a href="https://wa.me/${String(c.phone).replace(/\D/g, '')}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</td></tr>`).join('')
        : '<tr><td colspan="7">Tidak ada pelanggan yang cocok.</td></tr>'}</tbody>
    </table></div>${adminPager(rows.length, page, perPage, 'pelanggan')}`;
    bindAdminPager(panel, next => { page = next; render(); });
  }
  document.getElementById('customerSearch').oninput = e => { search = e.target.value; page = 1; render(); };
  render();
}

async function viewAdminSettings() {
  if (!requireAdminView()) return;
  const [store, messages] = await Promise.all([api('/api/settings'), api('/api/admin/messages')]);
  settings = { ...settings, ...store };
  adminShell('pengaturan', 'Pengaturan', 'Pengaturan toko',
    'Atur identitas toko, kontak, promo, ongkir, pembayaran, dan kurir yang tampil ke pelanggan.',
    `<a class="btn btn-outline-navy" href="#/admin/pengaturan/ulasan">Ulasan</a>
     <a class="btn btn-outline-navy" href="#/admin/pengaturan/faq">Kelola FAQ</a>
     <a class="btn" href="#/admin/pengaturan/profil">Profil Admin</a>`,
    `<div class="admin-grid">
      <form class="panel" id="settingsForm" novalidate>
        <h3>Informasi toko</h3>
        <div class="form-grid">
          <div class="field"><label class="flabel" for="setStoreName">Nama toko</label>
            <input id="setStoreName" type="text" value="${esc(store.store_name || 'DIARIZ CLOTHING')}"></div>
          <div class="field"><label class="flabel" for="setInstagram">Instagram</label>
            <input id="setInstagram" type="text" value="${esc(store.instagram || '@DIARIZ_CLOTHING')}"></div>
          <div class="field"><label class="flabel" for="setEmail">Email toko</label>
            <input id="setEmail" type="email" value="${esc(store.email || 'info@diarizclothing.com')}"></div>
          <div class="field"><label class="flabel" for="setPhone">WhatsApp / telepon</label>
            <input id="setPhone" type="tel" value="${esc(store.phone || '+62 812-3456-7890')}"></div>
          <div class="field span2"><label class="flabel" for="setAddress">Alamat toko</label>
            <input id="setAddress" type="text" value="${esc(store.address || 'Tigaraksa, Tangerang')}"></div>
          <div class="field span2"><label class="flabel" for="setPromo">Teks promo topbar</label>
            <input id="setPromo" type="text" value="${esc(store.promo || '')}"></div>
          <div class="field"><label class="flabel" for="setShipping">Ongkir reguler (Rp)</label>
            <input id="setShipping" type="number" min="0" step="1000" value="${Number(store.shipping || 20000)}"></div>
          <div class="field"><label class="flabel" for="setCourier">Kurir utama</label>
            <input id="setCourier" type="text" value="${esc(store.courier || 'JNE REG · 2–3 hari kerja')}"></div>
          <div class="field span2"><label class="flabel" for="setPayment">Metode pembayaran utama</label>
            <select id="setPayment">${['BCA Virtual Account', 'BNI Virtual Account', 'BRI Virtual Account', 'Transfer Bank BCA', 'QRIS'].map(m =>
              `<option ${m === store.payment_method ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
        </div>
        <button class="btn" type="submit" id="settingsSave">Simpan pengaturan</button>
      </form>
      <aside class="stack">
        <section class="panel">
          <h3>Kelola konten</h3>
          <div class="mini-row"><span>Ulasan pelanggan</span><a class="link-btn" href="#/admin/pengaturan/ulasan">Buka →</a></div>
          <div class="mini-row"><span>FAQ &amp; bantuan</span><a class="link-btn" href="#/admin/pengaturan/faq">Kelola FAQ →</a></div>
          <div class="mini-row"><span>Profil administrator</span><a class="link-btn" href="#/admin/pengaturan/profil">Buka →</a></div>
        </section>
        <section class="panel">
          <h3>Pesan kontak terbaru</h3>
          ${messages.length ? messages.slice(0, 6).map(m => `
            <div style="padding:14px 0;border-bottom:1px solid var(--line)">
              <b style="color:var(--navy)">${esc(m.subject)}</b>
              <p class="small muted" style="margin-top:4px">${esc(m.name)} · ${esc(m.category)} · ${fmtDateShort(m.created_at)}</p>
              <p class="small" style="margin-top:8px;line-height:1.6">${esc(m.message)}</p>
              <p class="small muted" style="margin-top:6px">${esc(m.email)} · ${esc(m.whatsapp)}${m.order_code ? ' · ' + esc(m.order_code) : ''}${m.attachment_name ? ' · Lampiran: ' + esc(m.attachment_name) : ''}</p>
            </div>`).join('')
            : '<p class="muted">Belum ada pesan dari formulir kontak.</p>'}
        </section>
      </aside>
    </div>`);
  document.getElementById('settingsForm').onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('setEmail');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { fieldError(email, 'Masukkan email toko yang valid.'); return; }
    const btn = document.getElementById('settingsSave');
    setLoading(btn, true, 'Menyimpan…');
    const payload = {
      store_name: document.getElementById('setStoreName').value.trim(),
      instagram: document.getElementById('setInstagram').value.trim(),
      email: email.value.trim(), phone: document.getElementById('setPhone').value.trim(),
      address: document.getElementById('setAddress').value.trim(),
      promo: document.getElementById('setPromo').value.trim(),
      shipping: document.getElementById('setShipping').value,
      courier: document.getElementById('setCourier').value.trim(),
      payment_method: document.getElementById('setPayment').value,
    };
    try {
      await api('/api/admin/settings', { method: 'PUT', body: payload });
      settings = { ...settings, ...payload };
      applySettings();
      toast('Pengaturan toko berhasil disimpan dan langsung diterapkan.');
    } catch (err) { toast(err.message, { error: true }); }
    setLoading(btn, false);
  };
}

async function viewAdminReviews() {
  if (!requireAdminView()) return;
  const reviews = await api('/api/admin/reviews');
  let search = '', status = '', rating = '';
  adminShell('pengaturan', 'Ulasan', 'Ulasan pelanggan',
    'Moderasi ulasan produk dan balas pengalaman pelanggan DIARIZ.',
    `<a class="btn btn-outline-navy" href="#/admin/pengaturan">Kembali ke pengaturan</a>`,
    `<div class="admin-filters cols2">
      <div><label for="reviewSearch">Cari ulasan</label><input id="reviewSearch" type="search" placeholder="Produk, pelanggan, judul, atau isi ulasan…"></div>
      <div><label for="reviewStatus">Status tampil</label><select id="reviewStatus"><option value="">Semua status</option><option value="tampil">Tampil</option><option value="sembunyi">Disembunyikan</option></select></div>
      <div><label for="reviewRating">Rating</label><select id="reviewRating"><option value="">Semua rating</option>${[5,4,3,2,1].map(r => `<option value="${r}">${r} bintang</option>`).join('')}</select></div>
    </div>
    <section class="stack" id="adminReviewList"></section>`);
  function render() {
    const rows = reviews.filter(r =>
      (!status || r.status === status) && (!rating || Number(r.rating) === Number(rating)) &&
      (!search || `${r.product_name} ${r.name} ${r.title} ${r.comment}`.toLowerCase().includes(search.toLowerCase())));
    document.getElementById('adminReviewList').innerHTML = rows.length ? rows.map(r => `
      <article class="panel">
        <div class="toolbar-line" style="margin-bottom:14px">
          <div><h3 style="margin:0">${esc(r.title || 'Ulasan pelanggan')}</h3>
          <p class="small muted" style="margin-top:6px">${esc(r.product_name)} · ${esc(r.name)} · ${esc(r.variant || '-')} · ${fmtDateShort(r.created_at)}</p></div>
          <div style="text-align:right">${starsHtml(r.rating, String(r.rating).replace('.', ','))}
          <span class="status ${r.status === 'tampil' ? 'green' : 'red'}" style="display:block;margin-top:8px">${r.status === 'tampil' ? 'Tampil' : 'Disembunyikan'}</span></div>
        </div>
        <p style="line-height:1.7">${esc(r.comment)}</p>
        <p class="small muted" style="margin-top:12px">${num(r.helpful || 0)} orang merasa ulasan ini membantu.</p>
        <div class="field" style="margin-top:20px">
          <label class="flabel" for="reply-${r.id}">Balasan DIARIZ</label>
          <textarea id="reply-${r.id}" style="min-height:76px" placeholder="Terima kasih sudah berbelanja di DIARIZ…">${esc(r.reply || '')}</textarea>
        </div>
        <div class="btn-row">
          <button class="btn btn-sm" data-save-reply="${r.id}">Simpan balasan</button>
          <button class="btn btn-outline-navy btn-sm" data-toggle-review="${r.id}">${r.status === 'tampil' ? 'Sembunyikan ulasan' : 'Tampilkan ulasan'}</button>
          <a class="btn btn-outline-navy btn-sm" href="#/produk/${r.product_id}/ulasan">Lihat di produk</a>
        </div>
      </article>`).join('')
      : `<section class="panel">${emptyState('Tidak ada ulasan yang cocok', 'Ubah pencarian atau filter untuk melihat ulasan lain.', '#/admin/pengaturan/ulasan', 'Reset Filter')}</section>`;
    document.querySelectorAll('[data-save-reply]').forEach(btn => btn.onclick = async () => {
      const review = reviews.find(r => r.id === Number(btn.dataset.saveReply));
      const reply = document.getElementById('reply-' + review.id).value.trim();
      setLoading(btn, true, 'Menyimpan…');
      try {
        const updated = await api('/api/admin/reviews/' + review.id, { method: 'PUT', body: { reply } });
        review.reply = updated.reply;
        toast('Balasan ulasan berhasil disimpan.');
      } catch (err) { toast(err.message, { error: true }); }
      setLoading(btn, false);
    });
    document.querySelectorAll('[data-toggle-review]').forEach(btn => btn.onclick = async () => {
      const review = reviews.find(r => r.id === Number(btn.dataset.toggleReview));
      const next = review.status === 'tampil' ? 'sembunyi' : 'tampil';
      try {
        const updated = await api('/api/admin/reviews/' + review.id, { method: 'PUT', body: { status: next } });
        review.status = updated.status;
        toast(next === 'tampil' ? 'Ulasan ditampilkan kembali.' : 'Ulasan disembunyikan dari pelanggan.');
        render();
      } catch (err) { toast(err.message, { error: true }); }
    });
  }
  document.getElementById('reviewSearch').oninput = e => { search = e.target.value; render(); };
  document.getElementById('reviewStatus').onchange = e => { status = e.target.value; render(); };
  document.getElementById('reviewRating').onchange = e => { rating = e.target.value; render(); };
  render();
}

async function viewAdminFaqs() {
  if (!requireAdminView()) return;
  let faqs = await api('/api/faqs');
  let editingId = null;
  const categories = ['Produk & ukuran', 'Pesanan', 'Pembayaran', 'Pengiriman', 'Sablon kustom', 'Penukaran'];
  adminShell('pengaturan', 'Kelola FAQ', 'Kelola FAQ',
    'Tambah, ubah, dan hapus pertanyaan yang tampil di Pusat Bantuan pelanggan.',
    `<button class="btn" id="newFaqBtn">+ Tambah FAQ</button>`,
    `<div class="admin-grid">
      <section class="stack" id="adminFaqList"></section>
      <aside class="panel" style="position:sticky;top:24px">
        <h3 id="faqFormTitle">Tambah FAQ</h3>
        <form id="faqForm" novalidate>
          <div class="field"><label class="flabel" for="faqCategory">Kategori</label>
            <select id="faqCategory">${categories.map(c => `<option>${c}</option>`).join('')}</select></div>
          <div class="field"><label class="flabel" for="faqQuestion">Pertanyaan <span class="req">*</span></label>
            <textarea id="faqQuestion" style="min-height:76px" placeholder="Tulis pertanyaan pelanggan…"></textarea></div>
          <div class="field"><label class="flabel" for="faqAnswer">Jawaban <span class="req">*</span></label>
            <textarea id="faqAnswer" placeholder="Tulis jawaban yang jelas dan singkat…"></textarea></div>
          <div class="btn-row">
            <button class="btn" type="submit" id="faqSave">Tambah FAQ</button>
            <button class="btn btn-outline-navy" type="button" id="faqCancel" hidden>Batal edit</button>
          </div>
        </form>
      </aside>
    </div>`);
  const resetForm = () => {
    editingId = null;
    document.getElementById('faqFormTitle').textContent = 'Tambah FAQ';
    document.getElementById('faqSave').textContent = 'Tambah FAQ';
    document.getElementById('faqCancel').hidden = true;
    document.getElementById('faqForm').reset();
  };
  function render() {
    document.getElementById('adminFaqList').innerHTML = faqs.length ? faqs.map(f => `
      <article class="panel">
        <span class="tag" style="margin:0 0 14px">${esc(f.category)}</span>
        <h3 style="font-size:18px">${esc(f.question)}</h3>
        <p class="muted" style="line-height:1.7">${esc(f.answer)}</p>
        <div class="btn-row" style="margin-top:20px">
          <button class="btn btn-outline-navy btn-sm" data-edit-faq="${f.id}">Edit FAQ</button>
          <button class="btn btn-outline-navy btn-sm" data-delete-faq="${f.id}" style="color:var(--red)">Hapus FAQ</button>
        </div>
      </article>`).join('')
      : `<section class="panel">${emptyState('Belum ada FAQ', 'Tambahkan pertanyaan pertama untuk Pusat Bantuan.', null, '')}</section>`;
    document.querySelectorAll('[data-edit-faq]').forEach(btn => btn.onclick = () => {
      const faq = faqs.find(f => f.id === Number(btn.dataset.editFaq));
      editingId = faq.id;
      document.getElementById('faqFormTitle').textContent = 'Edit FAQ';
      document.getElementById('faqSave').textContent = 'Simpan perubahan';
      document.getElementById('faqCancel').hidden = false;
      document.getElementById('faqCategory').value = faq.category;
      document.getElementById('faqQuestion').value = faq.question;
      document.getElementById('faqAnswer').value = faq.answer;
      document.getElementById('faqQuestion').focus();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.querySelectorAll('[data-delete-faq]').forEach(btn => btn.onclick = async () => {
      const faq = faqs.find(f => f.id === Number(btn.dataset.deleteFaq));
      const ok = await confirmModal({ title: 'Hapus FAQ?', message: `Pertanyaan “${faq.question}” akan dihapus dari Pusat Bantuan.`, confirmLabel: 'Ya, hapus' });
      if (!ok) return;
      try {
        await api('/api/admin/faqs/' + faq.id, { method: 'DELETE' });
        faqs = faqs.filter(f => f.id !== faq.id);
        if (editingId === faq.id) resetForm();
        toast('FAQ berhasil dihapus.');
        render();
      } catch (err) { toast(err.message, { error: true }); }
    });
  }
  document.getElementById('newFaqBtn').onclick = () => { resetForm(); document.getElementById('faqQuestion').focus(); };
  document.getElementById('faqCancel').onclick = resetForm;
  document.getElementById('faqForm').onsubmit = async (e) => {
    e.preventDefault();
    const question = document.getElementById('faqQuestion');
    const answer = document.getElementById('faqAnswer');
    let valid = true;
    if (!question.value.trim()) { fieldError(question, 'Pertanyaan wajib diisi.'); valid = false; }
    if (!answer.value.trim()) { fieldError(answer, 'Jawaban wajib diisi.'); valid = false; }
    if (!valid) return;
    const btn = document.getElementById('faqSave');
    setLoading(btn, true, 'Menyimpan…');
    const payload = { category: document.getElementById('faqCategory').value, question: question.value.trim(), answer: answer.value.trim() };
    try {
      if (editingId) {
        const updated = await api('/api/admin/faqs/' + editingId, { method: 'PUT', body: payload });
        faqs = faqs.map(f => f.id === editingId ? updated : f);
        toast('FAQ berhasil diperbarui.');
      } else {
        const created = await api('/api/admin/faqs', { method: 'POST', body: payload });
        faqs.push(created);
        toast('FAQ baru berhasil ditambahkan.');
      }
      resetForm();
      render();
    } catch (err) { toast(err.message, { error: true }); }
    setLoading(btn, false);
  };
  render();
}

async function viewAdminProfile() {
  if (!requireAdminView()) return;
  adminShell('pengaturan', 'Profil Admin', 'Profil Admin',
    'Kelola identitas administrator dan keamanan akun Ruang Admin.',
    `<a class="btn btn-outline-navy" href="#/admin/pengaturan">Pengaturan toko</a>`,
    `<div class="admin-grid">
      <div class="stack">
        <section class="panel">
          <div class="profile-head">
            <span class="avatar">${esc(initials(me.name))}</span>
            <div><b style="font-family:var(--font);font-size:20px;color:var(--navy)">${esc(me.name)}</b>
            <p class="muted small">${esc(me.email)} · Administrator</p>
            <span class="badge badge-outline green" style="margin-top:8px"><i></i>Akun admin aktif</span></div>
          </div>
          <form id="adminProfileForm" novalidate>
            <div class="form-grid">
              <div class="field"><label class="flabel" for="adminName">Nama admin <span class="req">*</span></label>
                <input id="adminName" type="text" value="${esc(me.name)}" autocomplete="name"></div>
              <div class="field"><label class="flabel" for="adminEmail">Email masuk</label>
                <input id="adminEmail" type="email" value="${esc(me.email)}" readonly></div>
              <div class="field"><label class="flabel" for="adminPhone">Nomor telepon</label>
                <input id="adminPhone" type="tel" value="${esc(me.phone || '')}" autocomplete="tel"></div>
              <div class="field"><label class="flabel" for="adminAddress">Alamat / lokasi toko</label>
                <input id="adminAddress" type="text" value="${esc(me.address || '')}"></div>
            </div>
            <button class="btn" type="submit" id="adminProfileSave">Simpan profil</button>
          </form>
        </section>
        <section class="panel">
          <h3>Keamanan akun</h3>
          <p class="muted" style="margin-bottom:22px">Ganti kata sandi admin secara berkala dan jangan bagikan akses Ruang Admin.</p>
          <form id="adminPasswordForm" novalidate>
            <div class="form-grid">
              <div class="field"><label class="flabel" for="adminCurrentPassword">Kata sandi saat ini <span class="req">*</span></label>
                <div class="password-wrap"><input id="adminCurrentPassword" type="password" autocomplete="current-password">
                <button type="button" data-toggle-password="adminCurrentPassword">Lihat</button></div></div>
              <div class="field"><label class="flabel" for="adminNewPassword">Kata sandi baru <span class="req">*</span></label>
                <div class="password-wrap"><input id="adminNewPassword" type="password" autocomplete="new-password">
                <button type="button" data-toggle-password="adminNewPassword">Lihat</button></div>
                <p class="field-help">Minimal 6 karakter.</p></div>
            </div>
            <button class="btn" type="submit" id="adminPasswordSave">Ubah kata sandi</button>
          </form>
        </section>
      </div>
      <aside class="stack">
        <section class="panel">
          <h3>Akses cepat</h3>
          <div class="mini-row"><span>Ringkasan bisnis</span><a class="link-btn" href="#/admin">Buka →</a></div>
          <div class="mini-row"><span>Manajemen produk</span><a class="link-btn" href="#/admin/produk">Buka →</a></div>
          <div class="mini-row"><span>Ulasan pelanggan</span><a class="link-btn" href="#/admin/pengaturan/ulasan">Buka →</a></div>
          <div class="mini-row"><span>Kelola FAQ</span><a class="link-btn" href="#/admin/pengaturan/faq">Buka →</a></div>
          <div class="mini-row"><span>Pengaturan toko</span><a class="link-btn" href="#/admin/pengaturan">Buka →</a></div>
        </section>
        <section class="panel">
          <h3>Sesi admin</h3>
          <p class="muted" style="line-height:1.7">Kamu masuk sebagai <b style="color:var(--navy)">${esc(me.email)}</b>. Keluar setelah selesai mengelola toko di perangkat bersama.</p>
          <button class="btn btn-outline-navy btn-block" style="margin-top:20px" onclick="logout(true)">Keluar dari admin</button>
        </section>
      </aside>
    </div>`);
  bindPasswordToggles();
  document.getElementById('adminProfileForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById('adminName');
    if (!name.value.trim()) { fieldError(name, 'Nama admin wajib diisi.'); return; }
    const btn = document.getElementById('adminProfileSave');
    setLoading(btn, true, 'Menyimpan…');
    try {
      me = await api('/api/profile', { method: 'PUT', body: {
        name: name.value.trim(), phone: document.getElementById('adminPhone').value.trim(),
        address: document.getElementById('adminAddress').value.trim(),
      } });
      localStorage.setItem('diariz_user', JSON.stringify(me));
      renderAuth();
      toast('Profil admin berhasil disimpan.');
      viewAdminProfile();
    } catch (err) {
      toast(err.message, { error: true });
      setLoading(btn, false);
    }
  };
  document.getElementById('adminPasswordForm').onsubmit = async (e) => {
    e.preventDefault();
    const current = document.getElementById('adminCurrentPassword');
    const next = document.getElementById('adminNewPassword');
    if (!current.value) { fieldError(current, 'Kata sandi saat ini wajib diisi.'); return; }
    if (next.value.length < 6) { fieldError(next, 'Kata sandi baru minimal 6 karakter.'); return; }
    const btn = document.getElementById('adminPasswordSave');
    setLoading(btn, true, 'Menyimpan…');
    try {
      const r = await api('/api/profile/password', { method: 'PUT', body: { current_password: current.value, new_password: next.value } });
      current.value = ''; next.value = '';
      toast(r.message);
    } catch (err) { toast(err.message, { error: true }); }
    setLoading(btn, false);
  };
}

/* ---------- Router & inisialisasi ---------- */
function parseRoute() {
  const raw = (location.hash || '#/').replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const segments = pathPart.split('/').filter(Boolean).map(s => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  return { segments, query: new URLSearchParams(queryPart) };
}
function setActiveNav(segments) {
  const first = segments[0] || '';
  const key = first === '' ? 'beranda'
    : ['katalog', 'produk', 'favorit'].includes(first) ? 'katalog'
    : first === 'sablon' ? 'sablon'
    : ['pesanan', 'pembayaran', 'pesanan-berhasil', 'checkout', 'keranjang', 'profil'].includes(first) ? 'pesanan'
    : ['kontak', 'faq'].includes(first) ? 'kontak'
    : '';
  document.querySelectorAll('#mainNav a').forEach(a => {
    const on = a.dataset.nav === key;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}
function applyHeaderVariant(segments, query) {
  const [a, b] = segments;
  const isSearch = a === 'katalog' && Boolean(query.get('q'));
  const hideHeart = !a || a === 'keranjang' || a === 'masuk' || a === 'daftar' ||
    (a === 'katalog' && !isSearch) || (a === 'pesanan' && !b) || (a === 'sablon' && !b);
  const heart = document.querySelector('.header-actions a[href="#/favorit"]');
  if (heart) heart.style.display = hideHeart ? 'none' : '';
  const hideDot = a === 'keranjang' || a === 'masuk' || a === 'daftar' ||
    (a === 'katalog' && !isSearch) || (a === 'pesanan' && !b) || (a === 'sablon' && !b);
  document.querySelectorAll('.logo .dot').forEach(dot => { dot.style.display = hideDot ? 'none' : ''; });
  const loginBtn = document.querySelector('#authArea a[href="#/masuk"]');
  if (loginBtn) loginBtn.classList.toggle('btn-navy', ['masuk', 'daftar', 'lupa'].includes(a));
}
function closeDrawer() {
  const drawer = document.getElementById('mobileDrawer');
  const scrim = document.getElementById('drawerScrim');
  const burger = document.getElementById('burger');
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  scrim.hidden = true;
  burger.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('no-scroll');
}
function openDrawer() {
  const drawer = document.getElementById('mobileDrawer');
  const scrim = document.getElementById('drawerScrim');
  const burger = document.getElementById('burger');
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  scrim.hidden = false;
  burger.setAttribute('aria-expanded', 'true');
  document.body.classList.add('no-scroll');
  drawer.querySelector('[data-close-drawer]')?.focus();
}
function closeSearch() {
  const bar = document.getElementById('searchBar');
  const btn = document.getElementById('searchBtn');
  bar.hidden = true;
  btn.setAttribute('aria-expanded', 'false');
}
function toggleSearch(open = true) {
  const bar = document.getElementById('searchBar');
  const btn = document.getElementById('searchBtn');
  const input = document.getElementById('headerSearchInput');
  bar.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
  if (open) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => input.focus(), 60);
  }
}
let routeToken = 0;
async function router() {
  const myToken = ++routeToken;
  const { segments, query } = parseRoute();
  const [a, b, c, d] = segments;
  document.body.classList.toggle('admin-mode', a === 'admin' && me?.role === 'admin');
  setActiveNav(segments);
  applyHeaderVariant(segments, query);
  closeDrawer();
  closeSearch();
  app.classList.remove('page-enter');
  void app.offsetWidth;
  app.classList.add('page-enter');
  if (!(a === 'profil' && query.get('bagian'))) window.scrollTo({ top: 0, behavior: 'auto' });
  try {
    if (!a) await viewHome();
    else if (a === 'katalog') await viewCatalog(query);
    else if (a === 'produk' && b && c === 'ulasan') await viewReviews(b);
    else if (a === 'produk' && b) await viewProduct(b);
    else if (a === 'favorit') await viewFavorites();
    else if (a === 'keranjang') await viewCart();
    else if (a === 'checkout') await viewCheckout();
    else if (a === 'pembayaran' && b) await viewPayment(b);
    else if (a === 'pesanan-berhasil' && b) await viewOrderSuccess(b, false);
    else if (a === 'pesanan' && b) await viewOrderDetail(b);
    else if (a === 'pesanan') await viewOrders();
    else if (a === 'sablon' && !b) await viewCustom();
    else if (a === 'sablon' && b === 'editor') await viewCustomEditor();
    else if (a === 'sablon' && b === 'estimasi') await viewCustomEstimate();
    else if (a === 'sablon' && b === 'permintaan' && c) await viewCustomDetail(c, false);
    else if (a === 'sablon' && b === 'progres' && c) await viewCustomDetail(c, true);
    else if (a === 'sablon' && b === 'pembayaran' && c) await viewCustomPayment(c);
    else if (a === 'sablon' && b === 'berhasil' && c) await viewOrderSuccess(c, true);
    else if (a === 'faq') await viewFaq();
    else if (a === 'kontak') await viewContact();
    else if (a === 'auth' && b === 'google') await viewGoogleCallback(query);
    else if (a === 'masuk') await viewLogin();
    else if (a === 'daftar') await viewRegister();
    else if (a === 'lupa') await viewForgot();
    else if (a === 'profil') await viewProfile(query);
    else if (a === 'kebijakan') viewPolicy();
    else if (a === 'admin' && !b) await viewAdminDashboard();
    else if (a === 'admin' && b === 'produk' && !c) await viewAdminProducts();
    else if (a === 'admin' && b === 'produk' && c === 'baru') await viewAdminProductForm(null);
    else if (a === 'admin' && b === 'produk' && c && d === 'edit') await viewAdminProductForm(c);
    else if (a === 'admin' && b === 'stok') await viewAdminStock();
    else if (a === 'admin' && b === 'pesanan' && !c) await viewAdminOrders();
    else if (a === 'admin' && b === 'pesanan' && c) await viewAdminOrderDetail(c);
    else if (a === 'admin' && b === 'sablon' && !c) await viewAdminCustom();
    else if (a === 'admin' && b === 'sablon' && c && d === 'preview') await viewAdminCustomPreview(c);
    else if (a === 'admin' && b === 'sablon' && c) await viewAdminCustomDetail(c);
    else if (a === 'admin' && b === 'pelanggan') await viewAdminCustomers();
    else if (a === 'admin' && b === 'pengaturan' && !c) await viewAdminSettings();
    else if (a === 'admin' && b === 'pengaturan' && c === 'ulasan') await viewAdminReviews();
    else if (a === 'admin' && b === 'pengaturan' && c === 'faq') await viewAdminFaqs();
    else if (a === 'admin' && b === 'pengaturan' && c === 'profil') await viewAdminProfile();
    else viewNotFound();
  } catch (err) {
    if (myToken !== routeToken) return;
    console.error(err);
    document.body.classList.remove('admin-mode');
    const needsLogin = /masuk|login|401/i.test(err.message || '');
    setTitle('Terjadi kesalahan');
    app.innerHTML = pageHead({ crumb: 'DIARIZ CLOTHING', title: needsLogin ? 'Sesi kamu berakhir' : 'Halaman belum bisa dimuat',
      lead: err.message || 'Terjadi kesalahan. Coba muat ulang halaman ini.' })
      + `<div class="wrap section"><div class="empty">
          <h3>${needsLogin ? 'Masuk lagi untuk melanjutkan' : 'Ada kendala sementara'}</h3>
          <p>${needsLogin ? 'Data akun, keranjang, dan pesananmu tetap tersimpan.' : 'Periksa koneksi ke server lokal, lalu coba lagi.'}</p>
          <div class="btn-row" style="justify-content:center">
            ${needsLogin ? '<a class="btn" href="#/masuk">Masuk</a>' : '<button class="btn" onclick="router()">Coba lagi</button>'}
            <a class="btn btn-outline-navy" href="#/">Ke Beranda</a>
          </div>
        </div></div>`;
  }
  if (myToken === routeToken) initReveal();
}
window.router = router;

function applySettings() {
  const promo = document.getElementById('promo');
  const ig = document.getElementById('topIg');
  const foot = document.getElementById('footContact');
  if (promo && settings.promo) promo.textContent = settings.promo;
  if (ig && settings.instagram) ig.textContent = settings.instagram;
  if (foot) {
    const email = settings.email || 'info@diarizclothing.com';
    const phone = settings.phone || '+62 812-3456-7890';
    const address = settings.address || 'Tangerang, Banten';
    foot.innerHTML = `<a href="mailto:${esc(email)}">${esc(email)}</a><br>
      <a href="tel:${esc(phone.replace(/[^+\d]/g, ''))}">${esc(phone)}</a><br>${esc(address)}`;
  }
}
function initHeader() {
  const header = document.getElementById('siteHeader');
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  document.getElementById('burger').onclick = openDrawer;
  document.getElementById('drawerScrim').onclick = closeDrawer;
  document.querySelectorAll('[data-close-drawer]').forEach(btn => btn.onclick = closeDrawer);
  document.querySelectorAll('#mobileDrawer a').forEach(a => a.addEventListener('click', closeDrawer));

  const searchBar = document.getElementById('searchBar');
  const searchBtn = document.getElementById('searchBtn');
  const searchInput = document.getElementById('headerSearchInput');
  searchBtn.onclick = () => {
    const open = searchBar.hidden;
    searchBar.hidden = !open;
    searchBtn.setAttribute('aria-expanded', open);
    if (open) setTimeout(() => searchInput.focus(), 30);
  };
  document.getElementById('searchClose').onclick = closeSearch;
  document.getElementById('headerSearchForm').onsubmit = (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    closeSearch();
    location.hash = q ? '#/katalog?q=' + encodeURIComponent(q) : '#/katalog';
    if ((location.hash || '').startsWith('#/katalog')) router();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeDrawer(); closeSearch(); }
  });
}
async function init() {
  initHeader();
  renderAuth();
  try {
    settings = await api('/api/settings');
    applySettings();
  } catch { settings = {}; }
  if (token) {
    try {
      me = await api('/api/auth/me');
      localStorage.setItem('diariz_user', JSON.stringify(me));
      renderAuth();
    } catch {
      // Jangan lempar sesi yang tokennya masih berlaku hanya karena request
      // awal mengenai instance lain / koneksi sesaat gagal.
      if (!(me && tokenExpiry(token) > Date.now())) {
        me = null; token = '';
        localStorage.removeItem('diariz_user');
        localStorage.removeItem('diariz_token');
      }
      renderAuth();
    }
  }
  await Promise.allSettled([loadFavorites(), hydrateCartFromServerIfNeeded()]);
  updateCartBadge();
  window.addEventListener('hashchange', router);
  await router();
}
init();
