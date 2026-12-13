const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SECRETS_PATH = path.resolve(__dirname, '..', '..', 'data', '.secrets.json');

function loadSecrets() {
  try {
    if (!fs.existsSync(SECRETS_PATH)) return {};
    return JSON.parse(fs.readFileSync(SECRETS_PATH, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveSecrets(secrets) {
  const dir = path.dirname(SECRETS_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(SECRETS_PATH, JSON.stringify(secrets, null, 2), { mode: 0o600 });
}

function getOrCreateSecret(key, bytes = 32) {
  const envVal = process.env[key];
  if (envVal && String(envVal).trim()) return String(envVal).trim();

  const secrets = loadSecrets();
  if (secrets[key] && String(secrets[key]).trim()) {
    return String(secrets[key]).trim();
  }

  const generated = crypto.randomBytes(bytes).toString('hex');
  secrets[key] = generated;
  saveSecrets(secrets);
  return generated;
}

module.exports = { getOrCreateSecret };

