// Service Detail Page JavaScript

document.addEventListener('DOMContentLoaded', function () {
    initializeServiceDetail();
});

const euroFormatter = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
});

const GOOGLE_REVIEW_URL = 'https://g.page/r/CfzpxewckHSHEBM/review';

const SERVICE_IMAGES = {
    'breuss-massage': '/assets/images/breuss-massage-1.jpg',
    'japanische-lifting-gesichtsmassage': '/assets/images/kobido-japanische-lifting-gesichtsmassage-1.jpg',
    'maderotherapie-cellulite-massage': '/assets/images/maderotherapie-bodyforming-1.jpg',
    'kerzenmassage-entspannung': '/assets/images/kerzen-aroma-massage-1.jpg',
    'bs-spangentechnik': '/assets/images/fusspflege-b-s-spangentechnik-1.jpg',
    'brasilianische-lymphdrainage': '/assets/images/brasilianische-lymphdrainage-koerper-und-gesicht-400x266-1.jpg',
    'smart-pedikuere': '/assets/images/smart-pedikuere-1.jpg',
    'nagelpilzbehandlung-therapie': '/assets/images/fusspilzbehandlung-266x400-1.jpg',
    'p-shine-methode': '/assets/images/japanische-manikuere-p-shine.jpg',
    'klassische-manikuere-handpflege': '/assets/images/klassische-manikure.jpg',
    'manikuere-mit-gel': '/assets/images/manikure-mit-gel.png',
    'wellness-fussreflexzonenmassage': '/assets/images/fussreflexzonenmassage-1.jpg',
    'klassische-massage': '/assets/images/klassische-massage-1.jpg',
    'sportmassage-regeneration': '/assets/images/sportmassage-1.jpg',
    'aromamassage-aetherische-oele': '/assets/images/aromaoel-massage-1.jpg',
    'impulsmassage-bioenergie-tcm': '/assets/images/BEM-massage.jpeg',
    'vakuum-anticellulite-massage': [
        '/assets/images/anti-cellulite-massage.jpg',
        '/assets/images/vakuum-massage.jpg',
        '/assets/images/vakuum-massage2.jpg'


    ],
    'thermo-waermemassage': '/assets/images/thermo-waerme-massage.jpg',
    'entspannende-gesichtsmassage': '/assets/images/entspannende-gesichtsmassage.jpg',
    'entspannende-Gesichtsbehandlung': '/assets/images/entspannende-gesichtsmassage.jpg',
    'wellness-kombinationsmassage': '/assets/images/wellness-kombinationsmassage-hot-stone.jpg',
    'nackenmassage': '/assets/images/wellness-kombinationsmassage.jpg',
    'schroepfmassage': '/assets/images/wellness-kombinationsmassage-schroepfen.jpg',
    'innovative-anti-aging-gesichtsbehandlung': '/assets/images/kaltplasmabehandlung.jpeg',
    'portrait': '/assets/images/portrait-1.jpg'
};

function getServiceImages(service) {
    if (!service) return [];
    const key = service.seo_url || slugify(service.name);
    const entry = SERVICE_IMAGES[key];
    if (Array.isArray(entry)) return entry;
    if (entry) return [entry];
    return [];
}

async function initializeServiceDetail() {
    try {
        // Get service SEO URL from current path
        const pathParts = window.location.pathname.split('/');
        const seoUrl = pathParts[pathParts.length - 1];

        if (!seoUrl || seoUrl === 'service') {
            showError('Service nicht gefunden.');
            return;
        }

        // show an immediate breadcrumb loading placeholder
        const bc = document.getElementById('breadcrumbCategory');
        if (bc) bc.textContent = 'Lädt…';

        // Load service details
        const currentService = await loadServiceDetail(seoUrl);

        if (currentService) {
            await loadRelatedServices(currentService);
        }

    } catch (error) {
        console.error('Error initializing service detail:', error);
        showError('Fehler beim Laden der Service-Details.');
    }
}

async function loadServiceDetail(seoUrl) {
    try {
        const response = await fetch(`/api/services/url/${seoUrl}`);
        if (!response.ok) {
            throw new Error('Service not found');
        }

        const service = await response.json();
        // update breadcrumb as early as possible so the category appears before full rendering
        try {
            updateBreadcrumb(service);
        } catch (e) {
            // ignore breadcrumb errors
            console.warn('breadcrumb update failed early', e);
        }
        displayServiceDetail(service);
        updatePageMeta(service);
        return service;

    } catch (error) {
        console.error('Error loading service detail:', error);
        showError('Service konnte nicht geladen werden.');
        return null;
    }
}

