const express = require('express');
const multer = require('multer');
const { imageFileFilter, createMulterLimits } = require('../middleware/security');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const configProvider = require('../../core/configProvider');
const { getCommonData } = require('../middlewares');
const { t } = require('../../../utils/core/i18n');

const { initializeTicketPanel } = require('../../../utils/panels/ticketPanelManager');
const { initializeApplyPanel } = require('../../../utils/panels/applyPanelManager');
const { initializeAdsPanel } = require('../../../utils/panels/adsPanelManager');
const { initializeStaffPanel } = require('../../../utils/panels/staffPanelManager');
const { initializeResponsibilitiesPanel } = require('../../../utils/panels/responsibilitiesPanelManager');
const { initializeGirlApplyPanel } = require('../../../utils/panels/girlApplyPanelManager');

const {
    getAsset,
    saveAsset,
    normalizeAssetKey,
    ASSET_DEFINITIONS,
    SUPPORTED_EXTENSIONS
} = require('../../../utils/core/assetHelper');

const ASSET_PANEL_MAP = {
    'support':          [initializeTicketPanel],
    'adara':            [initializeApplyPanel],
    'adara-g':          [initializeGirlApplyPanel],
    'a3lan':            [initializeAdsPanel],
    'staff':            [initializeStaffPanel],
    'Responsibilities': [initializeResponsibilitiesPanel],
    'line':             [
        initializeTicketPanel,
        initializeApplyPanel,
        initializeGirlApplyPanel,
        initializeAdsPanel,
        initializeStaffPanel,
        initializeResponsibilitiesPanel,
    ],
};

function formatBytes(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const tmpDir = path.join(__dirname, '..', '..', '..', 'assets', '_tmp');
        if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
        cb(null, tmpDir);
    },
    filename: (req, file, cb) => {
        cb(null, `upload_${Date.now()}${path.extname(file.originalname)}`);
    },
});

const upload = multer({
    storage,
    limits: createMulterLimits({ maxFileSizeMB: 10, maxFiles: 1, maxFields: 20 }),
    fileFilter: imageFileFilter,
});

const uploadBatch = multer({
    storage,
    limits: createMulterLimits({ maxFileSizeMB: 10, maxFiles: 20, maxFields: 40 }),
    fileFilter: imageFileFilter,
});

