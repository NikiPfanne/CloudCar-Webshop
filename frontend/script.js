// Main JavaScript for Wellness Website

document.addEventListener('DOMContentLoaded', function () {
    initializeApp();
});

let servicesGridObserver = null;
let serviceCardAnimationObserver = null;

const SERVICE_IMAGE_DATA = {
    'breuss-massage': { src: '/assets/images/breuss-massage-1.jpg' },
    'japanische-lifting-gesichtsmassage': { src: '/assets/images/kobido-japanische-lifting-gesichtsmassage-1.jpg' },
    'maderotherapie-cellulite-massage': { src: '/assets/images/maderotherapie-bodyforming-1.jpg' },
    'kerzenmassage-entspannung': { src: '/assets/images/kerzen-aroma-massage-1.jpg' },
    'bs-spangentechnik': { src: '/assets/images/fusspflege-b-s-spangentechnik-1.jpg' },
    'brasilianische-lymphdrainage': { src: '/assets/images/brasilianische-lymphdrainage-koerper-und-gesicht-400x266-1.jpg' },
    'smart-pedikuere': { src: '/assets/images/smart-pedikuere-1.jpg' },
    'nagelpilzbehandlung-therapie': { src: '/assets/images/fusspilzbehandlung-266x400-1.jpg', orientation: 'portrait' },
    'p-shine-methode': { src: '/assets/images/japanische-manikuere-p-shine.jpg' },
    'wellness-fussreflexzonenmassage': { src: '/assets/images/fussreflexzonenmassage-1.jpg' },
    'klassische-massage': { src: '/assets/images/klassische-massage-1.jpg' },
    'klassische-manikuere-handpflege': { src: '/assets/images/klassische-manikure.jpg' },
    'manikuere-mit-gel': { src: '/assets/images/manikure-mit-gel.png' },
    'sportmassage-regeneration': { src: '/assets/images/sportmassage-1.jpg' },
    'aromamassage-aetherische-oele': { src: '/assets/images/aromaoel-massage-1.jpg' }
};

const DEFAULT_LANDSCAPE_DIMENSIONS = { width: 400, height: 266 };
const DEFAULT_PORTRAIT_DIMENSIONS = { width: 266, height: 400 };
const DEFAULT_SQUARE_DIMENSIONS = { width: 320, height: 320 };

const euroFormatter = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
});


function initializeApp() {
    try {
        setupServicesGridObserver();

        // Initialize navigation
        initializeNavigation();

        // Initialize smooth scrolling
        initializeSmoothScrolling();

        scheduleServicesLoad();

    } catch (error) {
        console.error('Error initializing app:', error);
        showError('Fehler beim Laden der Services. Bitte versuchen Sie es später erneut.');
    }
}

function scheduleServicesLoad() {
    const loadTask = () => {
        const maybePromise = loadServices();
        if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(error => {
                console.error('Unhandled error during service load:', error);
            });
        }
    };

    if ('requestIdleCallback' in window) {
        requestIdleCallback(loadTask, { timeout: 1500 });
    } else {
        setTimeout(loadTask, 0);
    }
}

// Load all services and display them
async function loadServices() {
    try {
        const response = await fetch('/api/services');
        if (!response.ok) {
            throw new Error('Failed to fetch services');
        }

        const services = await response.json();
        displayServices(services);
        scrollToHashTarget();

    } catch (error) {
        console.error('Error loading services:', error);
        showError('Services konnten nicht geladen werden.');
    }
}

