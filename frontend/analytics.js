(function () {
    const ANALYTICS_ENDPOINT = '/api/analytics/track';
    let hasTrackedInitialView = false;

    function sanitizeViewport(input) {
        if (!input || typeof input !== 'object') {
            return undefined;
        }
        const width = Number(input.width);
        const height = Number(input.height);
        if (!Number.isFinite(width) || !Number.isFinite(height)) {
            return undefined;
        }
        return { width, height };
    }

    function buildBasePayload(eventName) {
        const payload = {
            event: eventName,
            path: window.location.pathname + window.location.search,
            referrer: document.referrer || undefined,
            title: document.title || undefined,
            language: (navigator.language || navigator.userLanguage || '').trim() || undefined,
            viewport: sanitizeViewport({ width: window.innerWidth, height: window.innerHeight })
        };

        if (!payload.viewport) {
            delete payload.viewport;
        }

        return payload;
    }

    function sendPayload(payload) {
        try {
            const json = JSON.stringify(payload);
            if (navigator.sendBeacon) {
                try {
                    const success = navigator.sendBeacon(ANALYTICS_ENDPOINT, new Blob([json], { type: 'application/json' }));
                    if (success) {
                        return;
                    }
                } catch (_) {
                    // Fallback to fetch below
                }
            }

            fetch(ANALYTICS_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: json,
                keepalive: true,
                credentials: 'include'
            }).catch(() => {
                /* ignore */
            });
        } catch (error) {
            console.warn('Analytics payload send failed', error);
        }
    }

    function trackEvent(eventName, overrides = {}, options = {}) {
        const force = options.force === true;
        if (!force && eventName === 'pageview' && hasTrackedInitialView) {
            return;
        }

        const basePayload = buildBasePayload(eventName);
        const payload = { ...basePayload, ...overrides };

        if (payload.viewport) {
            payload.viewport = sanitizeViewport(payload.viewport) || undefined;
            if (!payload.viewport) {
                delete payload.viewport;
            }
        }

        Object.keys(payload).forEach(key => {
            if (payload[key] === undefined || payload[key] === null) {
                delete payload[key];
            }
        });

        if (eventName === 'pageview') {
            hasTrackedInitialView = true;
        }

        sendPayload(payload);
    }

    function trackInitialPageView() {
        trackEvent('pageview');
    }

    document.addEventListener('DOMContentLoaded', () => {
        trackInitialPageView();
    }, { once: true });

    window.addEventListener('pageshow', (event) => {
        if (event.persisted) {
            hasTrackedInitialView = false;
            trackEvent('pageview', {}, { force: true });
        }
    });

    window.WellnessAnalytics = {
        trackPageView(options = {}) {
            const overrides = options.overrides || {};
            const force = options.force === true;
            trackEvent('pageview', overrides, { force });
        },
        trackEvent
    };
})();
