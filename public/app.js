// ── State ─────────────────────────────────────────────────────
let currentUser = null;
let cart = [];
let currentView = 'dashboard';
let cache = {};
let currentCategory = 'All';
let invSearch = '';
let invCategory = 'All';
let salesFilter = 'today';
let _purItems = [];

// ── API helpers ───────────────────────────────────────────────
async function api(path, method = 'GET', body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
async function getData(key) {
  if (!cache[key]) cache[key] = await api('/api/' + key);
  return cache[key];
}
function invalidate(...keys) { keys.forEach(k => delete cache[k]); }

// ── Formatting ────────────────────────────────────────────────
const fmt = n => 'GHS ' + parseFloat(n || 0).toFixed(2);
const today = () => new Date().toISOString().split('T')[0];
const daysUntil = d => Math.floor((new Date(d) - new Date()) / 86400000);
function expiryClass(d) { const days = daysUntil(d); if (days < 0) return 'expiry-critical'; if (days <= 30) return 'expiry-warning'; return ''; }
function expiryBadge(d) {
  const days = daysUntil(d);
  if (days < 0) return '<span class="badge badge-danger">EXPIRED</span>';
  if (days <= 30) return `<span class="badge badge-danger">${days}d</span>`;
  if (days <= 60) return `<span class="badge badge-warning">${days}d</span>`;
  if (days <= 90) return `<span class="badge badge-info">${days}d</span>`;
  return `<span class="badge badge-success">${days}d</span>`;
}

// ── Notifications ─────────────────────────────────────────────
function notify(msg, type = 'info', duration = 4000) {
  const c = document.getElementById('notif-container');
  const n = document.createElement('div');
  n.className = 'notif ' + type;
  n.textContent = msg;
  c.appendChild(n);
  setTimeout(() => n.remove(), duration);
}

// ── Auth ──────────────────────────────────────────────────────
document.getElementById('login-btn').addEventListener('click', doLogin);
document.getElementById('login-pass').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
document.getElementById('logout-btn').addEventListener('click', doLogout);

function applyUser(user) {
  currentUser = user;
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  document.getElementById('user-name').textContent = user.name;
  document.getElementById('user-role').textContent = user.role.charAt(0).toUpperCase() + user.role.slice(1);
  document.getElementById('user-avatar').textContent = user.name.charAt(0).toUpperCase();
  if (user.role === 'staff') document.querySelectorAll('.staff-hidden').forEach(el => el.style.display = 'none');
}

async function doLogin() {
  const username = document.getElementById('login-user').value.trim();
  const password = document.getElementById('login-pass').value.trim();
  const errEl = document.getElementById('login-error');
  errEl.style.display = 'none';
  const btn = document.getElementById('login-btn');
  btn.textContent = 'Signing in...';
  btn.disabled = true;
  try {
    const { user } = await api('/api/login', 'POST', { username, password });
    localStorage.setItem('otcms_session', JSON.stringify(user));
    applyUser(user);
    showView('dashboard');
    notify('Welcome back, ' + user.name + '!', 'success');
  } catch (e) {
    errEl.style.display = 'flex';
    errEl.textContent = e.message || 'Login failed';
  }
  btn.textContent = 'Sign In';
  btn.disabled = false;
}

async function doLogout() {
  if (!confirm('Logout?')) return;
  try { await api('/api/login', 'POST', { username: currentUser.username, action: 'logout' }); } catch (e) { }
  currentUser = null;
  cache = {};
  localStorage.removeItem('otcms_session');
  document.getElementById('app').style.display = 'none';
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('login-pass').value = '';
}

function can(permission) {
  if (!currentUser) return false;
  const perms = {
    owner: ['all'],
    admin: ['sell', 'manage_inventory', 'manage_suppliers', 'manage_staff', 'view_reports', 'manage_expenses', 'manage_purchases', 'give_discount', 'process_return'],
    staff: ['sell', 'give_discount']
  };
  const userPerms = perms[currentUser.role] || [];
  return userPerms.includes('all') || userPerms.includes(permission);
}

// ── Navigation ────────────────────────────────────────────────
document.querySelectorAll('.nav-item[data-view]').forEach(el => {
  el.addEventListener('click', () => showView(el.dataset.view));
});

async function showView(view) {
  currentView = view;
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === view));
  const titles = { dashboard: 'Dashboard', pos: 'Point of Sale', inventory: 'Medicine Inventory', expiry: 'Expiry Tracker', sales: 'Sales History', expenses: 'Expenses', purchases: 'Stock Purchases', returns: 'Returns', customers: 'Customer Credit & Debt', suppliers: 'Suppliers', staff: 'Staff Management', reports: 'Reports' };
  document.getElementById('page-title').textContent = titles[view] || view;
  const actions = {
    inventory: `<button class="btn btn-primary btn-sm" id="add-product-btn">+ Add Medicine</button>`,
    suppliers: `<button class="btn btn-primary btn-sm" id="add-supplier-btn">+ Add Supplier</button>`,
    expenses: `<button class="btn btn-primary btn-sm" id="add-expense-btn">+ Add Expense</button>`,
    purchases: `<button class="btn btn-primary btn-sm" id="add-purchase-btn">+ Record Purchase</button>`,
    staff: `<button class="btn btn-primary btn-sm" id="add-staff-btn">+ Add Staff</button>`,
    customers: `<button class="btn btn-primary btn-sm" id="add-customer-btn">+ Add Customer</button>`,
  };
  document.getElementById('topbar-actions').innerHTML = actions[view] || '';
  const skeletonType = {dashboard:'dashboard',pos:'grid',inventory:'grid',expiry:'table',sales:'table',expenses:'table',purchases:'table',returns:'table',customers:'table',suppliers:'table',staff:'table',reports:'dashboard'}[view] || 'table';
  showSkeleton(skeletonType);

  const btnMap = { 'add-product-btn': openAddProduct, 'add-supplier-btn': openAddSupplier, 'add-expense-btn': openAddExpense, 'add-purchase-btn': openAddPurchase, 'add-staff-btn': openAddStaff, 'add-customer-btn': openAddCustomer };
  Object.entries(btnMap).forEach(([id, fn]) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); });

  const renders = { dashboard: renderDashboard, pos: renderPOS, inventory: renderInventory, expiry: renderExpiry, sales: renderSales, expenses: renderExpenses, purchases: renderPurchases, returns: renderReturns, customers: renderCustomers, suppliers: renderSuppliers, staff: renderStaff, reports: renderReports };
  if (renders[view]) await renders[view]();
  updateBadges();
}

function setContent(html) { document.getElementById('content').innerHTML = html; }

