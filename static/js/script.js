/* ============================================================
   Zaiqa-e-Khaas Restaurant - Main JavaScript
   script.js - Cart, animations, dark mode, UI interactions
   ============================================================ */

// ── Run when DOM is ready ──────────────────────────────────
document.addEventListener('DOMContentLoaded', function () {
  initTheme();
  initNavbar();
  initMobileMenu();
  initScrollAnimations();
  initCartCount();
  initFlashMessages();
  initCategoryFilter();
  initAdminTabs();
  highlightActiveNav();
});

// ============================================================
//  THEME (DARK / LIGHT MODE)
// ============================================================

function initTheme() {
  // Load saved theme from localStorage
  const savedTheme = localStorage.getItem('zaiqa-theme') || 'light';
  setTheme(savedTheme);

  // Attach click handler to theme toggle button
  const toggleBtn = document.getElementById('themeToggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      const current = document.documentElement.getAttribute('data-theme');
      setTheme(current === 'dark' ? 'light' : 'dark');
    });
  }
}

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('zaiqa-theme', theme);

  // Update toggle button icon
  const toggleBtn = document.getElementById('themeToggle');
  if (toggleBtn) {
    toggleBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
    toggleBtn.title = theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
  }
}

// ============================================================
//  NAVBAR
// ============================================================

function initNavbar() {
  const navbar = document.querySelector('.navbar');
  if (!navbar) return;

  // Add 'scrolled' class when page is scrolled down
  window.addEventListener('scroll', function () {
    if (window.scrollY > 50) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  });
}

function highlightActiveNav() {
  // Get current page path
  const path = window.location.pathname;
  const navLinks = document.querySelectorAll('.nav-links a, .mobile-menu a');

  navLinks.forEach(function (link) {
    const href = link.getAttribute('href');
    if (href === path || (path === '/' && href === '/') ||
        (path !== '/' && href !== '/' && path.startsWith(href))) {
      link.classList.add('active');
    }
  });
}

// ============================================================
//  MOBILE MENU
// ============================================================

function initMobileMenu() {
  const hamburger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');

  if (!hamburger || !mobileMenu) return;

  hamburger.addEventListener('click', function () {
    hamburger.classList.toggle('open');
    mobileMenu.classList.toggle('open');
  });

  // Close mobile menu when a link is clicked
  mobileMenu.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      hamburger.classList.remove('open');
      mobileMenu.classList.remove('open');
    });
  });

  // Close when clicking outside
  document.addEventListener('click', function (e) {
    if (!hamburger.contains(e.target) && !mobileMenu.contains(e.target)) {
      hamburger.classList.remove('open');
      mobileMenu.classList.remove('open');
    }
  });
}

// ============================================================
//  SCROLL ANIMATIONS (Intersection Observer)
// ============================================================

function initScrollAnimations() {
  // All elements with fade-in, fade-left, fade-right classes
  const animatedEls = document.querySelectorAll('.fade-in, .fade-left, .fade-right');

  if (!animatedEls.length) return;

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target); // Only animate once
      }
    });
  }, {
    threshold: 0.12,       // Trigger when 12% of element is visible
    rootMargin: '0px 0px -50px 0px'
  });

  animatedEls.forEach(function (el) {
    observer.observe(el);
  });
}

// ============================================================
//  CART SYSTEM
// ============================================================

// Add item to cart (called from Add to Cart buttons)
function addToCart(productId, productName) {
  fetch('/api/cart/add', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: productId, quantity: 1 })
  })
  .then(function (res) { return res.json(); })
  .then(function (data) {
    if (data.success) {
      // Update cart count badge in navbar
      updateCartBadge(data.cart_count);
      // Show button feedback
      showAddedFeedback(productId);
      // Show toast notification
      showToast('🛒 ' + productName + ' added to cart!', 'success');
    }
  })
  .catch(function (err) {
    console.error('Cart error:', err);
    showToast('Something went wrong. Please try again.', 'error');
  });
}

// Remove item from cart (on cart page)
function removeFromCart(productId) {
  fetch('/api/cart/remove', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: productId })
  })
  .then(function (res) { return res.json(); })
  .then(function (data) {
    if (data.success) {
      // Remove the cart item row from the DOM
      var row = document.getElementById('cart-item-' + productId);
      if (row) {
        row.style.opacity = '0';
        row.style.transform = 'translateX(30px)';
        row.style.transition = 'all 0.3s ease';
        setTimeout(function () {
          row.remove();
          updateCartTotals();
          checkEmptyCart();
          initCartCount(); // Re-fetch count
        }, 300);
      }
    }
  })
  .catch(function (err) {
    console.error('Remove error:', err);
  });
}

