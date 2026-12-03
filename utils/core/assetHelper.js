const path = require('path');
const fs = require('fs');
const { MediaGalleryBuilder, MediaGalleryItemBuilder } = require('discord.js');
const configProvider = require('../../systems/core/configProvider');

const ASSETS_DIR = path.resolve(__dirname, '..', '..', 'assets');
const SUPPORTED_EXTENSIONS = ['.gif', '.png', '.jpg', '.jpeg', '.webp'];

const ASSET_DEFINITIONS = {
  'welcome': {
    title: 'بانر الترحيب والسيرفر',
    subtitle: 'Welcome / Server Banner',
    description: 'البانر الرئيسي للسيرفر والترحيب الظاهر في رسائل الترحيب أو الإعلانات.',
    descriptionEn: 'Main server and welcome banner displayed in welcome messages or announcements.',
    panels: ['Welcome System'],
    badge: 'ترحيب',
    badgeEn: 'Welcome',
    color: '#e63946',
    defaultExt: '.jpg',
  },
  'support': {
    title: 'بانر التذاكر والدعم الفني',
    subtitle: 'Ticket Support Panel',
    description: 'البانر الرئيسي الظاهر أعلى لوحة التذاكر الرئيسية في الديسكورد.',
    descriptionEn: 'Main banner displayed at the top of the primary Discord ticket panel.',
    panels: ['Ticket Panel'],
    badge: 'تذاكر',
    badgeEn: 'Tickets',
    color: '#6366f1',
    defaultExt: '.png',
  },
  'adara': {
    title: 'بانل تقديم الإدارة',
    subtitle: 'Administration Apply Panel',
    description: 'البانر الظاهر في لوحة تقديم الإدارة العامة للمستخدمين.',
    descriptionEn: 'Banner displayed in the general staff application panel for users.',
    panels: ['Admin Apply Panel'],
    badge: 'تقديم',
    badgeEn: 'Apply',
    color: '#3b82f6',
    defaultExt: '.png',
  },
  'adara-g': {
    title: 'بانل توثيق البنات',
    subtitle: 'Girls Verification Apply Panel',
    description: 'البانر الظاهر في لوحة تقديم وتوثيق البنات بالروم المخصص.',
    descriptionEn: 'Banner displayed in the dedicated girls verification and application panel.',
    panels: ['Girls Apply Panel'],
    badge: 'توثيق بنات',
    badgeEn: 'Girls Verify',
    color: '#ec4899',
    defaultExt: '.png',
  },
  'a3lan': {
    title: 'بانل الإعلانات',
    subtitle: 'Advertisements Panel',
    description: 'البانر الظاهر في لوحة طلب وشراء الإعلانات وحزم الدعاية.',
    descriptionEn: 'Banner displayed in the ads and sponsorship packages request panel.',
    panels: ['Ads Panel'],
    badge: 'إعلانات',
    badgeEn: 'Ads',
    color: '#f59e0b',
    defaultExt: '.png',
  },
  'staff': {
    title: 'بانل طاقم الإدارة',
    subtitle: 'Staff Team Panel',
    description: 'البانر الظاهر في لوحة التقديم لطاقم العمل والإدارة.',
    descriptionEn: 'Banner displayed in the staff team support and application panel.',
    panels: ['Staff Panel'],
    badge: 'إدارة',
    badgeEn: 'Staff',
    color: '#10b981',
    defaultExt: '.png',
  },
  'Responsibilities': {
    title: 'بانل المهام والمسؤوليات',
    subtitle: 'Staff Responsibilities Panel',
    description: 'البانر الخاص بلوحة المهام والمسؤوليات الإدارية.',
    descriptionEn: 'Banner for the staff tasks and responsibilities application panel.',
    panels: ['Responsibilities Panel'],
    badge: 'مسؤوليات',
    badgeEn: 'Responsibilities',
    color: '#8b5cf6',
    defaultExt: '.jpeg',
  },
  'line': {
    title: 'الخط الفاصل (Divider)',
    subtitle: 'Global Aesthetic Divider',
    description: 'الخط الفاصل الديكوري المستخدم في جميع التذاكر، البانلات والرسائل التلقائية.',
    descriptionEn: 'Decorative divider line used across all tickets, panels, and automated messages.',
    panels: ['جميع البانلات والرسائل'],
    panelsEn: ['All Panels & Messages'],
    badge: 'ديكور شامل',
    badgeEn: 'Global Divider',
    color: '#14b8a6',
    defaultExt: '.png',
  }
};