async function saveUploadedAsset(normKey, filePath, originalName) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (cloudName && apiKey && apiSecret) {
        const timestamp = Math.floor(Date.now() / 1000);
        const folder = 'blood_system';
        const sigStr = `folder=${folder}&overwrite=true&public_id=${normKey}&timestamp=${timestamp}${apiSecret}`;
        const signature = crypto.createHash('sha1').update(sigStr).digest('hex');

        const buf = fs.readFileSync(filePath);
        const form = new FormData();
        form.append('file', new Blob([buf]));
        form.append('api_key', apiKey);
        form.append('timestamp', String(timestamp));
        form.append('folder', folder);
        form.append('public_id', normKey);
        form.append('overwrite', 'true');
        form.append('signature', signature);

        const cloudRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
            method: 'POST',
            body: form,
        });
        const cloudData = await cloudRes.json();
        if (!cloudRes.ok || !cloudData.secure_url) {
            throw new Error(cloudData?.error?.message || 'Cloudinary upload failed');
        }

        const currentUrls = configProvider.get('ASSET_URLS') || {};
        await configProvider.set('ASSET_URLS', { ...currentUrls, [normKey]: cloudData.secure_url });
        return getAsset(normKey);
    }

    return saveAsset(normKey, filePath, originalName);
}

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    router.get('/dashboard/assets', checkAdminMiddleware, async (req, res) => {
        const commonData = await getCommonData(client);

        const lang = res.locals.lang || 'ar';
        const assetList = Object.keys(ASSET_DEFINITIONS).map(key => {
            const asset = getAsset(key);
            let size = null;
            let formattedSize = t('dash_routes.assets_unavailable', lang);
            let mtime = null;

            if (asset.isExternal) {
                formattedSize = t('dash_routes.assets_cloudinary', lang);
            } else if (asset.exists && asset.filepath) {
                try {
                    const stat = fs.statSync(asset.filepath);
                    size = stat.size;
                    formattedSize = formatBytes(stat.size);
                    mtime = stat.mtime;
                } catch (e) {}
            }

            const meta = asset.meta || {};
            const timestamp = mtime ? new Date(mtime).getTime() : Date.now();
            return {
                key: asset.key,
                filename: asset.filename,
                exists: asset.exists,
                isExternal: Boolean(asset.isExternal),
                url: asset.isExternal ? asset.url : `/assets/${asset.filename}?t=${timestamp}`,
                size,
                formattedSize,
                mtime,
                timestamp,
                isGif: asset.isGif,
                ext: asset.ext,
                ...meta,
                title: (lang === 'en' && meta.subtitle) ? meta.subtitle : meta.title,
                description: (lang === 'en' && meta.descriptionEn) ? meta.descriptionEn : meta.description,
                badgeDisplay: (lang === 'en' && meta.badgeEn) ? meta.badgeEn : meta.badge,
                panels: (lang === 'en' && meta.panelsEn) ? meta.panelsEn : meta.panels
            };
        });

        res.render('assets', {
            user: req.user,
            assetList,
            active: 'assets',
            success: req.query.success,
            error: req.query.error,
            ...commonData,
        });
    });

    router.post('/dashboard/assets/upload', checkAdminMiddleware, upload.single('image'), async (req, res) => {
        const rawName = req.body.assetKey || req.body.assetName;
        const normKey = normalizeAssetKey(rawName);

        const cleanupTmp = () => {
            if (req.file && fs.existsSync(req.file.path)) {
                try { fs.unlinkSync(req.file.path); } catch (e) {}
            }
        };

        const lang = res.locals.lang || 'ar';
        if (!normKey || !ASSET_DEFINITIONS[normKey]) {
            cleanupTmp();
            return res.redirect('/dashboard/assets?error=' + encodeURIComponent(t('dash_routes.assets_invalid_name', lang)));
        }

        if (!req.file) {
            return res.redirect('/dashboard/assets?error=' + encodeURIComponent(t('dash_routes.assets_no_file', lang)));
        }

        try {
            const updatedAsset = await saveUploadedAsset(normKey, req.file.path, req.file.originalname);
            cleanupTmp();

            const panels = ASSET_PANEL_MAP[normKey] || [];
            for (const initFn of panels) {
                initFn(client).catch(err =>
                    console.error(`[ASSETS] Error updating panel after uploading ${normKey}:`, err)
                );
            }

            const nameLabel = updatedAsset.meta ? updatedAsset.meta.title : normKey;
            const formatMsg = updatedAsset.isGif ? t('dash_routes.assets_gif_tag', lang) : '';
            return res.redirect('/dashboard/assets?success=' + encodeURIComponent(t('dash_routes.assets_updated', lang, { name: nameLabel, gif: formatMsg })));
        } catch (err) {
            cleanupTmp();
            console.error('[ASSETS UPLOAD ERROR]', err);
            return res.redirect('/dashboard/assets?error=' + encodeURIComponent(t('dash_routes.assets_save_error', lang, { err: err.message })));
        }
    });

    router.post('/dashboard/assets/upload-batch', checkAdminMiddleware, uploadBatch.any(), async (req, res) => {
        const lang = res.locals.lang || 'ar';
        const files = req.files || [];
        const cleanupAll = () => {
            for (const f of files) {
                if (f && f.path && fs.existsSync(f.path)) {
                    try { fs.unlinkSync(f.path); } catch (e) {}
                }
            }
        };

        if (!files.length) {
            return res.status(400).json({ success: false, error: t('dash_routes.assets_no_file', lang) });
        }

        try {
            const panelFns = new Set();
            let uploadedCount = 0;

            for (const file of files) {
                const rawKey = (file.fieldname || '').replace(/^image_/, '');
                const normKey = normalizeAssetKey(rawKey);
                if (!normKey || !ASSET_DEFINITIONS[normKey]) continue;

                await saveUploadedAsset(normKey, file.path, file.originalname);
                uploadedCount++;

                const panels = ASSET_PANEL_MAP[normKey] || [];
                for (const fn of panels) panelFns.add(fn);
            }

            cleanupAll();

            for (const initFn of panelFns) {
                initFn(client).catch(err =>
                    console.error('[ASSETS BATCH] Error updating panel:', err)
                );
            }

            const msg = lang === 'en'
                ? `Saved and uploaded ${uploadedCount} image(s) successfully.`
                : `تم حفظ ورفع ${uploadedCount} صور بنجاح وتحديث البانلات.`;
            return res.json({ success: true, count: uploadedCount, message: msg });
        } catch (err) {
            cleanupAll();
            console.error('[ASSETS BATCH UPLOAD ERROR]', err);
            return res.status(500).json({ success: false, error: t('dash_routes.assets_save_error', lang, { err: err.message }) });
        }
    });

    router.post('/dashboard/assets/resync', checkAdminMiddleware, async (req, res) => {
        const lang = res.locals.lang || 'ar';
        const rawName = req.body.assetKey || req.body.assetName;
        try {
            if (rawName === 'all') {
                const uniqueFns = [
                    initializeTicketPanel,
                    initializeApplyPanel,
                    initializeGirlApplyPanel,
                    initializeAdsPanel,
                    initializeStaffPanel,
                    initializeResponsibilitiesPanel
                ];
                for (const initFn of uniqueFns) {
                    await initFn(client).catch(e => console.error('[ASSETS RESYNC ERROR]', e));
                }
                return res.redirect('/dashboard/assets?success=' + encodeURIComponent(t('dash_routes.assets_resync_all', lang)));
            }

            const normKey = normalizeAssetKey(rawName);
            if (!normKey || !ASSET_DEFINITIONS[normKey]) {
                return res.redirect('/dashboard/assets?error=' + encodeURIComponent(t('dash_routes.assets_invalid_image', lang)));
            }

            const panels = ASSET_PANEL_MAP[normKey] || [];
            for (const initFn of panels) {
                await initFn(client).catch(e => console.error('[ASSETS RESYNC ERROR]', e));
            }

            const asset = getAsset(normKey);
            const nameLabel = asset.meta ? asset.meta.title : normKey;
            return res.redirect('/dashboard/assets?success=' + encodeURIComponent(t('dash_routes.assets_resync_one', lang, { name: nameLabel })));
        } catch (err) {
            console.error('[ASSETS RESYNC ERROR]', err);
            return res.redirect('/dashboard/assets?error=' + encodeURIComponent(t('dash_routes.assets_resync_error', lang, { err: err.message })));
        }
    });

    return router;
};