function displayServiceDetail(service) {
    const contentContainer = document.getElementById('serviceDetailContent');
    if (!contentContainer) return;

    // Update breadcrumb
    updateBreadcrumb(service);

    const hasPricingOptions = Array.isArray(service.pricing_options) && service.pricing_options.length > 0;
    const hasUpgradeOptions = Array.isArray(service.upgrade_options) && service.upgrade_options.length > 0;
    const priceHeaderHtml = renderPriceHeader(service);
    const durationText = getDisplayDurationText(service.duration);
    const pricingOptionsHtml = (hasPricingOptions || hasUpgradeOptions) ? renderPricingOptions(service) : '';
    const imageUrl = getServiceImageUrl(service);
    const allImages = getServiceImages(service);
    const hasMultipleImages = allImages.length > 1;
    const headerClass = imageUrl ? 'service-detail-header has-image' : 'service-detail-header';

    // Create service detail HTML
    const html = `
        <div class="${headerClass}">
            ${imageUrl ? `
            <div class="service-detail-image-container${hasMultipleImages ? ' has-gallery' : ''}">
                ${hasMultipleImages ? `
                <div class="service-detail-gallery" role="list" aria-label="Vorschaubilder zum Service ${service.name}">
                    ${allImages.map((img, index) => `
                        <button
                            type="button"
                            class="gallery-thumb${img === imageUrl ? ' is-active' : ''}"
                            data-image-src="${img}"
                            aria-label="Bild ${index + 1} von ${allImages.length} anzeigen"
                            aria-pressed="${img === imageUrl ? 'true' : 'false'}">
                            <img src="${img}" alt="${service.name} – Ansicht ${index + 1}">
                        </button>
                    `).join('')}
                </div>
                ` : ''}
                <div class="service-detail-image">
                    <img src="${imageUrl}" alt="${service.name}">
                </div>
            </div>` : ''}
            <div class="service-detail-info">
                <h1 class="service-detail-title">${service.name}</h1>
                <div class="service-detail-meta">
                    <div class="meta-item">
                        <i class="fas fa-clock"></i>
                        <span>${durationText}</span>
                    </div>
                    <div class="meta-item">
                        <i class="fas fa-tag"></i>
                        <span>${getServiceCategoryItemName(service.category_name)}</span>
                    </div>
                    <div class="meta-item">
                        <i class="fas fa-calendar"></i>
                        <span>Terminbuchung erforderlich</span>
                    </div>
                </div>
            </div>
            <div class="service-detail-price">
                ${priceHeaderHtml}
            </div>
        </div>
        
        <div class="service-detail-description">
            ${service.description}
        </div>
        ${pricingOptionsHtml}
        
        ${renderServiceDetails(service)}
    `;

    contentContainer.innerHTML = html;

    const detailImage = contentContainer.querySelector('.service-detail-image img');
    const galleryThumbs = Array.from(contentContainer.querySelectorAll('.gallery-thumb[data-image-src]'));

    const setActiveImage = (src) => {
        if (!detailImage || !src) return;
        detailImage.src = src;
        galleryThumbs.forEach((thumb) => {
            const isActive = thumb.getAttribute('data-image-src') === src;
            thumb.classList.toggle('is-active', isActive);
            thumb.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
    };

    galleryThumbs.forEach((thumb) => {
        thumb.addEventListener('click', () => {
            const nextSrc = thumb.getAttribute('data-image-src');
            setActiveImage(nextSrc);
        });
    });

    window.swapMainImage = setActiveImage;

    // Enable lightbox on service image
    if (imageUrl && detailImage) {
        detailImage.style.cursor = 'zoom-in';
        detailImage.addEventListener('click', function () {
            openImageLightbox(detailImage.src, service.name);
        });
    }

    // Populate the separate review CTA section
    const reviewCtaSection = document.querySelector('.review-cta--service');
    if (reviewCtaSection) {
        const reviewCtaHtml = `
            <div class="container">
                <div class="cta-card animate-on-scroll">
                    <i class="fas fa-star"></i>
                    <h2>Ihre Erfahrung ist mir sehr wichtig</h2>
                    <p>
                        Haben Sie eine meiner Wellness-Behandlungen in Anspruch genommen? Ich würde mich sehr über Ihr Feedback freuen. Mit Ihrer Bewertung unterstützen Sie andere Kundinnen und Kunden bei ihrer Entscheidung.
                    </p>
                    <a href="${GOOGLE_REVIEW_URL}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
                        Bewertung abgeben
                    </a>
                </div>
            </div>
        `;
        reviewCtaSection.innerHTML = reviewCtaHtml;
        reviewCtaSection.style.display = ''; // Make it visible

        // Trigger animation for the new content in this section
        if (typeof observeNewAnimations === 'function') {
            observeNewAnimations(reviewCtaSection);
        }
    }

    adjustServiceDetailHeader(contentContainer);
    setupUpgradeToggles(service, contentContainer);
    setupPricingOptionToggles(service, contentContainer);
}

function setupUpgradeToggles(service, container) {
    if (!container || !service) return;

    const upgrades = getUpgradeOptions(service);
    if (!upgrades.length) return;

    const options = getSortedPricingOptions(service);
    const basePrice = getBasePrice(service, options);
    const baseDuration = getBaseDuration(service, options);

    const comboEl = container.querySelector('.pricing-upgrade-combo');

    const selected = new Set();

    const upgradeData = upgrades.map(option => {
        const priceDelta = getPriceDelta(option, basePrice);
        const durationDelta = getDurationDelta(option, baseDuration);
        const optionPriceValue = getOptionPriceValue(option, service);
        const optionDurationValue = getOptionDurationValue(option, service);

        const priceText = formatDeltaEuro(priceDelta)
            || (typeof basePrice !== 'number' ? formatEuro(optionPriceValue) : '');
        const durationText = formatDurationDelta(durationDelta)
            || (typeof baseDuration !== 'number' ? formatDurationValue(optionDurationValue) : '');

        const detailParts = [priceText, durationText].filter(Boolean);
        const detailText = detailParts.join(' · ');

        const endPrice = (typeof basePrice === 'number' && typeof priceDelta === 'number')
            ? formatEuro(basePrice + priceDelta)
            : '';
        const endDuration = (typeof baseDuration === 'number' && typeof durationDelta === 'number')
            ? formatDurationValue(baseDuration + durationDelta)
            : '';
        const endParts = [endPrice, endDuration].filter(Boolean);
        const endText = endParts.join(' · ');

        return { priceDelta, durationDelta, detailText, endText };
    });

    const updateTotals = () => {
        const activeIndexes = Array.from(selected);
        const sumPrice = activeIndexes.reduce((sum, idx) => {
            const value = upgradeData[idx]?.priceDelta;
            return typeof value === 'number' ? sum + value : sum;
        }, 0);
        const sumDuration = activeIndexes.reduce((sum, idx) => {
            const value = upgradeData[idx]?.durationDelta;
            return typeof value === 'number' ? sum + value : sum;
        }, 0);
        if (comboEl) {
            if (activeIndexes.length <= 1) {
                comboEl.textContent = '';
                comboEl.classList.remove('is-visible');
            } else {
                const totalPrice = (typeof basePrice === 'number' && isFinite(basePrice))
                    ? formatEuro(basePrice + sumPrice)
                    : '';
                const totalDuration = (typeof baseDuration === 'number' && isFinite(baseDuration))
                    ? formatDurationValue(baseDuration + sumDuration)
                    : '';
                const parts = [totalPrice, totalDuration].filter(Boolean);
                const comboText = parts.length ? parts.join(' · ') : `${activeIndexes.length} Upgrades`;
                comboEl.textContent = `💎 Kombi-Upgrade: ${comboText}`;
                comboEl.classList.add('is-visible');
            }
        }
    };

    const updateUpgradeUI = (index) => {
        const isActive = selected.has(index);
        const statusText = isActive && upgradeData[index].endText
            ? `Endpreis: ${upgradeData[index].endText}`
            : '';

        const badges = container.querySelectorAll(`.price-upgrade-badge[data-upgrade-index="${index}"]`);
        badges.forEach(badge => {
            badge.classList.toggle('is-selected', isActive);
            badge.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });

        const statusEls = container.querySelectorAll(`.pricing-upgrade-item .upgrade-status`);
        statusEls.forEach(status => {
            const parent = status.closest('.pricing-upgrade-item');
            if (parent && parent.getAttribute('data-upgrade-index') === String(index)) {
                status.textContent = statusText;
                status.classList.toggle('is-visible', isActive);
            }
        });

        const lines = container.querySelectorAll(`[data-upgrade-index="${index}"]`);
        lines.forEach(line => {
            line.classList.toggle('is-selected', isActive);
        });
    };

    container.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target.closest('.price-upgrade-badge') : null;
        if (!target) return;

        const index = parseInt(target.getAttribute('data-upgrade-index'), 10);
        if (Number.isNaN(index)) return;

        if (selected.has(index)) {
            selected.delete(index);
        } else {
            selected.add(index);
        }

        updateUpgradeUI(index);
        updateTotals();
    });

    updateTotals();
}

