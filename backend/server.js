const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const os = require('os');
const https = require('https');
const tls = require('tls');
const compression = require('compression');
// Use JSON config instead of sql.js/native sqlite

const app = express();
const apiRouter = express.Router();
const PORT = process.env.PORT || 3001;

// Load Server configuration
const serverConfigPath = path.join(__dirname, 'server-config.json');
let serverConfig = {
    server: {
        http: { enabled: true, port: 3001, host: '0.0.0.0' },
        https: { enabled: false, port: 3443, host: '0.0.0.0' },
        ipv6: { enabled: false, http_port: 3001, https_port: 3443, host: '::' },
        bind_addresses: []
    },
    ssl: { defaultDomain: 'localhost' },
    domains: []
};

try {
    if (fs.existsSync(serverConfigPath)) {
        serverConfig = JSON.parse(fs.readFileSync(serverConfigPath, 'utf8'));
        console.log('Server Config loaded:');
        console.log(`  HTTP: ${serverConfig.server.http.enabled ? 'ENABLED' : 'DISABLED'} (${serverConfig.server.http.host}:${serverConfig.server.http.port})`);
        console.log(`  HTTPS: ${serverConfig.server.https.enabled ? 'ENABLED' : 'DISABLED'} (${serverConfig.server.https.host}:${serverConfig.server.https.port})`);
        console.log(`  IPv6: ${serverConfig.server.ipv6.enabled ? 'ENABLED' : 'DISABLED'}`);
    }
} catch (error) {
    console.error('Error loading server config:', error.message);
}

const canonicalHost = (serverConfig.ssl && typeof serverConfig.ssl.defaultDomain === 'string')
    ? serverConfig.ssl.defaultDomain.trim().toLowerCase()
    : null;

const FRONTEND_STATIC_PATH = path.join(__dirname, '../frontend');
const ASSETS_STATIC_PATH = path.join(__dirname, '../assets');
const CERTBOT_STATIC_PATH = path.join(__dirname, '../certbot/.well-known');
const PUBLIC_STATIC_PATH = path.join(__dirname, '../frontend/public');
const SIX_HOURS_IN_SECONDS = 60 * 60 * 6;
const THIRTY_DAYS_IN_SECONDS = 60 * 60 * 24 * 30;
const STATIC_LONG_CACHE_EXTENSIONS = new Set([
    '.css',
    '.js',
    '.mjs',
    '.json',
    '.svg',
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.gif',
    '.ico',
    '.ttf',
    '.otf',
    '.woff',
    '.woff2'
]);

const TRAILING_SLASH_EXCLUSIONS = [
    '/.well-known/',
    '/assets/',
    '/api/'
];

const INDEX_CANONICAL_PATHS = new Set([
    '/index.html',
    '/index.htm',
    '/index.php'
]);

function applyCacheHeader(res, filePath, maxAgeSeconds, { immutable = false } = {}) {
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.html') {
        res.setHeader('Cache-Control', 'no-cache');
        return;
    }
    if (STATIC_LONG_CACHE_EXTENSIONS.has(ext)) {
        const immutableSuffix = immutable ? ', immutable' : '';
        res.setHeader('Cache-Control', `public, max-age=${maxAgeSeconds}${immutableSuffix}`);
    }
}

function shouldSkipTrailingSlashRedirect(pathname) {
    return TRAILING_SLASH_EXCLUSIONS.some(prefix => pathname.startsWith(prefix));
}

function trailingSlashRedirectMiddleware(req, res, next) {
    const requestPath = req.path || '/';
    if (requestPath.length > 1 && requestPath.endsWith('/') && !shouldSkipTrailingSlashRedirect(requestPath)) {
        const search = req.originalUrl.substring(requestPath.length);
        const normalizedPath = requestPath.replace(/\/+$/, '');
        const location = `${normalizedPath}${search}` || '/';
        res.redirect(301, location);
        return;
    }
    next();
}

function indexFileRedirectMiddleware(req, res, next) {
    const requestPath = (req.path || '').toLowerCase();
    if (INDEX_CANONICAL_PATHS.has(requestPath)) {
        const query = req.originalUrl.slice(req.path.length);
        const location = `/${query}`;
        res.redirect(301, location === '/' ? '/' : location);
        return;
    }
    next();
}

