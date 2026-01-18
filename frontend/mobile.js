// Mobile Navigation Script

let globalAnimationObserver;

document.addEventListener('DOMContentLoaded', function () {
    const navToggle = document.querySelector('.nav-toggle');
    const navMenu = document.querySelector('.nav-menu');
    const navLinks = document.querySelectorAll('.nav-link:not(.nav-dropdown-toggle)');
    const dropdownToggle = document.querySelector('.nav-dropdown-toggle');
    const dropdownItem = dropdownToggle ? dropdownToggle.closest('.nav-item.has-dropdown') : null;
    const dropdownLinks = document.querySelectorAll('.dropdown-link');
    const navOverlay = document.querySelector('.nav-overlay');
    const crossPageLinks = document.querySelectorAll('a[href^="/#"]');
    const body = document.body;

    // Initialize the global animation observer
    try {
        globalAnimationObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    globalAnimationObserver.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        });

        // Initial scan for elements to animate
        const initialElements = document.querySelectorAll('.animate-on-scroll');
        initialElements.forEach(el => globalAnimationObserver.observe(el));
    } catch (error) {
        console.error('Error initializing animation observer:', error);
    }


    if (!navToggle || !navMenu) return;

    let scrollPosition = 0;

    // Toggle mobile menu
    function toggleMobileMenu() {
        const isOpening = !navMenu.classList.contains('mobile-active');
        if (isOpening) {
            scrollPosition = window.scrollY || window.pageYOffset || 0;
            body.dataset.scrollPosition = String(scrollPosition);
        }

        navToggle.classList.toggle('active');
        navMenu.classList.toggle('mobile-active');
        body.classList.toggle('mobile-menu-open');

        if (!navMenu.classList.contains('mobile-active') && dropdownItem) {
            dropdownItem.classList.remove('open');
            if (dropdownToggle) {
                dropdownToggle.setAttribute('aria-expanded', 'false');
            }
        }

        // Prevent background scrolling when menu is open
        if (navMenu.classList.contains('mobile-active')) {
            body.style.overflow = 'hidden';
            body.style.top = `-${scrollPosition}px`;
            if (navOverlay) {
                navOverlay.classList.add('is-active');
            }
        } else {
            const storedScroll = parseInt(body.dataset.scrollPosition || '0', 10);

            // Disable smooth scrolling before restoring position
            const originalScrollBehavior = document.documentElement.style.scrollBehavior;
            document.documentElement.style.scrollBehavior = 'auto';

            body.style.overflow = '';
            body.style.top = '';
            if (navOverlay) {
                navOverlay.classList.remove('is-active');
            }

            if (!Number.isNaN(storedScroll)) {
                window.scrollTo(0, storedScroll);
            }

            // Restore scroll behavior
            requestAnimationFrame(() => {
                document.documentElement.style.scrollBehavior = originalScrollBehavior;
            });
        }
    }

    // Close mobile menu
    function closeMobileMenu(options = {}) {
        const { restoreScroll = true } = options;
        const storedScroll = parseInt(body.dataset.scrollPosition || '0', 10);

        navToggle.classList.remove('active');
        navMenu.classList.remove('mobile-active');
        body.classList.remove('mobile-menu-open');
        body.style.overflow = '';
        body.style.top = '';
        if (navOverlay) {
            navOverlay.classList.remove('is-active');
        }
        if (dropdownItem) {
            dropdownItem.classList.remove('open');
        }
        if (dropdownToggle) {
            dropdownToggle.setAttribute('aria-expanded', 'false');
        }

        // Restore scroll position without triggering scroll events
        if (restoreScroll && !Number.isNaN(storedScroll)) {
            // Temporarily disable smooth scrolling
            const originalScrollBehavior = document.documentElement.style.scrollBehavior;
            document.documentElement.style.scrollBehavior = 'auto';

            // Restore position instantly
            window.scrollTo(0, storedScroll);

            // Restore original scroll behavior after a frame
            requestAnimationFrame(() => {
                document.documentElement.style.scrollBehavior = originalScrollBehavior;
            });
        }
        delete body.dataset.scrollPosition;
    }

    // Event listeners
    navToggle.addEventListener('click', toggleMobileMenu);

    if (navOverlay) {
        navOverlay.addEventListener('click', closeMobileMenu);
    }

    // Close menu when clicking on nav links
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            const href = link.getAttribute('href') || '';
            const isSamePageAnchor = href.startsWith('#') && href.length > 1;
            closeMobileMenu({ restoreScroll: !isSamePageAnchor });
        });
    });

    dropdownLinks.forEach(link => {
        link.addEventListener('click', closeMobileMenu);
    });

    crossPageLinks.forEach(link => {
        link.addEventListener('click', function (event) {
            const isDropdownToggle = link.classList.contains('nav-dropdown-toggle');
            if (isDropdownToggle && window.innerWidth <= 992) {
                return;
            }
            const href = this.getAttribute('href');
            const hashIndex = href.indexOf('#');
            if (hashIndex === -1) {
                return;
            }

            event.preventDefault();
            const targetHash = href.substring(hashIndex);
            if (!targetHash || targetHash === '#') {
                return;
            }

            sessionStorage.setItem('pendingScrollTarget', targetHash);
            closeMobileMenu();

            const path = href.substring(0, hashIndex) || '/';
            if (window.location.pathname !== path) {
                window.location.href = path || '/';
            } else {
                const target = document.querySelector(targetHash);
                if (target) {
                    requestAnimationFrame(() => {
                        const header = document.querySelector('.header');
                        const headerHeight = header ? header.offsetHeight : 0;
                        const targetPosition = target.getBoundingClientRect().top + window.scrollY - headerHeight - 20;

                        window.scrollTo({
                            top: targetPosition,
                            behavior: 'smooth'
                        });
                    });
                }
            }
        });
    });

    const dropdownToggleHref = dropdownToggle ? dropdownToggle.getAttribute('href') : '';
    const isCrossPageToggle = dropdownToggleHref && dropdownToggleHref.startsWith('/#');

    if (dropdownToggle && dropdownItem && isCrossPageToggle) {
        dropdownToggle.addEventListener('click', function (event) {
            if (window.innerWidth <= 992) {
                event.preventDefault();
                const willOpen = !dropdownItem.classList.contains('open');
                dropdownItem.classList.toggle('open', willOpen);
                dropdownToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            }
        });
    }

    // Close menu on escape key
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && navMenu.classList.contains('mobile-active')) {
            closeMobileMenu();
        }
    });

    // Handle window resize
    window.addEventListener('resize', function () {
        if (window.innerWidth > 768 && navMenu.classList.contains('mobile-active')) {
            closeMobileMenu();
        }
        if (window.innerWidth > 768 && navOverlay) {
            navOverlay.classList.remove('is-active');
        }
    });

    // Smooth scroll for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const isDropdownToggle = this.classList.contains('nav-dropdown-toggle');
            if (isDropdownToggle && window.innerWidth <= 992) {
                return;
            }

            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                const header = document.querySelector('.header');
                const headerHeight = header ? header.offsetHeight : 0;

                const targetPosition = target.getBoundingClientRect().top + window.scrollY - headerHeight - 20;

                window.scrollTo({
                    top: targetPosition,
                    behavior: 'smooth'
                });
                closeMobileMenu({ restoreScroll: false });
            }
        });
    });
});