// Display services in the grid
function displayServices(services) {
    const servicesGrid = document.getElementById('servicesGrid');
    if (!servicesGrid) return;

    // Group services by category
    const servicesByCategory = {};
    const categoryOrder = [];
    const categoryAnchors = {};

    services.forEach(service => {
        const categoryName = service.category_name || 'Services';
        if (!servicesByCategory[categoryName]) {
            servicesByCategory[categoryName] = [];
            categoryOrder.push(categoryName);
            const anchorBase = service.category_url ? service.category_url : slugify(categoryName);
            categoryAnchors[categoryName] = `services-${anchorBase}`;
        }
        servicesByCategory[categoryName].push(service);
    });

    const html = categoryOrder.map(categoryName => {
        const categoryServices = servicesByCategory[categoryName];
        const cardsMarkup = categoryServices.map(service => createServiceCard(service)).join('');
        const anchorId = categoryAnchors[categoryName];

        return `
            <section class="service-category-block" id="${anchorId}">
                <div class="service-category-header">
                    <div class="service-category-title">
                        <h3>${categoryName}</h3>
                        <p>${getCategoryIntro(categoryName)}</p>
                    </div>
                    <span class="service-category-count">${categoryServices.length} ${categoryServices.length === 1 ? 'Angebot' : 'Angebote'}</span>
                </div>
                <div class="service-category-grid">
                    ${cardsMarkup}
                </div>
            </section>
        `;
    }).join('');

    servicesGrid.innerHTML = html;

    addServiceCardListeners();
    addScrollAnimations();
    updateServicesCategoryNavLinks(categoryAnchors);
}

function getServiceCategoryBadgeClassName(categoryName) {
    const normalized = (categoryName || '').toLowerCase();

    if (normalized.includes('fuß') || normalized.includes('fuss')) {
        return 'service-category service-category--fusspflege';
    }

    if (normalized.includes('manik')) {
        return 'service-category service-category--manikuere';
    }

    return 'service-category service-category--massagen';
}

// Create HTML for a single service card
function createServiceCard(service) {
    const shortDescription = truncateText(stripHtml(service.description), 120);
    const imageData = getServiceImageData(service);
    const imageUrl = imageData.src;
    const durationText = formatOptionDuration(service, service) || 'Dauer auf Anfrage';
    const categoryBadgeClass = getServiceCategoryBadgeClassName(service.category_name);
    const imageDimensions = getServiceImageDimensions(imageData.orientation);

    return `
        <div class="service-card" data-service-id="${service.id}" data-seo-url="${service.seo_url}">
            ${imageUrl ? `
            <div class="service-card-image">
                <img src="${imageUrl}" alt="${service.name}" loading="lazy" decoding="async" fetchpriority="low" draggable="false" width="${imageDimensions.width}" height="${imageDimensions.height}">
            </div>` : ''}
            <div class="service-header">
                <span class="${categoryBadgeClass}">${service.category_name || ''}</span>
                <span class="service-price">${formatServiceCardPrimaryPrice(service)}</span>
            </div>
            <h3 class="service-title">${service.name}</h3>
            <div class="service-duration">
                <i class="fas fa-clock"></i> ${durationText}
            </div>
            <p class="service-description">${shortDescription}</p>
            <div class="service-footer">
                <span class="service-cta">
                    Mehr erfahren <i class="fas fa-arrow-right"></i>
                </span>
            </div>
        </div>
    `;
}

