// ============================================================
//  The Authentic Edit (TAE) — Main Application Controller
//  Catalog Filtering, Fashion & Watches Showcase, Detail, Cart & Checkout
// ============================================================

const TAE_WHATSAPP_PHONE = '2347049786922';
const TAE_WHATSAPP_DISPLAY = '0704 978 6922';
const STAR_SVG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

// ── Migrate legacy localStorage keys seamlessly ──
(function migrateLegacyStorage() {
  const migrations = [
    ['luxenaija_cart', 'tae_cart'],
    ['luxenaija_orders', 'tae_orders'],
    ['luxenaija_viewing', 'tae_viewing'],
    ['luxenaija_wishlist', 'tae_wishlist']
  ];
  migrations.forEach(([oldKey, newKey]) => {
    if (!localStorage.getItem(newKey) && localStorage.getItem(oldKey)) {
      localStorage.setItem(newKey, localStorage.getItem(oldKey));
    }
  });
})();

// ── Cart State ──
let cart = JSON.parse(localStorage.getItem('tae_cart') || '[]');

function saveCart() {
  localStorage.setItem('tae_cart', JSON.stringify(cart));
  updateCartCount();
}

function updateCartCount() {
  const total = cart.reduce((s, i) => s + (parseInt(i.qty, 10) || 1), 0);
  document.querySelectorAll('#cart-count, .cart-count').forEach(el => {
    el.textContent = total;
    el.style.display = total === 0 ? 'none' : 'flex';
  });
}

// ── Toast Notification ──
let toastTimeout;
function showToast(msg, type) {
  type = type || 'success';
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toast-msg');
  const toastIcon = toast ? toast.querySelector('.toast-icon, #toast-icon') : null;
  if (!toast) return;

  const icons = { success: '✓', error: '✕', info: 'i', cart: '+' };
  const colors = { success: 'var(--green-dark)', error: '#dc2626', info: '#2563eb', cart: 'var(--green-dark)' };

  if (toastIcon) toastIcon.textContent = icons[type] || '✓';
  if (toastMsg) toastMsg.textContent = msg;
  toast.style.background = colors[type] || 'var(--green-dark)';

  toast.classList.remove('hide');
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
    toast.classList.add('hide');
    setTimeout(() => toast.classList.remove('hide'), 300);
  }, 3200);
}

// ── Format Price in Nigerian Naira ──
function formatPrice(n) {
  return '₦' + Number(n || 0).toLocaleString('en-NG');
}

function savingsPercent(price, orig) {
  if (!orig || orig <= price) return 0;
  return Math.round(((orig - price) / orig) * 100);
}

function getDisplayTitle(p) {
  const name = (p.name || '').trim();
  const brand = (p.brand || '').trim();
  if (!brand) return name;
  return name.toLowerCase().startsWith(brand.toLowerCase()) ? name : `${brand} ${name}`;
}

// ── Fly-to-Cart Trajectory Animation ──
function flyToCart(sourceEl) {
  const cartBtn = document.getElementById('cart-btn');
  if (!sourceEl || !cartBtn) return;

  const srcRect = sourceEl.getBoundingClientRect();
  const cartRect = cartBtn.getBoundingClientRect();

  let imgSrc = '';
  const card = sourceEl.closest('.product-card, .quickview-panel, .product-detail-layout, .detail-layout');
  if (card) {
    const img = card.querySelector('img');
    if (img) imgSrc = img.src;
  }

  const fly = document.createElement(imgSrc ? 'img' : 'div');
  fly.className = 'cart-fly-item';
  if (imgSrc) {
    fly.src = imgSrc;
  } else {
    fly.style.background = 'var(--green)';
    fly.style.borderRadius = '50%';
  }

  const flyX = (cartRect.left + cartRect.width / 2) - (srcRect.left + srcRect.width / 2);
  const flyY = (cartRect.top + cartRect.height / 2) - (srcRect.top + srcRect.height / 2);

  fly.style.left = (srcRect.left + srcRect.width / 2 - 24) + 'px';
  fly.style.top = (srcRect.top + srcRect.height / 2 - 24) + 'px';
  fly.style.setProperty('--fly-x', flyX + 'px');
  fly.style.setProperty('--fly-y', flyY + 'px');

  document.body.appendChild(fly);

  setTimeout(() => {
    cartBtn.style.animation = 'cartBounce 0.5s ease';
    setTimeout(() => { cartBtn.style.animation = ''; }, 500);
    fly.remove();
  }, 620);
}

// ── Add to Cart ──
function addToCart(productId, size, qty, sourceEl) {
  size = size || 'Standard';
  qty = parseInt(qty, 10) || 1;
  const products = window.PRODUCTS || [];
  const product = products.find(p => p.id === productId);
  if (!product) return;
  if (product.inStock === false || (typeof product.stock === 'number' && product.stock <= 0)) {
    showToast(`${getDisplayTitle(product)} is currently out of stock`, 'error');
    return;
  }

  const key = productId + '-' + size;
  const existing = cart.find(i => i.key === key);
  if (existing) {
    existing.qty += qty;
  } else {
    cart.push({
      key: key,
      id: product.id,
      productId: product.id,
      name: product.name,
      brand: product.brand,
      price: product.price,
      originalPrice: product.originalPrice,
      image: product.image,
      size: size,
      qty: qty
    });
  }

  saveCart();
  if (sourceEl) flyToCart(sourceEl);
  showToast(`${getDisplayTitle(product)} added to Bag`, 'cart');
}

function removeFromCart(key) {
  cart = cart.filter(i => i.key !== key);
  saveCart();
  renderCartPage();
  showToast('Item removed from bag', 'info');
}

function updateQty(key, delta) {
  const item = cart.find(i => i.key === key);
  if (!item) return;
  item.qty = Math.max(1, item.qty + delta);
  saveCart();
  renderCartPage();
}

function getCartTotal() {
  return cart.reduce((s, i) => s + (i.price * i.qty), 0);
}

function getCartSavings() {
  return cart.reduce((s, i) => {
    const orig = i.originalPrice || (i.price * 1.6);
    return s + ((orig - i.price) * i.qty);
  }, 0);
}

function isOutOfStock(p) {
  return p.inStock === false || (typeof p.stock === 'number' && p.stock <= 0);
}