function getBaseOptionIndex(service, options) {
    if (!Array.isArray(options) || options.length === 0) {
        return -1;
    }
    if (service && service.seo_url === 'sportmassage-regeneration') {
        const idx = options.findIndex(option =>
            option && typeof option.label === 'string' && option.label.toLowerCase().includes('2 zonen'));
        return idx >= 0 ? idx : 0;
    }
    return 0;
}

function setupPricingOptionToggles(service, container) {
    if (!container || !service) return;

    const options = getSortedPricingOptions(service);
    if (!options.length) return;

    const baseIndex = getBaseOptionIndex(service, options);
    const baseOption = baseIndex >= 0 ? options[baseIndex] : null;

    const priceValueEl = container.querySelector('.service-detail-price .price-value');
    const priceLabelEl = container.querySelector('.service-detail-price .price-label');

    const basePrice = getOptionPriceValue(baseOption, service);
    const baseDuration = getOptionDurationValue(baseOption, service);
    const baseLabel = baseOption?.label || 'Standard';

    let selectedIndex = baseIndex;

    const optionData = options.map(option => {
        const priceValue = getOptionPriceValue(option, service);
        const durationValue = getOptionDurationValue(option, service);
        const endParts = [formatEuro(priceValue), formatDurationValue(durationValue)].filter(Boolean);
        return { endText: endParts.join(' · ') };
    });

    const updateHeader = (option) => {
        if (!priceValueEl) return;
        const priceValue = getOptionPriceValue(option, service);
        priceValueEl.textContent = formatEuro(priceValue) || 'Preis auf Anfrage';
        if (priceLabelEl) {
            priceLabelEl.remove();
        }
    };

    const updateOptionUI = (index) => {
        const items = container.querySelectorAll('.pricing-option-item[data-option-index]');
        items.forEach(item => {
            const itemIndex = parseInt(item.getAttribute('data-option-index'), 10);
            const isSelected = itemIndex === index;
            item.classList.toggle('is-selected', isSelected);
            const badge = item.querySelector('.price-option-badge');
            if (badge && !badge.classList.contains('is-static')) {
                badge.classList.toggle('is-selected', isSelected);
                badge.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
            }
            const status = item.querySelector('.option-status');
            if (status) {
                const label = itemIndex === baseIndex ? 'Standardpreis' : 'Endpreis';
                status.textContent = isSelected ? `${label}: ${optionData[itemIndex]?.endText || ''}` : '';
                status.classList.toggle('is-visible', isSelected);
            }
        });
    };

    updateHeader(baseOption || service);
    updateOptionUI(selectedIndex);

    container.addEventListener('click', (event) => {
        const badge = event.target instanceof Element ? event.target.closest('.price-option-badge') : null;
        if (!badge || badge.classList.contains('is-static')) return;

        const index = parseInt(badge.getAttribute('data-option-index'), 10);
        if (Number.isNaN(index)) return;

        if (selectedIndex === index) {
            selectedIndex = baseIndex;
        } else {
            selectedIndex = index;
        }

        const selectedOption = options[selectedIndex] || baseOption || service;
        updateHeader(selectedOption);
        updateOptionUI(selectedIndex);
    });
}