// Touch-friendly hover effects for mobile
if ('ontouchstart' in window) {
    document.body.classList.add('touch-device');

    // Add touch-specific CSS
    const style = document.createElement('style');
    style.innerHTML = `
        .touch-device .btn:hover {
            transform: none;
            box-shadow: none;
        }
        
        .touch-device .btn:active {
            transform: scale(0.98);
        }
        
        .touch-device .service-card:hover {
            transform: none;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
        }
        
        .touch-device .nav-link:hover {
            color: inherit;
        }
    `;
    document.head.appendChild(style);
}

// Suppress long-press selection and context menu on touch devices for non-form elements
if ('ontouchstart' in window) {
    // Prevent selectionstart/contextmenu globally on touch devices unless it's a form control
    // or the user intentionally enabled selection via long-press (body.allow-selection).
    document.addEventListener('selectstart', function (e) {
        const target = e.target;
        if (!target) return;
        const tag = (target.tagName || '').toLowerCase();
        const isForm = tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button' || (target && target.isContentEditable);
        if (!isForm && !document.body.classList.contains('allow-selection')) {
            e.preventDefault();
        }
    }, { passive: false });

    // Disable contextmenu by default on touch devices (prevents accidental long-press menus),
    // but allow it when selection was deliberately enabled via long-press.
    document.addEventListener('contextmenu', function (e) {
        const target = e.target;
        const tag = (target && target.tagName || '').toLowerCase();
        const isForm = tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button' || (target && target.isContentEditable);
        if (!isForm && !document.body.classList.contains('allow-selection')) {
            e.preventDefault();
        }
    }, { passive: false });

    // Prevent 'copy' events unless user explicitly enabled selection via long-press
    // Use capture so we can stop early before other handlers run
    document.addEventListener('copy', function (e) {
        if (!document.body.classList.contains('allow-selection')) {
            e.preventDefault();
            e.stopImmediatePropagation();
            return false;
        }
    }, true);

    // If browser creates a selection accidentally (e.g., on quick tap), clear it immediately
    // unless the user intentionally enabled selection via long-press.
    document.addEventListener('selectionchange', function () {
        try {
            if (document.body.classList.contains('allow-selection')) return;
            const sel = window.getSelection && window.getSelection();
            if (sel && !sel.isCollapsed) {
                sel.removeAllRanges();
            }
        } catch (err) {
            // ignore
        }
    }, true);

    // Long-press: temporarily enable selection so users can copy text if they hold
    let longPressTimer = null;
    const LONG_PRESS_MS = 500; // increase threshold to reduce accidental triggers
    let lastTouchStart = 0;

    document.addEventListener('touchstart', function (e) {
        // start timer only if not touching a form control
        const target = e.target;
        const tag = (target && target.tagName || '').toLowerCase();
        const isForm = tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button' || (target && target.isContentEditable);
        if (isForm) return;

        lastTouchStart = Date.now();
        longPressTimer = setTimeout(() => {
            document.body.classList.add('allow-selection');
        }, LONG_PRESS_MS);
    }, { passive: true });

    function clearLongPress(ensureRemoval = false) {
        if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = null;
        }
        if (ensureRemoval && document.body.classList.contains('allow-selection')) {
            document.body.classList.remove('allow-selection');
            return;
        }
        // remove allow-selection after a short delay so selection operation can complete
        if (document.body.classList.contains('allow-selection')) {
            setTimeout(() => document.body.classList.remove('allow-selection'), 900);
        }
    }

    document.addEventListener('touchend', function () {
        const touchDuration = Date.now() - lastTouchStart;
        if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = null;
        }

        // If the touch duration was shorter than the threshold, ensure allow-selection is not present
        if (touchDuration < LONG_PRESS_MS) {
            clearLongPress(true);
            return;
        }

        // Otherwise, keep allow-selection for a short window to allow selection UI to complete
        if (document.body.classList.contains('allow-selection')) {
            setTimeout(() => document.body.classList.remove('allow-selection'), 900);
        }
    }, { passive: true });

    document.addEventListener('touchmove', function () {
        clearLongPress(true);
    }, { passive: true });

    document.addEventListener('touchcancel', function () {
        clearLongPress(true);
    }, { passive: true });
}

// Optimize images for different screen sizes
function optimizeImages() {
    const images = document.querySelectorAll('img');

    images.forEach(img => {
        // Add loading="lazy" for performance
        if (!img.hasAttribute('loading')) {
            img.setAttribute('loading', 'lazy');
        }

        // Add error handling
        img.addEventListener('error', function () {
            this.style.display = 'none';
        });
    });
}

// Initialize image optimization when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', optimizeImages);
} else {
    optimizeImages();
}

// Viewport height fix for mobile browsers
function setViewportHeight() {
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty('--vh', `${vh}px`);
}

setViewportHeight();
window.addEventListener('resize', setViewportHeight);
window.addEventListener('orientationchange', setViewportHeight);

function observeNewAnimations(rootElement) {
    if (!globalAnimationObserver) {
        console.warn('Animation observer not ready.');
        return;
    }
    if (!rootElement) {
        return;
    }
    const elements = rootElement.querySelectorAll('.animate-on-scroll');
    elements.forEach(el => globalAnimationObserver.observe(el));
}