// ── Product Card Renderer ──
function renderProductCard(product) {
  const savings = savingsPercent(product.price, product.originalPrice);
  const outOfStock = isOutOfStock(product);
  const lowStock = !outOfStock && typeof product.stock === 'number' && product.stock <= 3;

  const primaryBadge = outOfStock
    ? '<span class="badge-outstock">OUT OF STOCK</span>'
    : product.badge === 'hot'
    ? '<span class="badge-hot">CURATED</span>'
    : product.badge === 'new'
    ? '<span class="badge-new">NEW IN</span>'
    : product.badge === 'bestseller'
    ? '<span class="badge-bestseller">BESTSELLER</span>'
    : product.badge === 'trending'
    ? '<span class="badge-trending">POPULAR</span>'
    : '';
  const stockBadge = lowStock ? `<span class="badge-lowstock">ONLY ${product.stock} LEFT</span>` : '';
  const badgeHTML = `${primaryBadge}${stockBadge}`;

  const ratingVal = (product.rating || 4.8).toFixed(1);
  const rawReviews = product.ratingCount || product.reviews || 320;
  const reviewCount = rawReviews >= 1000 ? (rawReviews / 1000).toFixed(1) + 'k' : rawReviews;
  const defaultSizeRaw = (product.sizes && product.sizes.length) ? product.sizes[0] : 'Standard';
  const defaultSizeAttr = String(defaultSizeRaw).replace(/'/g, "\\'");

  const displayTitle = getDisplayTitle(product);

  return `
    <article class="product-card ${outOfStock ? 'is-out-of-stock' : ''}"
      id="product-card-${product.id}"
      data-product-id="${product.id}"
      onclick="goToProduct(${product.id})"
      role="button"
      tabindex="0"
      aria-label="${displayTitle}, ${formatPrice(product.price)}">
      <div class="product-img-wrap">
        <img src="${product.image}" alt="${displayTitle}" loading="lazy" onerror="this.onerror=null; this.src='images/tae-logo.jpg'">
        <div class="product-badges">${badgeHTML}</div>

        <!-- Rating Pill -->
        <div class="product-rating-pill" aria-label="Rating ${ratingVal} stars">
          <span style="font-weight:700">${ratingVal}</span>
          <span class="star">${STAR_SVG}</span>
          <span class="sep">|</span>
          <span class="count">${reviewCount}</span>
        </div>

        <!-- Wishlist Button -->
        <button class="product-action-btn wishlist-btn" data-pid="${product.id}"
          aria-label="Add to wishlist"
          onclick="event.stopPropagation(); (window.TaeAnim||window.LuxeAnim||{toggleWishlist:()=>{}}).toggleWishlist(${product.id})">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
        </button>

        <!-- Delivery Pill -->
        <div class="product-delivery" title="Estimated delivery">
          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
          ≤${product.deliveryDays || 18}d
        </div>

        <!-- Slide-up Add to Bag -->
        <div class="product-quick-add-bar" onclick="event.stopPropagation()">
          <button class="product-quick-add-btn" ${outOfStock ? 'disabled' : `onclick="addToCart(${product.id}, '${defaultSizeAttr}', 1, this)"`}>
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
            ${outOfStock ? 'Out of Stock' : 'Add to Bag'}
          </button>
        </div>
      </div>
      <div class="product-info">
        <div class="product-brand">${product.brand}</div>
        <div class="product-name" title="${displayTitle}">${displayTitle}</div>
        <div class="product-price-row">
          <div>
            <span class="product-price">${formatPrice(product.price)}</span>
            <span class="product-price-orig">${formatPrice(product.originalPrice)}</span>
          </div>
          <span class="product-savings">(${savings}% OFF)</span>
        </div>
      </div>
    </article>
  `;
}

// ── Navigation & Quick View ──
function goToProduct(id) {
  localStorage.setItem('tae_viewing', id);
  window.location.href = `product-detail.html?id=${id}`;
}

function openQuickView(productId) {
  const product = (window.PRODUCTS || []).find(p => p.id === productId);
  if (!product) return;

  let overlay = document.getElementById('quickview-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'quickview-overlay';
    overlay.className = 'quickview-overlay';
    overlay.innerHTML = '<div class="quickview-panel" id="quickview-panel"><div id="quickview-img" style="background:var(--off-white)"></div><div style="padding:2rem;overflow-y:auto" id="quickview-info"></div></div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', e => { if (e.target === overlay) closeQuickView(); });
  }

  const imgEl = document.getElementById('quickview-img');
  const infoEl = document.getElementById('quickview-info');
  const savings = savingsPercent(product.price, product.originalPrice);

  if (imgEl) {
    imgEl.innerHTML = `<img src="${product.image}" alt="${product.brand}" style="width:100%;height:100%;object-fit:cover;min-height:340px" onerror="this.src='images/tae-logo.jpg'">`;
  }

  if (infoEl) {
    const sizes = (product.sizes && product.sizes.length) ? product.sizes : ['Standard'];
    infoEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem">
        <span style="font-size:0.75rem;font-weight:800;letter-spacing:0.2em;text-transform:uppercase;color:var(--green)">${product.brand}</span>
        <button onclick="closeQuickView()" style="background:none;border:none;font-size:1.3rem;cursor:pointer;color:var(--text-muted);line-height:1" aria-label="Close quick view">✕</button>
      </div>
      <h3 style="font-family:var(--font-display);font-size:1.5rem;font-weight:700;color:var(--text);margin-bottom:0.75rem;line-height:1.25">${product.name}</h3>
      <div style="display:flex;align-items:baseline;gap:0.75rem;margin-bottom:1rem">
        <span style="font-size:1.6rem;font-weight:800;color:var(--green-dark)">${formatPrice(product.price)}</span>
        <span style="font-size:1rem;text-decoration:line-through;color:var(--text-muted)">${formatPrice(product.originalPrice)}</span>
        <span style="font-size:0.75rem;background:var(--green-xlight);color:var(--green-dark);padding:0.2rem 0.6rem;border-radius:99px;font-weight:700">Save ${savings}%</span>
      </div>
      <p style="font-size:0.88rem;color:var(--text-muted);line-height:1.6;margin-bottom:1.25rem">${product.description || 'Authentic designer piece sourced directly from official global boutiques.'}</p>
      <div style="margin-bottom:1.25rem">
        <div style="font-size:0.8rem;font-weight:700;margin-bottom:0.5rem">Options / Size:</div>
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem">
          ${sizes.map((s, idx) => `<span style="padding:0.35rem 0.85rem;border:1.5px solid ${idx === 0 ? 'var(--green)' : 'var(--border)'};background:${idx === 0 ? 'var(--green-xlight)' : '#fff'};color:${idx === 0 ? 'var(--green-dark)' : 'var(--text)'};border-radius:99px;font-size:0.8rem;font-weight:600;cursor:pointer" onclick="this.parentNode.querySelectorAll('span').forEach(el=>{el.style.borderColor='var(--border)';el.style.background='#fff';el.style.color='var(--text)'}); this.style.borderColor='var(--green)'; this.style.background='var(--green-xlight)'; this.style.color='var(--green-dark)'; window._selectedQuickSize=this.textContent;">${s}</span>`).join('')}
        </div>
      </div>
      <div style="display:flex;gap:0.75rem">
        <button class="btn btn-primary ripple-container" style="flex:1;justify-content:center" onclick="addToCart(${product.id}, window._selectedQuickSize || 'Standard', 1, this); closeQuickView()">Add to Bag</button>
        <button class="btn btn-outline" onclick="closeQuickView(); goToProduct(${product.id})">Full Details</button>
      </div>
    `;
    window._selectedQuickSize = sizes[0];
  }

  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeQuickView() {
  const overlay = document.getElementById('quickview-overlay');
  if (overlay) overlay.classList.remove('open');
  document.body.style.overflow = '';
}

// ── Home Page: Curated Fashion & Watch Showcase ──
function initFeaturedGrid() {
  const grid = document.getElementById('featured-grid');
  if (!grid) return;

  const products = window.PRODUCTS || [];
  // Showcase diverse luxury fashion, bags, accessories, sneakers & perfumes on the Featured section
  const newFlagship = products.filter(p => p.id >= 800 && p.isFeatured && p.category !== 'watches');
  const existingFeatured = products.filter(p => p.id < 800 && p.isFeatured && p.category !== 'watches');
  let nonWatches = newFlagship.concat(existingFeatured);
  if (nonWatches.length < 12) {
    const extra = products.filter(p => p.category !== 'watches' && !nonWatches.includes(p));
    nonWatches = nonWatches.concat(extra);
  }
  grid.innerHTML = nonWatches.slice(0, 12).map(renderProductCard).join('');

  if (window.TaeAnim) {
    window.TaeAnim.initStaggerGrids();
    window.TaeAnim.initWishlistButtons();
    window.TaeAnim.initRipple();
  }
}

function initHomeWatchShowcase() {
  const grid = document.getElementById('home-watches-grid');
  if (!grid) return;

  const products = window.PRODUCTS || [];
  const watches = products.filter(p => p.category === 'watches');
  grid.innerHTML = watches.slice(0, 8).map(renderProductCard).join('');

  if (window.TaeAnim) {
    window.TaeAnim.initStaggerGrids();
    window.TaeAnim.initWishlistButtons();
    window.TaeAnim.initRipple();
  }
}

function filterHomeWatches(brand, pillEl) {
  if (pillEl) {
    document.querySelectorAll('#home-watch-pills .brand-pill').forEach(p => p.classList.remove('active'));
    pillEl.classList.add('active');
  }

  const grid = document.getElementById('home-watches-grid');
  if (!grid) return;

  const products = window.PRODUCTS || [];
  let watches = products.filter(p => p.category === 'watches');

  if (brand && brand !== 'ALL') {
    watches = watches.filter(p => p.brand.toLowerCase() === brand.toLowerCase());
  }

  grid.innerHTML = watches.slice(0, 8).map(renderProductCard).join('');

  if (window.TaeAnim) {
    window.TaeAnim.initStaggerGrids();
    window.TaeAnim.initWishlistButtons();
    window.TaeAnim.initRipple();
  }
}

// ── Products Page: Comprehensive Filtering & Sorting ──
let allProducts = [];
let activeFilters = {
  brands: [],
  categories: [],
  niches: [],
  strapMaterials: [],
  movements: [],
  genders: [],
  minPrice: 0,
  maxPrice: Infinity,
  minDiscount: 0,
  searchQuery: ''
};
let activeSortBy = 'featured';

const CATEGORY_LABELS = {
  all: { crumb: 'Shop All Luxury', title: 'Fashion, Watches & <em>Luxury Edit</em>' },
  clothing: { crumb: 'Clothing & Apparel', title: 'Designer <em>Clothing & Apparel</em>' },
  watches: { crumb: 'Luxury Watches', title: 'Iconic <em>Luxury Timepieces</em>' },
  bags: { crumb: 'Bags & Purses', title: 'Designer <em>Bags & Leather Goods</em>' },
  sneakers: { crumb: 'Footwear & Sneakers', title: 'Exclusive <em>Sneakers & Footwear</em>' },
  accessories: { crumb: 'Accessories & Eyewear', title: 'Fine <em>Accessories & Eyewear</em>' },
  perfumes: { crumb: 'Luxury Fragrances', title: 'Haute <em>Fragrances & Perfumes</em>' }
};

function syncCategoryUI() {
  const activeCat = activeFilters.categories.length === 1 ? activeFilters.categories[0] : 'all';
  document.querySelectorAll('#category-pills-bar .brand-pill').forEach(pill => {
    const pCat = (pill.dataset.catFilter || 'all').toLowerCase();
    pill.classList.toggle('active', pCat === activeCat);
  });

  const nicheBar = document.getElementById('niche-pills-bar');
  if (nicheBar) {
    const showNiche = activeCat === 'clothing' || activeFilters.niches.length > 0;
    nicheBar.style.display = showNiche ? 'flex' : 'none';
    const activeNiche = activeFilters.niches.length === 1 ? activeFilters.niches[0].toLowerCase() : 'all';
    nicheBar.querySelectorAll('.brand-pill').forEach(pill => {
      const nVal = (pill.dataset.nicheFilter || 'all').toLowerCase();
      pill.classList.toggle('active', nVal === activeNiche);
    });
  }

  const info = CATEGORY_LABELS[activeCat] || CATEGORY_LABELS.all;
  const bc = document.getElementById('catalog-breadcrumb-current');
  if (bc) {
    bc.textContent = (activeFilters.niches.length === 1 && activeCat === 'clothing')
      ? `${info.crumb} · ${activeFilters.niches[0]}`
      : info.crumb;
  }
  const titleEl = document.getElementById('catalog-hero-title');
  if (titleEl) {
    titleEl.innerHTML = (activeFilters.niches.length === 1)
      ? `${activeFilters.niches[0]}`
      : info.title;
  }
}

function updateMobileFilterBadge() {
  const badge = document.getElementById('mobile-filter-badge');
  if (!badge) return;
  const checked = document.querySelectorAll(
    '.filter-brand:checked, .filter-cat:checked, .filter-niche:checked, .filter-strap:checked, .filter-movement:checked, .filter-gender:checked'
  ).length;
  const priceRadio = document.querySelector('.price-bracket-radio:checked');
  const discountRadio = document.querySelector('.filter-discount:checked');
  let extra = 0;
  if (priceRadio && priceRadio.value !== 'all') extra++;
  if (discountRadio && discountRadio.value !== '0') extra++;
  const total = checked + extra;
  if (total > 0) {
    badge.textContent = total;
    badge.style.display = 'inline-flex';
  } else {
    badge.style.display = 'none';
  }
}

function filterByCategory(cat, pillEl) {
  if (pillEl) {
    document.querySelectorAll('#category-pills-bar .brand-pill').forEach(p => p.classList.remove('active'));
    pillEl.classList.add('active');
  }

  document.querySelectorAll('.filter-cat').forEach(cb => {
    cb.checked = cat !== 'all' && cb.value.toLowerCase() === cat.toLowerCase();
  });

  activeFilters.categories = cat === 'all' ? [] : [cat.toLowerCase()];
  if (cat.toLowerCase() !== 'clothing') {
    activeFilters.niches = [];
    document.querySelectorAll('.filter-niche').forEach(cb => { cb.checked = false; });
  }

  syncCategoryUI();
  renderFilteredCatalog();
  updateFilterChips();
  updateMobileFilterBadge();
}

function filterByNiche(niche, pillEl) {
  if (pillEl) {
    document.querySelectorAll('#niche-pills-bar .brand-pill').forEach(p => p.classList.remove('active'));
    pillEl.classList.add('active');
  }
  if (!niche || niche.toLowerCase() === 'all') {
    activeFilters.niches = [];
    document.querySelectorAll('.filter-niche').forEach(cb => { cb.checked = false; });
  } else {
    if (!activeFilters.categories.includes('clothing')) {
      activeFilters.categories = ['clothing'];
      document.querySelectorAll('.filter-cat[value="clothing"]').forEach(cb => { cb.checked = true; });
    }
    activeFilters.niches = [niche];
    document.querySelectorAll('.filter-niche').forEach(cb => {
      cb.checked = cb.value.toLowerCase() === niche.toLowerCase();
    });
  }
  syncCategoryUI();
  renderFilteredCatalog();
  updateFilterChips();
  updateMobileFilterBadge();
}

function initProductsPage() {
  const grid = document.getElementById('products-grid');
  if (!grid) return;

  allProducts = window.PRODUCTS || [];

  buildDynamicBrandFilter();
  updateCategoryCounts();
  initFilterListeners();
  handleURLParameters();
  syncCategoryUI();
  renderFilteredCatalog();
  updateFilterChips();
  updateMobileFilterBadge();
}

function buildDynamicBrandFilter() {
  const listEl = document.getElementById('brand-filter-list');
  if (!listEl) return;

  const brandCounts = {};
  allProducts.forEach(p => {
    brandCounts[p.brand] = (brandCounts[p.brand] || 0) + 1;
  });

  const sortedBrands = Object.keys(brandCounts).sort();

  listEl.innerHTML = sortedBrands.map(brand => `
    <label class="filter-check brand-item" data-brand-name="${brand.toLowerCase()}">
      <input type="checkbox" class="filter-brand" value="${brand}">
      ${brand}
      <span class="filter-check-count">${brandCounts[brand]}</span>
    </label>
  `).join('');
}

function updateCategoryCounts() {
  const catCounts = { watches: 0, bags: 0, sneakers: 0, clothing: 0, accessories: 0, perfumes: 0 };
  const nicheCounts = {};
  allProducts.forEach(p => {
    const c = (p.category || '').toLowerCase();
    catCounts[c] = (catCounts[c] || 0) + 1;
    if (c === 'clothing' && p.niche) {
      nicheCounts[p.niche] = (nicheCounts[p.niche] || 0) + 1;
    }
  });

  for (const cat in catCounts) {
    const el = document.getElementById('count-cat-' + cat);
    if (el) el.textContent = catCounts[cat];
    const pillEl = document.getElementById('pill-count-' + cat);
    if (pillEl) pillEl.textContent = `(${catCounts[cat]})`;
  }
  const allEl = document.getElementById('pill-count-all');
  if (allEl) allEl.textContent = `(${allProducts.length})`;

  const nicheAllEl = document.getElementById('pill-niche-all');
  if (nicheAllEl) nicheAllEl.textContent = `(${catCounts.clothing})`;
  document.querySelectorAll('[data-niche-count]').forEach(el => {
    const k = el.dataset.nicheCount;
    el.textContent = el.classList.contains('filter-check-count')
      ? (nicheCounts[k] || 0)
      : `(${nicheCounts[k] || 0})`;
  });
}

function handleURLParameters() {
  const params = new URLSearchParams(window.location.search);
  const cat = params.get('cat');
  const niche = params.get('niche');
  const brand = params.get('brand');
  const movement = params.get('movement');
  const sale = params.get('sale');

  if (cat && cat.toLowerCase() !== 'all') {
    activeFilters.categories = [cat.toLowerCase()];
    document.querySelectorAll(`.filter-cat[value="${cat.toLowerCase()}"]`).forEach(cb => { cb.checked = true; });
  }
  if (niche) {
    activeFilters.niches = [niche];
    if (!activeFilters.categories.includes('clothing')) {
      activeFilters.categories = ['clothing'];
      document.querySelectorAll('.filter-cat[value="clothing"]').forEach(cb => { cb.checked = true; });
    }
    document.querySelectorAll('.filter-niche').forEach(cb => {
      if (cb.value.toLowerCase() === niche.toLowerCase()) cb.checked = true;
    });
  }
  if (brand) {
    activeFilters.brands = [brand];
    document.querySelectorAll('.filter-brand').forEach(cb => {
      if (cb.value.toLowerCase() === brand.toLowerCase()) cb.checked = true;
    });
    document.querySelectorAll('#brand-pills-bar .brand-pill').forEach(pill => {
      pill.classList.toggle('active', pill.dataset.brandFilter && pill.dataset.brandFilter.toLowerCase() === brand.toLowerCase());
    });
  }
  if (movement) {
    activeFilters.movements = [movement];
    document.querySelectorAll(`.filter-movement[value="${movement}"]`).forEach(cb => { cb.checked = true; });
  }
  if (sale === '1') {
    activeFilters.minDiscount = 40;
    const discRadio = document.querySelector('.filter-discount[value="40"]');
    if (discRadio) discRadio.checked = true;
  }
}

function initFilterListeners() {
  const brandSearch = document.getElementById('brand-filter-search');
  if (brandSearch) {
    brandSearch.addEventListener('input', () => {
      const q = brandSearch.value.trim().toLowerCase();
      document.querySelectorAll('#brand-filter-list .brand-item').forEach(item => {
        const name = item.dataset.brandName || '';
        item.style.display = name.includes(q) ? 'flex' : 'none';
      });
    });
  }

  document.querySelectorAll('#brand-pills-bar .brand-pill').forEach(pill => {
    pill.addEventListener('click', function() {
      document.querySelectorAll('#brand-pills-bar .brand-pill').forEach(p => p.classList.remove('active'));
      this.classList.add('active');

      const targetBrand = this.dataset.brandFilter;
      document.querySelectorAll('.filter-brand').forEach(cb => { cb.checked = false; });

      if (!targetBrand || targetBrand === 'ALL') {
        activeFilters.brands = [];
      } else {
        activeFilters.brands = [targetBrand];
        document.querySelectorAll('.filter-brand').forEach(cb => {
          if (cb.value.toLowerCase() === targetBrand.toLowerCase()) cb.checked = true;
        });
      }
      renderFilteredCatalog();
      updateFilterChips();
      updateMobileFilterBadge();
    });
  });

  const brandListEl = document.getElementById('brand-filter-list');
  if (brandListEl) {
    brandListEl.addEventListener('change', e => {
      if (e.target.classList.contains('filter-brand')) {
        const val = e.target.value;
        if (e.target.checked) {
          if (!activeFilters.brands.some(b => b.toLowerCase() === val.toLowerCase())) {
            activeFilters.brands.push(val);
          }
        } else {
          activeFilters.brands = activeFilters.brands.filter(b => b.toLowerCase() !== val.toLowerCase());
        }
        document.querySelectorAll('#brand-pills-bar .brand-pill').forEach(p => {
          if (activeFilters.brands.length === 1 && p.dataset.brandFilter && p.dataset.brandFilter.toLowerCase() === activeFilters.brands[0].toLowerCase()) {
            p.classList.add('active');
          } else if (activeFilters.brands.length === 0 && p.dataset.brandFilter === 'ALL') {
            p.classList.add('active');
          } else {
            p.classList.remove('active');
          }
        });
        renderFilteredCatalog();
        updateFilterChips();
        updateMobileFilterBadge();
      }
    });
  }

  document.querySelectorAll('.filter-cat').forEach(cb => {
    cb.addEventListener('change', function() {
      const catVal = this.value.toLowerCase();
      if (this.checked) {
        if (!activeFilters.categories.includes(catVal)) activeFilters.categories.push(catVal);
      } else {
        activeFilters.categories = activeFilters.categories.filter(c => c !== catVal);
      }
      syncCategoryUI();
      renderFilteredCatalog();
      updateFilterChips();
      updateMobileFilterBadge();
    });
  });

  document.querySelectorAll('.filter-niche').forEach(cb => {
    cb.addEventListener('change', function() {
      const nVal = this.value;
      if (this.checked) {
        if (!activeFilters.niches.some(n => n.toLowerCase() === nVal.toLowerCase())) {
          activeFilters.niches.push(nVal);
        }
        if (!activeFilters.categories.includes('clothing')) {
          activeFilters.categories = ['clothing'];
          document.querySelectorAll('.filter-cat[value="clothing"]').forEach(c => { c.checked = true; });
        }
      } else {
        activeFilters.niches = activeFilters.niches.filter(n => n.toLowerCase() !== nVal.toLowerCase());
      }
      syncCategoryUI();
      renderFilteredCatalog();
      updateFilterChips();
      updateMobileFilterBadge();
    });
  });

  document.querySelectorAll('.filter-strap').forEach(cb => {
    cb.addEventListener('change', function() {
      const val = this.value;
      if (this.checked) {
        if (!activeFilters.strapMaterials.includes(val)) activeFilters.strapMaterials.push(val);
      } else {
        activeFilters.strapMaterials = activeFilters.strapMaterials.filter(s => s !== val);
      }
      renderFilteredCatalog();
      updateFilterChips();
      updateMobileFilterBadge();
    });
  });

  document.querySelectorAll('.filter-movement').forEach(cb => {
    cb.addEventListener('change', function() {
      const val = this.value;
      if (this.checked) {
        if (!activeFilters.movements.includes(val)) activeFilters.movements.push(val);
      } else {
        activeFilters.movements = activeFilters.movements.filter(m => m !== val);
      }
      renderFilteredCatalog();
      updateFilterChips();
      updateMobileFilterBadge();
    });
  });

  document.querySelectorAll('.filter-gender').forEach(cb => {
    cb.addEventListener('change', function() {
      const val = this.value;
      if (this.checked) {
        if (!activeFilters.genders.includes(val)) activeFilters.genders.push(val);
      } else {
        activeFilters.genders = activeFilters.genders.filter(g => g !== val);
      }
      renderFilteredCatalog();
      updateFilterChips();
      updateMobileFilterBadge();
    });
  });

  const priceSlider = document.getElementById('price-range');
  const priceLabel = document.getElementById('price-max-label');
  if (priceSlider) {
    priceSlider.addEventListener('input', () => {
      const val = parseInt(priceSlider.value, 10);
      activeFilters.maxPrice = val;
      if (priceLabel) priceLabel.textContent = formatPrice(val);
      const allRadio = document.querySelector('.price-bracket-radio[value="all"]');
      if (allRadio) allRadio.checked = true;
      renderFilteredCatalog();
    });
  }

  document.querySelectorAll('.price-bracket-radio').forEach(rb => {
    rb.addEventListener('change', function() {
      if (this.value === 'all') {
        activeFilters.minPrice = 0;
        activeFilters.maxPrice = priceSlider ? parseInt(priceSlider.value, 10) : Infinity;
      } else {
        const parts = this.value.split('-').map(Number);
        activeFilters.minPrice = parts[0] || 0;
        activeFilters.maxPrice = parts[1] || Infinity;
      }
      renderFilteredCatalog();
      updateFilterChips();
      updateMobileFilterBadge();
    });
  });

  document.querySelectorAll('.filter-discount').forEach(rb => {
    rb.addEventListener('change', function() {
      activeFilters.minDiscount = parseInt(this.value, 10) || 0;
      renderFilteredCatalog();
      updateFilterChips();
      updateMobileFilterBadge();
    });
  });

  const sortSelect = document.getElementById('sort-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', e => {
      activeSortBy = e.target.value;
      renderFilteredCatalog();
    });
  }

  const clearBtn = document.getElementById('clear-filters');
  if (clearBtn) clearBtn.addEventListener('click', clearFilters);
}

function clearFilters() {
  activeFilters = {
    brands: [],
    categories: [],
    niches: [],
    strapMaterials: [],
    movements: [],
    genders: [],
    minPrice: 0,
    maxPrice: 1500000,
    minDiscount: 0,
    searchQuery: ''
  };
  document.querySelectorAll('.filter-brand, .filter-cat, .filter-niche, .filter-strap, .filter-movement, .filter-gender').forEach(cb => { cb.checked = false; });
  const priceSlider = document.getElementById('price-range');
  if (priceSlider) priceSlider.value = 1500000;
  const priceLabel = document.getElementById('price-max-label');
  if (priceLabel) priceLabel.textContent = formatPrice(1500000);
  const allPriceRb = document.querySelector('.price-bracket-radio[value="all"]');
  if (allPriceRb) allPriceRb.checked = true;
  const zeroDiscRb = document.querySelector('.filter-discount[value="0"]');
  if (zeroDiscRb) zeroDiscRb.checked = true;
  document.querySelectorAll('#brand-pills-bar .brand-pill').forEach(p => {
    p.classList.toggle('active', p.dataset.brandFilter === 'ALL');
  });

  syncCategoryUI();
  renderFilteredCatalog();
  updateFilterChips();
  updateMobileFilterBadge();
}

function renderFilteredCatalog() {
  const grid = document.getElementById('products-grid');
  const countEl = document.getElementById('products-count');
  if (!grid) return;

  let list = [...allProducts];

  if (activeFilters.brands.length > 0) {
    list = list.filter(p => activeFilters.brands.some(b => b.toLowerCase() === p.brand.toLowerCase()));
  }

  if (activeFilters.categories.length > 0) {
    list = list.filter(p => activeFilters.categories.some(c => c.toLowerCase() === (p.category || '').toLowerCase()));
  }

  if (activeFilters.niches.length > 0) {
    list = list.filter(p => activeFilters.niches.some(n => n.toLowerCase() === (p.niche || '').toLowerCase()));
  }

  if (activeFilters.strapMaterials.length > 0) {
    list = list.filter(p => {
      const strap = (p.strapMaterial || p.material || '').toLowerCase();
      return activeFilters.strapMaterials.some(sm => strap.includes(sm.toLowerCase()));
    });
  }

  if (activeFilters.movements.length > 0) {
    list = list.filter(p => {
      const move = (p.movement || '').toLowerCase();
      return activeFilters.movements.some(m => move.includes(m.toLowerCase()));
    });
  }

  if (activeFilters.genders.length > 0) {
    list = list.filter(p =>
      activeFilters.genders.some(g => (p.gender || 'unisex').toLowerCase() === g.toLowerCase() || (p.gender || '').toLowerCase() === 'unisex')
    );
  }

  list = list.filter(p => p.price >= activeFilters.minPrice && p.price <= activeFilters.maxPrice);

  if (activeFilters.minDiscount > 0) {
    list = list.filter(p => savingsPercent(p.price, p.originalPrice) >= activeFilters.minDiscount);
  }

  switch (activeSortBy) {
    case 'price-asc':
      list.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      list.sort((a, b) => b.price - a.price);
      break;
    case 'savings':
      list.sort((a, b) => savingsPercent(b.price, b.originalPrice) - savingsPercent(a.price, a.originalPrice));
      break;
    case 'rating':
      list.sort((a, b) => (b.rating || 4.5) - (a.rating || 4.5));
      break;
    case 'newest':
      list.sort((a, b) => b.id - a.id);
      break;
    default:
      list.sort((a, b) =>
        (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) ||
        (b.ratingCount || b.reviews || 0) - (a.ratingCount || a.reviews || 0)
      );
  }

  if (countEl) countEl.textContent = `${list.length} item${list.length !== 1 ? 's' : ''}`;

  if (!list.length) {
    grid.innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:5rem 2rem;color:var(--text-muted)">
        <h3 style="font-family:var(--font-display);font-size:1.65rem;font-weight:400;margin-bottom:0.5rem;color:var(--text)">No Matching Luxury Items Found</h3>
        <p style="font-size:0.92rem;margin-bottom:1.5rem">Try adjusting or clearing your filters to explore our full Fashion, Watches &amp; Accessories edit.</p>
        <button onclick="clearFilters()" class="btn btn-primary" style="margin-inline:auto">Reset All Filters</button>
      </div>`;
  } else {
    grid.innerHTML = list.map(renderProductCard).join('');
    if (window.TaeAnim) {
      window.TaeAnim.initStaggerGrids();
      window.TaeAnim.initWishlistButtons();
      window.TaeAnim.initRipple();
    }
  }
}