function openImageLightbox(imageUrl, altText) {
    let lightbox = document.querySelector('.image-lightbox');
    if (!lightbox) {
        lightbox = document.createElement('div');
        lightbox.className = 'image-lightbox';
        lightbox.innerHTML = `
            <div class="image-lightbox__backdrop" aria-hidden="true"></div>
            <button class="image-lightbox__close" aria-label="Bild schließen">&times;</button>
            <img class="image-lightbox__img" alt="">
        `;
        document.body.appendChild(lightbox);

        lightbox.addEventListener('click', (event) => {
            if (event.target.classList.contains('image-lightbox__backdrop') || event.target.classList.contains('image-lightbox__close')) {
                closeImageLightbox();
            }
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && lightbox.classList.contains('is-open')) {
                closeImageLightbox();
            }
        });
    }

    const img = lightbox.querySelector('.image-lightbox__img');
    if (img) {
        img.src = imageUrl;
        img.alt = altText || 'Service Bild';
    }

    lightbox.classList.add('is-open');
    document.body.classList.add('image-lightbox-open');
}

function closeImageLightbox() {
    const lightbox = document.querySelector('.image-lightbox');
    if (!lightbox) return;
    lightbox.classList.remove('is-open');
    document.body.classList.remove('image-lightbox-open');
}

function adjustServiceDetailHeader(container) {
    const infoContainer = container.querySelector('.service-detail-info');
    const metaContainer = container.querySelector('.service-detail-meta');
    const priceContainer = container.querySelector('.service-detail-price');

    if (!infoContainer || !priceContainer) {
        return;
    }

    const priceLabel = priceContainer.querySelector('.price-label');
    if (priceLabel) {
        priceLabel.remove();
    }

    const title = infoContainer.querySelector('.service-detail-title');
    const priceValue = priceContainer.querySelector('.price-value');

    if (title && priceValue) {
        let headingRow = infoContainer.querySelector('.service-detail-heading');
        if (!headingRow) {
            headingRow = document.createElement('div');
            headingRow.className = 'service-detail-heading';
            infoContainer.insertBefore(headingRow, title);
        }

        if (!headingRow.contains(title)) {
            headingRow.appendChild(title);
        }

        if (!headingRow.contains(priceValue)) {
            headingRow.appendChild(priceValue);
        }
    }

    const variantLines = priceContainer.querySelectorAll('.price-variant-line, .price-upgrade-line');

    if (variantLines.length === 0) {
        priceContainer.remove();
    } else {
        infoContainer.appendChild(priceContainer);
    }
}

function renderServiceDetails(service) {
    const defaultFeatures = [
        'Professionelle Durchführung',
        'Qualifizierte Fachkräfte',
        'Hochwertige Produkte',
        'Entspannte Atmosphäre',
        'Individuelle Beratung',
        'Hygienische Standards'
    ];

    const features = Array.isArray(service.detail_features) && service.detail_features.length > 0
        ? service.detail_features
        : defaultFeatures;

    const featureItems = features.map(feature => `
        <div class="feature-item">
            <i class="fas fa-check-circle"></i>
            <span>${feature}</span>
        </div>
    `).join('');

    return `
        <div class="service-features">
            <h3><i class="fas fa-star"></i> Behandlungsdetails</h3>
            <div class="features-grid">
                ${featureItems}
            </div>
        </div>
    `;
}

function updateBreadcrumb(service) {
    const breadcrumbCategory = document.getElementById('breadcrumbCategory');
    const breadcrumbService = document.getElementById('breadcrumbService');

    if (breadcrumbCategory) {
        // Create a URL-friendly slug from the category name and link back to the home category anchor
        const raw = (service.category_name || '').trim();
        const slug = raw
            .toLowerCase()
            .replace(/ß/g, 'ss')
            .normalize('NFD')
            .replace(/\p{Diacritic}/gu, '')
            .replace(/[^a-z0-9\s-]/g, '')
            .trim()
            .replace(/\s+/g, '-');
        const href = slug ? `/#services-${slug}` : '/#services';

        // Hide the separator before the category while empty to avoid showing an orphaned '/'
        const sep = breadcrumbCategory.previousElementSibling;
        if (sep && sep.classList && sep.classList.contains('separator')) {
            sep.style.display = raw ? '' : 'none';
        }

        breadcrumbCategory.innerHTML = raw ? `<a href="${href}">${escapeHtml(raw)}</a>` : '';
    }

    if (breadcrumbService) {
        breadcrumbService.textContent = service.name;
    }
}