// Add click event listeners to service cards
function addServiceCardListeners(cards) {
    const serviceCards = cards ? Array.from(cards) : Array.from(document.querySelectorAll('.service-card'));

    serviceCards.forEach(card => {
        if (!(card instanceof HTMLElement)) {
            return;
        }

        if (card.dataset.listenersAttached === 'true') {
            return;
        }

        // Clear any selection before navigating to avoid accidental copy/select on click/tap
        card.addEventListener('pointerdown', function () {
            try {
                const sel = window.getSelection && window.getSelection();
                if (sel && typeof sel.removeAllRanges === 'function') {
                    sel.removeAllRanges();
                }
            } catch (err) {
                // ignore
            }
        });

        // Prevent copy events originating from a quick tap on this card
        card.addEventListener('copy', function (e) {
            if (!document.body.classList.contains('allow-selection')) {
                e.preventDefault();
                e.stopImmediatePropagation();
                return false;
            }
        }, true);

        // Ensure selection cleared on pointerup as well
        card.addEventListener('pointerup', function () {
            try {
                const sel = window.getSelection && window.getSelection();
                if (sel && typeof sel.removeAllRanges === 'function') {
                    sel.removeAllRanges();
                }
            } catch (err) {
                // ignore
            }
        });

        card.addEventListener('click', function (e) {
            if (e.target && e.target.closest && e.target.closest('a')) {
                return;
            }
            // ensure no selection exists (some browsers may select on tap)
            try {
                const sel = window.getSelection && window.getSelection();
                if (sel && typeof sel.removeAllRanges === 'function') {
                    sel.removeAllRanges();
                }
            } catch (err) {
                // ignore
            }

            const seoUrl = this.dataset.seoUrl;
            if (seoUrl) {
                window.location.href = `/service/${seoUrl}`;
            }
        });

        // Add hover effect
        card.addEventListener('mouseenter', function () {
            this.style.transform = 'translateY(-10px)';
        });

        card.addEventListener('mouseleave', function () {
            this.style.transform = 'translateY(0)';
        });

        card.dataset.listenersAttached = 'true';
    });
}

// Initialize navigation functionality
function initializeNavigation() {
    const navToggle = document.querySelector('.nav-toggle');
    const navMenu = document.querySelector('.nav-menu');
    const dropdownToggle = document.querySelector('.nav-dropdown-toggle');
    const dropdownItem = dropdownToggle ? dropdownToggle.closest('.nav-item.has-dropdown') : null;
    const dropdownLinks = document.querySelectorAll('.dropdown-link');

    if (dropdownToggle) {
        dropdownToggle.setAttribute('aria-expanded', 'false');
    }

    if (dropdownToggle && dropdownItem) {
        dropdownToggle.addEventListener('click', function (event) {
            if (window.innerWidth <= 992) {
                event.preventDefault();
                dropdownItem.classList.toggle('open');
                dropdownToggle.setAttribute('aria-expanded', dropdownItem.classList.contains('open') ? 'true' : 'false');
            }
        });
    }

    dropdownLinks.forEach(link => {
        link.addEventListener('click', () => {
            if (navMenu) {
                navMenu.classList.remove('mobile-active');
            }
            if (navToggle) {
                navToggle.classList.remove('active');
            }
            if (dropdownItem) {
                dropdownItem.classList.remove('open');
            }
            if (dropdownToggle) {
                dropdownToggle.setAttribute('aria-expanded', 'false');
            }
        });
    });

    window.addEventListener('resize', () => {
        if (dropdownItem && window.innerWidth > 992) {
            dropdownItem.classList.remove('open');
        }
        if (dropdownToggle && window.innerWidth > 992) {
            dropdownToggle.setAttribute('aria-expanded', 'false');
        }
    });
}

// Initialize smooth scrolling for anchor links
function initializeSmoothScrolling() {
    const anchorLinks = document.querySelectorAll('a[href^="#"]');

    anchorLinks.forEach(link => {
        link.addEventListener('click', function (e) {
            e.preventDefault();

            const targetId = this.getAttribute('href').substring(1);
            const targetElement = document.getElementById(targetId);

            if (targetElement) {
                const headerHeight = document.querySelector('.header').offsetHeight;
                const targetPosition = targetElement.offsetTop - headerHeight - 20;

                window.scrollTo({
                    top: targetPosition,
                    behavior: 'smooth'
                });
            }
        });
    });

    window.addEventListener('hashchange', () => {
        scrollToHashTarget();
    });
}

// Utility function to strip HTML tags
function stripHtml(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
}

// Utility function to truncate text
function truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength).trim() + '...';
}

function getSortedPricingOptions(service) {
    if (!Array.isArray(service.pricing_options)) {
        return [];
    }
    return [...service.pricing_options].sort((a, b) => (a.price || 0) - (b.price || 0));
}