function updateFilterChips() {
  const area = document.getElementById('active-filters');
  if (!area) return;

  const chips = [];
  activeFilters.brands.forEach(b => chips.push({ label: b, type: 'brand', val: b }));
  activeFilters.categories.forEach(c => chips.push({ label: c.toUpperCase(), type: 'cat', val: c }));
  activeFilters.niches.forEach(n => chips.push({ label: n, type: 'niche', val: n }));
  activeFilters.strapMaterials.forEach(s => chips.push({ label: 'Material: ' + s, type: 'strap', val: s }));
  activeFilters.movements.forEach(m => chips.push({ label: 'Movement: ' + m, type: 'movement', val: m }));
  activeFilters.genders.forEach(g => chips.push({ label: 'Gender: ' + g, type: 'gender', val: g }));
  if (activeFilters.minDiscount > 0) chips.push({ label: `${activeFilters.minDiscount}%+ Off`, type: 'discount', val: '0' });

  if (!chips.length) { area.innerHTML = ''; return; }

  area.innerHTML = `
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;margin-bottom:1.5rem;padding:0.75rem 1rem;background:var(--off-white);border-radius:10px;border:1px solid var(--border)">
      <span style="font-size:0.8rem;font-weight:700;color:var(--text-muted)">Applied Filters:</span>
      ${chips.map(chip => `
        <span style="display:inline-flex;align-items:center;gap:0.4rem;background:#fff;border:1.5px solid var(--green-light);color:var(--green-dark);padding:0.25rem 0.65rem;border-radius:99px;font-size:0.78rem;font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,0.05)">
          ${chip.label}
          <button onclick="removeFilterChip('${chip.type}', '${chip.val}')" style="background:none;border:none;cursor:pointer;color:var(--green);font-size:0.85rem;line-height:1;display:flex;align-items:center" aria-label="Remove filter">✕</button>
        </span>
      `).join('')}
      <button onclick="clearFilters()" style="margin-left:auto;background:none;border:none;color:var(--green-dark);font-size:0.78rem;font-weight:800;cursor:pointer;text-decoration:underline">Clear All</button>
    </div>
  `;
}