// small HTML-escape helper for safety
function escapeHtml(unsafe) {
    return String(unsafe)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function updatePageMeta(service) {
    // Update page title
    const pageTitle = document.getElementById('pageTitle');
    if (pageTitle) {
        pageTitle.textContent = service.meta_title || `${service.name} - Wellness Oase`;
    }

    // Update document title
    document.title = service.meta_title || `${service.name} - Wellness Oase`;

    // Update meta description
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription && service.meta_description) {
        metaDescription.setAttribute('content', service.meta_description);
    }

    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonicalLink) {
        try {
            const origin = (window.location && window.location.origin)
                ? window.location.origin.replace(/\/+$/, '')
                : 'https://olgasmobilewellnessbehandlungen.de';
            const slug = (service && service.seo_url) ? String(service.seo_url).replace(/^\/+/, '') : '';
            const canonicalUrl = slug ? `${origin}/service/${slug}` : `${origin}${window.location ? window.location.pathname : '/service'}`;
            canonicalLink.setAttribute('href', canonicalUrl);
        } catch (err) {
            console.warn('Failed to update canonical link', err);
        }
    }
}

async function loadRelatedServices(currentService) {
    if (!currentService) {
        return;
    }

    try {
        const response = await fetch('/api/services');
        if (!response.ok) {
            throw new Error('Failed to fetch related services');
        }

        const allServices = await response.json();

        // Baue eine rotierbare Liste von Kandidaten auf
        const rotationList = buildRelatedRotationList(allServices, currentService);

        const relatedGrid = document.getElementById('relatedServicesGrid');
        const chunkSize = Math.max(1, parseInt(relatedGrid?.dataset?.rotationChunk || '3', 10));
        const intervalMs = Math.max(1500, parseInt(relatedGrid?.dataset?.rotationInterval || '10000', 10));

        // Wenn wir nicht genug Services für Rotation haben, einfach anzeigen
        if (rotationList.length <= chunkSize) {
            displayRelatedServices(rotationList);
        } else {
            startRelatedServicesRotation(rotationList, chunkSize, intervalMs);
        }

    } catch (error) {
        console.error('Error loading related services:', error);
        // Don't show error for related services, just hide the section
        const relatedSection = document.querySelector('.related-services');
        if (relatedSection) {
            relatedSection.style.display = 'none';
        }
    }
}

function displayRelatedServices(services) {
    const relatedGrid = document.getElementById('relatedServicesGrid');
    if (!relatedGrid || services.length === 0) {
        const relatedSection = document.querySelector('.related-services');
        if (relatedSection) {
            relatedSection.style.display = 'none';
        }
        return;
    }

    // Wenn Grid gerade ausgeblendet wird, DOM-Update erst nach dem Fade-Out machen
    const doUpdate = () => {
        let html = '';
        services.forEach(service => {
            html += createServiceCard(service);
        });
        relatedGrid.innerHTML = html;
        addServiceCardListeners();
    };

    if (relatedGrid.classList.contains('is-fading-out')) {
        // Warte auf Ende der Transition, dann Inhalt tauschen und wieder einblenden
        const onFadeOutEnd = (e) => {
            if (e.propertyName !== 'opacity') return;
            relatedGrid.removeEventListener('transitionend', onFadeOutEnd);
            doUpdate();
            // im nächsten Frame einblenden
            requestAnimationFrame(() => {
                relatedGrid.classList.remove('is-fading-out');
                relatedGrid.classList.add('is-fading-in');
                // Nach Ende des Einblendens Klasse entfernen
                const onFadeInEnd = (ev) => {
                    if (ev.propertyName !== 'opacity') return;
                    relatedGrid.removeEventListener('transitionend', onFadeInEnd);
                    relatedGrid.classList.remove('is-fading-in');
                };
                relatedGrid.addEventListener('transitionend', onFadeInEnd);
            });
        };
        relatedGrid.addEventListener('transitionend', onFadeOutEnd);
    } else {
        // Kein laufender Fade: direkt aktualisieren
        doUpdate();
    }
}

function selectRelatedServices(allServices, currentService) {
    if (!Array.isArray(allServices) || !currentService) {
        return [];
    }

    const normalizedCategory = (currentService.category_name || '').trim().toLowerCase();
    const currentId = currentService.id;
    const currentSeo = currentService.seo_url;

    const candidates = allServices.filter(service => {
        if (!service) {
            return false;
        }
        if (currentId != null && service.id === currentId) {
            return false;
        }
        if (currentSeo && service.seo_url === currentSeo) {
            return false;
        }
        return true;
    });

    if (candidates.length === 0) {
        return [];
    }

    let otherIndex = 0;
    while (selected.length < 3 && otherIndex < shuffledOther.length) {
        selected.push(shuffledOther[otherIndex]);
        otherIndex += 1;
    }

    if (selected.length < 3) {
        const remainingSame = shuffledSame.slice(allowedSame);
        for (let i = 0; i < remainingSame.length && selected.length < 3; i += 1) {
            selected.push(remainingSame[i]);
        }
    }

    if (selected.length < 3) {
        const remainingOther = shuffledOther.slice(otherIndex);
        for (let i = 0; i < remainingOther.length && selected.length < 3; i += 1) {
            selected.push(remainingOther[i]);
        }
    }

    return selected;
}