function setupLogPaths(config) {
    const loggingConfig = config.logging || {};
    const defaultHost = canonicalHost || 'default';

    const logFileName = loggingConfig.logFile || 'visit-log.jsonl';
    const summaryFileName = loggingConfig.summaryFile || 'visit-summary.json';

    let baseDirectory = loggingConfig.directory || path.join(__dirname, 'logs');
    if (!path.isAbsolute(baseDirectory)) {
        baseDirectory = path.resolve(__dirname, baseDirectory);
    }

    let targetDirectory = baseDirectory;
    if (loggingConfig.perHostSubdirectory !== false) {
        targetDirectory = path.join(baseDirectory, defaultHost);
    }

    function ensureDirectory(dirPath) {
        try {
            fs.mkdirSync(dirPath, { recursive: true });
            return dirPath;
        } catch (err) {
            console.warn(`⚠️  Unable to use log directory "${dirPath}": ${err.message}`);
            return null;
        }
    }

    let effectiveDirectory = ensureDirectory(targetDirectory);
    if (!effectiveDirectory) {
        effectiveDirectory = ensureDirectory(baseDirectory);
    }
    if (!effectiveDirectory) {
        const fallbackDirectory = path.join(__dirname, 'logs');
        effectiveDirectory = ensureDirectory(fallbackDirectory);
    }
    if (!effectiveDirectory) {
        throw new Error('Unable to establish log directory.');
    }

    return {
        directory: effectiveDirectory,
        visitLogPath: path.join(effectiveDirectory, logFileName),
        summaryPath: path.join(effectiveDirectory, summaryFileName),
        configuredDirectory: baseDirectory,
        canonicalHost: defaultHost
    };
}

const logPaths = setupLogPaths(serverConfig);
const logDirectory = logPaths.directory;
const visitLogPath = logPaths.visitLogPath;
const visitSummaryPath = logPaths.summaryPath;

console.log(`📂 Visit log directory: ${logDirectory}`);
console.log(`📝 Visit log file: ${visitLogPath}`);
console.log(`🧾 Visit summary file: ${visitSummaryPath}`);

// TLS certificate cache and watcher state
const certificateCache = {
    contexts: new Map(),
    defaultEntry: null
};
let httpsServerInstance = null;
let httpsServer6Instance = null;
const certificateWatchers = [];
let certificateWatchersInitialized = false;
const additionalHttpsServers = [];