function removeFilterChip(type, val) {
  if (type === 'brand') {
    activeFilters.brands = activeFilters.brands.filter(b => b.toLowerCase() !== val.toLowerCase());
    document.querySelectorAll('.filter-brand').forEach(cb => {
      if (cb.value.toLowerCase() === val.toLowerCase()) cb.checked = false;
    });
    document.querySelectorAll('#brand-pills-bar .brand-pill').forEach(p => {
      p.classList.toggle('active', activeFilters.brands.length === 0 && p.dataset.brandFilter === 'ALL');
    });
  } else if (type === 'cat') {
    activeFilters.categories = activeFilters.categories.filter(c => c.toLowerCase() !== val.toLowerCase());
    document.querySelectorAll(`.filter-cat[value="${val}"]`).forEach(cb => { cb.checked = false; });
    syncCategoryUI();
  } else if (type === 'niche') {
    activeFilters.niches = activeFilters.niches.filter(n => n.toLowerCase() !== val.toLowerCase());
    document.querySelectorAll('.filter-niche').forEach(cb => {
      if (cb.value.toLowerCase() === val.toLowerCase()) cb.checked = false;
    });
    syncCategoryUI();
  } else if (type === 'strap') {
    activeFilters.strapMaterials = activeFilters.strapMaterials.filter(s => s !== val);
    document.querySelectorAll(`.filter-strap[value="${val}"]`).forEach(cb => { cb.checked = false; });
  } else if (type === 'movement') {
    activeFilters.movements = activeFilters.movements.filter(m => m !== val);
    document.querySelectorAll(`.filter-movement[value="${val}"]`).forEach(cb => { cb.checked = false; });
  } else if (type === 'gender') {
    activeFilters.genders = activeFilters.genders.filter(g => g !== val);
    document.querySelectorAll(`.filter-gender[value="${val}"]`).forEach(cb => { cb.checked = false; });
  } else if (type === 'discount') {
    activeFilters.minDiscount = 0;
    document.querySelectorAll('.filter-discount[value="0"]').forEach(rb => { rb.checked = true; });
  }
  renderFilteredCatalog();
  updateFilterChips();
  updateMobileFilterBadge();
}

