/**
 * The Authentic Edit (TAE) — Executive Cloud Inventory & Order Operations Engine
 */

const ADMIN_PIN = '8888';

const SAMPLE_ORDERS = [
  {
    id: 'TAE-849201',
    customer: {
      firstName: 'Chinedu',
      lastName: 'Okeke',
      phone: '+234 803 456 7890',
      email: 'c.okeke@yahoo.com',
      address: '14 Admiralty Way, Lekki Phase 1',
      state: 'Lagos',
      city: 'Lekki'
    },
    items: [{ id: 504, size: '41 mm', qty: 1 }],
    subtotal: 750000,
    shipping: 0,
    total: 750000,
    paymentMethod: 'WhatsApp Concierge & Bank Transfer',
    status: 'Sourcing in UK/US/Dubai',
    batch: 'Batch 7',
    createdAt: new Date(Date.now() - 3600 * 1000 * 24 * 2).toISOString()
  },
  {
    id: 'TAE-710482',
    customer: {
      firstName: 'Amina',
      lastName: 'Bello',
      phone: '+234 812 987 6543',
      email: 'amina.bello@gmail.com',
      address: 'Plot 42 Crescent, Maitama District',
      state: 'FCT Abuja',
      city: 'Maitama'
    },
    items: [
      { id: 201, size: 'Standard', qty: 1 },
      { id: 502, size: '90 cm', qty: 1 }
    ],
    subtotal: 605000,
    shipping: 0,
    total: 605000,
    paymentMethod: 'Flutterwave',
    status: 'Payment Confirmed',
    batch: 'Batch 7',
    createdAt: new Date(Date.now() - 3600 * 1000 * 12).toISOString()
  },
  {
    id: 'TAE-992341',
    customer: {
      firstName: 'Tolu',
      lastName: 'Adeyemi',
      phone: '+234 705 112 3344',
      email: 'tolu.ade@outlook.com',
      address: 'GRA Phase 2, Port Harcourt',
      state: 'Rivers',
      city: 'Port Harcourt'
    },
    items: [{ id: 701, size: 'L', qty: 1 }],
    subtotal: 118000,
    shipping: 3500,
    total: 121500,
    paymentMethod: 'Paystack',
    status: 'Shipped to Nigeria',
    batch: 'Batch 7',
    createdAt: new Date(Date.now() - 3600 * 1000 * 24 * 5).toISOString()
  }
];

let toastTimer;
function showAdminToast(msg, isError) {
  const el = document.getElementById('admin-toast');
  if (!el) return;
  el.textContent = msg;
  el.style.borderColor = isError ? 'rgba(248, 113, 113, 0.5)' : 'rgba(52, 211, 153, 0.45)';
  el.style.background = isError ? '#2f1517' : '#142b23';
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3600);
}

function getStoredOrders() {
  try {
    let orders = localStorage.getItem('tae_orders');
    if (!orders) {
      const legacy = localStorage.getItem('luxenaija_orders');
      if (legacy) {
        localStorage.setItem('tae_orders', legacy);
        orders = legacy;
      }
    }
    if (!orders || JSON.parse(orders).length === 0) {
      localStorage.setItem('tae_orders', JSON.stringify(SAMPLE_ORDERS));
      return SAMPLE_ORDERS;
    }
    return JSON.parse(orders);
  } catch (e) {
    return SAMPLE_ORDERS;
  }
}

function saveStoredOrders(orders) {
  localStorage.setItem('tae_orders', JSON.stringify(orders));
}

function formatNaira(num) {
  return '₦' + Number(num || 0).toLocaleString('en-NG');
}

function getCustomerName(c) {
  if (!c) return 'Guest Customer';
  if (c.firstName || c.lastName) return `${c.firstName || ''} ${c.lastName || ''}`.trim();
  return c.name || 'Guest Customer';
}

