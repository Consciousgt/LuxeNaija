// ============================================================
//  The Authentic Edit (TAE) — Editorial Motion Engine
//  Native Scroll-Timeline / View-Timeline + Progressive Fallbacks
// ============================================================

// ── Brief First-Visit Curtain (Skipped on in-session navigation for speed) ──
(function () {
  function dismissLoader(loader) {
    if (!loader) return;
    loader.classList.add('done');
    setTimeout(() => {
      if (loader.parentNode) loader.parentNode.removeChild(loader);
    }, 380);
  }

  function startLoader() {
    const loader = document.getElementById('page-loader');
    const seen = sessionStorage.getItem('tae_intro_seen');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (seen || reduced) {
      if (loader) dismissLoader(loader);
      return;
    }

    let el = loader;
    if (!el) {
      el = document.createElement('div');
      el.id = 'page-loader';
      el.className = 'page-loader';
      document.body.prepend(el);
    }

    el.innerHTML = `
      <div class="loader-monogram-pill">
        <img src="images/tae-mark.png" alt="TAE Monogram">
      </div>
      <div class="loader-brand" aria-label="THE AUTHENTIC EDIT">THE AUTHENTIC EDIT</div>
      <div class="loader-progress-line"><div class="loader-progress-fill" id="loader-fill"></div></div>
      <div class="loader-sub">100% Original · Timeless Style · Authentic Luxury</div>
    `;

    sessionStorage.setItem('tae_intro_seen', '1');
    const fill = document.getElementById('loader-fill');
    requestAnimationFrame(() => {
      if (fill) fill.style.width = '100%';
    });
    setTimeout(() => dismissLoader(el), 380);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startLoader);
  } else {
    startLoader();
  }
})();

// ── Scroll Progress Bar Fallback (Only if CSS scroll() timeline is unsupported) ──
(function () {
  const bar = document.getElementById('scroll-progress');
  if (!bar) return;
  const nativeScrollSupported = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('animation-timeline', 'scroll()');
  const allowMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  if (!nativeScrollSupported && allowMotion) {
    const updateProgress = () => {
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable));
      bar.style.transform = `scaleX(${ratio})`;
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
  }
})();

// ── Scroll Entry Reveals Fallback (Only when animation-timeline: view() unsupported) ──
function initScrollReveal() {
  const nativeViewSupported = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('(animation-timeline: view()) and (animation-range: entry)');
  const allowMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  if (nativeViewSupported || !allowMotion) return;

  const els = document.querySelectorAll('.reveal, .fade-up, .editorial-reveal');
  if (!els.length) return;
  document.documentElement.classList.add('anim-ready');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });

  els.forEach((el) => observer.observe(el));
}

// ── Stagger Product Cards Fallback (Safe for Tall Catalog Grids) ──
function initStaggerGrids() {
  const allowMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  const grids = document.querySelectorAll('.products-grid, .steps-grid, [data-stagger-grid]');
  if (!grids.length) return;

  grids.forEach((grid) => {
    const items = Array.from(grid.querySelectorAll('.product-card, .step-card, [data-stagger-item]'));
    if (!items.length) return;

    // Never hide cards in large catalog grids (prevents blank viewport on tall mobile lists)
    if (!allowMotion || items.length > 36) {
      items.forEach((item) => {
        item.style.opacity = '1';
        item.style.transform = 'none';
      });
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const item = entry.target;
          item.style.opacity = '1';
          item.style.transform = 'translateY(0)';
          observer.unobserve(item);
        }
      });
    }, { threshold: 0.01, rootMargin: '80px 0px 80px 0px' });

    items.forEach((item, idx) => {
      const rect = item.getBoundingClientRect();
      if (rect.top < window.innerHeight * 1.15) {
        item.style.opacity = '1';
        item.style.transform = 'translateY(0)';
      } else {
        item.style.opacity = '0';
        item.style.transform = 'translateY(14px)';
        item.style.transition = `opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1) ${Math.min(idx % 6, 5) * 35}ms, transform 0.4s cubic-bezier(0.16, 1, 0.3, 1) ${Math.min(idx % 6, 5) * 35}ms`;
        observer.observe(item);
      }
    });
  });
}