function skeletonCards(n = 4) {
  return `<div class="stats-grid" style="margin-bottom:16px">${Array(n).fill(0).map(() =>
    `<div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-value"></div><div class="skeleton skeleton-line" style="width:80%"></div></div>`
  ).join('')}</div>`;
}
function skeletonTable(rows = 6) {
  return `<div class="card">${Array(rows).fill(0).map(() =>
    `<div class="skeleton skeleton-row"></div>`
  ).join('')}</div>`;
}
function skeletonGrid(n = 8) {
  return `<div class="skeleton-grid">${Array(n).fill(0).map(() =>
    `<div class="skeleton skeleton-product"></div>`
  ).join('')}</div>`;
}
function showSkeleton(type = 'table') {
  if (type === 'dashboard') setContent(skeletonCards(4) + skeletonTable(4));
  else if (type === 'grid') setContent(skeletonGrid(8));
  else setContent(skeletonCards(2) + skeletonTable(5));
}

async function updateBadges() {
  try {
    const products = await getData('products');
    const lowStock = products.filter(p => p.qty <= p.min_stock).length;
    const soldOut = products.filter(p => p.qty <= 0).length;
    const expiryAlerts = products.filter(p => daysUntil(p.expiry_date) <= 90 && daysUntil(p.expiry_date) >= 0).length;
    const lb = document.getElementById('low-stock-badge');
    const eb = document.getElementById('expiry-badge');
    if (lb) { lb.textContent = soldOut ? `${lowStock} (${soldOut} out)` : lowStock; lb.style.display = lowStock ? '' : 'none'; }
    if (eb) { eb.textContent = expiryAlerts; eb.style.display = expiryAlerts ? '' : 'none'; }
    // Refresh dashboard if currently visible
    const activeView = document.querySelector('.nav-item.active')?.dataset.view;
    if (activeView === 'dashboard') renderDashboard();
  } catch (e) { }
}

// ── DASHBOARD ─────────────────────────────────────────────────
async function renderDashboard() {
  const [sales, expenses, products] = await Promise.all([getData('sales'), getData('expenses'), getData('products')]);
  const todaySales = sales.filter(s => s.date === today() && s.status === 'completed');
  const todayExp = expenses.filter(e => e.date === today());
  const todayRevenue = todaySales.reduce((a, s) => a + s.total, 0);
  const todayExpTotal = todayExp.reduce((a, e) => a + e.amount, 0);
  const todayCOGS = todaySales.reduce((a, s) => a + s.items.reduce((b, i) => { const p = products.find(x => x.id === i.product_id); return b + (p ? p.purchase_price * i.qty : 0); }, 0), 0);
  const todayProfit = todayRevenue - todayExpTotal - todayCOGS;
  const cashSales = todaySales.filter(s => s.payment === 'cash').reduce((a, s) => a + s.total, 0);
  const momoSales = todaySales.filter(s => s.payment === 'momo').reduce((a, s) => a + s.total, 0);
  const lowStock = products.filter(p => p.qty <= p.min_stock);
  const expiring = products.filter(p => daysUntil(p.expiry_date) <= 90 && daysUntil(p.expiry_date) >= 0);
  const expired = products.filter(p => daysUntil(p.expiry_date) < 0);
  const stockValue = products.reduce((a, p) => a + p.qty * p.purchase_price, 0);
  const productsSold = todaySales.reduce((a, s) => a + s.items.reduce((b, i) => b + i.qty, 0), 0);
  const days7 = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d.toISOString().split('T')[0]; });
  const chartRevenue = days7.map(d => sales.filter(s => s.date === d && s.status === 'completed').reduce((a, s) => a + s.total, 0));
  const chartExpenses = days7.map(d => expenses.filter(e => e.date === d).reduce((a, e) => a + e.amount, 0));

  setContent(`
  ${lowStock.length ? `<div class="alert alert-danger">⚠️ <strong>${lowStock.length} medicines</strong> are below minimum stock level.</div>` : ''}
  ${expiring.length ? `<div class="alert alert-warning">🗓️ <strong>${expiring.length} medicines</strong> expire within 90 days.</div>` : ''}
  ${expired.length ? `<div class="alert alert-danger">💀 <strong>${expired.length} medicines</strong> have EXPIRED — blocked from sale.</div>` : ''}
  <div class="stats-grid">
    <div class="stat-card"><div class="stat-label">Today Revenue</div><div class="stat-value">${fmt(todayRevenue)}</div><div class="stat-sub">${todaySales.length} transactions</div></div>
    <div class="stat-card warning"><div class="stat-label">Today Expenses</div><div class="stat-value">${fmt(todayExpTotal)}</div></div>
    <div class="stat-card ${todayProfit >= 0 ? '' : 'danger'}"><div class="stat-label">Est. Daily Profit</div><div class="stat-value">${fmt(todayProfit)}</div><div class="stat-sub">After COGS & expenses</div></div>
    <div class="stat-card info"><div class="stat-label">Cash Sales</div><div class="stat-value">${fmt(cashSales)}</div><div class="stat-sub">MoMo: ${fmt(momoSales)}</div></div>
    <div class="stat-card accent"><div class="stat-label">Items Sold Today</div><div class="stat-value">${productsSold}</div></div>
    <div class="stat-card"><div class="stat-label">Stock Value</div><div class="stat-value">${fmt(stockValue)}</div></div>
    <div class="stat-card danger"><div class="stat-label">Low Stock</div><div class="stat-value">${lowStock.length}</div></div>
    <div class="stat-card warning"><div class="stat-label">Expiring ≤90d</div><div class="stat-value">${expiring.length}</div></div>
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-title">7-Day Revenue vs Expenses</div><canvas id="chart-sales" height="200"></canvas></div>
    <div class="card"><div class="card-title">Today Payment Methods</div><canvas id="chart-payment" height="200"></canvas></div>
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-title">Low Stock Medicines</div>
      ${lowStock.length ? `<div class="table-wrap"><table><thead><tr><th>Medicine</th><th>Current</th><th>Min</th></tr></thead><tbody>${lowStock.map(p => `<tr><td>${p.name}</td><td class="stock-low">${p.qty}</td><td>${p.min_stock}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state" style="padding:16px"><div class="icon">✅</div>All levels healthy</div>'}
    </div>
    <div class="card"><div class="card-title">Recent Sales Today</div>
      <div class="table-wrap"><table><thead><tr><th>Receipt</th><th>Time</th><th>Amount</th><th>Method</th></tr></thead><tbody>
      ${todaySales.slice(0, 8).map(s => `<tr><td>${s.receipt_no}</td><td>${s.time}</td><td>${fmt(s.total)}</td><td><span class="badge ${s.payment === 'cash' ? 'badge-success' : 'badge-info'}">${s.payment.toUpperCase()}</span></td></tr>`).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:16px">No sales today</td></tr>'}
      </tbody></table></div>
    </div>
  </div>`);

  setTimeout(() => {
    const salesCtx = document.getElementById('chart-sales');
    const payCtx = document.getElementById('chart-payment');
    if (salesCtx) new Chart(salesCtx, { type: 'bar', data: { labels: days7.map(d => { const dt = new Date(d + 'T12:00:00'); return dt.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' }); }), datasets: [{ label: 'Revenue', data: chartRevenue, backgroundColor: 'rgba(26,122,74,.7)', borderRadius: 6 }, { label: 'Expenses', data: chartExpenses, backgroundColor: 'rgba(220,53,69,.5)', borderRadius: 6 }] }, options: { responsive: true, plugins: { legend: { position: 'top' } }, scales: { y: { beginAtZero: true } } } });
    if (payCtx) new Chart(payCtx, { type: 'doughnut', data: { labels: ['Cash', 'Mobile Money'], datasets: [{ data: [cashSales, momoSales], backgroundColor: ['#1a7a4a', '#17a2b8'], borderWidth: 0 }] }, options: { responsive: true, plugins: { legend: { position: 'bottom' } }, cutout: '60%' } });
  }, 50);
}

// ── POS ───────────────────────────────────────────────────────
async function renderPOS() {
  setContent(`<div class="pos-layout">
    <div class="pos-products">
      <div style="position:relative">
        <input type="text" id="pos-search" placeholder="🔍 Search medicine by name or barcode..." style="width:100%;padding:12px 16px;border:2px solid var(--primary);border-radius:10px;font-size:15px;outline:none;box-sizing:border-box">
        <div id="pos-suggestions" style="display:none;position:absolute;top:100%;left:0;right:0;background:var(--white);border:1.5px solid var(--border);border-radius:0 0 10px 10px;z-index:200;max-height:300px;overflow-y:auto;box-shadow:0 8px 24px rgba(0,0,0,.12)"></div>
      </div>
      <div class="pills" id="cat-pills" style="margin-top:10px"></div>
      <div id="pos-product-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-top:10px"></div>
    </div>
    <div class="pos-cart">
      <div class="pos-cart-header"><i data-lucide="shopping-cart" style="width:16px;height:16px;vertical-align:middle;margin-right:6px"></i>Cart <span id="cart-count" style="color:var(--text-muted);font-weight:400;font-size:12px"></span></div>
      <div class="pos-cart-items" id="cart-items"><div class="empty-state" style="padding:24px"><p>Cart is empty</p></div></div>
      <div class="pos-cart-footer">
        <div class="form-group" style="margin-bottom:8px"><label style="font-size:11px">Discount (GHS)</label><input type="number" id="cart-discount" value="0" min="0" style="padding:8px 10px;border:1.5px solid var(--border);border-radius:6px;width:100%;box-sizing:border-box" ${!can('give_discount') ? 'disabled' : ''}></div>
        <div class="total-line"><span>Subtotal</span><span id="cart-subtotal">GHS 0.00</span></div>
        <div class="total-line"><span>Discount</span><span id="cart-disc-line">- GHS 0.00</span></div>
        <div class="total-line grand"><span>TOTAL</span><span id="cart-total">GHS 0.00</span></div>
        <div class="form-group" style="margin:12px 0 8px"><label style="font-size:11px">Payment</label><select id="cart-payment" style="width:100%;padding:10px;border:1.5px solid var(--border);border-radius:6px;font-size:14px"><option value="cash">💵 Cash</option><option value="momo">📱 Mobile Money</option><option value="credit">📋 Credit</option></select></div>
        <button class="btn btn-primary btn-block" id="complete-sale-btn" style="padding:14px;font-size:16px;font-weight:700">✓ Complete Sale</button>
        <button class="btn btn-secondary btn-block btn-sm" id="clear-cart-btn" style="margin-top:8px">Clear Cart</button>
      </div>
    </div>
  </div>`);

  if (typeof lucide !== 'undefined') lucide.createIcons();
  const searchEl = document.getElementById('pos-search');
  searchEl.addEventListener('input', e => { renderPOSSuggestions(e.target.value); renderPOSProducts(e.target.value); });
  searchEl.addEventListener('keydown', e => { if (e.key === 'Enter') scanBarcode(e.target.value); if (e.key === 'Escape') hideSuggestions(); });
  searchEl.addEventListener('focus', e => { if (e.target.value) renderPOSSuggestions(e.target.value); });
  document.addEventListener('click', e => { if (!e.target.closest('#pos-suggestions') && e.target.id !== 'pos-search') hideSuggestions(); });
  document.getElementById('complete-sale-btn').addEventListener('click', completeSale);
  document.getElementById('clear-cart-btn').addEventListener('click', clearCart);
  document.getElementById('cart-discount').addEventListener('input', updateCartTotals);
  await renderPOSProducts('');
  renderPOSCategories();
}

function hideSuggestions() {
  const s = document.getElementById('pos-suggestions'); if (s) s.style.display = 'none';
}

async function renderPOSSuggestions(q) {
  const sugEl = document.getElementById('pos-suggestions');
  if (!sugEl || !q || q.length < 1) { hideSuggestions(); return; }
  const products = await getData('products');
  const matches = products.filter(p => !p.qty <= 0 && (
    p.name.toLowerCase().includes(q.toLowerCase()) ||
    (p.generic || '').toLowerCase().includes(q.toLowerCase()) ||
    p.barcode.includes(q)
  )).slice(0, 8);
  if (!matches.length) { hideSuggestions(); return; }
  sugEl.style.display = 'block';
  sugEl.innerHTML = matches.map(p => {
    const oos = p.qty <= 0;
    const lowStock = p.qty <= p.min_stock && p.qty > 0;
    return `<div class="pos-suggestion" data-pid="${p.id}" style="padding:12px 16px;cursor:${oos ? 'not-allowed' : 'pointer'};opacity:${oos ? .5 : 1};border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
      <div>
        <div style="font-weight:600;font-size:14px">${p.name}</div>
        <div style="font-size:11px;color:var(--text-muted)">${p.category} · ${p.dosage}</div>
      </div>
      <div style="text-align:right">
        <div style="font-weight:700;color:var(--primary)">${fmt(p.selling_price)}</div>
        <div style="font-size:11px;color:${oos ? 'var(--danger)' : lowStock ? 'var(--warning)' : 'var(--text-muted)'}">${oos ? 'Out of stock' : 'Stock: ' + p.qty}</div>
      </div>
    </div>`;
  }).join('');
  sugEl.querySelectorAll('.pos-suggestion').forEach(el => el.addEventListener('click', async () => {
    const p = (await getData('products')).find(x => x.id === parseInt(el.dataset.pid));
    if (!p || p.qty <= 0) return;
    hideSuggestions();
    document.getElementById('pos-search').value = '';
    renderPOSProducts('');
    openAddToCartModal(p);
  }));
}

function openAddToCartModal(p) {
  const lowStock = p.qty <= p.min_stock;
  openModal(p.name, `
    <div style="text-align:center;padding:8px 0 16px">
      <div style="font-size:13px;color:var(--text-muted);margin-bottom:4px">${p.category} · ${p.dosage}</div>
      <div style="font-size:28px;font-weight:800;color:var(--primary);margin:8px 0">${fmt(p.selling_price)}</div>
      ${lowStock ? `<div style="font-size:12px;color:var(--warning);margin-bottom:8px">⚠️ Low stock — only ${p.qty} left</div>` : `<div style="font-size:12px;color:var(--text-muted);margin-bottom:8px">Available: ${p.qty}</div>`}
    </div>
    <div style="display:flex;align-items:center;justify-content:center;gap:16px;margin:8px 0">
      <button id="atc-minus" style="width:44px;height:44px;border-radius:50%;border:2px solid var(--primary);background:transparent;color:var(--primary);font-size:22px;cursor:pointer;display:flex;align-items:center;justify-content:center">−</button>
      <input id="atc-qty" type="number" value="1" min="1" max="${p.qty}" style="width:70px;text-align:center;font-size:24px;font-weight:700;padding:8px;border:2px solid var(--border);border-radius:8px">
      <button id="atc-plus" style="width:44px;height:44px;border-radius:50%;border:2px solid var(--primary);background:var(--primary);color:#fff;font-size:22px;cursor:pointer;display:flex;align-items:center;justify-content:center">+</button>
    </div>
    <div id="atc-subtotal" style="text-align:center;font-size:13px;color:var(--text-muted);margin-top:8px">Subtotal: ${fmt(p.selling_price)}</div>`,
    `<button class="btn btn-secondary" id="atc-cancel">Cancel</button>
     <button class="btn btn-primary" id="atc-add" style="min-width:120px">Add to Cart</button>`
  );
  const qtyEl = () => document.getElementById('atc-qty');
  const updateSub = () => { const q = parseInt(qtyEl().value)||1; document.getElementById('atc-subtotal').textContent = 'Subtotal: ' + fmt(q * p.selling_price); };
  document.getElementById('atc-minus').addEventListener('click', () => { qtyEl().value = Math.max(1, (parseInt(qtyEl().value)||1) - 1); updateSub(); });
  document.getElementById('atc-plus').addEventListener('click', () => { qtyEl().value = Math.min(p.qty, (parseInt(qtyEl().value)||1) + 1); updateSub(); });
  document.getElementById('atc-qty').addEventListener('input', updateSub);
  document.getElementById('atc-cancel').addEventListener('click', closeModal);
  document.getElementById('atc-add').addEventListener('click', () => {
    const qty = Math.max(1, Math.min(parseInt(qtyEl().value)||1, p.qty));
    addToCartQty(p, qty);
    closeModal();
    notify(`${p.name} ×${qty} added`, 'success');
  });
}

function addToCartQty(product, qty) {
  const existing = cart.find(i => i.product_id === product.id);
  if (existing) {
    const newQty = Math.min(existing.qty + qty, product.qty);
    existing.qty = newQty; existing.subtotal = newQty * existing.unit_price;
  } else {
    cart.push({ product_id: product.id, name: product.name, qty, unit_price: product.selling_price, subtotal: qty * product.selling_price });
  }
  renderCartItems(); updateCartTotals();
}

async function renderPOSCategories() {
  const products = await getData('products');
  const cats = ['All', ...new Set(products.map(p => p.category))];
  const el = document.getElementById('cat-pills');
  if (!el) return;
  el.innerHTML = cats.map(c => `<div class="pill ${c === 'All' ? 'active' : ''}" data-cat="${c}">${c}</div>`).join('');
  el.querySelectorAll('.pill').forEach(pill => pill.addEventListener('click', () => {
    currentCategory = pill.dataset.cat;
    el.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    renderPOSProducts(document.getElementById('pos-search')?.value || '');
  }));
}

async function renderPOSProducts(q) {
  const products = await getData('products');
  const filtered = products.filter(p => {
    const mc = currentCategory === 'All' || p.category === currentCategory;
    const mq = !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.barcode.includes(q) || (p.generic || '').toLowerCase().includes(q.toLowerCase());
    return mc && mq;
  });
  const grid = document.getElementById('pos-product-grid');
  if (!grid) return;
  grid.innerHTML = filtered.map(p => {
    const isExpired = daysUntil(p.expiry_date) < 0;
    const isOOS = p.qty <= 0;
    const disabled = isExpired || isOOS;
    return `<div data-pid="${p.id}" style="background:${disabled ? '#f8f9fa' : 'var(--white)'};border:1.5px solid ${isExpired ? 'var(--danger)' : p.qty <= p.min_stock ? 'var(--warning)' : 'var(--border)'};border-radius:10px;padding:12px;cursor:${disabled ? 'not-allowed' : 'pointer'};opacity:${disabled ? .6 : 1};transition:.15s">
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:2px">${p.category}</div>
      <div style="font-weight:700;font-size:13px;line-height:1.3;margin-bottom:4px">${p.name}</div>
      <div style="font-size:11px;color:var(--text-muted)">${p.dosage}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
        <span style="font-weight:800;color:var(--primary)">${fmt(p.selling_price)}</span>
        <span style="font-size:11px;color:${p.qty <= p.min_stock ? 'var(--danger)' : 'var(--text-muted)'}">
          ${isExpired ? 'EXPIRED' : isOOS ? 'OUT' : 'Qty: ' + p.qty}
        </span>
      </div>
    </div>`;
  }).join('') || '<div class="empty-state" style="grid-column:1/-1"><div class="icon">🔍</div><p>No products found</p></div>';

  grid.querySelectorAll('[data-pid]').forEach(card => {
    card.addEventListener('click', async () => {
      const p = (await getData('products')).find(x => x.id === parseInt(card.dataset.pid));
      if (!p || daysUntil(p.expiry_date) < 0 || p.qty <= 0) return;
      openAddToCartModal(p);
    });
  });
}

async function scanBarcode(val) {
  const p = (await getData('products')).find(x => x.barcode === val);
  if (p) { addToCart(p); document.getElementById('pos-search').value = ''; await renderPOSProducts(''); }
}

function addToCart(product) {
  const existing = cart.find(i => i.product_id === product.id);
  if (existing) {
    if (existing.qty >= product.qty) { notify('Not enough stock!', 'danger'); return; }
    existing.qty++; existing.subtotal = existing.qty * existing.unit_price;
  } else {
    cart.push({ product_id: product.id, name: product.name, qty: 1, unit_price: product.selling_price, subtotal: product.selling_price });
  }
  renderCartItems(); updateCartTotals();
}

function renderCartItems() {
  const c = document.getElementById('cart-items');
  if (!c) return;
  if (!cart.length) {
    c.innerHTML = '<div class="empty-state" style="padding:24px"><div class="icon">🛒</div><p>Cart is empty</p></div>';
    const cc = document.getElementById('cart-count'); if (cc) cc.textContent = '';
    return;
  }
  const cc = document.getElementById('cart-count'); if (cc) cc.textContent = `(${cart.reduce((a, i) => a + i.qty, 0)} items)`;
  c.innerHTML = cart.map((item, idx) => `<div class="cart-item">
    <div style="flex:1"><div class="cart-item-name">${item.name}</div><div class="cart-item-price">${fmt(item.unit_price)} · Total: ${fmt(item.subtotal)}</div></div>
    <div class="qty-ctrl">
      <button class="qty-btn" data-idx="${idx}" data-delta="-1">−</button>
      <span style="min-width:24px;text-align:center;font-weight:700">${item.qty}</span>
      <button class="qty-btn" data-idx="${idx}" data-delta="1">+</button>
      <button class="qty-btn" data-remove="${idx}" style="color:var(--danger);border-color:var(--danger)">✕</button>
    </div>
  </div>`).join('');
  c.querySelectorAll('[data-delta]').forEach(btn => btn.addEventListener('click', () => changeQty(parseInt(btn.dataset.idx), parseInt(btn.dataset.delta))));
  c.querySelectorAll('[data-remove]').forEach(btn => btn.addEventListener('click', () => { cart.splice(parseInt(btn.dataset.remove), 1); renderCartItems(); updateCartTotals(); }));
}

async function changeQty(idx, delta) {
  const item = cart[idx];
  const products = await getData('products');
  const p = products.find(x => x.id === item.product_id);
  item.qty = Math.max(1, Math.min(item.qty + delta, p ? p.qty : item.qty));
  item.subtotal = item.qty * item.unit_price;
  renderCartItems(); updateCartTotals();
}

function clearCart() { cart = []; renderCartItems(); updateCartTotals(); }

function updateCartTotals() {
  const subtotal = cart.reduce((a, i) => a + i.subtotal, 0);
  const discount = parseFloat(document.getElementById('cart-discount')?.value || 0) || 0;
  const total = Math.max(0, subtotal - discount);
  const cs = document.getElementById('cart-subtotal'); if (cs) cs.textContent = fmt(subtotal);
  const cd = document.getElementById('cart-disc-line'); if (cd) cd.textContent = '- ' + fmt(discount);
  const ct = document.getElementById('cart-total'); if (ct) ct.textContent = fmt(total);
}

async function completeSale() {
  if (!cart.length) { notify('Cart is empty!', 'danger'); return; }
  const discount = parseFloat(document.getElementById('cart-discount')?.value || 0) || 0;
  const payment = document.getElementById('cart-payment')?.value || 'cash';
  const subtotal = cart.reduce((a, i) => a + i.subtotal, 0);
  const total = Math.max(0, subtotal - discount);
  const sales = await getData('sales');
  const receiptNo = 'RCP' + String(sales.length + 1).padStart(4, '0');
  const sale = { date: today(), time: new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' }), items: [...cart], subtotal, discount, total, payment, staff_id: currentUser.id, staff_name: currentUser.name, receipt_no: receiptNo, status: 'completed' };
  const btn = document.getElementById('complete-sale-btn');
  btn.textContent = 'Processing...'; btn.disabled = true;
  try {
    const saved = await api('/api/sales', 'POST', sale);
    invalidate('sales', 'products');
    clearCart();
    notify('Sale ' + receiptNo + ' — ' + fmt(total), 'success');
    showReceiptModal(saved);
    await renderPOSProducts('');
    updateBadges();
  } catch (e) { notify(e.message, 'danger'); }
  btn.textContent = '✓ Complete Sale'; btn.disabled = false;
}

function showReceiptModal(sale) {
  const lines = sale.items.map(i => (i.name.substring(0, 22) + '                      ').substring(0, 22) + String(i.qty).padStart(3) + '  x  ' + fmt(i.unit_price).padStart(10) + '  =  ' + fmt(i.subtotal).padStart(12)).join('\n');
  const receiptHtml = `<div class="receipt" id="printable-receipt">OverMed Pharmacy
==================================================
Receipt: ${sale.receipt_no}
Date: ${sale.date}   Time: ${sale.time}
Staff: ${sale.staff_name}
--------------------------------------------------
${lines}
--------------------------------------------------
Subtotal:                              ${fmt(sale.subtotal).padStart(10)}
${sale.discount > 0 ? 'Discount:                             -' + fmt(sale.discount).padStart(10) : ''}
TOTAL:                                 ${fmt(sale.total).padStart(10)}
Payment: ${sale.payment.toUpperCase()}
==================================================
Thank you for your purchase!</div>`;
  openModal('Receipt — ' + sale.receipt_no, receiptHtml,
    `<button class="btn btn-secondary" id="rcpt-close">Close</button>
     <button class="btn btn-primary" id="rcpt-print"><i data-lucide="printer" style="width:14px;height:14px;vertical-align:middle;margin-right:4px"></i>Print Receipt</button>`
  );
  document.getElementById('rcpt-close').addEventListener('click', closeModal);
  document.getElementById('rcpt-print').addEventListener('click', () => printReceipt(sale));
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function printReceipt(sale) {
  const lines = sale.items.map(i => `<tr><td>${i.name}</td><td style="text-align:center">${i.qty}</td><td style="text-align:right">${fmt(i.unit_price)}</td><td style="text-align:right">${fmt(i.subtotal)}</td></tr>`).join('');
  const win = window.open('', '_blank', 'width=400,height=600');
  win.document.write(`<!DOCTYPE html><html><head><title>Receipt ${sale.receipt_no}</title>
  <style>
    body{font-family:'Courier New',monospace;font-size:12px;margin:0;padding:16px;width:300px}
    h2{text-align:center;font-size:16px;margin:0 0 4px}
    .sub{text-align:center;font-size:11px;color:#555;margin-bottom:12px}
    hr{border:none;border-top:1px dashed #000;margin:8px 0}
    table{width:100%;border-collapse:collapse}
    td{padding:3px 0;font-size:11px}
    .totals td{font-size:12px}
    .grand td{font-weight:bold;font-size:14px;border-top:1px solid #000;padding-top:4px}
    .footer{text-align:center;margin-top:12px;font-size:11px}
    @media print{body{margin:0;padding:8px}}
  </style></head><body>
  <h2>OverMed Pharmacy</h2>
  <div class="sub">Receipt: ${sale.receipt_no}<br>${sale.date} ${sale.time}<br>Staff: ${sale.staff_name}</div>
  <hr>
  <table><thead><tr><td><b>Item</b></td><td style="text-align:center"><b>Qty</b></td><td style="text-align:right"><b>Price</b></td><td style="text-align:right"><b>Total</b></td></tr></thead>
  <tbody>${lines}</tbody></table>
  <hr>
  <table class="totals">
    <tr><td>Subtotal</td><td style="text-align:right">${fmt(sale.subtotal)}</td></tr>
    ${sale.discount > 0 ? `<tr><td>Discount</td><td style="text-align:right">-${fmt(sale.discount)}</td></tr>` : ''}
  </table>
  <table class="grand"><tr><td>TOTAL</td><td style="text-align:right">${fmt(sale.total)}</td></tr></table>
  <div class="footer">Payment: ${sale.payment.toUpperCase()}<br><br>Thank you for your purchase!<br>OverMed Pharmacy</div>
  <script>window.onload=()=>{window.print();window.onafterprint=()=>window.close();}<\/script>
  </body></html>`);
  win.document.close();
}

// ── INVENTORY ─────────────────────────────────────────────────
async function renderInventory() {
  const products = await getData('products');
  const cats = ['All', ...new Set(products.map(p => p.category))];
  const filtered = products.filter(p => {
    const mq = !invSearch || p.name.toLowerCase().includes(invSearch.toLowerCase()) || p.barcode.includes(invSearch) || (p.generic || '').toLowerCase().includes(invSearch.toLowerCase());
    const mc = invCategory === 'All' || p.category === invCategory;
    return mq && mc;
  });
  setContent(`
  <div class="search-bar"><input type="text" id="inv-search" placeholder="Search by name, barcode or generic..." value="${invSearch}"></div>
  <div class="pills">${cats.map(cat => `<div class="pill ${invCategory === cat ? 'active' : ''}" data-icat="${cat}">${cat}</div>`).join('')}</div>
  <div style="margin-bottom:12px;font-size:13px;color:var(--text-muted)">${filtered.length} products &nbsp;·&nbsp; Stock value: ${fmt(filtered.reduce((a, p) => a + p.qty * p.purchase_price, 0))}</div>
  <div class="table-wrap"><table><thead><tr><th>Medicine</th><th>Category / Dosage</th><th>Batch</th><th>Expiry</th><th>Stock</th><th>Sell Price</th><th>Actions</th></tr></thead><tbody>
  ${filtered.map(p => `<tr class="${expiryClass(p.expiry_date)}">
    <td><div style="font-weight:700">${p.name}</div><div style="font-size:11px;color:var(--text-muted)">${p.brand} · ${p.generic || '—'}</div><div style="font-size:10px;color:var(--text-muted)">${p.barcode}</div></td>
    <td><span class="badge badge-secondary">${p.category}</span><br><small>${p.dosage}</small></td>
    <td>${p.batch || '—'}</td>
    <td>${expiryBadge(p.expiry_date)}<br><small>${p.expiry_date}</small></td>
    <td><span class="${p.qty <= p.min_stock ? 'stock-low' : ''}">${p.qty}</span> / min ${p.min_stock}
      <div class="progress" style="width:60px;margin-top:4px"><div class="progress-bar ${p.qty <= p.min_stock ? 'danger' : p.qty <= p.min_stock * 1.5 ? 'warning' : ''}" style="width:${Math.min(100, Math.round(p.qty / p.min_stock * 100))}%"></div></div>
    </td>
    <td>${fmt(p.selling_price)}<br><small style="color:var(--text-muted)">Cost: ${fmt(p.purchase_price)}</small></td>
    <td><button class="btn btn-sm btn-outline" data-edit="${p.id}">Edit</button></td>
  </tr>`).join('') || '<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted)">No products found</td></tr>'}
  </tbody></table></div>`);

  document.getElementById('inv-search').addEventListener('input', e => { invSearch = e.target.value; renderInventory(); });
  document.querySelectorAll('[data-icat]').forEach(el => el.addEventListener('click', () => { invCategory = el.dataset.icat; renderInventory(); }));
  document.querySelectorAll('[data-edit]').forEach(el => el.addEventListener('click', () => openEditProduct(parseInt(el.dataset.edit))));
}

async function productForm(p = null) {
  const suppliers = await getData('suppliers');
  return `<div class="grid-2">
    <div class="form-group"><label>Name *</label><input type="text" id="pf-name" value="${p?.name || ''}"></div>
    <div class="form-group"><label>Brand</label><input type="text" id="pf-brand" value="${p?.brand || ''}"></div>
    <div class="form-group"><label>Generic Name</label><input type="text" id="pf-generic" value="${p?.generic || ''}"></div>
    <div class="form-group"><label>Category</label><select id="pf-category">${['Analgesic', 'Antibiotic', 'Antihistamine', 'Antifungal', 'Antiviral', 'Rehydration', 'Respiratory', 'Topical', 'Vitamin', 'Surgical', 'Contraceptive', 'Diabetic', 'Cardiovascular', 'Other'].map(c => `<option ${p?.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    <div class="form-group"><label>Dosage Form</label><select id="pf-dosage">${['Tablet', 'Capsule', 'Liquid', 'Cream', 'Powder', 'Bandage', 'Gauze', 'Cotton', 'Soap', 'Injection', 'Drop', 'Spray', 'Other'].map(d => `<option ${p?.dosage === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
    <div class="form-group"><label>Batch No</label><input type="text" id="pf-batch" value="${p?.batch || ''}"></div>
    <div class="form-group"><label>Manufacture Date</label><input type="date" id="pf-mfg" value="${p?.mfg_date || ''}"></div>
    <div class="form-group"><label>Expiry Date *</label><input type="date" id="pf-expiry" value="${p?.expiry_date || ''}"></div>
    <div class="form-group"><label>Purchase Price (GHS)</label><input type="number" id="pf-purchase" value="${p?.purchase_price || ''}" step="0.01"></div>
    <div class="form-group"><label>Selling Price (GHS)</label><input type="number" id="pf-selling" value="${p?.selling_price || ''}" step="0.01"></div>
    <div class="form-group"><label>Current Stock</label><input type="number" id="pf-qty" value="${p?.qty || 0}"></div>
    <div class="form-group"><label>Min Stock Level</label><input type="number" id="pf-min" value="${p?.min_stock || 10}"></div>
    <div class="form-group"><label>Barcode / QR Code</label><input type="text" id="pf-barcode" value="${p?.barcode || ''}"></div>
    <div class="form-group"><label>Supplier</label><select id="pf-supplier"><option value="">-- Select --</option>${suppliers.map(s => `<option value="${s.id}" ${p?.supplier_id === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}</select></div>
  </div>`;
}

async function openAddProduct() {
  openModal('Add Medicine', await productForm());
  document.getElementById('modal-footer').innerHTML = '<button class="btn btn-secondary" id="pf-cancel">Cancel</button><button class="btn btn-primary" id="pf-save">Save Medicine</button>';
  document.getElementById('pf-cancel').addEventListener('click', closeModal);
  document.getElementById('pf-save').addEventListener('click', () => saveProduct(null));
}

async function openEditProduct(id) {
  const p = (await getData('products')).find(x => x.id === id);
  if (!p) return;
  openModal('Edit — ' + p.name, await productForm(p));
  document.getElementById('modal-footer').innerHTML = `<button class="btn btn-secondary" id="pf-cancel">Cancel</button>${can('manage_inventory') ? `<button class="btn btn-danger" id="pf-delete">Delete</button>` : ''}<button class="btn btn-primary" id="pf-save">Update</button>`;
  document.getElementById('pf-cancel').addEventListener('click', closeModal);
  document.getElementById('pf-save').addEventListener('click', () => saveProduct(id));
  document.getElementById('pf-delete')?.addEventListener('click', () => deleteProduct(id));
}

async function saveProduct(id) {
  const name = document.getElementById('pf-name').value.trim();
  const expiry = document.getElementById('pf-expiry').value;
  if (!name || !expiry) { notify('Name and expiry date are required', 'danger'); return; }
  const data = { name, brand: document.getElementById('pf-brand').value, generic: document.getElementById('pf-generic').value, category: document.getElementById('pf-category').value, dosage: document.getElementById('pf-dosage').value, batch: document.getElementById('pf-batch').value, mfg_date: document.getElementById('pf-mfg').value, expiry_date: expiry, purchase_price: parseFloat(document.getElementById('pf-purchase').value) || 0, selling_price: parseFloat(document.getElementById('pf-selling').value) || 0, qty: parseInt(document.getElementById('pf-qty').value) || 0, min_stock: parseInt(document.getElementById('pf-min').value) || 10, barcode: document.getElementById('pf-barcode').value, supplier_id: parseInt(document.getElementById('pf-supplier').value) || null, last_sold: '' };
  try {
    if (id) await api('/api/products', 'PUT', { ...data, id });
    else await api('/api/products', 'POST', data);
    invalidate('products'); closeModal(); await renderInventory(); updateBadges();
    notify(id ? 'Medicine updated!' : 'Medicine added!', 'success');
  } catch (e) { notify(e.message, 'danger'); }
}

async function deleteProduct(id) {
  if (!confirm('Delete this medicine?')) return;
  try { await api('/api/products', 'DELETE', { id }); invalidate('products'); closeModal(); await renderInventory(); notify('Deleted', 'info'); } catch (e) { notify(e.message, 'danger'); }
}

// ── EXPIRY ────────────────────────────────────────────────────
async function renderExpiry() {
  const products = await getData('products');
  const groups = { expired: products.filter(p => daysUntil(p.expiry_date) < 0), critical: products.filter(p => daysUntil(p.expiry_date) >= 0 && daysUntil(p.expiry_date) <= 30), warning: products.filter(p => daysUntil(p.expiry_date) > 30 && daysUntil(p.expiry_date) <= 60), alert: products.filter(p => daysUntil(p.expiry_date) > 60 && daysUntil(p.expiry_date) <= 90) };
  const tbl = arr => `<div class="table-wrap"><table><thead><tr><th>Medicine</th><th>Batch</th><th>Expiry</th><th>Days Left</th><th>Qty</th></tr></thead><tbody>${arr.map(p => `<tr class="${expiryClass(p.expiry_date)}"><td><strong>${p.name}</strong><br><small>${p.brand}</small></td><td>${p.batch}</td><td>${p.expiry_date}</td><td>${expiryBadge(p.expiry_date)}</td><td>${p.qty}</td></tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:16px">None</td></tr>'}</tbody></table></div>`;
  setContent(`
  <div class="stats-grid">
    <div class="stat-card danger"><div class="stat-label">Expired</div><div class="stat-value">${groups.expired.length}</div><div class="stat-sub">Blocked from sale</div></div>
    <div class="stat-card danger"><div class="stat-label">≤ 30 Days</div><div class="stat-value">${groups.critical.length}</div></div>
    <div class="stat-card warning"><div class="stat-label">31–60 Days</div><div class="stat-value">${groups.warning.length}</div></div>
    <div class="stat-card info"><div class="stat-label">61–90 Days</div><div class="stat-value">${groups.alert.length}</div></div>
  </div>
  ${groups.expired.length ? `<div class="card"><div class="card-title" style="color:var(--danger)">🚫 Expired — Cannot Be Sold</div>${tbl(groups.expired)}</div>` : ''}
  ${groups.critical.length ? `<div class="card"><div class="card-title" style="color:var(--danger)">⚠️ Expire Within 30 Days</div>${tbl(groups.critical)}</div>` : ''}
  ${groups.warning.length ? `<div class="card"><div class="card-title" style="color:var(--warning)">🕐 Expire Within 31–60 Days</div>${tbl(groups.warning)}</div>` : ''}
  ${groups.alert.length ? `<div class="card"><div class="card-title" style="color:var(--info)">📅 Expire Within 61–90 Days</div>${tbl(groups.alert)}</div>` : ''}
  ${!Object.values(groups).some(g => g.length) ? '<div class="empty-state"><div class="icon">✅</div><p>No expiry alerts in the next 90 days</p></div>' : ''}`);
}

// ── SALES ─────────────────────────────────────────────────────
async function renderSales() {
  let sales = await getData('sales');
  const now = new Date();
  if (salesFilter === 'today') sales = sales.filter(s => s.date === today());
  else if (salesFilter === 'week') { const w = new Date(now - 7 * 86400000).toISOString().split('T')[0]; sales = sales.filter(s => s.date >= w); }
  else if (salesFilter === 'month') { const m = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]; sales = sales.filter(s => s.date >= m); }
  const completed = sales.filter(s => s.status === 'completed');
  const total = completed.reduce((a, s) => a + s.total, 0);
  const cash = completed.filter(s => s.payment === 'cash').reduce((a, s) => a + s.total, 0);
  const momo = completed.filter(s => s.payment === 'momo').reduce((a, s) => a + s.total, 0);
  setContent(`
  <div class="pills">${['today', 'week', 'month', 'all'].map(f => `<div class="pill ${salesFilter === f ? 'active' : ''}" data-sf="${f}">${f === 'today' ? 'Today' : f === 'week' ? 'Last 7 Days' : f === 'month' ? 'This Month' : 'All Time'}</div>`).join('')}</div>
  <div class="stats-grid">
    <div class="stat-card"><div class="stat-label">Revenue</div><div class="stat-value">${fmt(total)}</div></div>
    <div class="stat-card info"><div class="stat-label">Cash</div><div class="stat-value">${fmt(cash)}</div></div>
    <div class="stat-card accent"><div class="stat-label">Mobile Money</div><div class="stat-value">${fmt(momo)}</div></div>
    <div class="stat-card"><div class="stat-label">Transactions</div><div class="stat-value">${completed.length}</div></div>
  </div>
  <div class="table-wrap"><table><thead><tr><th>Receipt</th><th>Date</th><th>Time</th><th>Items</th><th>Total</th><th>Payment</th><th>Staff</th><th>Status</th><th>Actions</th></tr></thead><tbody>
  ${[...sales].reverse().map(s => `<tr>
    <td><strong>${s.receipt_no}</strong></td><td>${s.date}</td><td>${s.time}</td>
    <td><small>${(s.items || []).map(i => i.name + '×' + i.qty).join(', ')}</small></td>
    <td><strong>${fmt(s.total)}</strong></td>
    <td><span class="badge ${s.payment === 'cash' ? 'badge-success' : s.payment === 'momo' ? 'badge-info' : 'badge-warning'}">${s.payment.toUpperCase()}</span></td>
    <td>${s.staff_name}</td>
    <td><span class="badge ${s.status === 'returned' ? 'badge-warning' : 'badge-success'}">${s.status.toUpperCase()}</span></td>
    <td style="white-space:nowrap">
      <button class="btn btn-sm btn-outline" data-rcpt='${JSON.stringify(s).replace(/'/g, "&#39;")}'>Receipt</button>
      ${can('process_return') && s.status === 'completed' ? `<button class="btn btn-sm btn-warning" data-return="${s.id}" style="margin-left:4px">Return</button>` : ''}
    </td>
  </tr>`).join('') || '<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-muted)">No sales found</td></tr>'}
  </tbody></table></div>`);
  document.querySelectorAll('[data-sf]').forEach(el => el.addEventListener('click', () => { salesFilter = el.dataset.sf; renderSales(); }));
  document.querySelectorAll('[data-rcpt]').forEach(el => el.addEventListener('click', () => showReceiptModal(JSON.parse(el.dataset.rcpt.replace(/&#39;/g, "'")))));
  document.querySelectorAll('[data-return]').forEach(el => el.addEventListener('click', () => processReturn(parseInt(el.dataset.return))));
}

async function processReturn(saleId) {
  if (!confirm('Process return and restock all items?')) return;
  try {
    await api('/api/sales', 'PUT', { saleId, action: 'return', staffId: currentUser.id, staffName: currentUser.name });
    invalidate('sales', 'products', 'returns');
    notify('Return processed — items restocked', 'success');
    renderSales(); updateBadges();
  } catch (e) { notify(e.message, 'danger'); }
}

// ── EXPENSES ──────────────────────────────────────────────────
async function renderExpenses() {
  const [expenses, staff] = await Promise.all([getData('expenses'), getData('staff')]);
  const todayTotal = expenses.filter(e => e.date === today()).reduce((a, e) => a + e.amount, 0);
  setContent(`
  <div class="stats-grid">
    <div class="stat-card warning"><div class="stat-label">Today's Expenses</div><div class="stat-value">${fmt(todayTotal)}</div></div>
    <div class="stat-card"><div class="stat-label">Total All Time</div><div class="stat-value">${fmt(expenses.reduce((a, e) => a + e.amount, 0))}</div></div>
  </div>
  <div class="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Amount</th><th>Staff</th><th>Actions</th></tr></thead><tbody>
  ${[...expenses].reverse().map(e => `<tr><td>${e.date}</td><td>${e.description}</td><td><span class="badge badge-secondary">${e.category}</span></td><td><strong>${fmt(e.amount)}</strong></td><td>${staff.find(s => s.id === e.staff_id)?.name || '—'}</td><td>${can('manage_expenses') ? `<button class="btn btn-sm btn-danger" data-del="${e.id}">Delete</button>` : '—'}</td></tr>`).join('') || '<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-muted)">No expenses</td></tr>'}
  </tbody></table></div>`);
  document.querySelectorAll('[data-del]').forEach(el => el.addEventListener('click', () => deleteExpense(parseInt(el.dataset.del))));
}

function openAddExpense() {
  openModal('Add Expense', `<div class="form-group"><label>Date</label><input type="date" id="ef-date" value="${today()}"></div>
  <div class="form-group"><label>Description</label><input type="text" id="ef-desc" placeholder="e.g. Electricity bill"></div>
  <div class="form-group"><label>Category</label><select id="ef-cat"><option>Utilities</option><option>Rent</option><option>Supplies</option><option>Salaries</option><option>Transport</option><option>Maintenance</option><option>Other</option></select></div>
  <div class="form-group"><label>Amount (GHS)</label><input type="number" id="ef-amount" step="0.01" min="0"></div>`);
  document.getElementById('modal-footer').innerHTML = '<button class="btn btn-secondary" id="ef-cancel">Cancel</button><button class="btn btn-primary" id="ef-save">Save</button>';
  document.getElementById('ef-cancel').addEventListener('click', closeModal);
  document.getElementById('ef-save').addEventListener('click', saveExpense);
}

async function saveExpense() {
  const desc = document.getElementById('ef-desc').value.trim(); const amount = parseFloat(document.getElementById('ef-amount').value) || 0;
  if (!desc || !amount) { notify('All fields required', 'danger'); return; }
  try { await api('/api/expenses', 'POST', { date: document.getElementById('ef-date').value, description: desc, category: document.getElementById('ef-cat').value, amount, staff_id: currentUser.id }); invalidate('expenses'); closeModal(); await renderExpenses(); notify('Saved', 'success'); } catch (e) { notify(e.message, 'danger'); }
}
async function deleteExpense(id) { if (!confirm('Delete?')) return; try { await api('/api/expenses', 'DELETE', { id }); invalidate('expenses'); await renderExpenses(); notify('Deleted', 'info'); } catch (e) { notify(e.message, 'danger'); } }

// ── PURCHASES ─────────────────────────────────────────────────
async function renderPurchases() {
  const purchases = await getData('purchases');
  setContent(`
  <div class="stats-grid"><div class="stat-card"><div class="stat-label">Total Purchases</div><div class="stat-value">${fmt(purchases.reduce((a, p) => a + p.total, 0))}</div><div class="stat-sub">${purchases.length} orders</div></div></div>
  <div class="table-wrap"><table><thead><tr><th>Date</th><th>Supplier</th><th>Invoice</th><th>Items</th><th>Total</th></tr></thead><tbody>
  ${[...purchases].reverse().map(p => `<tr><td>${p.date}</td><td>${p.supplier_name}</td><td>${p.invoice || '—'}</td><td><small>${p.items.map(i => i.name + '×' + i.qty).join(', ')}</small></td><td><strong>${fmt(p.total)}</strong></td></tr>`).join('') || '<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--text-muted)">No purchases</td></tr>'}
  </tbody></table></div>`);
}

async function openAddPurchase() {
  const [suppliers, products] = await Promise.all([getData('suppliers'), getData('products')]);
  openModal('Record Purchase', `<div class="form-group"><label>Date</label><input type="date" id="pur-date" value="${today()}"></div>
  <div class="form-group"><label>Supplier</label><select id="pur-supplier"><option value="">Select supplier</option>${suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}</select></div>
  <div class="form-group"><label>Invoice No.</label><input type="text" id="pur-invoice"></div>
  <div style="font-weight:700;margin-bottom:8px;font-size:13px">Items</div>
  <div class="grid-3" style="margin-bottom:8px">
    <select id="pur-prod" style="padding:8px;border:1.5px solid var(--border);border-radius:6px"><option value="">Product</option>${products.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select>
    <input type="number" id="pur-qty" placeholder="Qty" min="1" style="padding:8px;border:1.5px solid var(--border);border-radius:6px">
    <input type="number" id="pur-cost" placeholder="Unit cost" step="0.01" style="padding:8px;border:1.5px solid var(--border);border-radius:6px">
  </div>
  <button class="btn btn-outline btn-sm" id="add-pur-item">+ Add Item</button>
  <div id="pur-items-list" style="margin-top:12px"></div>`);
  _purItems = [];
  document.getElementById('add-pur-item').addEventListener('click', addPurchaseItem);
  document.getElementById('modal-footer').innerHTML = '<button class="btn btn-secondary" id="pur-cancel">Cancel</button><button class="btn btn-primary" id="pur-save">Save Purchase</button>';
  document.getElementById('pur-cancel').addEventListener('click', closeModal);
  document.getElementById('pur-save').addEventListener('click', savePurchase);
}

async function addPurchaseItem() {
  const pid = parseInt(document.getElementById('pur-prod').value);
  const qty = parseInt(document.getElementById('pur-qty').value) || 0;
  const cost = parseFloat(document.getElementById('pur-cost').value) || 0;
  if (!pid || !qty || !cost) { notify('Select product and enter qty / cost', 'danger'); return; }
  const products = await getData('products');
  const p = products.find(x => x.id === pid);
  _purItems.push({ product_id: pid, name: p?.name || '', qty, unit_cost: cost, subtotal: qty * cost });
  document.getElementById('pur-items-list').innerHTML = _purItems.map(i => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)"><span>${i.name} × ${i.qty}</span><span>${fmt(i.subtotal)}</span></div>`).join('');
}

async function savePurchase() {
  const suppId = parseInt(document.getElementById('pur-supplier').value);
  if (!suppId) { notify('Select supplier', 'danger'); return; }
  if (!_purItems.length) { notify('Add at least one item', 'danger'); return; }
  const suppliers = await getData('suppliers');
  const supp = suppliers.find(s => s.id === suppId);
  try {
    await api('/api/purchases', 'POST', { date: document.getElementById('pur-date').value, supplier_id: suppId, supplier_name: supp?.name || '', items: _purItems, total: _purItems.reduce((a, i) => a + i.subtotal, 0), invoice: document.getElementById('pur-invoice').value, staff_id: currentUser.id });
    invalidate('purchases', 'products'); _purItems = []; closeModal(); await renderPurchases(); notify('Purchase saved & stock updated!', 'success'); updateBadges();
  } catch (e) { notify(e.message, 'danger'); }
}

// ── RETURNS ───────────────────────────────────────────────────
async function renderReturns() {
  const returns = await getData('returns');
  setContent(`<div class="table-wrap"><table><thead><tr><th>Date</th><th>Receipt</th><th>Value</th><th>Processed By</th></tr></thead><tbody>
  ${[...returns].reverse().map(r => `<tr><td>${r.date}</td><td>${r.receipt_no}</td><td>${fmt(r.total)}</td><td>${r.staff_name}</td></tr>`).join('') || '<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--text-muted)">No returns yet</td></tr>'}
  </tbody></table></div>`);
}

// ── CUSTOMERS ─────────────────────────────────────────────────
async function renderCustomers() {
  const customers = await getData('customers');
  setContent(`
  <div class="stats-grid">
    <div class="stat-card warning"><div class="stat-label">Outstanding Credit</div><div class="stat-value">${fmt(customers.reduce((a, c) => a + c.balance, 0))}</div></div>
    <div class="stat-card"><div class="stat-label">On Credit</div><div class="stat-value">${customers.filter(c => c.balance > 0).length}</div></div>
  </div>
  <div class="table-wrap"><table><thead><tr><th>Name</th><th>Contact</th><th>Balance</th><th>Notes</th><th>Actions</th></tr></thead><tbody>
  ${customers.map(c => `<tr><td><strong>${c.name}</strong></td><td>${c.contact || '—'}</td><td><span class="${c.balance > 0 ? 'text-danger fw-bold' : ''}">${fmt(c.balance)}</span></td><td>${c.notes || '—'}</td><td><button class="btn btn-sm btn-outline" data-ec="${c.id}">Edit</button><button class="btn btn-sm btn-primary" data-pay="${c.id}" style="margin-left:4px">Pay</button></td></tr>`).join('') || '<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--text-muted)">No customers</td></tr>'}
  </tbody></table></div>`);
  document.querySelectorAll('[data-ec]').forEach(el => el.addEventListener('click', () => openEditCustomer(parseInt(el.dataset.ec))));
  document.querySelectorAll('[data-pay]').forEach(el => el.addEventListener('click', () => openPayment(parseInt(el.dataset.pay))));
}

function openAddCustomer() {
  openModal('Add Customer', `<div class="form-group"><label>Name</label><input type="text" id="cust-name"></div><div class="form-group"><label>Contact</label><input type="text" id="cust-contact"></div><div class="form-group"><label>Opening Balance (debt)</label><input type="number" id="cust-bal" value="0" step="0.01"></div><div class="form-group"><label>Notes</label><textarea id="cust-notes" rows="2"></textarea></div>`);
  document.getElementById('modal-footer').innerHTML = '<button class="btn btn-secondary" id="cc">Cancel</button><button class="btn btn-primary" id="cs">Save</button>';
  document.getElementById('cc').addEventListener('click', closeModal);
  document.getElementById('cs').addEventListener('click', () => saveCustomer(null));
}

async function openEditCustomer(id) {
  const c = (await getData('customers')).find(x => x.id === id); if (!c) return;
  openModal('Edit — ' + c.name, `<div class="form-group"><label>Name</label><input type="text" id="cust-name" value="${c.name}"></div><div class="form-group"><label>Contact</label><input type="text" id="cust-contact" value="${c.contact || ''}"></div><div class="form-group"><label>Notes</label><textarea id="cust-notes" rows="2">${c.notes || ''}</textarea></div>`);
  document.getElementById('modal-footer').innerHTML = '<button class="btn btn-secondary" id="cc">Cancel</button><button class="btn btn-primary" id="cs">Update</button>';
  document.getElementById('cc').addEventListener('click', closeModal);
  document.getElementById('cs').addEventListener('click', () => saveCustomer(id));
}

async function saveCustomer(id) {
  const name = document.getElementById('cust-name').value.trim(); if (!name) { notify('Name required', 'danger'); return; }
  const data = { name, contact: document.getElementById('cust-contact').value, notes: document.getElementById('cust-notes').value, balance: parseFloat(document.getElementById('cust-bal')?.value) || 0 };
  try { if (id) await api('/api/customers', 'PUT', { ...data, id }); else await api('/api/customers', 'POST', data); invalidate('customers'); closeModal(); await renderCustomers(); notify('Saved', 'success'); } catch (e) { notify(e.message, 'danger'); }
}

async function openPayment(custId) {
  const c = (await getData('customers')).find(x => x.id === custId); if (!c) return;
  openModal('Record Payment — ' + c.name, `<p style="margin-bottom:12px">Balance: <strong>${fmt(c.balance)}</strong></p><div class="form-group"><label>Amount</label><input type="number" id="pay-amount" value="${c.balance}" step="0.01"></div>`);
  document.getElementById('modal-footer').innerHTML = '<button class="btn btn-secondary" id="pc">Cancel</button><button class="btn btn-primary" id="ps">Record</button>';
  document.getElementById('pc').addEventListener('click', closeModal);
  document.getElementById('ps').addEventListener('click', async () => {
    const amount = parseFloat(document.getElementById('pay-amount').value) || 0;
    try { await api('/api/customers', 'PUT', { id: custId, balance: Math.max(0, c.balance - amount) }); invalidate('customers'); closeModal(); await renderCustomers(); notify(fmt(amount) + ' recorded', 'success'); } catch (e) { notify(e.message, 'danger'); }
  });
}

// ── SUPPLIERS ─────────────────────────────────────────────────
async function renderSuppliers() {
  const suppliers = await getData('suppliers');
  setContent(`<div class="table-wrap"><table><thead><tr><th>Name</th><th>Contact</th><th>Email</th><th>Address</th><th>Notes</th><th>Actions</th></tr></thead><tbody>
  ${suppliers.map(s => `<tr><td><strong>${s.name}</strong></td><td>${s.contact || '—'}</td><td>${s.email || '—'}</td><td>${s.address || '—'}</td><td>${s.notes || '—'}</td><td><button class="btn btn-sm btn-outline" data-es="${s.id}">Edit</button></td></tr>`).join('') || '<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-muted)">No suppliers</td></tr>'}
  </tbody></table></div>`);
  document.querySelectorAll('[data-es]').forEach(el => el.addEventListener('click', () => openEditSupplier(parseInt(el.dataset.es))));
}

const supplierFormHtml = (s = null) => `<div class="form-group"><label>Name *</label><input type="text" id="sf-name" value="${s?.name || ''}"></div>
<div class="form-group"><label>Phone</label><input type="text" id="sf-contact" value="${s?.contact || ''}"></div>
<div class="form-group"><label>Email</label><input type="email" id="sf-email" value="${s?.email || ''}"></div>
<div class="form-group"><label>Address</label><input type="text" id="sf-address" value="${s?.address || ''}"></div>
<div class="form-group"><label>Notes</label><textarea id="sf-notes" rows="2">${s?.notes || ''}</textarea></div>`;

function openAddSupplier() { openModal('Add Supplier', supplierFormHtml()); document.getElementById('modal-footer').innerHTML = '<button class="btn btn-secondary" id="sc">Cancel</button><button class="btn btn-primary" id="ss">Save</button>'; document.getElementById('sc').addEventListener('click', closeModal); document.getElementById('ss').addEventListener('click', () => saveSupplier(null)); }
async function openEditSupplier(id) { const s = (await getData('suppliers')).find(x => x.id === id); if (!s) return; openModal('Edit — ' + s.name, supplierFormHtml(s)); document.getElementById('modal-footer').innerHTML = '<button class="btn btn-secondary" id="sc">Cancel</button><button class="btn btn-primary" id="ss">Update</button>'; document.getElementById('sc').addEventListener('click', closeModal); document.getElementById('ss').addEventListener('click', () => saveSupplier(id)); }
async function saveSupplier(id) {
  const name = document.getElementById('sf-name').value.trim(); if (!name) { notify('Name required', 'danger'); return; }
  const data = { name, contact: document.getElementById('sf-contact').value, email: document.getElementById('sf-email').value, address: document.getElementById('sf-address').value, notes: document.getElementById('sf-notes').value };
  try { if (id) await api('/api/suppliers', 'PUT', { ...data, id }); else await api('/api/suppliers', 'POST', data); invalidate('suppliers'); closeModal(); await renderSuppliers(); notify('Saved', 'success'); } catch (e) { notify(e.message, 'danger'); }
}

// ── STAFF ─────────────────────────────────────────────────────
async function renderStaff() {
  if (!can('manage_staff')) { setContent('<div class="alert alert-danger">Access denied.</div>'); return; }
  const [staff, attendance] = await Promise.all([getData('staff'), getData('attendance')]);
  setContent(`<div class="table-wrap"><table><thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th><th>Last Login</th><th>Actions</th></tr></thead><tbody>
  ${staff.map(s => { const ll = [...attendance].reverse().find(a => a.staff_id === s.id && a.type === 'login'); return `<tr><td><strong>${s.name}</strong><br><small>${s.email || ''}</small></td><td>${s.username}</td><td><span class="badge ${s.role === 'owner' ? 'badge-danger' : s.role === 'admin' ? 'badge-info' : 'badge-secondary'}">${s.role.toUpperCase()}</span></td><td><span class="badge ${s.active ? 'badge-success' : 'badge-danger'}">${s.active ? 'ACTIVE' : 'INACTIVE'}</span></td><td>${ll ? ll.time.replace('T', ' ').substring(0, 16) : 'Never'}</td><td><button class="btn btn-sm btn-outline" data-estf="${s.id}">Edit</button>${s.id !== currentUser.id ? `<button class="btn btn-sm ${s.active ? 'btn-warning' : 'btn-primary'}" data-toggle="${s.id}" style="margin-left:4px">${s.active ? 'Deactivate' : 'Activate'}</button>` : ''}</td></tr>`; }).join('')}
  </tbody></table></div>
  <div class="card" style="margin-top:16px"><div class="card-title">Attendance Log</div>
  <div class="table-wrap"><table><thead><tr><th>Staff</th><th>Action</th><th>Time</th></tr></thead><tbody>
  ${[...attendance].reverse().slice(0, 30).map(a => `<tr><td>${a.staff_name}</td><td><span class="badge ${a.type === 'login' ? 'badge-success' : 'badge-secondary'}">${a.type.toUpperCase()}</span></td><td>${a.time.replace('T', ' ').substring(0, 16)}</td></tr>`).join('') || '<tr><td colspan="3" style="text-align:center;padding:16px;color:var(--text-muted)">No records</td></tr>'}
  </tbody></table></div></div>`);
  document.querySelectorAll('[data-estf]').forEach(el => el.addEventListener('click', () => openEditStaff(parseInt(el.dataset.estf))));
  document.querySelectorAll('[data-toggle]').forEach(el => el.addEventListener('click', () => toggleStaff(parseInt(el.dataset.toggle))));
}

const staffFormHtml = (s = null) => `<div class="grid-2">
<div class="form-group"><label>Full Name *</label><input type="text" id="stf-name" value="${s?.name || ''}"></div>
<div class="form-group"><label>Email</label><input type="email" id="stf-email" value="${s?.email || ''}"></div>
<div class="form-group"><label>Username *</label><input type="text" id="stf-user" value="${s?.username || ''}"></div>
<div class="form-group"><label>Password ${s ? '(blank = keep)' : ' *'}</label><input type="password" id="stf-pass"></div>
<div class="form-group"><label>Role</label><select id="stf-role"><option value="staff" ${s?.role === 'staff' ? 'selected' : ''}>Staff</option><option value="admin" ${s?.role === 'admin' ? 'selected' : ''}>Admin</option><option value="owner" ${s?.role === 'owner' ? 'selected' : ''}>Owner</option></select></div>
<div class="form-group"><label>PIN (4 digits)</label><input type="text" id="stf-pin" maxlength="4" value="${s?.pin || ''}"></div>
</div>`;

function openAddStaff() { openModal('Add Staff', staffFormHtml()); document.getElementById('modal-footer').innerHTML = '<button class="btn btn-secondary" id="stfc">Cancel</button><button class="btn btn-primary" id="stfs">Save</button>'; document.getElementById('stfc').addEventListener('click', closeModal); document.getElementById('stfs').addEventListener('click', () => saveStaff(null)); }
async function openEditStaff(id) { const s = (await getData('staff')).find(x => x.id === id); if (!s) return; openModal('Edit — ' + s.name, staffFormHtml(s)); document.getElementById('modal-footer').innerHTML = '<button class="btn btn-secondary" id="stfc">Cancel</button><button class="btn btn-primary" id="stfs">Update</button>'; document.getElementById('stfc').addEventListener('click', closeModal); document.getElementById('stfs').addEventListener('click', () => saveStaff(id)); }
async function saveStaff(id) {
  const name = document.getElementById('stf-name').value.trim(); const username = document.getElementById('stf-user').value.trim(); const pass = document.getElementById('stf-pass').value;
  if (!name || !username) { notify('Name and username required', 'danger'); return; }
  const data = { name, email: document.getElementById('stf-email').value, username, role: document.getElementById('stf-role').value, pin: document.getElementById('stf-pin').value, active: true };
  if (pass) data.password = pass;
  try { if (id) await api('/api/staff', 'PUT', { ...data, id }); else { if (!pass) { notify('Password required', 'danger'); return; } await api('/api/staff', 'POST', data); } invalidate('staff'); closeModal(); await renderStaff(); notify('Saved', 'success'); } catch (e) { notify(e.message, 'danger'); }
}
async function toggleStaff(id) {
  const staff = await getData('staff'); const s = staff.find(x => x.id === id); if (!s) return;
  try { await api('/api/staff', 'PUT', { id, active: !s.active }); invalidate('staff'); await renderStaff(); notify(s.active ? 'Deactivated' : 'Activated', 'info'); } catch (e) { notify(e.message, 'danger'); }
}

// ── REPORTS ───────────────────────────────────────────────────
async function renderReports() {
  const [sales, expenses, products] = await Promise.all([getData('sales'), getData('expenses'), getData('products')]);
  const completed = sales.filter(s => s.status === 'completed');
  const productSales = {};
  completed.forEach(s => s.items.forEach(i => { if (!productSales[i.product_id]) productSales[i.product_id] = { name: i.name, qty: 0, revenue: 0 }; productSales[i.product_id].qty += i.qty; productSales[i.product_id].revenue += i.subtotal; }));
  const topSelling = Object.values(productSales).sort((a, b) => b.qty - a.qty).slice(0, 10);
  const slowMoving = products.filter(p => p.last_sold && daysUntil(p.last_sold) < -60);
  const months = {};
  completed.forEach(s => { const m = s.date.substring(0, 7); if (!months[m]) months[m] = { revenue: 0, transactions: 0 }; months[m].revenue += s.total; months[m].transactions++; });
  const totalRevenue = completed.reduce((a, s) => a + s.total, 0);
  const totalExp = expenses.reduce((a, e) => a + e.amount, 0);
  const totalCOGS = completed.reduce((a, s) => a + s.items.reduce((b, i) => { const p = products.find(x => x.id === i.product_id); return b + (p ? p.purchase_price * i.qty : 0); }, 0), 0);
  setContent(`
  <div class="stats-grid">
    <div class="stat-card"><div class="stat-label">Total Revenue</div><div class="stat-value">${fmt(totalRevenue)}</div></div>
    <div class="stat-card warning"><div class="stat-label">Total Expenses</div><div class="stat-value">${fmt(totalExp)}</div></div>
    <div class="stat-card warning"><div class="stat-label">Total COGS</div><div class="stat-value">${fmt(totalCOGS)}</div></div>
    <div class="stat-card ${totalRevenue - totalExp - totalCOGS >= 0 ? '' : 'danger'}"><div class="stat-label">Net Profit</div><div class="stat-value">${fmt(totalRevenue - totalExp - totalCOGS)}</div></div>
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-title">🏆 Top Selling Products</div>
      <div class="table-wrap"><table><thead><tr><th>#</th><th>Product</th><th>Qty</th><th>Revenue</th></tr></thead><tbody>
      ${topSelling.map((p, i) => `<tr><td>${i + 1}</td><td>${p.name}</td><td>${p.qty}</td><td>${fmt(p.revenue)}</td></tr>`).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:16px">No data</td></tr>'}
      </tbody></table></div>
    </div>
    <div class="card"><div class="card-title">🐌 Slow-Moving (60+ days)</div>
      <div class="table-wrap"><table><thead><tr><th>Product</th><th>Last Sold</th><th>Stock</th></tr></thead><tbody>
      ${slowMoving.map(p => `<tr><td>${p.name}</td><td>${p.last_sold || 'Never'}</td><td>${p.qty}</td></tr>`).join('') || '<tr><td colspan="3" style="text-align:center;color:var(--text-muted);padding:16px">None</td></tr>'}
      </tbody></table></div>
    </div>
  </div>
  <div class="card"><div class="card-title">📅 Monthly Revenue</div>
    <div class="table-wrap"><table><thead><tr><th>Month</th><th>Revenue</th><th>Transactions</th></tr></thead><tbody>
    ${Object.entries(months).sort((a, b) => b[0].localeCompare(a[0])).map(([m, d]) => `<tr><td>${m}</td><td>${fmt(d.revenue)}</td><td>${d.transactions}</td></tr>`).join('') || '<tr><td colspan="3" style="text-align:center;color:var(--text-muted);padding:16px">No data</td></tr>'}
    </tbody></table></div>
  </div>
  <div class="card"><div class="card-title">📥 Export</div>
    <div style="display:flex;gap:12px;flex-wrap:wrap">
      <button class="btn btn-outline" id="exp-sales">📊 Export Sales CSV</button>
      <button class="btn btn-outline" id="exp-inv">📦 Export Inventory CSV</button>
      <button class="btn btn-outline" id="exp-exp">💸 Export Expenses CSV</button>
    </div>
  </div>`);
  document.getElementById('exp-sales').addEventListener('click', () => exportCSV('sales'));
  document.getElementById('exp-inv').addEventListener('click', () => exportCSV('inventory'));
  document.getElementById('exp-exp').addEventListener('click', () => exportCSV('expenses'));
}

async function exportCSV(type) {
  let csv = '', filename = '';
  if (type === 'sales') { const data = await getData('sales'); csv = 'Receipt,Date,Time,Items,Total,Discount,Payment,Staff\n' + data.map(s => `${s.receipt_no},${s.date},${s.time},"${s.items.map(i => i.name + 'x' + i.qty).join('; ')}",${s.total},${s.discount},${s.payment},${s.staff_name}`).join('\n'); filename = 'sales.csv'; }
  else if (type === 'inventory') { const data = await getData('products'); csv = 'Name,Brand,Generic,Category,Dosage,Batch,Expiry,Qty,Min,Purchase Price,Selling Price\n' + data.map(p => `"${p.name}","${p.brand}","${p.generic}",${p.category},${p.dosage},${p.batch},${p.expiry_date},${p.qty},${p.min_stock},${p.purchase_price},${p.selling_price}`).join('\n'); filename = 'inventory.csv'; }
  else { const data = await getData('expenses'); csv = 'Date,Description,Category,Amount\n' + data.map(e => `${e.date},"${e.description}",${e.category},${e.amount}`).join('\n'); filename = 'expenses.csv'; }
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
  notify('CSV ready — check your downloads', 'success');
}

// ── MODAL ─────────────────────────────────────────────────────
function openModal(title, body, footer = '') {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = body;
  document.getElementById('modal-footer').innerHTML = footer;
  document.getElementById('modal').classList.add('open');
}
function closeModal() { document.getElementById('modal').classList.remove('open'); }
document.getElementById('modal-close-btn').addEventListener('click', closeModal);
document.getElementById('modal').addEventListener('click', e => { if (e.target === document.getElementById('modal')) closeModal(); });

// ── SIDEBAR TOGGLE (mobile) ───────────────────────────────────
function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebar-overlay').classList.add('open');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('open');
}
document.getElementById('sidebar-toggle')?.addEventListener('click', openSidebar);
document.getElementById('sidebar-overlay')?.addEventListener('click', closeSidebar);
// Close sidebar when a nav item is tapped on mobile
document.querySelectorAll('.nav-item').forEach(el => el.addEventListener('click', () => {
  if (window.innerWidth <= 768) closeSidebar();
}));

// ── INIT ──────────────────────────────────────────────────────
if (typeof lucide !== 'undefined') lucide.createIcons();

// Live clock
function updateClock() {
  const now = new Date();
  document.getElementById('sidebar-date').textContent =
    now.toLocaleDateString('en', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) +
    ' · ' + now.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
updateClock();
setInterval(updateClock, 1000);

document.getElementById('loading').style.display = 'none';

// Auto-refresh dashboard data every 60 seconds
setInterval(() => {
  if (currentUser) {
    invalidate('sales', 'products', 'expenses');
    if (document.querySelector('.nav-item.active')?.dataset.view === 'dashboard') renderDashboard();
  }
}, 60000);

// Restore session from localStorage
const savedSession = localStorage.getItem('otcms_session');
if (savedSession) {
  try {
    const user = JSON.parse(savedSession);
    applyUser(user);
    showView('dashboard');
  } catch (e) {
    localStorage.removeItem('otcms_session');
  }
}

// Seed default staff + ensure sheet tabs exist, then check demo mode
fetch('/api/init', { method: 'POST' })
  .catch(() => {})
  .finally(() => {
    fetch('/api/mode').then(r => r.json()).then(({ demo }) => {
      if (demo) {
        const note = document.getElementById('demo-login-note');
        if (note) note.style.display = 'block';
      }
    }).catch(() => {});
  });