function refreshCloudStatusBanner() {
  if (!window.TaeCloud) return;
  const dot = document.getElementById('cloud-status-dot');
  const title = document.getElementById('cloud-status-title');
  const sub = document.getElementById('cloud-status-sub');
  const cfg = window.TaeCloud.getConfig();
  const state = window.TaeCloud.getLocalState();
  const connected = window.TaeCloud.hasCloudToken();

  if (dot) dot.classList.toggle('connected', connected);
  if (title) {
    title.textContent = connected
      ? `Cloud Sync Connected (${cfg.repo} · ${cfg.branch})`
      : 'Cloud Sync: Local Draft Mode (Connect Token to Publish Globally)';
  }
  if (sub) {
    const modCount = (state.addedProducts?.length || 0) + (state.deletedIds?.length || 0) + Object.keys(state.stockOverrides || {}).length;
    sub.textContent = connected
      ? `${modCount} active cloud override(s) · Last sync update: ${new Date(state.updatedAt).toLocaleString()} · Yusuf Checkout: 0704 978 6922`
      : `Changes are saved in this browser (${modCount} local override(s)). Open Cloud Settings to connect GitHub Cloud for multi-device sync.`;
    const resetDraftBtn = document.getElementById('reset-local-draft-btn');
    if (resetDraftBtn) resetDraftBtn.style.display = modCount > 0 ? 'inline-flex' : 'none';
  }
}

async function persistCloudMutation(nextState, commitMsg) {
  if (!window.TaeCloud) return;
  try {
    const res = await window.TaeCloud.pushToCloud(nextState, commitMsg);
    refreshCloudStatusBanner();
    renderAdminDashboard();
    if (res.synced) {
      showAdminToast('Synced live to GitHub Cloud across all shoppers.');
    } else {
      showAdminToast('Saved locally — connect GitHub token in Cloud Settings to publish globally.');
    }
  } catch (err) {
    refreshCloudStatusBanner();
    renderAdminDashboard();
    showAdminToast('Saved locally, but Cloud Sync failed: ' + err.message, true);
  }
}

// ── Auth Handling ──
function initAdminAuth() {
  const lock = document.getElementById('admin-lock');
  const authForm = document.getElementById('admin-auth-form');
  const pinInput = document.getElementById('admin-pin');
  const authError = document.getElementById('auth-error');
  const logoutBtn = document.getElementById('admin-logout-btn');

  const isAuth = sessionStorage.getItem('tae_admin_session') || sessionStorage.getItem('luxenaija_admin_session');
  if (isAuth === 'true' && lock) {
    lock.style.display = 'none';
  }

  authForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = pinInput.value.trim().toLowerCase();
    if (val === ADMIN_PIN || val === 'tae') {
      sessionStorage.setItem('tae_admin_session', 'true');
      lock.style.display = 'none';
      renderAdminDashboard();
    } else {
      authError.style.display = 'block';
      pinInput.value = '';
    }
  });

  logoutBtn?.addEventListener('click', () => {
    sessionStorage.removeItem('tae_admin_session');
    sessionStorage.removeItem('luxenaija_admin_session');
    location.reload();
  });
}

function switchAdminTab(tabId) {
  document.querySelectorAll('.admin-nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.tab === tabId);
  });
  document.querySelectorAll('.admin-tab').forEach(el => {
    el.classList.toggle('active', el.id === tabId);
  });
}

// ── Dashboard Stats & Rendering ──
function renderAdminDashboard() {
  const orders = getStoredOrders();
  const products = window.PRODUCTS || [];

  const totalRevenue = orders.reduce((sum, o) => sum + (o.total || 0), 0);
  const pendingOrders = orders.filter(o => o.status !== 'Delivered').length;
  const lowCount = products.filter(p => (p.stock || 0) > 0 && p.stock <= 3 && p.inStock !== false).length;
  const outCount = products.filter(p => p.inStock === false || (p.stock || 0) <= 0).length;

  document.getElementById('stat-revenue').textContent = formatNaira(totalRevenue);
  document.getElementById('stat-orders-count').textContent = orders.length;
  document.getElementById('stat-orders-pending').textContent = `${pendingOrders} In Transit / Sourcing`;
  document.getElementById('stat-products-count').textContent = products.length;
  const stockSumEl = document.getElementById('stat-stock-summary');
  if (stockSumEl) stockSumEl.textContent = `${lowCount} Low Stock · ${outCount} Out of Stock`;
  document.getElementById('orders-badge').textContent = orders.length;
  const invBadge = document.getElementById('inventory-badge');
  if (invBadge) invBadge.textContent = products.length;

  refreshCloudStatusBanner();
  renderOverviewOrdersTable(orders.slice(0, 5));
  renderAllOrdersTable(orders);
  renderAllProductsTable(products);
}

