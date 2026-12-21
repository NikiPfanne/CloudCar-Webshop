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
    'aromamassage-aetherische-oele': { src: '/assets/images/aromaoel-massage-1.jpg' },
    'impulsmassage-bioenergie-tcm': { src: '/assets/images/BEM-massage.jpeg' },
    'vakuum-anticellulite-massage': { src: '/assets/images/anti-cellulite-massage.jpg' },
    'thermo-waermemassage': { src: '/assets/images/thermo-waerme-massage.jpg' },
    'entspannende-gesichtsmassage': { src: '/assets/images/entspannende-gesichtsmassage.jpg' },
    'entspannende-Gesichtsbehandlung': { src: '/assets/images/entspannende-gesichtsmassage.jpg' },
    'wellness-kombinationsmassage': { src: '/assets/images/wellness-kombinationsmassage-hot-stone.jpg' },
    'nackenmassage': { src: '/assets/images/wellness-kombinationsmassage.jpg' },
    'schroepfmassage': { src: '/assets/images/wellness-kombinationsmassage-schroepfen.jpg' },
    'innovative-anti-aging-gesichtsbehandlung': { src: '/assets/images/kaltplasmabehandlung.jpeg' },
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

        // Initialize hero slideshow
        initializeHeroSlideshow();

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
                        <h3>
                            <span class="service-category-name">${getCategoryDisplayName(categoryName)}</span>
                            <span class="service-category-count service-category-count--inline">${categoryServices.length} ${categoryServices.length === 1 ? 'Angebot' : 'Angebote'}</span>
                        </h3>
                        <p>${getCategoryIntro(categoryName)}</p>
                    </div>
                    <span class="service-category-count service-category-count--aside">${categoryServices.length} ${categoryServices.length === 1 ? 'Angebot' : 'Angebote'}</span>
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

function getServiceCategoryItemName(categoryName) {
    const normalized = (categoryName || '').toLowerCase();
    if (normalized.includes('gesicht')) return 'Gesichtsbehandlung';
    if (normalized.includes('massage')) return 'Massage';
    return categoryName;
}

function getCategoryDisplayName(categoryName) {
    const normalized = (categoryName || '').toLowerCase();
    return normalized.includes('gesicht') ? 'Gesichtsbehandlungen' : categoryName;
}