function getOptionPriceValue(option, service) {
    if (option && typeof option.price === 'number') {
        return option.price;
    }
    return typeof service.price === 'number' ? service.price : null;
}

function getOptionDurationValue(option, service) {
    if (option && (typeof option.duration === 'number' || typeof option.duration === 'string')) {
        return option.duration;
    }
    if (service && (typeof service.duration === 'number' || typeof service.duration === 'string')) {
        return service.duration;
    }
    return null;
}

function formatEuro(value) {
    if (typeof value !== 'number' || !isFinite(value)) {
        return '';
    }
    return `${euroFormatter.format(value)} €`;
}

function formatDurationValue(duration) {
    if (typeof duration === 'number' && isFinite(duration)) {
        return `${duration} Min`;
    }
    if (typeof duration === 'string' && duration.trim()) {
        return duration;
    }
    return '';
}

function formatOptionDuration(option, service) {
    return formatDurationValue(getOptionDurationValue(option, service));
}


function formatServiceCardPrimaryPrice(service) {
    const options = getSortedPricingOptions(service);
    if (options.length > 0) {
        const basePrice = getOptionPriceValue(options[0], service);
        const formatted = formatEuro(basePrice);
        if (options.length > 1) {
            return formatted ? `ab ${formatted}` : 'Preis auf Anfrage';
        }
        return formatted || 'Preis auf Anfrage';
    }

    return formatEuro(typeof service.price === 'number' ? service.price : null) || 'Preis auf Anfrage';
}

// Show error message to user
function showError(message) {
    const servicesGrid = document.getElementById('servicesGrid');
    if (servicesGrid) {
        servicesGrid.innerHTML = `
            <div class="error-message" style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: #666;">
                <i class="fas fa-exclamation-triangle" style="font-size: 2rem; color: #e74c3c; margin-bottom: 1rem;"></i>
                <p>${message}</p>
                <button onclick="location.reload()" class="btn btn-primary" style="margin-top: 1rem;">
                    Seite neu laden
                </button>
            </div>
        `;
    }
}

// Add scroll effect to header
window.addEventListener('scroll', function () {
    const header = document.querySelector('.header');
    if (window.scrollY > 100) {
        header.style.background = 'rgba(255, 255, 255, 0.98)';
        header.style.boxShadow = '0 2px 30px rgba(0, 0, 0, 0.15)';
    } else {
        header.style.background = 'rgba(255, 255, 255, 0.95)';
        header.style.boxShadow = '0 2px 20px rgba(0, 0, 0, 0.1)';
    }
});

// Add animation on scroll for service cards
function getServiceCardAnimationObserver() {
    if (serviceCardAnimationObserver) {
        return serviceCardAnimationObserver;
    }

    serviceCardAnimationObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
                serviceCardAnimationObserver.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    return serviceCardAnimationObserver;
}

function addScrollAnimations(cards) {
    const observer = getServiceCardAnimationObserver();
    const serviceCards = cards ? Array.from(cards) : Array.from(document.querySelectorAll('.service-card'));

    serviceCards.forEach(card => {
        if (!(card instanceof HTMLElement)) {
            return;
        }

        if (card.dataset.animationPrepared === 'true') {
            return;
        }

        card.dataset.animationPrepared = 'true';
        card.style.opacity = '0';
        card.style.transform = 'translateY(30px)';
        card.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(card);
    });
}

// Call scroll animations after services are loaded
document.addEventListener('DOMContentLoaded', function () {
    setTimeout(() => addScrollAnimations(), 500);
});