function debounce(fn, delay = 250) {
    let timer = null;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

function createHttpsRedirectMiddleware(httpConfig, httpsConfig) {
    if (!httpConfig.https_redirect || !httpsConfig.enabled) {
        return null;
    }

    const normalizePath = (p = '/') => {
        const raw = String(p || '');
        // If an absolute URL is provided (e.g., from a proxy header), extract pathname
        if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw)) {
            try {
                const u = new URL(raw);
                return (u.pathname || '/').replace(/\/+/g, '/');
            } catch (_) {
                /* fall through to best-effort normalization */
            }
        }

        const cleaned = raw.split(/[?#]/)[0] || '/';
        const withSlash = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
        const squashed = withSlash.replace(/\/+/g, '/');
        return squashed || '/';
    };
    const escapePatterns = (httpConfig.https_redirect_escape_paths || [])
        .map(p => String(p || '').trim())
        .filter(Boolean);

    const isEscapePath = (pathname) => {
        const normalizedReq = normalizePath(pathname || '/');

        for (const rawPattern of escapePatterns) {
            const isWildcard = rawPattern.endsWith('*');
            const patternBody = isWildcard ? rawPattern.slice(0, -1) : rawPattern;
            const normalizedPattern = normalizePath(patternBody);

            if (isWildcard) {
                const prefix = normalizedPattern.endsWith('/') ? normalizedPattern : `${normalizedPattern}/`;
                if (normalizedReq === normalizedPattern || normalizedReq.startsWith(prefix)) {
                    return true;
                }
            } else {
                if (normalizedReq === normalizedPattern) {
                    return true;
                }
            }
        }

        return false;
    };

    return (req, res, next) => {
        const requestPath = normalizePath(req.path || req.originalUrl || '/');
        if (isEscapePath(requestPath)) {
            return next();
        }

        const forwardedProto = (req.get('x-forwarded-proto') || '').split(',')[0].toLowerCase();
        const isSecure = req.secure || req.protocol === 'https' || forwardedProto === 'https';

        if (isSecure) {
            return next();
        }

        const forwardedHost = req.get('x-forwarded-host');
        const hostHeader = (forwardedHost || req.get('host') || '').trim();
        if (!hostHeader) {
            return next();
        }

        const httpsPort = Number(httpsConfig.port) || 443;
        const portSuffix = httpsPort === 443 ? '' : `:${httpsPort}`;
        const location = `https://${hostHeader.split(',')[0]}${portSuffix}${req.originalUrl || '/'}`;
        res.redirect(301, location);
    };
}

function createHostNormalizationMiddleware(httpConfig, httpsConfig, sslConfig) {
    if (!sslConfig || !sslConfig.defaultDomain) {
        return null;
    }

    const normalizedCanonical = String(sslConfig.defaultDomain || '').trim().toLowerCase();
    if (!normalizedCanonical) {
        return null;
    }

    const httpsEnabled = httpsConfig && httpsConfig.enabled;

    return (req, res, next) => {
        const forwardedHostHeader = req.get('x-forwarded-host');
        const hostHeader = (forwardedHostHeader || req.get('host') || '').trim();
        if (!hostHeader) {
            return next();
        }

        const hostname = hostHeader
            .split(',')[0]
            .split(':')[0]
            .toLowerCase()
            .replace(/\.+$/, '');

        if (!hostname || hostname === normalizedCanonical) {
            return next();
        }

        const isWwwVariant = hostname === `www.${normalizedCanonical}`;
        const isSimpleWww = !hostname.includes('.') && hostname === 'www';
        if (!isWwwVariant && !isSimpleWww && !hostname.startsWith('www.')) {
            return next();
        }

        const forwardedProto = (req.get('x-forwarded-proto') || '').toLowerCase();
        const isHttpsRequest = req.secure || req.protocol === 'https' || forwardedProto.split(',')[0] === 'https';
        const targetProto = httpsEnabled ? 'https' : (isHttpsRequest ? 'https' : 'http');

        const targetPort = targetProto === 'https'
            ? (httpsConfig && Number(httpsConfig.port) && Number(httpsConfig.port) !== 443 ? `:${httpsConfig.port}` : '')
            : (httpConfig && Number(httpConfig.port) && Number(httpConfig.port) !== 80 ? `:${httpConfig.port}` : '');

        const location = `${targetProto}://${normalizedCanonical}${targetPort}${req.originalUrl || '/'}`;
        console.log(`🌐 Host normalize redirect: ${hostHeader} → ${location}`);

        res.status(301).set({
            'Location': location,
            'Content-Length': '0'
        }).end();
    };
}

// Middleware
app.use(cors());
app.use(compression({
    threshold: 512,
    filter: (req, res) => {
        if (req.headers['x-no-compression']) {
            return false;
        }
        return compression.filter(req, res);
    }
}));
app.use(express.json());
app.use(indexFileRedirectMiddleware);
app.use(trailingSlashRedirectMiddleware);

const hostNormalizationMiddleware = createHostNormalizationMiddleware(
    serverConfig.server.http,
    serverConfig.server.https,
    serverConfig.ssl
);

if (hostNormalizationMiddleware) {
    app.use(hostNormalizationMiddleware);
    console.log(`🌐 Host normalization middleware enabled (canonical host: ${serverConfig.ssl.defaultDomain})`);
}

app.use(visitLoggingMiddleware);

// Load JSON config (exported from DB) and use it in-memory with auto-reload and fallback
const jsonConfigPath = path.join(__dirname, '../database/readable_dump.json');
const backupConfigPath = path.join(__dirname, '../database/readable_dump.backup.json');

let categories = [];
let services = [];
let lastGoodConfig = null;
let reloadTimer = null;

// Simple visit logging (JSONL) + aggregated counters

function clampString(value, maxLength) {
    if (typeof value !== 'string') {
        return null;
    }
    const trimmed = value.trim();
    if (!trimmed) {
        return null;
    }
    if (trimmed.length > maxLength) {
        return trimmed.slice(0, maxLength);
    }
    return trimmed;
}

function normalizeLoggedPath(rawValue, fallback = '/') {
    if (typeof rawValue !== 'string') {
        return fallback;
    }

    let candidate = rawValue.trim();
    if (!candidate) {
        return fallback;
    }

    if (candidate.startsWith('http://') || candidate.startsWith('https://')) {
        try {
            const parsed = new URL(candidate);
            candidate = parsed.pathname || '/';
            if (parsed.search) {
                candidate += parsed.search;
            }
        } catch (_) {
            return fallback;
        }
    }

    if (!candidate.startsWith('/')) {
        candidate = `/${candidate}`;
    }

    if (candidate.length > 512) {
        candidate = candidate.slice(0, 512);
    }

    return candidate;
}

function getRequestHost(req) {
    const forwardedHostHeader = req.get('x-forwarded-host');
    const hostHeader = (forwardedHostHeader || req.get('host') || '').trim();

    if (!hostHeader) {
        return canonicalHost;
    }

    const hostCandidate = hostHeader.split(',')[0];
    const hostname = hostCandidate
        .split(':')[0]
        .toLowerCase()
        .replace(/\.+$/, '');

    if (!hostname) {
        return canonicalHost;
    }

    return hostname;
}

function loadVisitSummary() {
    try {
        if (!fs.existsSync(visitSummaryPath)) {
            return { totalVisits: 0, byDate: {}, byPath: {}, byHost: {} };
        }
        const raw = fs.readFileSync(visitSummaryPath, 'utf8');
        const parsed = JSON.parse(raw);
        return {
            totalVisits: Number(parsed.totalVisits) || 0,
            byDate: parsed.byDate || {},
            byPath: parsed.byPath || {},
            byHost: parsed.byHost || {}
        };
    } catch (error) {
        console.warn('Visit summary file unreadable, starting fresh:', error.message);
        return { totalVisits: 0, byDate: {}, byPath: {}, byHost: {} };
    }
}

const visitSummary = loadVisitSummary();
let visitSummarySaveTimer = null;

function scheduleVisitSummarySave(immediate = false) {
    if (visitSummarySaveTimer) {
        clearTimeout(visitSummarySaveTimer);
        visitSummarySaveTimer = null;
    }

    const writeSummary = () => {
        try {
            fs.writeFileSync(visitSummaryPath, JSON.stringify(visitSummary, null, 2), 'utf8');
        } catch (error) {
            console.error('Failed to persist visit summary:', error.message);
        }
    };

    if (immediate) {
        writeSummary();
    } else {
        visitSummarySaveTimer = setTimeout(writeSummary, 2000);
    }
}

function recordVisit(req, overrides = {}) {
    const now = new Date();
    const dateKey = now.toISOString().slice(0, 10);
    const pathKey = normalizeLoggedPath(overrides.path, req.path || '/');
    const ipHeader = req.headers['x-forwarded-for'];
    const clientIp = ipHeader ? ipHeader.split(',')[0].trim() : (req.ip || 'unknown');
    const userAgent = clampString(overrides.userAgent || req.get('user-agent') || '', 512);
    const referrerHeader = overrides.referrer || req.get('referer') || req.get('referrer') || '';
    const referrer = clampString(referrerHeader, 512);
    const title = clampString(overrides.title, 180);
    const language = clampString(overrides.language || req.get('accept-language') || '', 64);
    const eventType = clampString(overrides.event, 32) || 'pageview';
    const source = clampString(overrides.source, 32) || 'server-middleware';
    const requestHost = clampString(overrides.host || getRequestHost(req) || '', 255);
    const effectiveHost = requestHost || canonicalHost || 'unknown';
    let viewport = null;

    if (overrides.viewport && typeof overrides.viewport === 'object') {
        const width = Number(overrides.viewport.width);
        const height = Number(overrides.viewport.height);
        if (Number.isFinite(width) && Number.isFinite(height)) {
            viewport = { width, height };
        }
    }

    const entry = {
        timestamp: now.toISOString(),
        ip: clientIp,
        path: pathKey,
        event: eventType,
        userAgent: userAgent,
        referrer: referrer,
        language: language || null,
        source,
        host: effectiveHost
    };

    if (title) {
        entry.title = title;
    }

    if (canonicalHost) {
        entry.canonicalHost = canonicalHost;
    }

    if (requestHost && canonicalHost && requestHost !== canonicalHost) {
        entry.requestHost = requestHost;
    }

    if (viewport) {
        entry.viewport = viewport;
    }

    visitSummary.totalVisits = (visitSummary.totalVisits || 0) + 1;
    visitSummary.byDate[dateKey] = (visitSummary.byDate[dateKey] || 0) + 1;
    visitSummary.byPath[pathKey] = (visitSummary.byPath[pathKey] || 0) + 1;
    if (!visitSummary.byHost) {
        visitSummary.byHost = {};
    }
    visitSummary.byHost[effectiveHost] = (visitSummary.byHost[effectiveHost] || 0) + 1;

    fs.appendFile(visitLogPath, JSON.stringify(entry) + os.EOL, err => {
        if (err) {
            console.error('Failed to append visit log entry:', err.message);
        }
    });

    scheduleVisitSummarySave();
}

const visitLoggingIgnorePaths = new Set([
    '/favicon.ico',
    '/robots.txt'
]);

function visitLoggingMiddleware(req, res, next) {
    const requestPath = req.path || '/';
    const acceptsHtml = (req.get('accept') || '').includes('text/html');
    const looksLikePageView = requestPath === '/' || requestPath.endsWith('.html') || requestPath.startsWith('/service/');

    if (
        req.method === 'GET' &&
        !requestPath.startsWith('/api/') &&
        !visitLoggingIgnorePaths.has(requestPath) &&
        (acceptsHtml || looksLikePageView)
    ) {
        recordVisit(req, { source: 'server-middleware' });
    }
    next();
}

function persistVisitSummaryOnExit(signal) {
    if (signal) {
        console.log(`Received ${signal}, writing visit summary to disk.`);
    }
    scheduleVisitSummarySave(true);
}

process.on('SIGINT', () => {
    persistVisitSummaryOnExit('SIGINT');
    process.exit(0);
});

process.on('SIGTERM', () => {
    persistVisitSummaryOnExit('SIGTERM');
    process.exit(0);
});

process.on('beforeExit', () => persistVisitSummaryOnExit());
process.on('exit', () => persistVisitSummaryOnExit());

function validateConfig(obj) {
    return obj && Array.isArray(obj.categories) && Array.isArray(obj.services);
}

function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

function loadConfigFrom(filePath) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!validateConfig(parsed)) {
        throw new Error('Invalid config structure (expected {categories:[], services:[]})');
    }
    return { categories: parsed.categories, services: parsed.services };
}

