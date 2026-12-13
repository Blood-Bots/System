const path = require('path');

const DISCORD_ID_REGEX = /^\d{17,20}$/;
const ALLOWED_IMAGE_MIMES = new Set([
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/gif',
    'image/webp',
]);
const ALLOWED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp']);

function isValidDiscordId(id) {
    return typeof id === 'string' && DISCORD_ID_REGEX.test(id.trim());
}

function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-XSS-Protection', '0');
    next();
}

function createRateLimiter({ windowMs = 60000, max = 120, message = 'Too many requests, please try again later.' } = {}) {
    const hits = new Map();
    const timer = setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits.entries()) {
            if (now >= entry.resetAt) hits.delete(key);
        }
    }, Math.max(windowMs, 30000));
    if (timer.unref) timer.unref();

    return (req, res, next) => {
        const ip = req.ip || req.socket?.remoteAddress || 'unknown';
        const now = Date.now();
        let entry = hits.get(ip);
        if (!entry || now >= entry.resetAt) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(ip, entry);
        }
        entry.count += 1;

        if (entry.count > max) {
            const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
            res.setHeader('Retry-After', String(retryAfterSec));
            if (req.path.startsWith('/api/')) {
                return res.status(429).json({ ok: false, error: message, retryAfter: retryAfterSec });
            }
            return res.status(429).send(message);
        }
        next();
    };
}

function sameOriginCsrf(baseUrl) {
    let expectedOrigin = null;
    try {
        if (baseUrl) expectedOrigin = new URL(baseUrl).origin;
    } catch (_) {}

    return (req, res, next) => {
        const method = req.method.toUpperCase();
        if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next();
        if (req.path.startsWith('/api/external') || req.path.startsWith('/api/bridge')) return next();

        const origin = req.get('origin');
        const referer = req.get('referer');
        const host = req.get('host');

        const isAllowed = (urlStr) => {
            if (!urlStr) return false;
            try {
                const parsed = new URL(urlStr);
                if (expectedOrigin && parsed.origin === expectedOrigin) return true;
                if (host && parsed.host === host) return true;
            } catch (_) {}
            return false;
        };

        if (origin) {
            if (!isAllowed(origin)) {
                return res.status(403).send('Forbidden: Cross-origin request blocked.');
            }
            return next();
        }

        if (referer && !isAllowed(referer)) {
            return res.status(403).send('Forbidden: Cross-origin referer blocked.');
        }

        next();
    };
}

function imageFileFilter(req, file, cb) {
    const mime = String(file.mimetype || '').toLowerCase();
    const ext = path.extname(String(file.originalname || '')).toLowerCase();
    if (ALLOWED_IMAGE_MIMES.has(mime) && ALLOWED_IMAGE_EXTS.has(ext)) {
        return cb(null, true);
    }
    cb(new Error('Invalid file type. Only PNG, JPG, GIF, and WEBP images are allowed.'));
}

function createMulterLimits({ maxFileSizeMB = 8, maxFiles = 1, maxFields = 30 } = {}) {
    return {
        fileSize: maxFileSizeMB * 1024 * 1024,
        files: maxFiles,
        fields: maxFields,
    };
}

module.exports = {
    isValidDiscordId,
    securityHeaders,
    createRateLimiter,
    sameOriginCsrf,
    imageFileFilter,
    createMulterLimits,
};

