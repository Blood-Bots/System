const fs = require('fs');
const path = require('path');

const LOCALES_DIR = path.join(__dirname, '../../locales');
const SUPPORTED_LANGS = ['ar', 'en'];
const DEFAULT_LANG = 'ar';

const cache = {};

function loadLocale(lang) {
    const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG;
    if (cache[safeLang]) return cache[safeLang];

    try {
        const filePath = path.join(LOCALES_DIR, `${safeLang}.json`);
        const raw = fs.readFileSync(filePath, 'utf8');
        cache[safeLang] = JSON.parse(raw);
    } catch {
        cache[safeLang] = {};
    }
    return cache[safeLang];
}

function getNested(obj, key) {
    if (!obj || typeof key !== 'string') return undefined;
    return key.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function t(key, lang = DEFAULT_LANG, vars = {}) {
    const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG;
    let text = getNested(loadLocale(safeLang), key);

    if (text === undefined && safeLang !== DEFAULT_LANG) {
        text = getNested(loadLocale(DEFAULT_LANG), key);
    }
    if (text === undefined) return key;

    if (vars && typeof vars === 'object') {
        for (const [k, v] of Object.entries(vars)) {
            text = String(text).replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
    }
    return text;
}

function getBotLang(configProvider) {
    const raw = (configProvider && configProvider.get('BOT_LANG')) || process.env.BOT_LANG || DEFAULT_LANG;
    const normalized = String(raw).toLowerCase().trim();
    return SUPPORTED_LANGS.includes(normalized) ? normalized : DEFAULT_LANG;
}

function getDashboardLang(req, configProvider = null) {
    const sessionLang = req && req.session && req.session.lang;
    const configLang = configProvider && typeof configProvider.get === 'function' ? configProvider.get('DASHBOARD_LANG') : null;
    const envLang = process.env.DASHBOARD_LANG || DEFAULT_LANG;
    const raw = String(sessionLang || configLang || envLang).toLowerCase().trim();
    return SUPPORTED_LANGS.includes(raw) ? raw : DEFAULT_LANG;
}

module.exports = {
    SUPPORTED_LANGS,
    DEFAULT_LANG,
    t,
    getBotLang,
    getDashboardLang
};