function applyConfig(cfg, sourceLabel = 'initial') {
    categories = Array.isArray(cfg.categories) ? cfg.categories : [];
    services = Array.isArray(cfg.services) ? cfg.services : [];
    lastGoodConfig = deepClone({ categories, services });
    // Write backup for persistence across restarts (best-effort)
    try {
        fs.writeFileSync(backupConfigPath, JSON.stringify(lastGoodConfig, null, 2), 'utf8');
    } catch (e) {
        console.warn('Could not write backup config:', e.message);
    }
    console.log(`Config applied from ${sourceLabel}. Categories: ${categories.length}, Services: ${services.length}`);
}

function initialLoadConfigOrExit() {
    try {
        if (!fs.existsSync(jsonConfigPath)) throw new Error('Primary config not found');
        const cfg = loadConfigFrom(jsonConfigPath);
        applyConfig(cfg, 'primary file');
    } catch (primaryErr) {
        console.warn('Primary config load failed:', primaryErr.message);
        try {
            if (!fs.existsSync(backupConfigPath)) throw new Error('Backup config not found');
            const cfg = loadConfigFrom(backupConfigPath);
            applyConfig(cfg, 'backup file');
        } catch (backupErr) {
            console.error('Backup config load failed:', backupErr.message);
            console.error('Cannot start without a valid config. Generate one with backend/scripts/dump_db.js');
            process.exit(1);
        }
    }
}