// ── Animated Counters ──
function animateCounter(el, target, duration) {
  duration = duration || 1300;
  const suffix = el.dataset.suffix || '';
  const prefix = el.dataset.prefix || '';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = prefix + target.toLocaleString() + suffix;
    return;
  }
  let start = null;
  const step = (ts) => {
    if (!start) start = ts;
    const progress = Math.min((ts - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.floor(eased * target);
    el.textContent = prefix + current.toLocaleString() + suffix;
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function initCounters() {
  const counters = document.querySelectorAll('[data-count]');
  if (!counters.length) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const target = parseInt(entry.target.dataset.count, 10);
        animateCounter(entry.target, target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.25 });
  counters.forEach((el) => observer.observe(el));
}

// ── Marquee Pause/Play Accessibility Control (WCAG 2.2.2) ──
function initMarqueeControl() {
  const btn = document.getElementById('marquee-toggle');
  const track = document.getElementById('marquee-track');
  if (!btn || !track || btn.dataset.bound) return;
  btn.dataset.bound = '1';
  btn.addEventListener('click', () => {
    const paused = track.classList.toggle('marquee-paused');
    btn.textContent = paused ? 'Play Houses' : 'Pause';
    btn.setAttribute('aria-label', paused ? 'Resume scrolling houses marquee' : 'Pause scrolling houses marquee');
  });
}

// ── Ripple Effect ──
function addRipple(e) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const btn = e.currentTarget;
  const ripple = document.createElement('span');
  ripple.className = 'ripple-effect';
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 2;
  ripple.style.width = ripple.style.height = size + 'px';
  ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
  ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
  btn.appendChild(ripple);
  ripple.addEventListener('animationend', () => ripple.remove());
}

function initRipple() {
  document.querySelectorAll('.ripple-container, .btn-primary, .btn-outline').forEach((btn) => {
    if (btn.dataset.rippleBound) return;
    btn.dataset.rippleBound = '1';
    btn.addEventListener('click', addRipple);
  });
}

// ── Testimonial Carousel ──
function initTestimonialCarousel() {
  const carousel = document.getElementById('testimonial-carousel');
  const track = document.getElementById('testimonial-track');
  if (!carousel || !track || !track.classList.contains('testimonial-track-inner')) return;

  const dotsContainer = document.getElementById('carousel-dots');
  const prevBtn = document.getElementById('test-prev');
  const nextBtn = document.getElementById('test-next');
  const slides = track.querySelectorAll('.testimonial-slide, .testimonial-card');
  if (!slides.length) return;

  let currentIndex = 0;
  let autoTimer = null;

  function getVisible() {
    if (window.innerWidth >= 1024) return 3;
    if (window.innerWidth >= 768) return 2;
    return 1;
  }
  function maxIndex() { return Math.max(0, slides.length - getVisible()); }

  function createDots() {
    if (!dotsContainer) return;
    dotsContainer.innerHTML = '';
    const total = maxIndex() + 1;
    for (let i = 0; i < total; i++) {
      const dot = document.createElement('button');
      dot.style.cssText = 'width:8px;height:8px;border-radius:50%;border:none;cursor:pointer;transition:all 0.3s ease;background:' + (i === 0 ? 'var(--green)' : 'var(--border)');
      dot.setAttribute('aria-label', 'Slide ' + (i + 1));
      dot.addEventListener('click', () => goTo(i));
      dotsContainer.appendChild(dot);
    }
  }

  function updateDots() {
    if (!dotsContainer) return;
    dotsContainer.querySelectorAll('button').forEach((dot, i) => {
      dot.style.background = i === currentIndex ? 'var(--green)' : 'var(--border)';
      dot.style.width = i === currentIndex ? '24px' : '8px';
      dot.style.borderRadius = '99px';
    });
  }

  function goTo(index) {
    currentIndex = Math.max(0, Math.min(index, maxIndex()));
    const pct = (100 / getVisible()) * currentIndex;
    track.style.transform = 'translateX(-' + pct + '%)';
    updateDots();
  }

  function next() { goTo(currentIndex + 1); }
  function prev() { goTo(currentIndex - 1); }

  function startAuto() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    autoTimer = setInterval(() => {
      if (currentIndex >= maxIndex()) goTo(0); else next();
    }, 5000);
  }
  function stopAuto() { clearInterval(autoTimer); }

  if (prevBtn) prevBtn.addEventListener('click', () => { stopAuto(); prev(); startAuto(); });
  if (nextBtn) nextBtn.addEventListener('click', () => { stopAuto(); next(); startAuto(); });

  let touchStartX = 0;
  carousel.addEventListener('touchstart', (e) => { touchStartX = e.touches[0].clientX; }, { passive: true });
  carousel.addEventListener('touchend', (e) => {
    const diff = touchStartX - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) { stopAuto(); (diff > 0 ? next : prev)(); startAuto(); }
  }, { passive: true });

  let lastVisible = getVisible();
  window.addEventListener('resize', () => {
    const v = getVisible();
    if (v !== lastVisible) {
      lastVisible = v;
      createDots();
      goTo(0);
    }
  });

  createDots();
  goTo(0);
  startAuto();
}