function renderOverviewOrdersTable(orders) {
  const tbody = document.getElementById('overview-orders-tbody');
  if (!tbody) return;
  if (!orders.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--admin-text-muted);padding:2rem">No orders recorded yet.</td></tr>';
    return;
  }
  tbody.innerHTML = orders.map(o => {
    const badgeClass = getStatusBadgeClass(o.status);
    const fullName = getCustomerName(o.customer);
    const loc = o.customer.city ? `${o.customer.city}, ${o.customer.state}` : (o.customer.state || 'Nigeria');
    return `
      <tr>
        <td style="font-weight:700;color:var(--admin-gold)">#${o.id}</td>
        <td>
          <div style="font-weight:600">${fullName}</div>
          <div style="font-size:0.75rem;color:var(--admin-text-muted)">${o.customer.phone || ''}</div>
        </td>
        <td>${loc}</td>
        <td>${(o.items || []).length} Item(s)</td>
        <td style="font-weight:600">${formatNaira(o.total)}</td>
        <td><span class="badge ${badgeClass}">${o.status}</span></td>
        <td>
          <button class="btn-admin btn-admin-outline" style="padding:0.4rem 0.8rem;font-size:0.75rem" onclick="switchAdminTab('tab-orders')">Manage</button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderAllOrdersTable(orders) {
  const tbody = document.getElementById('all-orders-tbody');
  if (!tbody) return;

  const searchTerm = (document.getElementById('order-search')?.value || '').toLowerCase();
  const statusFilter = document.getElementById('order-filter-status')?.value || '';

  const filtered = orders.filter(o => {
    const fullName = getCustomerName(o.customer).toLowerCase();
    const matchesSearch = !searchTerm ||
      o.id.toLowerCase().includes(searchTerm) ||
      fullName.includes(searchTerm) ||
      (o.customer.state || '').toLowerCase().includes(searchTerm);
    const matchesStatus = !statusFilter || o.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--admin-text-muted);padding:3rem">No matching orders found.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(o => {
    const badgeClass = getStatusBadgeClass(o.status);
    const fullName = getCustomerName(o.customer);
    const loc = o.customer.city ? `${o.customer.city}, ${o.customer.state}` : (o.customer.state || 'Nigeria');
    const orderDate = o.createdAt || o.date || new Date().toISOString();
    const itemSummary = (o.items || []).map(it => {
      const pid = it.id || it.productId;
      const p = (window.PRODUCTS || []).find(prod => prod.id === pid);
      const label = it.name ? it.name : (p ? `${p.brand} ${p.name}` : 'Luxury Item');
      return `<div style="font-size:0.8rem">• ${label} (${it.size || 'Standard'}) x${it.qty || 1}</div>`;
    }).join('');

    return `
      <tr>
        <td style="font-weight:700;color:var(--admin-gold)">#${o.id}<div style="font-size:0.7rem;color:var(--admin-text-muted)">${new Date(orderDate).toLocaleDateString()}</div></td>
        <td>
          <div style="font-weight:600">${fullName}</div>
          <div style="font-size:0.75rem;color:var(--admin-text-muted)">${o.customer.email || ''}</div>
          <a href="https://wa.me/${(o.customer.phone || '').replace(/[^0-9]/g, '')}" target="_blank" rel="noopener" style="font-size:0.75rem;color:var(--admin-green);text-decoration:none;display:inline-flex;align-items:center;gap:0.25rem;margin-top:0.2rem">Message Client on WhatsApp</a>
        </td>
        <td style="max-width:200px">
          <div>${o.customer.address || ''}</div>
          <div style="font-weight:600;color:var(--admin-gold)">${loc}</div>
        </td>
        <td>${itemSummary}</td>
        <td>
          <div style="font-weight:700">${formatNaira(o.total)}</div>
          <div style="font-size:0.7rem;color:var(--admin-text-muted)">Via ${o.paymentMethod || 'WhatsApp'}</div>
        </td>
        <td><span class="badge ${badgeClass}">${o.status}</span></td>
        <td>
          <select class="form-control" style="padding:0.4rem;font-size:0.8rem" onchange="updateOrderStatus('${o.id}', this.value)">
            <option value="Payment Confirmed" ${o.status === 'Payment Confirmed' ? 'selected' : ''}>Payment Confirmed</option>
            <option value="Sourcing in UK/US/Dubai" ${o.status === 'Sourcing in UK/US/Dubai' ? 'selected' : ''}>Sourcing in UK/US/Dubai</option>
            <option value="Shipped to Nigeria" ${o.status === 'Shipped to Nigeria' ? 'selected' : ''}>Shipped to Nigeria</option>
            <option value="Customs Cleared" ${o.status === 'Customs Cleared' ? 'selected' : ''}>Customs Cleared</option>
            <option value="Delivered" ${o.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
          </select>
        </td>
      </tr>
    `;
  }).join('');
}

function getStatusBadgeClass(status) {
  switch (status) {
    case 'Payment Confirmed': return 'badge-amber';
    case 'Sourcing in UK/US/Dubai': return 'badge-purple';
    case 'Shipped to Nigeria': return 'badge-blue';
    case 'Customs Cleared': return 'badge-blue';
    case 'Delivered': return 'badge-green';
    default: return 'badge-amber';
  }
}

window.updateOrderStatus = function (orderId, newStatus) {
  const orders = getStoredOrders();
  const target = orders.find(o => o.id === orderId);
  if (target) {
    target.status = newStatus;
    saveStoredOrders(orders);
    renderAdminDashboard();
    showAdminToast(`Updated order #${orderId} to ${newStatus}`);
  }
};

// ── Products & Inventory Management Table ──
let inventoryPage = 1;
const INVENTORY_PAGE_SIZE = 50;
let inventoryShowAll = false;

window.setInventoryPage = function (page) {
  inventoryPage = Math.max(1, parseInt(page, 10) || 1);
  renderAllProductsTable(window.PRODUCTS || []);
  document.getElementById('tab-products')?.querySelector('.admin-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.toggleInventoryShowAll = function () {
  inventoryShowAll = !inventoryShowAll;
  inventoryPage = 1;
  renderAllProductsTable(window.PRODUCTS || []);
  document.getElementById('tab-products')?.querySelector('.admin-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

function renderAllProductsTable(products) {
  const tbody = document.getElementById('all-products-tbody');
  const paginationEl = document.getElementById('inventory-pagination');
  if (!tbody) return;

  const searchTerm = (document.getElementById('product-search')?.value || '').toLowerCase();
  const catFilter = (document.getElementById('product-filter-cat')?.value || '').toLowerCase();
  const stockFilter = document.getElementById('product-filter-stock')?.value || 'active';

  let list = products;
  if (stockFilter === 'deleted' && window.TaeCloud) {
    const state = window.TaeCloud.getLocalState();
    const delSet = new Set((state.deletedIds || []).map(String));
    list = (window.BASE_PRODUCTS || []).filter(p => delSet.has(String(p.id)));
  }

  const filtered = list.filter(p => {
    const matchesSearch = !searchTerm ||
      p.name.toLowerCase().includes(searchTerm) ||
      p.brand.toLowerCase().includes(searchTerm) ||
      (p.sku || '').toLowerCase().includes(searchTerm) ||
      (p.niche || '').toLowerCase().includes(searchTerm) ||
      (p.category || '').toLowerCase().includes(searchTerm);
    const matchesCat = !catFilter || (p.category || '').toLowerCase() === catFilter;
    const isOut = p.inStock === false || (p.stock || 0) <= 0;
    const isLow = !isOut && (p.stock || 0) <= 3;

    let matchesStock = true;
    if (stockFilter === 'low') matchesStock = isLow;
    else if (stockFilter === 'out') matchesStock = isOut;
    return matchesSearch && matchesCat && matchesStock;
  });

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--admin-text-muted);padding:2.5rem">No inventory items match this filter.</td></tr>';
    if (paginationEl) paginationEl.innerHTML = '';
    return;
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / INVENTORY_PAGE_SIZE));
  if (inventoryPage > totalPages) inventoryPage = totalPages;
  if (inventoryPage < 1) inventoryPage = 1;

  const startIdx = inventoryShowAll ? 0 : (inventoryPage - 1) * INVENTORY_PAGE_SIZE;
  const pageItems = inventoryShowAll ? filtered : filtered.slice(startIdx, startIdx + INVENTORY_PAGE_SIZE);
  const startLabel = startIdx + 1;
  const endLabel = startIdx + pageItems.length;

  tbody.innerHTML = pageItems.map(p => {
    const stockNum = typeof p.stock === 'number' ? p.stock : 12;
    const isOut = p.inStock === false || stockNum <= 0;
    const stockClass = isOut ? 'stock-out' : (stockNum <= 3 ? 'stock-low' : 'stock-ok');
    const stockLabel = isOut ? 'Out of Stock (0)' : `${stockNum} in stock`;
    const deptLabel = p.niche ? `${p.category} · ${p.niche}` : p.category;

    const actionHtml = stockFilter === 'deleted'
      ? `<div class="action-group"><button class="quick-btn restock" onclick="handleRestoreProduct(${p.id})">Restore</button></div>`
      : `<div class="action-group">
           <button class="quick-btn restock" onclick="handleQuickRestock(${p.id}, 5)" title="Add 5 units">+5 Stock</button>
           <button class="quick-btn" onclick="handleToggleOutOfStock(${p.id})">${isOut ? 'Mark In Stock' : 'Out of Stock'}</button>
           <button class="quick-btn" onclick="openEditProductModal(${p.id})">Edit</button>
           <button class="quick-btn danger" onclick="handleDeleteProduct(${p.id})">Delete</button>
         </div>`;

    return `
      <tr>
        <td>
          <img src="${p.image}" alt="${p.name}" style="width:48px;height:48px;border-radius:6px;object-fit:cover" onerror="this.src='images/tae-logo.jpg'">
        </td>
        <td>
          <div style="font-size:0.72rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--admin-gold)">${p.brand}</div>
          <div style="font-weight:600;max-width:260px">${p.name}</div>
          <div style="font-size:0.72rem;color:var(--admin-text-muted)">SKU: ${p.sku || 'N/A'}</div>
        </td>
        <td><span class="badge badge-purple" style="text-transform:capitalize">${deptLabel}</span></td>
        <td style="font-weight:700;color:var(--admin-gold)">${formatNaira(p.price)}</td>
        <td><span class="stock-pill ${stockClass}">${stockLabel}</span></td>
        <td>${p.isFeatured ? 'Featured' : 'Standard'}</td>
        <td>${actionHtml}</td>
      </tr>
    `;
  }).join('');

  if (paginationEl) {
    const showAllLabel = inventoryShowAll ? `Paginate (${INVENTORY_PAGE_SIZE}/page)` : `Show All (${total})`;
    const navControls = inventoryShowAll
      ? `<button type="button" class="quick-btn" onclick="toggleInventoryShowAll()">${showAllLabel}</button>`
      : `<button type="button" class="quick-btn" ${inventoryPage <= 1 ? 'disabled' : ''} onclick="setInventoryPage(${inventoryPage - 1})">Prev</button>
         <span class="pagination-page-indicator">Page ${inventoryPage} of ${totalPages}</span>
         <button type="button" class="quick-btn" ${inventoryPage >= totalPages ? 'disabled' : ''} onclick="setInventoryPage(${inventoryPage + 1})">Next</button>
         ${total > INVENTORY_PAGE_SIZE ? `<button type="button" class="quick-btn" onclick="toggleInventoryShowAll()">${showAllLabel}</button>` : ''}`;
    paginationEl.innerHTML = `
      <div class="pagination-summary">Showing ${startLabel}–${endLabel} of ${total} items</div>
      <div class="pagination-controls">${navControls}</div>
    `;
  }
}

window.handleQuickRestock = async function (id, delta) {
  if (!window.TaeCloud) return;
  const prod = (window.PRODUCTS || []).find(p => String(p.id) === String(id));
  if (!prod) return;
  const nextQty = Math.max(1, (typeof prod.stock === 'number' ? prod.stock : 0) + delta);
  const state = window.TaeCloud.getLocalState();
  state.stockOverrides[String(id)] = { ...(state.stockOverrides[String(id)] || {}), stock: nextQty, inStock: true };
  await persistCloudMutation(state, `Restock ${prod.brand} #${id} (+${delta} => ${nextQty})`);
};

window.handleToggleOutOfStock = async function (id) {
  if (!window.TaeCloud) return;
  const prod = (window.PRODUCTS || []).find(p => String(p.id) === String(id));
  if (!prod) return;
  const currentlyOut = prod.inStock === false || (prod.stock || 0) <= 0;
  const state = window.TaeCloud.getLocalState();
  state.stockOverrides[String(id)] = {
    ...(state.stockOverrides[String(id)] || {}),
    stock: currentlyOut ? 10 : 0,
    inStock: currentlyOut
  };
  await persistCloudMutation(state, `${currentlyOut ? 'Restock' : 'Mark Out of Stock'}: ${prod.brand} #${id}`);
};

window.handleDeleteProduct = async function (id) {
  if (!window.TaeCloud) return;
  const state = window.TaeCloud.getLocalState();
  const idStr = String(id);
  state.addedProducts = (state.addedProducts || []).filter(p => String(p.id) !== idStr);
  if ((window.BASE_PRODUCTS || []).some(p => String(p.id) === idStr)) {
    if (!state.deletedIds.includes(idStr)) state.deletedIds.push(idStr);
  }
  await persistCloudMutation(state, `Delete outdated item #${id}`);
};

window.handleRestoreProduct = async function (id) {
  if (!window.TaeCloud) return;
  const state = window.TaeCloud.getLocalState();
  const idStr = String(id);
  state.deletedIds = (state.deletedIds || []).filter(d => String(d) !== idStr);
  await persistCloudMutation(state, `Restore catalog item #${id}`);
};

window.openEditProductModal = function (id) {
  const modal = document.getElementById('product-modal');
  const prod = (window.PRODUCTS || []).find(p => String(p.id) === String(id));
  if (!modal || !prod) return;

  document.getElementById('modal-title').textContent = 'Edit Stock & Pricing';
  document.getElementById('prod-id').value = prod.id;
  document.getElementById('prod-brand').value = prod.brand || '';
  document.getElementById('prod-category').value = prod.category || 'clothing';
  document.getElementById('prod-niche').value = prod.niche || 'Outerwear & Jackets';
  document.getElementById('prod-niche-wrap').style.display = prod.category === 'clothing' ? 'flex' : 'none';
  document.getElementById('prod-stock').value = typeof prod.stock === 'number' ? prod.stock : 10;
  document.getElementById('prod-name').value = prod.name || '';
  document.getElementById('prod-price').value = prod.price || 0;
  document.getElementById('prod-orig-price').value = prod.originalPrice || prod.price || 0;
  document.getElementById('prod-gender').value = prod.gender || 'unisex';
  document.getElementById('prod-sku').value = prod.sku || '';
  document.getElementById('prod-sizes').value = Array.isArray(prod.sizes) ? prod.sizes.join(', ') : 'One Size';
  document.getElementById('prod-days').value = prod.deliveryDays || 18;
  document.getElementById('prod-image-url').value = prod.image || '';
  document.getElementById('prod-image-file').value = '';
  document.getElementById('prod-desc').value = prod.description || '';
  document.getElementById('prod-featured').checked = Boolean(prod.isFeatured);
  modal.classList.add('open');
};

// ── Add/Edit Product Modal Logic ──
function initProductModal() {
  const modal = document.getElementById('product-modal');
  const addBtn = document.getElementById('add-product-btn');
  const quickAddBtn = document.getElementById('quick-add-prod-btn');
  const closeBtn = document.getElementById('modal-close-btn');
  const cancelBtn = document.getElementById('modal-cancel-btn');
  const form = document.getElementById('product-form');
  const catSel = document.getElementById('prod-category');
  const nicheWrap = document.getElementById('prod-niche-wrap');
  const imgFileInput = document.getElementById('prod-image-file');

  catSel?.addEventListener('change', () => {
    if (nicheWrap) nicheWrap.style.display = catSel.value === 'clothing' ? 'flex' : 'none';
  });

  function openNewModal() {
    form.reset();
    document.getElementById('modal-title').textContent = 'Add New Stock';
    document.getElementById('prod-id').value = '';
    document.getElementById('prod-stock').value = '10';
    document.getElementById('prod-days').value = '18';
    document.getElementById('prod-sizes').value = 'S, M, L, XL';
    if (nicheWrap) nicheWrap.style.display = 'flex';
    modal.classList.add('open');
  }

  function closeModal() {
    modal.classList.remove('open');
  }

  addBtn?.addEventListener('click', openNewModal);
  quickAddBtn?.addEventListener('click', openNewModal);
  closeBtn?.addEventListener('click', closeModal);
  cancelBtn?.addEventListener('click', closeModal);

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('save-product-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving & Syncing...';
    }

    try {
      const editIdRaw = document.getElementById('prod-id').value.trim();
      const isEdit = Boolean(editIdRaw);
      const id = isEdit ? (Number(editIdRaw) || editIdRaw) : Date.now();
      const category = document.getElementById('prod-category').value;
      const brand = document.getElementById('prod-brand').value.trim();
      const name = document.getElementById('prod-name').value.trim();
      const stock = Math.max(0, parseInt(document.getElementById('prod-stock').value, 10) || 0);
      const price = parseInt(document.getElementById('prod-price').value, 10) || 0;
      const originalPrice = parseInt(document.getElementById('prod-orig-price').value, 10) || Math.round(price * 1.45);
      const sizesArr = document.getElementById('prod-sizes').value.split(',').map(s => s.trim()).filter(Boolean);

      let imgPath = document.getElementById('prod-image-url').value.trim();
      if (imgFileInput.files && imgFileInput.files[0] && window.TaeCloud) {
        const upRes = await window.TaeCloud.uploadImageToCloud(imgFileInput.files[0], `${brand}-${name}`);
        imgPath = upRes.url;
      } else if (!imgPath) {
        imgPath = 'images/product_gucci_bag.jpg';
      }

      const payload = {
        id,
        brand,
        name,
        category,
        gender: document.getElementById('prod-gender').value,
        sku: document.getElementById('prod-sku').value.trim() || `TAE-${String(id).slice(-5)}`,
        price,
        originalPrice,
        discount: originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0,
        deliveryDays: parseInt(document.getElementById('prod-days').value, 10) || 18,
        sizes: sizesArr.length ? sizesArr : ['One Size'],
        description: document.getElementById('prod-desc').value.trim(),
        isFeatured: document.getElementById('prod-featured').checked,
        image: imgPath,
        stock,
        inStock: stock > 0,
        badge: isEdit ? undefined : 'new',
        rating: 4.9,
        ratingCount: 12,
        tags: ['Batch 7', brand]
      };
      if (category === 'clothing') {
        payload.niche = document.getElementById('prod-niche').value;
        payload.subcategory = payload.niche;
        payload.tags.push(payload.niche);
      }

      const state = window.TaeCloud.getLocalState();
      const idStr = String(id);
      const isBaseItem = (window.BASE_PRODUCTS || []).some(p => String(p.id) === idStr);

      if (isEdit && isBaseItem) {
        state.stockOverrides[idStr] = {
          ...(state.stockOverrides[idStr] || {}),
          ...payload
        };
      } else {
        const existingIdx = (state.addedProducts || []).findIndex(p => String(p.id) === idStr);
        if (existingIdx !== -1) state.addedProducts[existingIdx] = { ...state.addedProducts[existingIdx], ...payload };
        else state.addedProducts.unshift(payload);
      }

      closeModal();
      await persistCloudMutation(state, `${isEdit ? 'Update' : 'Add'} stock: ${brand} ${name}`);
    } catch (err) {
      showAdminToast('Error saving product: ' + err.message, true);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Save & Sync to Cloud';
      }
    }
  });
}