function startAutoReload(intervalMs = 10_000) {
    if (reloadTimer) clearInterval(reloadTimer);
    reloadTimer = setInterval(() => {
        try {
            const cfg = loadConfigFrom(jsonConfigPath);
            applyConfig(cfg, 'periodic reload');
        } catch (e) {
            console.warn('Periodic reload failed, keeping last known good config:', e.message);
        }
    }, intervalMs);
}

// Initial load and start server
initialLoadConfigOrExit();
startAutoReload(120_000);

// Apply HTTPS redirect middleware early (before API routes)
const httpsRedirectMiddleware = createHttpsRedirectMiddleware(serverConfig.server.http, serverConfig.server.https);
if (httpsRedirectMiddleware) {
    app.use(httpsRedirectMiddleware);
    console.log(`🔒 HTTPS Redirect middleware enabled`);
    if (serverConfig.server.http.https_redirect_escape_paths && serverConfig.server.http.https_redirect_escape_paths.length > 0) {
        console.log(`   Escape paths: ${serverConfig.server.http.https_redirect_escape_paths.join(', ')}`);
    }
}

// Register API router before static assets so /api requests bypass static middleware
apiRouter.post('/analytics/track', (req, res) => {
    try {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        recordVisit(req, {
            path: body.path,
            referrer: body.referrer,
            title: body.title,
            event: body.event,
            host: body.host,
            userAgent: body.userAgent,
            language: body.language,
            viewport: body.viewport,
            source: 'client-beacon'
        });
    } catch (error) {
        console.warn('Analytics track failed:', error.message);
    }

    res.status(204).set({
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
    }).end();
});

apiRouter.get('/analytics/visits', (req, res) => {
    res.json({
        totalVisits: visitSummary.totalVisits || 0,
        byDate: { ...visitSummary.byDate },
        byPath: { ...visitSummary.byPath }
    });
});