// Fetch current cart count and update badge
function initCartCount() {
  fetch('/api/cart/count')
  .then(function (res) { return res.json(); })
  .then(function (data) {
    updateCartBadge(data.count);
  })
  .catch(function () { /* Silently fail */ });
}

// Update the cart count badge in navbar
function updateCartBadge(count) {
  var badge = document.getElementById('cartCount');
  if (badge) {
    badge.textContent = count;
    badge.style.display = count > 0 ? 'flex' : 'none';

    // Pulse animation on update
    badge.style.transform = 'scale(1.4)';
    setTimeout(function () { badge.style.transform = 'scale(1)'; }, 300);
  }
}

// Show "Added ✓" feedback on button
function showAddedFeedback(productId) {
  var btn = document.querySelector('[data-product-id="' + productId + '"]');
  if (!btn) return;

  var originalHTML = btn.innerHTML;
  btn.innerHTML = '✓ Added';
  btn.classList.add('added');
  btn.disabled = true;

  setTimeout(function () {
    btn.innerHTML = originalHTML;
    btn.classList.remove('added');
    btn.disabled = false;
  }, 2000);
}

// Recalculate cart totals after removal
function updateCartTotals() {
  var items = document.querySelectorAll('.cart-item[data-price][data-qty]');
  var subtotal = 0;

  items.forEach(function (item) {
    var price = parseFloat(item.getAttribute('data-price'));
    var qty = parseInt(item.getAttribute('data-qty'));
    subtotal += price * qty;
  });

  var subtotalEl = document.getElementById('subtotalAmount');
  var totalEl    = document.getElementById('totalAmount');
  var delivery   = 100; // Fixed delivery fee

  if (subtotalEl) subtotalEl.textContent = 'Rs. ' + subtotal.toFixed(0);
  if (totalEl)    totalEl.textContent    = 'Rs. ' + (subtotal + delivery).toFixed(0);
}

// Show empty cart message if all items removed
function checkEmptyCart() {
  var items = document.querySelectorAll('.cart-item');
  var emptyMsg = document.getElementById('emptyCartMsg');
  var checkoutSection = document.getElementById('checkoutSection');

  if (items.length === 0) {
    if (emptyMsg) emptyMsg.style.display = 'block';
    if (checkoutSection) checkoutSection.style.display = 'none';
  }
}

// ============================================================
//  TOAST NOTIFICATIONS
// ============================================================

function showToast(message, type) {
  type = type || 'success';

  var container = document.getElementById('toastContainer');
  if (!container) {
    // Create container if it doesn't exist
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'flash-container';
    document.body.appendChild(container);
  }

  var toast = document.createElement('div');
  toast.className = 'flash-msg ' + type;
  toast.textContent = message;

  container.appendChild(toast);

  // Auto-remove after 3.5 seconds
  setTimeout(function () {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(30px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(function () { toast.remove(); }, 300);
  }, 3500);
}

// ============================================================
//  FLASH MESSAGES (from Flask)
// ============================================================

function initFlashMessages() {
  var messages = document.querySelectorAll('.flash-msg');
  messages.forEach(function (msg) {
    setTimeout(function () {
      msg.style.opacity = '0';
      msg.style.transform = 'translateX(30px)';
      msg.style.transition = 'all 0.3s ease';
      setTimeout(function () { msg.remove(); }, 300);
    }, 4000);
  });
}

// ============================================================
//  MENU CATEGORY FILTER
// ============================================================

function initCategoryFilter() {
  var catBtns = document.querySelectorAll('.cat-btn');
  if (!catBtns.length) return;

  catBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      // Update active button
      catBtns.forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');

      var target = btn.getAttribute('data-cat');

      // Show/hide category sections
      var sections = document.querySelectorAll('.category-section');
      sections.forEach(function (section) {
        if (target === 'all' || section.getAttribute('data-cat') === target) {
          section.style.display = 'block';
          section.style.animation = 'fadeUp 0.4s ease forwards';
        } else {
          section.style.display = 'none';
        }
      });
    });
  });
}

// ============================================================
//  ADMIN TABS
// ============================================================

function initAdminTabs() {
  var sidebarLinks = document.querySelectorAll('.sidebar-link[data-tab]');
  var tabContents  = document.querySelectorAll('.admin-tab');

  if (!sidebarLinks.length) return;

  sidebarLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      var tabId = link.getAttribute('data-tab');

      // Update active sidebar link
      sidebarLinks.forEach(function (l) { l.classList.remove('active'); });
      link.classList.add('active');

      // Show correct tab
      tabContents.forEach(function (tab) {
        if (tab.id === tabId) {
          tab.style.display = 'block';
          tab.style.animation = 'fadeUp 0.3s ease forwards';
        } else {
          tab.style.display = 'none';
        }
      });
    });
  });
}