function setupServicesGridObserver() {
    const servicesGrid = document.getElementById('servicesGrid');
    if (!servicesGrid) {
        return;
    }

    if (servicesGridObserver) {
        servicesGridObserver.disconnect();
    }

    servicesGridObserver = new MutationObserver((mutations) => {
        const newCards = [];

        mutations.forEach(mutation => {
            mutation.addedNodes.forEach(node => {
                if (!(node instanceof HTMLElement)) {
                    return;
                }

                if (node.classList.contains('service-card')) {
                    newCards.push(node);
                    return;
                }

                const nestedCards = node.querySelectorAll ? node.querySelectorAll('.service-card') : [];
                if (nestedCards.length) {
                    newCards.push(...nestedCards);
                }
            });
        });

        if (newCards.length > 0) {
            addServiceCardListeners(newCards);
            addScrollAnimations(newCards);
        }
    });

    servicesGridObserver.observe(servicesGrid, { childList: true, subtree: true });
}

function scrollToHashTarget() {
    const pendingTarget = sessionStorage.getItem('pendingScrollTarget');
    let hash = pendingTarget || window.location.hash;

    if (!hash || hash === '#') {
        return;
    }

    const targetElement = document.querySelector(hash);
    if (!targetElement) {
        if (pendingTarget) {
            sessionStorage.removeItem('pendingScrollTarget');
        }
        return;
    }

    const header = document.querySelector('.header');
    const headerHeight = header ? header.offsetHeight : 0;

    if (pendingTarget) {
        sessionStorage.removeItem('pendingScrollTarget');
    }

    requestAnimationFrame(() => {
        setTimeout(() => {
            const targetPosition = targetElement.getBoundingClientRect().top + window.scrollY - headerHeight - 20;
            window.scrollTo({
                top: targetPosition,
                behavior: 'smooth'
            });
            if (hash !== window.location.hash) {
                const basePath = `${window.location.pathname}${window.location.search || ''}`;
                const newUrl = `${basePath}${hash}`;
                history.replaceState(null, '', newUrl);
            }
        }, 150);
    });
}

function updateServicesCategoryNavLinks(categoryAnchors) {
    const categoryNav = document.querySelector('.services-category-nav');
    if (!categoryNav) return;

    const availableTargets = new Set(Object.values(categoryAnchors));
    const links = categoryNav.querySelectorAll('a[href^="#"]');

    links.forEach(link => {
        const targetId = link.getAttribute('href').substring(1);
        if (availableTargets.has(targetId)) {
            link.classList.remove('is-disabled');
            link.removeAttribute('aria-disabled');
        } else {
            link.classList.add('is-disabled');
            link.setAttribute('aria-disabled', 'true');
        }
    });
}

function getCategoryIntro(categoryName) {
    const normalized = (categoryName || '').toLowerCase();

    if (normalized.includes('massage')) {
        return 'Tiefenentspannung und professionelle Anwendungen';
    }

    if (normalized.includes('fuß') || normalized.includes('fuss')) {
        return 'Pflege, Regeneration und Leichtigkeit für Ihre Füße';
    }

    if (normalized.includes('manik')) {
        return 'Gepflegte Hände und makellose Nägel mit Stil';
    }

    return `Ausgewählte ${categoryName} für Ihr Wohlbefinden`;
}

function slugify(text) {
    return text
        .toString()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/ß/g, 'ss')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        || 'kategorie';
}

function getServiceImageData(service) {
    if (!service) {
        return { src: '', orientation: null };
    }

    const key = service.seo_url || slugify(service.name);
    const entry = SERVICE_IMAGE_DATA[key];

    if (!entry) {
        return { src: '', orientation: null };
    }

    if (typeof entry === 'string') {
        return { src: entry, orientation: null };
    }

    return {
        src: entry.src || '',
        orientation: entry.orientation || null
    };
}

function getServiceImageUrl(service) {
    return getServiceImageData(service).src;
}

function getServiceImageDimensions(orientation) {
    if (orientation === 'portrait') {
        return DEFAULT_PORTRAIT_DIMENSIONS;
    }
    if (orientation === 'square') {
        return DEFAULT_SQUARE_DIMENSIONS;
    }
    return DEFAULT_LANDSCAPE_DIMENSIONS;
}