// Get all categories
apiRouter.get('/categories', (req, res) => {
    try {
        const activeCategories = categories.filter(c => c.status === 'enabled');
        const rows = activeCategories.map(c => {
            const service_count = services.filter(s => String(s.category_id) === String(c.id) && s.status === 'enabled').length;
            return { ...c, service_count };
        }).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || (a.name || '').localeCompare(b.name || ''));
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Get category by ID with services
apiRouter.get('/categories/:id', (req, res) => {
    const categoryId = req.params.id;

    const categoryQuery = `
        SELECT * FROM categories 
        WHERE id = ? AND status = 'enabled'
    `;

    const servicesQuery = `
        SELECT * FROM services 
        WHERE category_id = ? AND status = 'enabled'
        ORDER BY sort_order, name
    `;

    try {
        const category = categories.find(c => String(c.id) === String(categoryId) && c.status === 'enabled');
        if (!category) {
            res.status(404).json({ error: 'Category not found' });
            return;
        }
        const catServices = services.filter(s => String(s.category_id) === String(categoryId) && s.status === 'enabled')
            .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || (a.name || '').localeCompare(b.name || ''));
        res.json({ ...category, services: catServices });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Get all services
apiRouter.get('/services', (req, res) => {
    try {
        const rows = services
            .filter(s => s.status === 'enabled')
            .map(s => {
                const c = categories.find(cat => String(cat.id) === String(s.category_id)) || {};
                return { ...s, category_name: c.name || null, category_url: c.seo_url || null, category_sort: c.sort_order || 0 };
            })
            .filter(s => s.category_name && categories.find(c => String(c.id) === String(s.category_id) && c.status === 'enabled'))
            .sort((a, b) => (a.category_sort || 0) - (b.category_sort || 0) || (a.sort_order || 0) - (b.sort_order || 0) || (a.name || '').localeCompare(b.name || ''))
            .map(({ category_sort, ...rest }) => rest);
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Get service by ID
apiRouter.get('/services/:id', (req, res) => {
    const serviceId = req.params.id;

    const query = `
        SELECT s.*, c.name as category_name, c.seo_url as category_url
        FROM services s
        JOIN categories c ON s.category_id = c.id
        WHERE s.id = ? AND s.status = 'enabled' AND c.status = 'enabled'
    `;

    try {
        const row = services.find(s => String(s.id) === String(serviceId));
        if (!row) {
            res.status(404).json({ error: 'Service not found' });
            return;
        }
        const c = categories.find(cat => String(cat.id) === String(row.category_id));
        if (row.status !== 'enabled' || !c || c.status !== 'enabled') {
            res.status(404).json({ error: 'Service not found' });
            return;
        }
        res.json({ ...row, category_name: c.name || null, category_url: c.seo_url || null });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Get service by SEO URL
apiRouter.get('/services/url/:seoUrl', (req, res) => {
    const seoUrl = req.params.seoUrl;

    const query = `
        SELECT s.*, c.name as category_name, c.seo_url as category_url
        FROM services s
        JOIN categories c ON s.category_id = c.id
        WHERE s.seo_url = ? AND s.status = 'enabled' AND c.status = 'enabled'
    `;

    try {
        const row = services.find(s => String(s.seo_url) === String(seoUrl));
        if (!row) {
            res.status(404).json({ error: 'Service not found' });
            return;
        }
        const c = categories.find(cat => String(cat.id) === String(row.category_id));
        if (row.status !== 'enabled' || !c || c.status !== 'enabled') {
            res.status(404).json({ error: 'Service not found' });
            return;
        }
        res.json({ ...row, category_name: c.name || null, category_url: c.seo_url || null });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Get services by category SEO URL
apiRouter.get('/categories/url/:seoUrl/services', (req, res) => {
    const seoUrl = req.params.seoUrl;

    const query = `
        SELECT s.*, c.name as category_name, c.seo_url as category_url
        FROM services s
        JOIN categories c ON s.category_id = c.id
        WHERE c.seo_url = ? AND s.status = 'enabled' AND c.status = 'enabled'
        ORDER BY s.sort_order, s.name
    `;

    try {
        const cat = categories.find(c => String(c.seo_url) === String(seoUrl) && c.status === 'enabled');
        if (!cat) {
            res.status(404).json({ error: 'Category not found' });
            return;
        }
        const rows = services.filter(s => String(s.category_id) === String(cat.id) && s.status === 'enabled')
            .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || (a.name || '').localeCompare(b.name || ''));
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.use('/api', apiRouter);

// Static assets registered after API handlers so they do not shadow /api/* requests
app.use('/.well-known', express.static(CERTBOT_STATIC_PATH, {
    dotfiles: 'allow',
    index: false,
    setHeaders(res) {
        res.setHeader('Cache-Control', 'no-cache');
    }
}));

app.use('/assets', express.static(ASSETS_STATIC_PATH, {
    setHeaders(res, filePath) {
        applyCacheHeader(res, filePath, THIRTY_DAYS_IN_SECONDS, { immutable: true });
    }
}));

app.use(express.static(FRONTEND_STATIC_PATH, {
    setHeaders(res, filePath) {
        applyCacheHeader(res, filePath, SIX_HOURS_IN_SECONDS);
    }
}));

app.use(express.static(PUBLIC_STATIC_PATH, {
    setHeaders(res, filePath) {
        applyCacheHeader(res, filePath, SIX_HOURS_IN_SECONDS);
    }
}));

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.get('/service/:seoUrl', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/service.html'));
});

startServers();

// SSL Certificate management for SNI
function loadSSLCertificates() {
    const certificates = new Map();

    for (const domain of serverConfig.domains) {
        const hostKey = String(domain.host || '').toLowerCase();
        if (!hostKey) {
            console.warn('⚠ Skipping domain entry without host');
            continue;
        }

        try {
            if (fs.existsSync(domain.cert_path) && fs.existsSync(domain.key_path)) {
                const cert = fs.readFileSync(domain.cert_path);
                const key = fs.readFileSync(domain.key_path);
                const secureContext = tls.createSecureContext({ cert, key });
                certificates.set(hostKey, { cert, key, secureContext });
                console.log(`✓ SSL certificate loaded for ${domain.host}`);
            } else {
                console.warn(`⚠ SSL certificate files not found for ${domain.host}`);
            }
        } catch (error) {
            console.error(`✗ Error loading SSL certificate for ${domain.host}:`, error.message);
        }
    }

    return certificates;
}

function applyCertificates(certificates, sourceLabel = 'manual') {
    certificateCache.contexts = certificates;
    const defaultDomainKey = String(serverConfig.ssl.defaultDomain || 'localhost').toLowerCase();
    certificateCache.defaultEntry = certificates.get(defaultDomainKey) || null;

    if (certificateCache.defaultEntry && httpsServerInstance) {
        httpsServerInstance.setSecureContext({
            key: certificateCache.defaultEntry.key,
            cert: certificateCache.defaultEntry.cert
        });
        console.log(`🔁 HTTPS default certificate reloaded (${sourceLabel})`);
    }

    if (certificateCache.defaultEntry && httpsServer6Instance) {
        httpsServer6Instance.setSecureContext({
            key: certificateCache.defaultEntry.key,
            cert: certificateCache.defaultEntry.cert
        });
        console.log(`🔁 HTTPS (IPv6) default certificate reloaded (${sourceLabel})`);
    }

    if (certificateCache.defaultEntry && additionalHttpsServers.length > 0) {
        for (const server of additionalHttpsServers) {
            try {
                server.setSecureContext({
                    key: certificateCache.defaultEntry.key,
                    cert: certificateCache.defaultEntry.cert
                });
            } catch (err) {
                console.warn(`⚠ Failed to update certificate on additional HTTPS server: ${err.message}`);
            }
        }
    }
}

function startCertificateWatchers() {
    if (certificateWatchersInitialized) {
        return;
    }

    const fileMap = new Map();
    for (const domain of serverConfig.domains) {
        if (!domain || !domain.cert_path || !domain.key_path) {
            continue;
        }
        const certDir = path.dirname(domain.cert_path);
        const keyDir = path.dirname(domain.key_path);

        if (!fileMap.has(certDir)) {
            fileMap.set(certDir, new Set());
        }
        fileMap.get(certDir).add(path.basename(domain.cert_path).toLowerCase());

        if (!fileMap.has(keyDir)) {
            fileMap.set(keyDir, new Set());
        }
        fileMap.get(keyDir).add(path.basename(domain.key_path).toLowerCase());
    }

    if (fileMap.size === 0) {
        return;
    }

    const scheduleReload = debounce(() => {
        console.log('🔄 Detected certificate change, reloading contexts...');
        const certificates = loadSSLCertificates();
        applyCertificates(certificates, 'file change');
    }, 750);

    for (const [dir, filenames] of fileMap.entries()) {
        try {
            const watcher = fs.watch(dir, (eventType, filename) => {
                if (!filename) {
                    return;
                }
                if (filenames.has(filename.toLowerCase())) {
                    scheduleReload();
                }
            });
            certificateWatchers.push(watcher);
            console.log(`👀 Watching certificate directory: ${dir}`);
        } catch (err) {
            console.warn(`⚠ Unable to watch certificate directory ${dir}: ${err.message}`);
        }
    }

    certificateWatchersInitialized = true;
}

// SNI (Server Name Indication) callback
function sniCallback(servername, callback) {
    const normalizedServername = String(servername || '').toLowerCase();
    const exactEntry = certificateCache.contexts.get(normalizedServername);
    const entry = exactEntry || certificateCache.defaultEntry;

    if (entry && entry.secureContext) {
        if (!exactEntry && certificateCache.defaultEntry) {
            console.warn(`Using default certificate for ${servername}`);
        }
        callback(null, entry.secureContext);
        return;
    }

    console.error(`No SSL certificate found for ${servername}`);
    callback(new Error(`No SSL certificate available for ${servername}`));
}

// Start servers with IPv4/IPv6 support
function startServers() {
    const httpConfig = serverConfig.server.http;
    const httpsConfig = serverConfig.server.https;
    const ipv6Config = serverConfig.server.ipv6;

    // Start HTTP server(s)
    if (httpConfig.enabled) {
        // IPv4 HTTP Server
        const httpServer = app.listen(httpConfig.port, httpConfig.host, () => {
            console.log(`🌐 HTTP Server (IPv4) running on ${httpConfig.host}:${httpConfig.port}`);
            console.log(`📁 Serving frontend from: ${path.join(__dirname, '../frontend')}`);
            console.log(`📦 Serving assets from: ${path.join(__dirname, '../assets')}`);
            if (httpConfig.https_redirect && httpsConfig.enabled) {
                console.log(`🔄 HTTPS Redirect: Active (except escape paths)`);
            }
            if (Number(httpConfig.port) === 80) {
                console.log('✅ HTTP listener confirmed on standard port 80');
            } else {
                console.log('ℹ️ HTTP listener is not on port 80 (no standard-port listener)');
            }
        });

        httpServer.on('error', (error) => {
            console.error(`HTTP Server error on ${httpConfig.host}:${httpConfig.port}:`, error.message);
        });

        // Additional bind addresses
        if (serverConfig.server.bind_addresses && serverConfig.server.bind_addresses.length > 0) {
            serverConfig.server.bind_addresses.forEach((bindConfig, index) => {
                if (bindConfig.type === 'ipv4' && bindConfig.address !== httpConfig.host) {
                    const additionalServer = app.listen(bindConfig.ports.http, bindConfig.address, () => {
                        console.log(`🌐 HTTP Server (additional IPv4) running on ${bindConfig.address}:${bindConfig.ports.http}`);
                    });

                    additionalServer.on('error', (error) => {
                        console.error(`Additional HTTP Server error on ${bindConfig.address}:${bindConfig.ports.http}:`, error.message);
                    });
                }
            });
        }
    }

    // IPv6 HTTP Server (independent of IPv4)
    if (ipv6Config.enabled) {
        const httpServer6 = app.listen(ipv6Config.http_port, ipv6Config.host, () => {
            console.log(`🌐 HTTP Server (IPv6) running on [${ipv6Config.host}]:${ipv6Config.http_port}`);
            console.log(`📁 Serving frontend from: ${path.join(__dirname, '../frontend')}`);
            console.log(`📦 Serving assets from: ${path.join(__dirname, '../assets')}`);
        });

        httpServer6.on('error', (error) => {
            console.error(`HTTP IPv6 Server error on [${ipv6Config.host}]:${ipv6Config.http_port}:`, error.message);
        });
    }

    // Start HTTPS server(s) if SSL is enabled
    if (httpsConfig.enabled) {
        const certificates = loadSSLCertificates();
        applyCertificates(certificates, 'initial load');

        const defaultDomainKey = String(serverConfig.ssl.defaultDomain || 'localhost').toLowerCase();
        const defaultEntry = certificateCache.contexts.get(defaultDomainKey) || certificateCache.defaultEntry;

        if (defaultEntry) {
            const httpsOptions = {
                key: defaultEntry.key,
                cert: defaultEntry.cert,
                SNICallback: sniCallback
            };

            if (serverConfig.ssl.protocols) {
                httpsOptions.secureProtocol = 'TLSv1_2_method';
            }
            if (serverConfig.ssl.ciphers) {
                httpsOptions.ciphers = serverConfig.ssl.ciphers;
            }

            httpsServerInstance = https.createServer(httpsOptions, app);
            httpsServerInstance.listen(httpsConfig.port, httpsConfig.host, () => {
                console.log(`🔒 HTTPS Server (IPv4) running on ${httpsConfig.host}:${httpsConfig.port}`);
                console.log(`🌐 SSL enabled for domains: ${Array.from(certificateCache.contexts.keys()).join(', ')}`);
                console.log(`🔑 SNI (Server Name Indication) enabled`);
                if (serverConfig.ssl.strictSNI) {
                    console.log(`🔐 Strict SNI mode enabled`);
                }
                if (Number(httpsConfig.port) === 443) {
                    console.log('✅ HTTPS listener confirmed on standard port 443');
                } else {
                    console.log('ℹ️ HTTPS listener is not on port 443 (no standard-port listener)');
                }
            });

            httpsServerInstance.on('error', (error) => {
                console.error(`HTTPS Server error on ${httpsConfig.host}:${httpsConfig.port}:`, error.message);
            });

            if (ipv6Config.enabled) {
                httpsServer6Instance = https.createServer(httpsOptions, app);
                httpsServer6Instance.listen(ipv6Config.https_port, ipv6Config.host, () => {
                    console.log(`🔒 HTTPS Server (IPv6) running on [${ipv6Config.host}]:${ipv6Config.https_port}`);
                });

                httpsServer6Instance.on('error', (error) => {
                    console.error(`HTTPS IPv6 Server error on [${ipv6Config.host}]:${ipv6Config.https_port}:`, error.message);
                });
            }

            if (serverConfig.server.bind_addresses && serverConfig.server.bind_addresses.length > 0) {
                serverConfig.server.bind_addresses.forEach((bindConfig) => {
                    if (bindConfig.type === 'ipv4' && bindConfig.address !== httpsConfig.host) {
                        const addrHttpsServer = https.createServer(httpsOptions, app);
                        addrHttpsServer.listen(bindConfig.ports.https, bindConfig.address, () => {
                            console.log(`🔒 HTTPS Server (additional IPv4) running on ${bindConfig.address}:${bindConfig.ports.https}`);
                        });

                        addrHttpsServer.on('error', (error) => {
                            console.error(`Additional HTTPS Server error on ${bindConfig.address}:${bindConfig.ports.https}:`, error.message);
                        });

                        additionalHttpsServers.push(addrHttpsServer);
                    }
                });
            }

            startCertificateWatchers();
        } else {
            console.error(`❌ No default SSL certificate found for ${serverConfig.ssl.defaultDomain}`);
            console.error('HTTPS server not started');
            startCertificateWatchers();
        }
    }
}

// Note: server is started after DB initialization above; do not call app.listen twice.
// Replace the previous app.listen call with startServers()

// Graceful shutdown
process.on('SIGINT', () => {
    if (reloadTimer) clearInterval(reloadTimer);
    certificateWatchers.forEach(watcher => {
        try {
            watcher.close();
        } catch (_) {
            /* ignore */
        }
    });
    console.log('Shutting down gracefully.');
    process.exit(0);
});