// --- Rotation für "Weitere Services" ---
let relatedRotationTimer = null;
let relatedRotationState = null;

function buildRelatedRotationList(allServices, currentService) {
    if (!Array.isArray(allServices) || !currentService) return [];

    const normalizedCategory = (currentService.category_name || '').trim().toLowerCase();
    const currentId = currentService.id;
    const currentSeo = currentService.seo_url;

    // Kandidaten ohne den aktuellen Service
    const candidates = allServices.filter(s => s && s.id !== currentId && s.seo_url !== currentSeo);
    if (candidates.length === 0) return [];

    const sameCategory = [];
    const otherCategory = [];
    candidates.forEach(s => {
        const cat = (s.category_name || '').trim().toLowerCase();
        if (normalizedCategory && cat === normalizedCategory) sameCategory.push(s); else otherCategory.push(s);
    });

    const shuffledSame = shuffleArray(sameCategory);
    const shuffledOther = shuffleArray(otherCategory);

    // Interleave im Verhältnis ca. 2:1 (wie die bisherige Auswahl-Logik)
    const result = [];
    let i = 0, j = 0;
    while (i < shuffledSame.length || j < shuffledOther.length) {
        for (let k = 0; k < 2 && i < shuffledSame.length; k += 1) {
            result.push(shuffledSame[i++]);
        }
        if (j < shuffledOther.length) {
            result.push(shuffledOther[j++]);
        }
    }

    // Fallback, falls eine Kategorie leer war
    if (result.length === 0) return shuffleArray(candidates);
    return result;
}

function startRelatedServicesRotation(list, chunkSize, intervalMs) {
    const relatedGrid = document.getElementById('relatedServicesGrid');
    if (!relatedGrid || !Array.isArray(list) || list.length === 0) return;

    // Bestehenden Timer stoppen
    if (relatedRotationTimer) {
        clearInterval(relatedRotationTimer);
        relatedRotationTimer = null;
    }

    relatedRotationState = { list, index: 0, chunkSize, intervalMs };

    const renderChunk = () => {
        if (!relatedRotationState) return;
        const { list: L, index: idx, chunkSize: c } = relatedRotationState;
        const items = [];
        for (let n = 0; n < c; n += 1) {
            items.push(L[(idx + n) % L.length]);
        }
        // Erst ausblenden, dann Inhalt setzen (displayRelatedServices kümmert sich um das Einblenden)
        relatedGrid.classList.add('is-fading-out');
        // Leichte Verzögerung, damit die Klasse wirksam wird
        requestAnimationFrame(() => {
            displayRelatedServices(items);
        });
        relatedRotationState.index = (idx + c) % L.length; // als Seite rotieren
    };

    renderChunk();
    relatedRotationTimer = setInterval(renderChunk, intervalMs);

    // Pause bei Hover über dem Grid
    const pause = () => { if (relatedRotationTimer) { clearInterval(relatedRotationTimer); relatedRotationTimer = null; } };
    const resume = () => { if (!relatedRotationTimer) { relatedRotationTimer = setInterval(renderChunk, intervalMs); } };

    relatedGrid.addEventListener('mouseenter', pause);
    relatedGrid.addEventListener('mouseleave', resume);
}