// ── Cloud Sync Settings Modal & Manual Pull/Push ──
function initCloudSettingsControls() {
  const modal = document.getElementById('cloud-settings-modal');
  const openBtn = document.getElementById('open-cloud-settings-btn');
  const closeBtn = document.getElementById('cloud-modal-close');
  const form = document.getElementById('cloud-settings-form');
  const testBtn = document.getElementById('test-cloud-btn');
  const clearBtn = document.getElementById('clear-cloud-token-btn');
  const pullBtn = document.getElementById('pull-cloud-btn');
  const pushBtn = document.getElementById('push-cloud-btn');
  const resetDraftBtn = document.getElementById('reset-local-draft-btn');
  const resultEl = document.getElementById('cloud-test-result');

  function openSettings() {
    if (!window.TaeCloud) return;
    const cfg = window.TaeCloud.getConfig();
    document.getElementById('cloud-repo').value = cfg.repo;
    document.getElementById('cloud-branch').value = cfg.branch;
    document.getElementById('cloud-token').value = cfg.token;
    if (resultEl) resultEl.style.display = 'none';
    modal.classList.add('open');
  }

  openBtn?.addEventListener('click', openSettings);
  closeBtn?.addEventListener('click', () => modal.classList.remove('open'));

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    window.TaeCloud.saveConfig({
      repo: document.getElementById('cloud-repo').value,
      branch: document.getElementById('cloud-branch').value,
      token: document.getElementById('cloud-token').value
    });
    modal.classList.remove('open');
    refreshCloudStatusBanner();
    showAdminToast('Cloud sync settings saved to this device.');
  });

  testBtn?.addEventListener('click', async () => {
    window.TaeCloud.saveConfig({
      repo: document.getElementById('cloud-repo').value,
      branch: document.getElementById('cloud-branch').value,
      token: document.getElementById('cloud-token').value
    });
    if (resultEl) {
      resultEl.style.display = 'block';
      resultEl.style.color = 'var(--admin-text-muted)';
      resultEl.textContent = 'Testing GitHub API connection...';
    }
    try {
      const info = await window.TaeCloud.testConnection();
      if (resultEl) {
        resultEl.style.color = 'var(--admin-green)';
        resultEl.textContent = `Connected to ${info.repo} (${info.branch}). Cloud inventory file is ready.`;
      }
      refreshCloudStatusBanner();
    } catch (err) {
      if (resultEl) {
        resultEl.style.color = 'var(--admin-red)';
        resultEl.textContent = 'Connection failed: ' + err.message;
      }
    }
  });

  clearBtn?.addEventListener('click', () => {
    window.TaeCloud.saveConfig({ token: '' });
    document.getElementById('cloud-token').value = '';
    if (resultEl) {
      resultEl.style.display = 'block';
      resultEl.style.color = 'var(--admin-amber)';
      resultEl.textContent = 'Disconnected cloud token from this browser.';
    }
    refreshCloudStatusBanner();
  });

  resetDraftBtn?.addEventListener('click', () => {
    try { localStorage.removeItem('tae_cloud_inventory'); } catch (_) {}
    if (window.TaeCloud) {
      window.TaeCloud.mergeCatalog({
        version: 1,
        updatedAt: new Date(0).toISOString(),
        addedProducts: [],
        deletedIds: [],
        stockOverrides: {}
      }, 'reset');
    }
    inventoryPage = 1;
    inventoryShowAll = false;
    refreshCloudStatusBanner();
    renderAdminDashboard();
    showAdminToast('Local draft overrides cleared — catalog restored.');
  });

  pullBtn?.addEventListener('click', async () => {
    try {
      const res = await window.TaeCloud.fetchLive();
      renderAdminDashboard();
      showAdminToast(`Pulled latest catalog from ${res.source} (${(window.PRODUCTS || []).length} products).`);
    } catch (err) {
      showAdminToast('Pull failed: ' + err.message, true);
    }
  });

  pushBtn?.addEventListener('click', async () => {
    if (!window.TaeCloud.hasCloudToken()) {
      openSettings();
      showAdminToast('Enter your GitHub token in Cloud Settings to push live.', true);
      return;
    }
    await persistCloudMutation(window.TaeCloud.getLocalState(), 'Manual TAE Cloud Inventory Sync');
  });
}