// ── Countdown Timer ──
function initCountdown() {
  const daysEl = document.getElementById('cd-days');
  const hoursEl = document.getElementById('cd-hours');
  const minsEl = document.getElementById('cd-mins');
  const secsEl = document.getElementById('cd-secs');
  if (!daysEl) return;

  const fixedTarget = new Date('2027-01-15T23:59:59').getTime();
  const target = fixedTarget > Date.now() ? fixedTarget : (Date.now() + 6 * 86400000);
  function pad(n) { return String(n).padStart(2, '0'); }

  function tick() {
    const diff = Math.max(0, target - Date.now());
    daysEl.textContent = pad(Math.floor(diff / 86400000));
    hoursEl.textContent = pad(Math.floor((diff % 86400000) / 3600000));
    minsEl.textContent = pad(Math.floor((diff % 3600000) / 60000));
    secsEl.textContent = pad(Math.floor((diff % 60000) / 1000));
  }
  tick();
  setInterval(tick, 1000);
}

// ── Navbar Scroll Effect ──
function initNavbar() {
  const navbar = document.getElementById('navbar');
  if (!navbar) return;
  const sync = () => navbar.classList.toggle('scrolled', window.scrollY > 30);
  sync();
  window.addEventListener('scroll', sync, { passive: true });
}

// ── FAQ Accordion ──
function initFAQ() {
  document.querySelectorAll('.faq-item').forEach((item) => {
    const question = item.querySelector('.faq-q, .faq-question');
    if (!question || question.dataset.faqBound) return;
    question.dataset.faqBound = '1';

    const toggle = () => {
      const isOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach((i) => {
        i.classList.remove('open');
        const qEl = i.querySelector('.faq-q, .faq-question');
        if (qEl) qEl.setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        item.classList.add('open');
        question.setAttribute('aria-expanded', 'true');
      }
    };

    question.addEventListener('click', toggle);
    question.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
  });
}

// ── Wishlist (Clean text + SVG icon, zero emojis) ──
const WISHLIST_KEY = 'tae_wishlist';

function getWishlist() {
  let list = JSON.parse(localStorage.getItem(WISHLIST_KEY) || 'null');
  if (list === null) {
    const legacy = localStorage.getItem('luxenaija_wishlist');
    list = legacy ? JSON.parse(legacy || '[]') : [];
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(list));
  }
  return list;
}

function toggleWishlist(productId) {
  const list = getWishlist();
  const idx = list.indexOf(productId);
  const added = idx < 0;
  if (added) {
    list.push(productId);
    if (window.showToast) showToast('Saved to wishlist', 'success');
  } else {
    list.splice(idx, 1);
    if (window.showToast) showToast('Removed from wishlist', 'info');
  }
  localStorage.setItem(WISHLIST_KEY, JSON.stringify(list));
  document.querySelectorAll('.wishlist-btn[data-pid="' + productId + '"]').forEach((btn) => {
    btn.classList.toggle('active', added);
    btn.style.transform = 'scale(1.18)';
    setTimeout(() => { btn.style.transform = ''; }, 180);
  });
  const detailWish = document.getElementById('detail-wishlist');
  if (detailWish && parseInt(detailWish.dataset.pid, 10) === productId) {
    detailWish.classList.toggle('active', added);
    detailWish.textContent = added ? 'Saved in Wishlist' : 'Save to Wishlist';
  }
}

function initWishlistButtons() {
  const list = getWishlist();
  document.querySelectorAll('.wishlist-btn').forEach((btn) => {
    const pid = parseInt(btn.dataset.pid, 10);
    btn.classList.toggle('active', list.includes(pid));
  });
}

// ── Init on DOM Ready ──
document.addEventListener('DOMContentLoaded', function () {
  initNavbar();
  initScrollReveal();
  initCounters();
  initRipple();
  initCountdown();
  initTestimonialCarousel();
  initMarqueeControl();
  initFAQ();
  setTimeout(() => {
    initStaggerGrids();
    initWishlistButtons();
  }, 50);
});

window.TaeAnim = {
  animateCounter,
  toggleWishlist,
  getWishlist,
  initStaggerGrids,
  initCardTilt: function () {},
  initWishlistButtons,
  initRipple
};
window.LuxeAnim = window.TaeAnim;