function shuffleArray(items) {
    if (!Array.isArray(items)) {
        return [];
    }

    const array = [...items];
    for (let i = array.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function getServiceCategoryItemName(categoryName) {
    const normalized = (categoryName || '').toLowerCase();
    if (normalized.includes('gesicht')) return 'Gesichtsbehandlung';
    if (normalized.includes('massage')) return 'Massage';
    return categoryName;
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

function createServiceCard(service) {
    const shortDescription = truncateText(stripHtml(service.description), 120);
    const priceLabel = formatServiceCardPrice(service);
    const imageUrl = getServiceImageUrl(service);
    const categoryBadgeClass = getServiceCategoryBadgeClassName(service.category_name);
    const durationText = getDisplayDurationText(service.duration);

    return `
        <div class="service-card" data-service-id="${service.id}" data-seo-url="${service.seo_url}">
            ${imageUrl ? `
            <div class="service-card-image">
                <img src="${imageUrl}" alt="${service.name}" loading="lazy">
            </div>` : ''}
            <div class="service-header">
                <span class="${categoryBadgeClass}">${getServiceCategoryItemName(service.category_name)}</span>
                <span class="service-price">${priceLabel}</span>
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

function addServiceCardListeners() {
    const serviceCards = document.querySelectorAll('.service-card');

    serviceCards.forEach(card => {
        if (card.dataset.listenersAttached === 'true') {
            return;
        }

        card.addEventListener('click', function () {
            const seoUrl = this.dataset.seoUrl;
            if (seoUrl) {
                window.location.href = `/service/${seoUrl}`;
            }
        });

        card.dataset.listenersAttached = 'true';
    });
}

// Utility functions
function stripHtml(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
}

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

function formatServiceCardPrice(service) {
    const options = getSortedPricingOptions(service);
    if (options.length > 1) {
        const lowest = options[0];
        const formatted = formatEuro(getOptionPriceValue(lowest, service));
        return formatted ? `ab ${formatted}` : 'Preis auf Anfrage';
    }

    if (options.length === 1) {
        const formatted = formatEuro(getOptionPriceValue(options[0], service));
        return formatted || 'Preis auf Anfrage';
    }

    const baseFormatted = formatEuro(typeof service.price === 'number' ? service.price : null);
    return baseFormatted || 'Preis auf Anfrage';
}

function getBasePrice(service, options) {
    if (options.length > 0 && typeof options[0].price === 'number') {
        return options[0].price;
    }
    return typeof service.price === 'number' ? service.price : null;
}

function getBaseDuration(service, options) {
    if (options.length > 0 && typeof options[0].duration === 'number') {
        return options[0].duration;
    }
    return typeof service.duration === 'number' ? service.duration : null;
}

function getOptionPriceValue(option, service) {
    if (option && typeof option.price === 'number') {
        return option.price;
    }
    return typeof service.price === 'number' ? service.price : null;
}

function getOptionDurationValue(option, service) {
    if (option && typeof option.duration === 'number') {
        return option.duration;
    }
    return typeof service.duration === 'number' ? service.duration : null;
}

function formatEuro(value) {
    if (typeof value !== 'number' || !isFinite(value)) {
        return '';
    }
    return `${euroFormatter.format(value)} €`;
}

function formatDeltaEuro(delta) {
    if (typeof delta !== 'number' || !isFinite(delta) || delta === 0) {
        return '';
    }
    const sign = delta > 0 ? '+' : '';
    return `${sign}${euroFormatter.format(Math.abs(delta))} €`;
}

function getPriceDelta(option, basePrice) {
    if (!option) {
        return null;
    }
    if (typeof option.price_delta === 'number') {
        return option.price_delta;
    }
    if (typeof option.price === 'number' && typeof basePrice === 'number') {
        const delta = option.price - basePrice;
        if (delta > 0) {
            return delta;
        }
        if (delta < 0 && option.price > 0) {
            return option.price;
        }
        return 0;
    }
    return typeof option.price === 'number' ? option.price : null;
}

function getDurationDelta(option, baseDuration) {
    if (!option || typeof option.duration !== 'number') {
        return null;
    }
    if (typeof baseDuration !== 'number') {
        return null;
    }
    const delta = option.duration - baseDuration;
    return delta !== 0 ? delta : 0;
}

function formatDurationValue(duration) {
    if (typeof duration !== 'number' || !isFinite(duration)) {
        return '';
    }
    return `${duration} Min`;
}

function formatDurationDelta(delta) {
    if (typeof delta !== 'number' || !isFinite(delta) || delta === 0) {
        return '';
    }
    const sign = delta > 0 ? '+' : '';
    return `${sign}${Math.abs(delta)} Min`;
}

function renderPricingOptions(service) {
    const options = getSortedPricingOptions(service);
    const upgrades = getUpgradeOptions(service);
    if (options.length === 0 && upgrades.length === 0) {
        return '';
    }

    const basePrice = getBasePrice(service, options);
    const baseDuration = getBaseDuration(service, options);
    const baseIndex = getBaseOptionIndex(service, options);

    // Basis absolut anzeigen, weitere Optionen als Delta (+€) und Basisdauer
    const optionItems = options.map((option, index) => {
        const isBase = index === 0;
        if (isBase) {
            return '';
        }
        const optionPriceValue = getOptionPriceValue(option, service);
        const optionDurationValue = getOptionDurationValue(option, service);
        const priceDelta = getPriceDelta(option, basePrice);
        const durationDelta = getDurationDelta(option, baseDuration);

        const priceText = isBase
            ? (formatEuro(optionPriceValue) || 'Preis auf Anfrage')
            : (formatDeltaEuro(priceDelta) || (typeof basePrice !== 'number' ? formatEuro(optionPriceValue) : ''));

        const durationText = isBase
            ? formatDurationValue(optionDurationValue)
            : (formatDurationDelta(durationDelta)
                || (typeof baseDuration === 'number' ? formatDurationValue(baseDuration) : formatDurationValue(optionDurationValue)));

        const detailParts = [priceText, durationText].filter(Boolean);
        const detailText = detailParts.join(' · ');

        const badgeHtml = `<span class="price-option-badge" data-option-index="${index}" aria-pressed="false"><i class="fas fa-plus-circle"></i> Upgrade</span>`;

        return `
            <li class="pricing-option-item" data-option-index="${index}">
                <div class="pricing-option-header">
                    <div class="pricing-option-badge-wrap">
                        ${badgeHtml}
                    </div>
                    <strong>${option.label}</strong>
                    ${detailText ? `<span class="pricing-option-details">${detailText}</span>` : ''}
                    <span class="option-status" aria-live="polite"></span>
                </div>
                
                ${option.description ? `<p class="pricing-option-description">${option.description}</p>` : ''}
            </li>
        `;
    }).join('');

    const upgradeItems = upgrades.map((option, index) => {
        // Upgrades weiterhin als Delta darstellen, sofern Base vorhanden
        const priceDelta = getPriceDelta(option, basePrice);
        const durationDelta = getDurationDelta(option, baseDuration);
        const optionPriceValue = getOptionPriceValue(option, service);
        const optionDurationValue = getOptionDurationValue(option, service);

        const priceText = formatDeltaEuro(priceDelta)
            || (typeof basePrice !== 'number' ? formatEuro(optionPriceValue) : '');
        const durationText = formatDurationDelta(durationDelta)
            || (typeof baseDuration !== 'number' ? formatDurationValue(optionDurationValue) : '');

        const detailParts = [priceText, durationText].filter(Boolean);
        const detailText = detailParts.join(' · ');

        const endPrice = (typeof basePrice === 'number' && typeof priceDelta === 'number')
            ? formatEuro(basePrice + priceDelta)
            : '';
        const endDuration = (typeof baseDuration === 'number' && typeof durationDelta === 'number')
            ? formatDurationValue(baseDuration + durationDelta)
            : '';
        const endParts = [endPrice, endDuration].filter(Boolean);
        const endText = endParts.join(' · ');

        return `
            <li class="pricing-option-item pricing-upgrade-item" data-upgrade-index="${index}">
                <div class="pricing-upgrade-header">
                    <div class="pricing-upgrade-badge-wrap">
                        <span class="price-upgrade-badge" data-upgrade-index="${index}" aria-pressed="false"><i class="fas fa-plus-circle"></i> Upgrade</span>
                    </div>
                    <strong>${option.label}</strong>
                    ${detailText ? `<span class="pricing-option-details">${detailText}</span>` : ''}
                    <span class="upgrade-status" aria-live="polite"></span>
                </div>
                ${option.description ? `<p class="pricing-option-description">${option.description}</p>` : ''}
            </li>
        `;
    }).join('');

    return `
        <div class="pricing-options">
            <h3><i class="fas fa-euro-sign"></i> Preisoptionen (bei der Buchung auswählbar)</h3>
            ${optionItems ? `<ul class="pricing-option-list">${optionItems}</ul>` : ''}
            ${upgradeItems ? `
                <div class="pricing-upgrade-separator"></div>        
                <ul class="pricing-option-list pricing-upgrade-list">${upgradeItems}</ul>
                <div class="pricing-upgrade-combo" aria-live="polite"></div>
                
            ` : ''}
        </div>
    `;
}

function renderPriceHeader(service) {
    const priceText = formatServiceCardPrice(service);
    return `
        <span class="price-value">${priceText}</span>
    `;
}

function getUpgradeOptions(service) {
    if (!Array.isArray(service.upgrade_options)) {
        return [];
    }
    return [...service.upgrade_options].sort((a, b) => (a.price || 0) - (b.price || 0));
}

function formatOptionDuration(option, service) {
    return formatDurationValue(getOptionDurationValue(option, service));
}

function slugify(text) {
    return (text || '')
        .toString()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/ß/g, 'ss')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        || 'service';
}

function getServiceImageUrl(service) {
    if (!service) return '';
    const key = service.seo_url || slugify(service.name);
    const entry = SERVICE_IMAGES[key];
    if (Array.isArray(entry)) return entry[0];
    return entry || '';
}

function getDisplayDurationText(duration) {
    if (typeof duration === 'number' && isFinite(duration)) {
        return `${duration} Minuten`;
    }
    if (typeof duration === 'string' && duration.trim()) {
        return duration;
    }
    return '';
}

function showError(message) {
    const contentContainer = document.getElementById('serviceDetailContent');
    if (contentContainer) {
        contentContainer.innerHTML = `
            <div class="error-message" style="text-align: center; padding: 4rem; color: #666;">
                <i class="fas fa-exclamation-triangle" style="font-size: 3rem; color: #e74c3c; margin-bottom: 1rem;"></i>
                <h2 style="color: #333; margin-bottom: 1rem;">Fehler</h2>
                <p style="font-size: 1.1rem; margin-bottom: 2rem;">${message}</p>
                <div>
                    <a href="/" class="btn btn-primary" style="margin-right: 1rem;">
                        <svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m3 11 9-7 9 7v9h-6v-6H9v6H3v-9Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg> Zur Startseite
                    </a>
                    <button onclick="location.reload()" class="btn btn-outline">
                        <svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 7v5h-5M4 17v-5h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 9A7 7 0 0 1 18 6.5L20 9M4 15l2 2.5A7 7 0 0 0 18.5 15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg> Seite neu laden
                    </button>
                </div>
            </div>
        `;
    }
}

// Add scroll effect to header
window.addEventListener('scroll', function () {
    const header = document.querySelector('.header');
    if (window.scrollY > 100) {
        header.style.setProperty('--header-background', '#fffafd');
        header.style.boxShadow = '0 2px 30px rgba(0, 0, 0, 0.15)';
    } else {
        header.style.setProperty('--header-background', '#fffafd');
        header.style.boxShadow = '0 2px 20px rgba(0, 0, 0, 0.1)';
    }
});