// ── Product Detail Page ──
function initProductDetailPage() {
  const detailName = document.getElementById('detail-name');
  if (!detailName) return;

  const params = new URLSearchParams(window.location.search);
  let id = parseInt(params.get('id'), 10);
  if (!id) {
    id = parseInt(localStorage.getItem('tae_viewing'), 10) || 101;
  }

  const products = window.PRODUCTS || [];
  const product = products.find(p => p.id === id) || products[0];
  if (!product) return;
  window._currentDetailProduct = product;

  const displayTitle = getDisplayTitle(product);
  document.title = `${displayTitle} — The Authentic Edit`;

  const brandEl = document.getElementById('detail-brand');
  if (brandEl) brandEl.textContent = product.brand;
  detailName.textContent = product.name;

  const priceEl = document.getElementById('detail-price');
  if (priceEl) priceEl.textContent = formatPrice(product.price);

  const origEl = document.getElementById('detail-orig');
  if (origEl) origEl.textContent = formatPrice(product.originalPrice);

  const savingsEl = document.getElementById('detail-savings');
  if (savingsEl) savingsEl.textContent = `Save ${savingsPercent(product.price, product.originalPrice)}% OFF`;

  const descEl = document.getElementById('detail-desc');
  if (descEl) descEl.textContent = product.description || 'Crafted with premium materials and sourced directly from official global brand boutiques with original receipts.';

  const bcEl = document.getElementById('detail-breadcrumb');
  if (bcEl) bcEl.textContent = displayTitle;

  const ratingEl = document.getElementById('detail-rating');
  if (ratingEl) ratingEl.textContent = (product.rating || 4.8).toFixed(1);

  const reviewsEl = document.getElementById('detail-reviews');
  if (reviewsEl) {
    const rev = product.ratingCount || product.reviews || 420;
    reviewsEl.textContent = `${Number(rev).toLocaleString()} Ratings & Verified Reviews`;
  }

  const mainImg = document.getElementById('detail-main-img');
  if (mainImg) {
    mainImg.src = product.image;
    mainImg.alt = displayTitle;
  }

  const thumbImg = document.getElementById('thumb-1');
  if (thumbImg) thumbImg.src = product.image;

  // Dynamic Options / Sizes label & buttons
  const cat = (product.category || '').toLowerCase();
  const optionsLabel = document.getElementById('detail-options-label');
  if (optionsLabel) {
    if (cat === 'clothing' || cat === 'sneakers') optionsLabel.textContent = 'Select Size';
    else if (cat === 'perfumes') optionsLabel.textContent = 'Bottle Volume';
    else if (cat === 'watches') optionsLabel.textContent = 'Case & Strap Option';
    else optionsLabel.textContent = 'Size / Edition';
  }

  const sizesContainer = document.getElementById('detail-sizes');
  if (sizesContainer) {
    const fallbackOpt = product.caseDiameter || product.volume || 'Standard One Size';
    const sizes = (product.sizes && product.sizes.length) ? product.sizes : [fallbackOpt];
    window._selectedDetailSize = sizes[0];
    sizesContainer.innerHTML = sizes.map((s, idx) => {
      const safeS = String(s).replace(/"/g, '&quot;');
      return `<button type="button" class="size-btn ${idx === 0 ? 'active' : ''}" data-size="${safeS}" onclick="selectDetailSize(this, this.dataset.size)" style="padding:0.45rem 1.1rem;border-radius:8px;font-weight:600;font-size:0.88rem">${s}</button>`;
    }).join('');
  }

  // Category-specific Specifications Grid
  const specsGrid = document.getElementById('specs-grid');
  if (specsGrid) {
    let specs = [];
    if (cat === 'watches') {
      specs = [
        { label: 'Brand House', val: product.brand },
        { label: 'Model / Reference', val: product.sku || 'Official Release' },
        { label: 'Movement / Caliber', val: product.movement || 'Quartz' },
        { label: 'Case Diameter', val: product.caseDiameter || '42 mm' },
        { label: 'Strap Material', val: product.strapMaterial || 'Stainless Steel' },
        { label: 'Dial Shape', val: product.dialShape || 'Round' },
        { label: 'Water Resistance', val: product.waterResistance || '50m (5 ATM)' },
        { label: 'Official Warranty', val: product.warranty || '2 Years International Brand Warranty' },
        { label: 'Authenticity Guarantee', val: 'Original Brand Box, Card & Receipt Included' }
      ];
    } else if (cat === 'bags') {
      specs = [
        { label: 'Brand House', val: product.brand },
        { label: 'Style / SKU', val: product.sku || product.subcategory || 'Designer Bag' },
        { label: 'Material', val: product.material || 'Genuine Calfskin Leather' },
        { label: 'Dimensions', val: product.dimensions || '25 x 16 x 7 cm' },
        { label: 'Hardware Finish', val: product.hardware || 'Polished Signature Metal' },
        { label: 'Sourcing Origin', val: 'Direct Global Flagship Boutique' },
        { label: 'Packaging', val: 'Original Dustbag, Serial & Authentication Cards' }
      ];
    } else if (cat === 'sneakers') {
      specs = [
        { label: 'Brand House', val: product.brand },
        { label: 'Reference / SKU', val: product.sku || 'Authentic Edition' },
        { label: 'Upper Material', val: product.material || 'Premium Leather & Textile' },
        { label: 'Sole Construction', val: 'Cushioned Performance Cupsole' },
        { label: 'Sizing Standard', val: 'EU / UK True-to-Size Fit' },
        { label: 'Packaging', val: 'Original Retail Box & Extra Tags' }
      ];
    } else if (cat === 'clothing') {
      specs = [
        { label: 'Brand House', val: product.brand },
        { label: 'Collection Niche', val: product.niche || product.subcategory || 'Designer Apparel' },
        { label: 'Reference / SKU', val: product.sku || 'New Season' },
        { label: 'Fabric Composition', val: product.material || '100% Premium Cotton' },
        { label: 'Fit Profile', val: product.fit || 'Tailored Modern Fit' },
        { label: 'Care Instructions', val: 'Dry Clean or Gentle Cold Wash' },
        { label: 'Packaging', val: 'Original Brand Swing Tags & Garment Bag' }
      ];
    } else if (cat === 'perfumes') {
      specs = [
        { label: 'Fragrance House', val: product.brand },
        { label: 'Concentration', val: product.concentration || 'Eau de Parfum' },
        { label: 'Volume', val: product.volume || '70 ml / 2.4 fl.oz' },
        { label: 'Olfactory Notes', val: product.notes || 'Amber, Wood, Spices' },
        { label: 'Longevity / Sillage', val: 'Long-Lasting (12+ Hours)' },
        { label: 'Packaging', val: '100% Factory-Sealed Retail Box' }
      ];
    } else {
      specs = [
        { label: 'Brand House', val: product.brand },
        { label: 'Category', val: product.subcategory || (product.category || 'Accessories').toUpperCase() },
        { label: 'Reference / SKU', val: product.sku || 'Signature Edition' },
        { label: 'Material', val: product.material || 'Genuine Calfskin / Acetate' },
        { label: 'Hardware / Finish', val: product.hardware || 'Signature Polished Finish' },
        { label: 'Packaging', val: 'Official Brand Case, Pouch & Authenticity Card' }
      ];
    }

    specsGrid.innerHTML = specs.map(s => `
      <div class="spec-box">
        <div class="spec-label">${s.label}</div>
        <div class="spec-val">${s.val}</div>
      </div>
    `).join('');
  }

  const deliveryDaysEl = document.getElementById('detail-delivery-days');
  if (deliveryDaysEl) deliveryDaysEl.textContent = `≤ ${product.deliveryDays || 18} days`;

  const outOfStock = isOutOfStock(product);
  const stockEl = document.getElementById('detail-stock-status');
  if (stockEl) {
    if (outOfStock) {
      stockEl.innerHTML = '<span class="badge-outstock">Out of Stock — Check back on next restock</span>';
    } else if (typeof product.stock === 'number' && product.stock <= 3) {
      stockEl.innerHTML = `<span class="badge-lowstock">Low Stock — Only ${product.stock} unit(s) left in Batch 7</span>`;
    } else {
      stockEl.innerHTML = `<span style="font-size:0.78rem;font-weight:600;color:var(--green-dark)">In Stock (${product.stock || 12} available in current sourcing batch)</span>`;
    }
  }

  const addBtn = document.getElementById('detail-add-cart');
  if (addBtn) {
    addBtn.disabled = outOfStock;
    addBtn.innerHTML = outOfStock ? 'Currently Out of Stock' : 'Add to Bag &amp; Pre-Order';
    addBtn.onclick = () => {
      const qtyInput = document.getElementById('detail-qty');
      const qty = qtyInput ? (parseInt(qtyInput.value, 10) || 1) : 1;
      addToCart(product.id, window._selectedDetailSize || 'Standard', qty, addBtn);
    };
  }

  const qtyMinus = document.getElementById('detail-qty-minus');
  const qtyPlus = document.getElementById('detail-qty-plus');
  const qtyInput = document.getElementById('detail-qty');
  if (qtyMinus && qtyPlus && qtyInput) {
    qtyMinus.onclick = () => {
      const v = parseInt(qtyInput.value, 10) || 1;
      if (v > 1) {
        qtyInput.value = v - 1;
        updateDetailWhatsAppLink(product);
      }
    };
    qtyPlus.onclick = () => {
      const v = parseInt(qtyInput.value, 10) || 1;
      if (v < 10) {
        qtyInput.value = v + 1;
        updateDetailWhatsAppLink(product);
      }
    };
  }

  updateDetailWhatsAppLink(product);

  const wishBtn = document.getElementById('detail-wishlist');
  if (wishBtn) {
    wishBtn.dataset.pid = product.id;
    const wl = (window.TaeAnim ? window.TaeAnim.getWishlist() : []);
    const isSaved = wl.includes(product.id);
    wishBtn.classList.toggle('active', isSaved);
    wishBtn.textContent = isSaved ? 'Saved in Wishlist' : 'Save to Wishlist';
    wishBtn.onclick = () => {
      if (window.TaeAnim) window.TaeAnim.toggleWishlist(product.id);
    };
  }

  // Detail Page Info Accordions
  document.querySelectorAll('#detail-accordion .accordion-trigger').forEach(trigger => {
    if (trigger.dataset.accBound) return;
    trigger.dataset.accBound = '1';
    trigger.addEventListener('click', () => {
      const item = trigger.closest('.accordion-item');
      if (!item) return;
      const isOpen = item.classList.contains('open');
      item.classList.toggle('open', !isOpen);
      trigger.setAttribute('aria-expanded', String(!isOpen));
    });
  });

  // Related Grid
  const relatedGrid = document.getElementById('related-grid');
  if (relatedGrid) {
    const related = products.filter(p => p.id !== product.id && (p.category === product.category || p.brand === product.brand)).slice(0, 4);
    relatedGrid.innerHTML = related.map(renderProductCard).join('');
    if (window.TaeAnim) {
      window.TaeAnim.initStaggerGrids();
      window.TaeAnim.initWishlistButtons();
      window.TaeAnim.initRipple();
    }
  }
}

function updateDetailWhatsAppLink(product) {
  const link = document.getElementById('detail-whatsapp-concierge');
  const p = product || window._currentDetailProduct;
  if (!link || !p) return;
  const qtyInput = document.getElementById('detail-qty');
  const qty = Math.max(1, parseInt(qtyInput && qtyInput.value, 10) || 1);
  const selectedOpt = window._selectedDetailSize || 'Standard';
  const unitPrice = Number(p.price) || 0;
  const total = unitPrice * qty;
  const lines = [
    'Hello Yusuf (The Authentic Edit), I would like to order / inquire about this item:',
    '',
    `Item: ${p.name}`,
    `Brand: ${p.brand || 'TAE'}`,
    p.sku ? `SKU: ${p.sku}` : null,
    `Selected Option: ${selectedOpt}`,
    `Quantity: ${qty}`,
    `Unit Price: NGN ${unitPrice.toLocaleString('en-NG')}`,
    `Estimated Total: NGN ${total.toLocaleString('en-NG')}`
  ].filter(Boolean);
  link.href = `https://wa.me/${TAE_WHATSAPP_PHONE}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function selectDetailSize(btn, size) {
  document.querySelectorAll('#detail-sizes .size-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  window._selectedDetailSize = size;
  updateDetailWhatsAppLink(window._currentDetailProduct);
}

function setDetailThumb(el) {
  document.querySelectorAll('.gallery-thumb').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  const img = el.querySelector('img');
  const main = document.getElementById('detail-main-img');
  if (img && main) main.src = img.src;
}

// ── Cart & Yusuf WhatsApp Checkout Page ──
let selectedPaymentMethod = 'WhatsApp Concierge & Bank Transfer';

function initCartPage() {
  const cartList = document.getElementById('cart-items') || document.getElementById('cart-items-list');
  if (!cartList) return;

  renderCartPage();
  bindPaymentMethods();
  bindCheckoutHandlers();
}

function bindPaymentMethods() {
  const methods = document.querySelectorAll('.payment-methods .pay-method');
  const secNote = document.getElementById('payment-security-note');
  if (!methods.length) return;

  const noteMap = {
    'pay-whatsapp': { label: 'WhatsApp Concierge & Bank Transfer', msg: `Confirm your order directly with Yusuf on WhatsApp (${TAE_WHATSAPP_DISPLAY}) with instant account details.` },
    'pay-paystack': { label: 'Paystack', msg: 'Encrypted Card, USSD & Bank checkout verified alongside your WhatsApp dispatch ticket.' },
    'pay-flutterwave': { label: 'Flutterwave', msg: 'Protected by Flutterwave 256-bit SSL escrow until delivery.' },
    'pay-transfer': { label: 'Bank Transfer', msg: 'Instant Naira bank transfer confirmation via Yusuf on WhatsApp.' }
  };

  function selectPay(el) {
    methods.forEach(m => m.classList.remove('active'));
    el.classList.add('active');
    const info = noteMap[el.id] || { label: el.textContent.trim(), msg: 'Secured order checkout via Yusuf on WhatsApp.' };
    selectedPaymentMethod = info.label;
    if (secNote) secNote.textContent = info.msg;
  }

  methods.forEach(m => {
    m.addEventListener('click', () => selectPay(m));
    m.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectPay(m);
      }
    });
  });
}

function renderCartPage() {
  const cartList = document.getElementById('cart-items') || document.getElementById('cart-items-list');
  const emptyEl = document.getElementById('cart-empty');
  const contentEl = document.getElementById('cart-content');
  const subtotalEl = document.getElementById('summary-subtotal') || document.getElementById('cart-subtotal');
  const shippingEl = document.getElementById('summary-shipping');
  const totalEl = document.getElementById('summary-total') || document.getElementById('cart-total');
  const savingsEl = document.getElementById('summary-savings');

  if (!cartList) return;

  if (!cart.length) {
    cartList.innerHTML = '';
    if (emptyEl) emptyEl.style.display = 'block';
    if (contentEl) contentEl.style.display = 'none';
    if (subtotalEl) subtotalEl.textContent = formatPrice(0);
    if (totalEl) totalEl.textContent = formatPrice(0);
    if (savingsEl) savingsEl.textContent = formatPrice(0);
    return;
  }

  if (emptyEl) emptyEl.style.display = 'none';
  if (contentEl) contentEl.style.display = 'grid';

  cartList.innerHTML = cart.map(item => {
    const price = item.price || 0;
    const qty = item.qty || 1;
    return `
      <div class="cart-item">
        <div class="cart-item-img">
          <img src="${item.image || 'images/tae-logo.jpg'}" alt="${item.name}" onerror="this.src='images/tae-logo.jpg'">
        </div>
        <div class="cart-item-details">
          <div class="cart-item-brand">${item.brand || 'The Authentic Edit'}</div>
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-size">Option: <strong>${item.size || 'Standard'}</strong></div>
          <div class="qty-control">
            <button type="button" class="qty-btn" onclick="updateQty('${item.key}', -1)">−</button>
            <span class="qty-num">${qty}</span>
            <button type="button" class="qty-btn" onclick="updateQty('${item.key}', 1)">+</button>
            <button type="button" class="cart-item-remove" onclick="removeFromCart('${item.key}')">Remove</button>
          </div>
        </div>
        <div class="cart-item-price">
          <div class="price">${formatPrice(price * qty)}</div>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:0.25rem">${formatPrice(price)} each</div>
        </div>
      </div>
    `;
  }).join('');

  const subtotal = getCartTotal();
  const shipping = subtotal >= 150000 ? 0 : 3500;
  const total = subtotal + shipping;
  const totalSavings = getCartSavings();

  if (subtotalEl) subtotalEl.textContent = formatPrice(subtotal);
  if (shippingEl) shippingEl.textContent = shipping === 0 ? 'FREE' : formatPrice(shipping);
  if (totalEl) totalEl.textContent = formatPrice(total);
  if (savingsEl) savingsEl.textContent = formatPrice(totalSavings);
}

function buildWhatsAppOrderUrl(order) {
  const lines = [
    'Hello Yusuf (The Authentic Edit), I would like to confirm my order:',
    '',
    `Order Ref: ${order.id}`,
    `Customer: ${order.customer.name}`,
    `Phone: ${order.customer.phone}`,
    `Email: ${order.customer.email}`,
    `Delivery Address: ${order.customer.address}, ${order.customer.city}, ${order.customer.state}`,
    `Preferred Payment: ${order.paymentMethod}`,
    '',
    'Order Items:'
  ];

  (order.items || []).forEach((it, idx) => {
    const skuText = it.sku ? ` | SKU: ${it.sku}` : '';
    lines.push(`${idx + 1}. ${it.name} | Option: ${it.size || 'Standard'}${skuText} | Qty: ${it.qty} | NGN ${Number(it.price * it.qty).toLocaleString('en-NG')}`);
  });

  lines.push('');
  lines.push(`Subtotal: NGN ${Number(order.subtotal).toLocaleString('en-NG')}`);
  lines.push(`Delivery: ${order.shipping === 0 ? 'FREE' : 'NGN ' + Number(order.shipping).toLocaleString('en-NG')}`);
  lines.push(`Total Payable: NGN ${Number(order.total).toLocaleString('en-NG')}`);
  if (order.savings > 0) {
    lines.push(`Total Savings: NGN ${Number(order.savings).toLocaleString('en-NG')}`);
  }
  return `https://wa.me/${TAE_WHATSAPP_PHONE}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function bindCheckoutHandlers() {
  const checkoutForm = document.getElementById('checkout-form');
  if (!checkoutForm) return;

  checkoutForm.addEventListener('submit', function(e) {
    e.preventDefault();
    if (!cart.length) {
      showToast('Your shopping bag is empty', 'error');
      return;
    }

    const liveCatalog = window.PRODUCTS || [];
    const unavailable = cart.find(item => {
      const prod = liveCatalog.find(p => p.id === item.id);
      return prod && isOutOfStock(prod);
    });
    if (unavailable) {
      showToast(`"${unavailable.name}" is out of stock. Please remove it from your bag.`, 'error');
      return;
    }

    const firstName = document.getElementById('first-name')?.value?.trim() || '';
    const lastName = document.getElementById('last-name')?.value?.trim() || '';
    const fullName = `${firstName} ${lastName}`.trim();
    const email = document.getElementById('email')?.value?.trim() || '';
    const phone = document.getElementById('phone')?.value?.trim() || '';
    const address = document.getElementById('address')?.value?.trim() || '';
    const state = document.getElementById('state')?.value || '';
    const city = document.getElementById('city')?.value?.trim() || '';

    if (!firstName || !lastName || !email || !phone || !address || !state || !city) {
      showToast('Please complete all delivery details before placing your order.', 'error');
      return;
    }

    const subtotal = getCartTotal();
    const shipping = subtotal >= 150000 ? 0 : 3500;
    const savings = getCartSavings();
    const orderId = 'TAE-' + Math.floor(100000 + Math.random() * 900000);
    const nowIso = new Date().toISOString();

    const orderItems = cart.map(c => {
      const match = liveCatalog.find(p => p.id === c.id);
      return { ...c, sku: (match && match.sku) || '' };
    });

    const orderData = {
      id: orderId,
      createdAt: nowIso,
      date: nowIso,
      customer: { firstName, lastName, name: fullName, email, phone, address, city, state },
      items: orderItems,
      subtotal,
      shipping,
      total: subtotal + shipping,
      savings,
      paymentMethod: selectedPaymentMethod,
      batch: 'Batch 7',
      status: 'Payment Confirmed'
    };

    const waUrl = buildWhatsAppOrderUrl(orderData);
    orderData.whatsappUrl = waUrl;

    const orders = JSON.parse(localStorage.getItem('tae_orders') || '[]');
    orders.unshift(orderData);
    localStorage.setItem('tae_orders', JSON.stringify(orders));

    cart = [];
    saveCart();
    renderCartPage();

    try { window.open(waUrl, '_blank', 'noopener'); } catch (_) {}
    showOrderSuccessModal(orderData, waUrl);
  });
}

function showOrderSuccessModal(order, waUrl) {
  const targetWaUrl = waUrl || buildWhatsAppOrderUrl(order);
  const modal = document.createElement('div');
  modal.className = 'modal-overlay open';
  modal.style.cssText = 'position:fixed;inset:0;background:rgba(12,81,63,0.68);backdrop-filter:blur(8px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:1.25rem';
  modal.innerHTML = `
    <div style="background:#fff;border-radius:20px;max-width:480px;width:100%;padding:2.25rem;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,0.2)">
      <div style="width:62px;height:62px;background:var(--green-xlight);border:2px solid var(--green);border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 1.25rem;color:var(--green-dark)">
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      <h3 style="font-family:var(--font-display);font-size:2rem;font-weight:400;color:var(--text);margin-bottom:0.4rem">Order Ready for Yusuf</h3>
      <p style="font-size:0.9rem;color:var(--text-muted);margin-bottom:1.25rem">Thank you, <strong>${order.customer.name}</strong>. Your order summary is ready to send directly to Yusuf on WhatsApp.</p>
      <div style="background:var(--off-white);padding:1rem;border-radius:12px;margin-bottom:1.25rem;font-size:0.85rem;text-align:left">
        <div style="display:flex;justify-content:space-between;margin-bottom:0.35rem"><span>Order ID</span><strong style="color:var(--green-dark)">${order.id}</strong></div>
        <div style="display:flex;justify-content:space-between;margin-bottom:0.35rem"><span>Total Payable</span><strong>${formatPrice(order.total)}</strong></div>
        <div style="display:flex;justify-content:space-between;margin-bottom:0.35rem"><span>WhatsApp Desk</span><strong>Yusuf (${TAE_WHATSAPP_DISPLAY})</strong></div>
        <div style="display:flex;justify-content:space-between"><span>Delivery</span><span>${order.customer.city}, ${order.customer.state}</span></div>
      </div>
      <a href="${targetWaUrl}" target="_blank" rel="noopener" id="whatsapp-order-cta" class="btn btn-primary btn-full" style="justify-content:center;margin-bottom:0.75rem">
        Send Order to Yusuf on WhatsApp (${TAE_WHATSAPP_DISPLAY})
      </a>
      <button type="button" class="btn btn-outline btn-full" onclick="this.closest('.modal-overlay').remove(); window.location.href='index.html'" style="justify-content:center">Return to Storefront</button>
    </div>
  `;
  document.body.appendChild(modal);
}

// ── Live Search (Multi-Department Instant Autocomplete) ──
function initLiveSearch() {
  const trigger = document.getElementById('search-trigger-btn');
  const modal = document.getElementById('search-modal');
  const input = document.getElementById('search-modal-input');
  const closeBtn = document.getElementById('search-modal-close');
  const results = document.getElementById('search-modal-results');
  if (!trigger || !modal) return;

  function openSearch() {
    modal.classList.add('open');
    setTimeout(() => input && input.focus(), 80);
    document.body.style.overflow = 'hidden';
  }

  function closeSearch() {
    modal.classList.remove('open');
    document.body.style.overflow = '';
    if (input) input.value = '';
    if (results) results.innerHTML = '';
  }

  trigger.addEventListener('click', openSearch);
  if (closeBtn) closeBtn.addEventListener('click', closeSearch);
  modal.addEventListener('click', e => { if (e.target === modal) closeSearch(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('open')) closeSearch(); });

  if (!input || !results) return;

  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    if (q.length < 2) { results.innerHTML = ''; return; }

    const products = window.PRODUCTS || [];
    const matches = products.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q) ||
      (p.subcategory || '').toLowerCase().includes(q) ||
      (p.material || '').toLowerCase().includes(q) ||
      (p.color || '').toLowerCase().includes(q) ||
      (p.movement || '').toLowerCase().includes(q) ||
      (p.strapMaterial || '').toLowerCase().includes(q) ||
      (Array.isArray(p.tags) && p.tags.some(t => t.toLowerCase().includes(q)))
    ).slice(0, 10);

    if (!matches.length) {
      results.innerHTML = `<div style="padding:2.5rem;text-align:center;color:var(--text-muted);font-size:0.95rem">No authentic items found matching "${q}"</div>`;
      return;
    }

    results.innerHTML = matches.map(p => `
      <div class="search-result-item" onclick="goToProduct(${p.id})">
        <div class="search-result-img"><img src="${p.image}" alt="${p.brand}" onerror="this.src='images/tae-logo.jpg'"></div>
        <div style="flex:1">
          <div style="font-size:0.72rem;font-weight:800;color:var(--green);letter-spacing:0.15em;text-transform:uppercase">${p.brand}</div>
          <div style="font-weight:600;font-size:0.9rem;color:var(--text)">${p.name}</div>
          <div style="font-size:0.75rem;color:var(--text-muted)">${p.subcategory || p.movement || (p.category ? p.category.toUpperCase() : 'LUXURY')}</div>
        </div>
        <div style="font-weight:800;font-size:0.95rem;color:var(--green-dark);white-space:nowrap">${formatPrice(p.price)}</div>
      </div>
    `).join('');
  });
}