// ── Search & Filter Listeners ──
function initAdminListeners() {
  document.querySelectorAll('.admin-nav-item').forEach(item => {
    item.addEventListener('click', () => switchAdminTab(item.dataset.tab));
  });

  document.getElementById('order-search')?.addEventListener('input', () => renderAllOrdersTable(getStoredOrders()));
  document.getElementById('order-filter-status')?.addEventListener('change', () => renderAllOrdersTable(getStoredOrders()));
  document.getElementById('product-search')?.addEventListener('input', () => {
    inventoryPage = 1;
    inventoryShowAll = false;
    renderAllProductsTable(window.PRODUCTS || []);
  });
  document.getElementById('product-filter-cat')?.addEventListener('change', () => {
    inventoryPage = 1;
    inventoryShowAll = false;
    renderAllProductsTable(window.PRODUCTS || []);
  });
  document.getElementById('product-filter-stock')?.addEventListener('change', () => {
    inventoryPage = 1;
    inventoryShowAll = false;
    renderAllProductsTable(window.PRODUCTS || []);
  });

  document.getElementById('export-orders-btn')?.addEventListener('click', () => {
    const orders = getStoredOrders();
    const csvContent = 'data:text/csv;charset=utf-8,' +
      'Order ID,Customer,Phone,Email,State,City,Total,Status,Date\n' +
      orders.map(o => `"${o.id}","${getCustomerName(o.customer)}","${o.customer.phone || ''}","${o.customer.email || ''}","${o.customer.state || ''}","${o.customer.city || ''}","${o.total}","${o.status}","${o.createdAt || o.date || ''}"`).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `TAE_Orders_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });
}

window.addEventListener('tae:catalog-ready', () => {
  renderAdminDashboard();
});

document.addEventListener('DOMContentLoaded', () => {
  initAdminAuth();
  initAdminListeners();
  initProductModal();
  initCloudSettingsControls();
  renderAdminDashboard();
});
