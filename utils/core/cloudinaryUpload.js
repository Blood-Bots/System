const fs = require('fs');
const crypto = require('crypto');

async function uploadToCloudinary(filePath, folder = 'blood_system', publicId = null) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return null;

  const timestamp = Math.floor(Date.now() / 1000);
  const params = [`folder=${folder}`];
  if (publicId) {
    params.push('overwrite=true', `public_id=${publicId}`);
  }
  params.push(`timestamp=${timestamp}`);
  params.sort();

  const signature = crypto
    .createHash('sha1')
    .update(params.join('&') + apiSecret)
    .digest('hex');

  const buf = fs.readFileSync(filePath);
  const form = new FormData();
  form.append('file', new Blob([buf]));
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  if (publicId) {
    form.append('public_id', publicId);
    form.append('overwrite', 'true');
  }
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const data = await res.json();
  if (!res.ok || !data.secure_url) {
    throw new Error(data?.error?.message || 'Cloudinary upload failed');
  }

  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (_) {}

  return data.secure_url;
}

module.exports = { uploadToCloudinary };