function getServiceCategoryBadgeClassName(categoryName) {
    const normalized = (categoryName || '').toLowerCase();

    if (normalized.includes('fuß') || normalized.includes('fuss')) {
        return 'service-category service-category--fusspflege';
    }

    if (normalized.includes('manik')) {
        return 'service-category service-category--manikuere';
    }

    if (normalized.includes('gesicht')) {
        return 'service-category service-category--gesichtsbehandlung';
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
                <span class="${categoryBadgeClass}">${getServiceCategoryItemName(service.category_name || '')}</span>
                <span class="service-price">${formatServiceCardPrimaryPrice(service)}</span>
            </div>
            <h3 class="service-title">${service.name}</h3>
            <div class="service-duration">
                <svg class="service-card-icon service-card-icon--clock" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2" />
                    <path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg> ${durationText}
            </div>
            <p class="service-description">${shortDescription}</p>
            <div class="service-footer">
                <span class="service-cta">
                    Mehr erfahren
                    <svg class="service-card-icon service-card-icon--arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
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

        card.addEventListener('click', function (e) {
            if (e.target && e.target.closest && e.target.closest('a')) {
                return;
            }
            // If user selected text, don't navigate.
            try {
                const sel = window.getSelection && window.getSelection();
                if (sel && !sel.isCollapsed) {
                    return;
                }
            } catch (err) {
                // ignore
            }

            const seoUrl = this.dataset.seoUrl;
            if (seoUrl) {
                window.location.href = `/service/${seoUrl}`;
            }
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
    let dropdownLockTimer = null;

    if (dropdownToggle) {
        dropdownToggle.setAttribute('aria-expanded', 'false');
    }

    if (dropdownToggle && dropdownItem) {
        dropdownToggle.addEventListener('click', function (event) {
            // Mobile toggle logic is handled in mobile.js
            // We only keep this listener if we need desktop specific click behavior (usually hover on desktop)
            // For now, we ensure this doesn't interfere with mobile
            if (window.innerWidth <= 992) {
                // Do nothing here, let mobile.js handle it
                return;
            }
        });
    }


    const closeDropdown = () => {
        if (dropdownItem) {
            dropdownItem.classList.remove('open');
            dropdownItem.classList.add('is-locked');
        }
        if (dropdownToggle) {
            dropdownToggle.setAttribute('aria-expanded', 'false');
        }
        if (dropdownLockTimer) {
            clearTimeout(dropdownLockTimer);
        }
        dropdownLockTimer = setTimeout(() => {
            if (dropdownItem) {
                dropdownItem.classList.remove('is-locked');
            }
        }, 500);
    };

    dropdownLinks.forEach(link => {
        link.addEventListener('click', () => {
            if (navMenu) {
                navMenu.classList.remove('mobile-active');
            }
            if (navToggle) {
                navToggle.classList.remove('active');
            }
            closeDropdown();
        });
    });

    if (dropdownItem) {
        dropdownItem.addEventListener('mouseleave', () => {
            dropdownItem.classList.remove('is-locked');
        });
    }

    window.addEventListener('resize', () => {
        if (dropdownItem && window.innerWidth > 992) {
            dropdownItem.classList.remove('open');
            dropdownItem.classList.remove('is-locked');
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
            // Ignore dropdown toggle clicks on mobile (handled by initializeNavigation)
            if (this.classList.contains('nav-dropdown-toggle') && window.innerWidth <= 992) {
                return;
            }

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

// Sanfter Farbübergang des Headers beim Scrollen
window.addEventListener('scroll', function () {
    const header = document.querySelector('.header');
    if (!header) return;
    if (window.scrollY > 80) {
        header.style.setProperty('--header-background', '#fffafd');
        header.style.boxShadow = '0 2px 20px rgba(78, 25, 36, 0.09)';
    } else {
        header.style.removeProperty('--header-background');
        header.style.boxShadow = '';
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

    if (normalized.includes('gesicht')) {
        return 'Pflegende und entspannende Gesichtsbehandlungen für Ihr Wohlbefinden';
    }

    return `Ausgewählte ${getCategoryDisplayName(categoryName)} für Ihr Wohlbefinden`;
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

// Hero Background Slideshow
function initializeHeroSlideshow() {
    const slideshowContainer = document.querySelector('.slideshow-container');
    if (!slideshowContainer) return;

    const slides = Array.from(slideshowContainer.querySelectorAll('.slide'));
    if (slides.length <= 1) return;

    let currentIndex = 0;
    let slideshowInterval = null;
    let transitionTimeout = null;
    const SLIDE_DURATION = 6500;
    const FADE_DURATION = 1400;

    // Bild-Vorab-Dekodierung: GPU-Texturen vorbereiten, verhindert Render-Ruckler
    slides.forEach(slide => {
        const img = slide.querySelector('img');
        if (img) {
            if (img.complete && typeof img.decode === 'function') {
                img.decode().catch(() => {});
            } else {
                img.addEventListener('load', () => {
                    if (typeof img.decode === 'function') {
                        img.decode().catch(() => {});
                    }
                }, { once: true });
            }
        }
    });

    // Sauberen Anfangszustand sicherstellen
    slides.forEach((slide, index) => {
        if (index === 0) {
            slide.classList.add('active');
            slide.classList.remove('is-exiting');
        } else {
            slide.classList.remove('active', 'is-exiting');
        }
    });

    function nextSlide() {
        if (slides.length <= 1) return;

        const outgoingSlide = slides[currentIndex];
        currentIndex = (currentIndex + 1) % slides.length;
        const incomingSlide = slides[currentIndex];

        // Bereits laufende Bereinigungen abbrechen
        if (transitionTimeout) {
            clearTimeout(transitionTimeout);
            transitionTimeout = null;
        }

        // Synchronisiere DOM-Änderungen exakt mit dem nächsten Browser-Render-Frame
        requestAnimationFrame(() => {
            // Andere Slides sofort in Ruhezustand versetzen
            slides.forEach(slide => {
                if (slide !== outgoingSlide && slide !== incomingSlide) {
                    slide.classList.remove('active', 'is-exiting');
                }
            });

            // 1. Vorheriger Slide bleibt voll deckend darunter stehen (z-index: 1)
            outgoingSlide.classList.remove('active');
            outgoingSlide.classList.add('is-exiting');

            // 2. Neuer Slide fadet darüber ein (z-index: 2, 0 -> 1)
            incomingSlide.classList.add('active');
        });

        // 3. Sobald der neue Slide vollständig sichtbar ist, vorherigen Slide sauber deaktivieren
        transitionTimeout = window.setTimeout(() => {
            outgoingSlide.classList.remove('is-exiting');
            transitionTimeout = null;
        }, FADE_DURATION + 60);
    }

    function startSlideshow() {
        if (slideshowInterval) clearInterval(slideshowInterval);
        slideshowInterval = setInterval(nextSlide, SLIDE_DURATION);
    }

    function stopSlideshow() {
        if (slideshowInterval) {
            clearInterval(slideshowInterval);
            slideshowInterval = null;
        }
        if (transitionTimeout) {
            clearTimeout(transitionTimeout);
            transitionTimeout = null;
        }
    }

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            stopSlideshow();
        } else {
            startSlideshow();
        }
    });

    startSlideshow();
}
window.loadGoogleMap = function () {
    var container = document.getElementById('google-iframe-wrapper');
    var placeholder = document.getElementById('map-placeholder');
    if (!container || !placeholder) return;

    // Embed der exakten Salon-Adresse (ohne API-Key)
    var googleMapUrl = "https://www.google.com/maps?q=Kornwestheimerstra%C3%9Fe%204%2C%2070439%20Stuttgart&output=embed";

    var iframe = document.createElement('iframe');
    iframe.src = googleMapUrl;
    iframe.width = '100%';
    iframe.height = '100%';
    iframe.style.minHeight = '220px';
    iframe.style.border = '0';
    iframe.allowFullscreen = true;
    iframe.loading = 'lazy';
    iframe.referrerPolicy = 'no-referrer-when-downgrade';

    // Container leeren und iframe einfügen
    container.innerHTML = '';
    container.appendChild(iframe);

    // Placeholder komplett verstecken
    placeholder.style.display = 'none';
};