// ============================================================
//  ADMIN - OPEN EDIT MODAL
// ============================================================

function openEditModal(id, name, price, description, image, category) {
  document.getElementById('edit_id').value = id;
  document.getElementById('edit_name').value = name;
  document.getElementById('edit_price').value = price;
  document.getElementById('edit_description').value = description;
  document.getElementById('edit_image').value = image;
  document.getElementById('edit_category').value = category;

  // Update form action URL
  var form = document.getElementById('editProductForm');
  if (form) {
    form.action = '/admin/edit_product/' + id;
  }

  openModal('editModal');
}

// Open a modal by ID
function openModal(modalId) {
  var overlay = document.getElementById(modalId);
  if (overlay) overlay.classList.add('open');
}

// Close a modal by ID
function closeModal(modalId) {
  var overlay = document.getElementById(modalId);
  if (overlay) overlay.classList.remove('open');
}

// Close modal when clicking outside
document.addEventListener('click', function (e) {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
  }
});

// Close modal with Escape key
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.open').forEach(function (m) {
      m.classList.remove('open');
    });
  }
});

// ============================================================
//  ADMIN - UPDATE ORDER STATUS
// ============================================================

function updateOrderStatus(orderId, select) {
  fetch('/admin/update_order_status/' + orderId, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'status=' + encodeURIComponent(select.value)
  })
  .then(function (res) { return res.json(); })
  .then(function (data) {
    if (data.success) {
      showToast('Order #' + orderId + ' status updated!', 'success');
      // Update status badge
      var badge = document.querySelector('#order-status-' + orderId);
      if (badge) {
        badge.className = 'status-badge status-' + select.value.toLowerCase();
        badge.textContent = select.value;
      }
    }
  })
  .catch(function () {
    showToast('Failed to update order status.', 'error');
  });
}

// ============================================================
//  CONTACT FORM - simple client-side validation
// ============================================================

var contactForm = document.getElementById('contactForm');
if (contactForm) {
  contactForm.addEventListener('submit', function (e) {
    e.preventDefault();

    var name    = document.getElementById('contactName').value.trim();
    var email   = document.getElementById('contactEmail').value.trim();
    var message = document.getElementById('contactMessage').value.trim();

    if (!name || !email || !message) {
      showToast('Please fill in all fields!', 'error');
      return;
    }

    // Simulate send (no real backend email)
    var btn = contactForm.querySelector('button[type="submit"]');
    btn.textContent = 'Sending...';
    btn.disabled = true;

    setTimeout(function () {
      showToast('✅ Message sent! We will contact you soon.', 'success');
      contactForm.reset();
      btn.textContent = 'Send Message';
      btn.disabled = false;
    }, 1500);
  });
}

// ============================================================
//  SMOOTH PARALLAX on Hero
// ============================================================

var heroBg = document.querySelector('.hero-bg');
if (heroBg) {
  window.addEventListener('scroll', function () {
    var scrolled = window.scrollY;
    heroBg.style.transform = 'translateY(' + scrolled * 0.35 + 'px)';
  }, { passive: true });
}

// ============================================================
//  NUMBER COUNTER ANIMATION (stats on admin page)
// ============================================================

function animateCounter(el, target, duration) {
  duration = duration || 1500;
  var start = 0;
  var step  = target / (duration / 16);
  var isRupees = el.textContent.includes('Rs');

  var timer = setInterval(function () {
    start += step;
    if (start >= target) {
      start = target;
      clearInterval(timer);
    }
    el.textContent = isRupees
      ? 'Rs. ' + Math.floor(start).toLocaleString()
      : Math.floor(start);
  }, 16);
}

// Trigger counters when visible
var statValues = document.querySelectorAll('.stat-card .value');
if (statValues.length) {
  var counterObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        var el = entry.target;
        var text = el.textContent.replace(/[^0-9.]/g, '');
        var num = parseFloat(text);
        if (!isNaN(num)) animateCounter(el, num);
        counterObserver.unobserve(el);
      }
    });
  }, { threshold: 0.5 });

  statValues.forEach(function (el) {
    counterObserver.observe(el);
  });
}

// ============================================================
//  IMAGE LOAD FALLBACK
// ============================================================

document.querySelectorAll('img.food-img').forEach(function (img) {
  img.addEventListener('error', function () {
    // Replace broken image with placeholder
    var parent = img.parentElement;
    parent.innerHTML =
      '<div class="img-placeholder">' +
        '<span>🍽️</span>' +
        '<p>Image coming soon</p>' +
      '</div>';
  });
});