function normalizeAssetKey(nameOrKey) {
  if (!nameOrKey) return '';
  if (ASSET_DEFINITIONS[nameOrKey]) return nameOrKey;

  const ext = path.extname(nameOrKey);
  const base = ext ? path.basename(nameOrKey, ext) : nameOrKey;
  if (ASSET_DEFINITIONS[base]) return base;

  const lowerBase = base.toLowerCase();
  for (const key of Object.keys(ASSET_DEFINITIONS)) {
    if (key.toLowerCase() === lowerBase) return key;
  }
  return base;
}

function getAsset(nameOrKey) {
  const key = normalizeAssetKey(nameOrKey);
  const meta = ASSET_DEFINITIONS[key] || {
    title: key,
    defaultExt: '.png',
    badge: 'بانل',
    color: '#6366f1'
  };

  const assetUrls = configProvider.get('ASSET_URLS') || {};
  if (assetUrls[key] && typeof assetUrls[key] === 'string' && assetUrls[key].startsWith('http')) {
    const ext = path.extname(assetUrls[key].split('?')[0]).toLowerCase() || meta.defaultExt || '.png';
    return {
      key,
      exists: true,
      isExternal: true,
      url: assetUrls[key],
      filename: `${key}${ext}`,
      filepath: '',
      ext,
      isGif: ext === '.gif',
      attachmentUrl: assetUrls[key],
      attachment: null,
      meta,
    };
  }

  let foundFile = null;
  let foundExt = '';

  if (fs.existsSync(ASSETS_DIR)) {
    const files = fs.readdirSync(ASSETS_DIR);
    
    const priorityExts = ['.gif', '.png', '.jpg', '.jpeg', '.webp'];
    
    for (const ext of priorityExts) {
      const candidate = `${key}${ext}`;
      const match = files.find(f => f.toLowerCase() === candidate.toLowerCase());
      if (match) {
        foundFile = match;
        foundExt = path.extname(match).toLowerCase();
        break;
      }
    }

    if (!foundFile) {
      const match = files.find(f => {
        const fileExt = path.extname(f);
        const fileBase = path.basename(f, fileExt);
        return fileBase.toLowerCase() === key.toLowerCase() && SUPPORTED_EXTENSIONS.includes(fileExt.toLowerCase());
      });
      if (match) {
        foundFile = match;
        foundExt = path.extname(match).toLowerCase();
      }
    }
  }

  const exists = Boolean(foundFile);
  const filename = foundFile || `${key}${meta.defaultExt || '.png'}`;
  const filepath = path.join(ASSETS_DIR, filename);
  const isGif = foundExt === '.gif' || filename.toLowerCase().endsWith('.gif');
  const attachmentUrl = `attachment://${filename}`;

  return {
    key,
    exists,
    filename,
    filepath,
    ext: foundExt || path.extname(filename).toLowerCase(),
    isGif,
    attachmentUrl,
    attachment: exists ? { attachment: filepath, name: filename } : null,
    meta
  };
}

function createMediaGalleryForAsset(nameOrKey, description = "") {
  const asset = getAsset(nameOrKey);
  if (!asset.exists) return null;
  const mediaItem = new MediaGalleryItemBuilder()
    .setURL(asset.attachmentUrl)
    .setDescription(description || asset.meta.title || asset.key);
  return new MediaGalleryBuilder().addItems(mediaItem);
}

function saveAsset(nameOrKey, tempFilePath, originalFilename) {
  const key = normalizeAssetKey(nameOrKey);
  let ext = (path.extname(originalFilename) || '.png').toLowerCase();
  if (!SUPPORTED_EXTENSIONS.includes(ext)) {
    ext = '.png';
  }

  const newFilename = `${key}${ext}`;
  const newFilePath = path.join(ASSETS_DIR, newFilename);

  if (fs.existsSync(ASSETS_DIR)) {
    const files = fs.readdirSync(ASSETS_DIR);
    for (const f of files) {
      const fExt = path.extname(f);
      const fBase = path.basename(f, fExt);
      if (fBase.toLowerCase() === key.toLowerCase() && SUPPORTED_EXTENSIONS.includes(fExt.toLowerCase())) {
        const oldPath = path.join(ASSETS_DIR, f);
        try {
          fs.unlinkSync(oldPath);
        } catch (e) {
          console.error(`[ASSET_HELPER] Error deleting old asset version ${oldPath}:`, e);
        }
      }
    }
  }

  fs.copyFileSync(tempFilePath, newFilePath);

  return getAsset(key);
}

module.exports = {
  ASSETS_DIR,
  SUPPORTED_EXTENSIONS,
  ASSET_DEFINITIONS,
  normalizeAssetKey,
  getAsset,
  createMediaGalleryForAsset,
  saveAsset
};