// ── Mobile Catalog Controls (Filter Drawer + Sort Sheet) ──
function initMobileCatalogControls() {
  const sidebar = document.getElementById('filter-sidebar');
  const backdrop = document.getElementById('filter-drawer-backdrop');
  const openFilter = document.getElementById('open-filter-btn');
  const closeFilter = document.getElementById('close-filter-drawer');
  const applyBtn = document.getElementById('mobile-apply-btn');
  const clearMob = document.getElementById('mobile-clear-btn');
  const sortSheet = document.getElementById('sort-sheet-overlay');
  const openSort = document.getElementById('open-sort-btn');
  const closeSort = document.getElementById('close-sort-sheet');
  const sortSelect = document.getElementById('sort-select');

  function openDrawer() {
    if (sidebar) sidebar.classList.add('drawer-open');
    if (backdrop) backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
  function closeDrawer() {
    if (sidebar) sidebar.classList.remove('drawer-open');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  }
  function openSortSheet() {
    if (sortSheet) sortSheet.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function closeSortSheet() {
    if (sortSheet) sortSheet.classList.remove('open');
    document.body.style.overflow = '';
  }

  if (openFilter) openFilter.addEventListener('click', openDrawer);
  if (closeFilter) closeFilter.addEventListener('click', closeDrawer);
  if (backdrop) backdrop.addEventListener('click', closeDrawer);
  if (applyBtn) applyBtn.addEventListener('click', closeDrawer);
  if (clearMob) clearMob.addEventListener('click', clearFilters);

  if (openSort) openSort.addEventListener('click', openSortSheet);
  if (closeSort) closeSort.addEventListener('click', closeSortSheet);
  if (sortSheet) sortSheet.addEventListener('click', e => { if (e.target === sortSheet) closeSortSheet(); });

  document.querySelectorAll('input[name="mobile-sort"]').forEach(radio => {
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      if (sortSelect) {
        sortSelect.value = radio.value;
        sortSelect.dispatchEvent(new Event('change'));
      }
      closeSortSheet();
    });
  });

  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      const r = document.querySelector(`input[name="mobile-sort"][value="${sortSelect.value}"]`);
      if (r) r.checked = true;
    });
  }

  updateMobileFilterBadge();
}

