const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
let checked = 0;
let errors = 0;

function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue;
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walk(fullPath);
        } else if (entry.name.endsWith('.js')) {
            checked++;
            try {
                const code = fs.readFileSync(fullPath, 'utf8');
                new vm.Script(code, { filename: fullPath });
            } catch (err) {
                errors++;
                console.error(`[SMOKE FAIL] ${path.relative(ROOT, fullPath)}: ${err.message}`);
            }
        }
    }
}

walk(ROOT);

for (const localeFile of ['locales/ar.json', 'locales/en.json']) {
    try {
        JSON.parse(fs.readFileSync(path.join(ROOT, localeFile), 'utf8'));
    } catch (err) {
        errors++;
        console.error(`[SMOKE FAIL] ${localeFile}: ${err.message}`);
    }
}

try {
    const sec = require('../systems/dashboard/middleware/security');
    if (typeof sec.isValidDiscordId !== 'function' || typeof sec.securityHeaders !== 'function') {
        throw new Error('Missing security middleware exports');
    }
} catch (err) {
    errors++;
    console.error(`[SMOKE FAIL] security middleware: ${err.message}`);
}

console.log(`[SMOKE TEST] Checked ${checked} JS files, errors: ${errors}`);
if (errors > 0) process.exit(1);