// ── Hamburger Nav Menu (Single Authoritative Owner) ──
function initHamburger() {
  const ham = document.getElementById('hamburger');
  const menu = document.getElementById('mobile-menu');
  const closeB = document.getElementById('mobile-menu-close');
  if (!ham || !menu) return;

  const links = menu.querySelectorAll('a, button');

  function openMenu() {
    menu.classList.add('open');
    ham.classList.add('active');
    ham.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    links.forEach((el, i) => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(-18px)';
      setTimeout(() => {
        el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
        el.style.opacity = '1';
        el.style.transform = 'translateX(0)';
      }, 40 + i * 35);
    });
  }

  function closeMenu() {
    menu.classList.remove('open');
    ham.classList.remove('active');
    ham.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  ham.addEventListener('click', () => {
    if (menu.classList.contains('open')) closeMenu();
    else openMenu();
  });
  if (closeB) closeB.addEventListener('click', closeMenu);
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) closeMenu(); });
}

// ── Live Cloud Sync Refresh Listener ──
window.addEventListener('tae:catalog-ready', function () {
  if (document.getElementById('featured-grid')) initFeaturedGrid();
  if (document.getElementById('home-watches-grid')) initHomeWatchShowcase();
  if (document.getElementById('products-grid')) {
    allProducts = window.PRODUCTS || [];
    buildDynamicBrandFilter();
    updateCategoryCounts();
    renderFilteredCatalog();
  }
  if (document.getElementById('detail-name')) {
    initProductDetailPage();
  }
});

// ── Bootstrapper ──
document.addEventListener('DOMContentLoaded', function() {
  updateCartCount();
  initLiveSearch();
  initFeaturedGrid();
  initHomeWatchShowcase();
  initProductsPage();
  initProductDetailPage();
  initCartPage();
  initHamburger();
  initMobileCatalogControls();
});

window.addToCart = addToCart;
window.removeFromCart = removeFromCart;
window.updateQty = updateQty;
window.goToProduct = goToProduct;
window.openQuickView = openQuickView;
window.closeQuickView = closeQuickView;
window.clearFilters = clearFilters;
window.removeFilterChip = removeFilterChip;
window.showToast = showToast;
window.formatPrice = formatPrice;
window.filterHomeWatches = filterHomeWatches;
window.filterByCategory = filterByCategory;
window.filterByNiche = filterByNiche;
window.buildWhatsAppOrderUrl = buildWhatsAppOrderUrl;
window.selectDetailSize = selectDetailSize;
window.setDetailThumb = setDetailThumb;
