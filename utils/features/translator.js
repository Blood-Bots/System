const translationCache = new Map();
const MAX_CACHE_SIZE = 1000;

function getCachedTranslation(text, targetLang) {
  const key = `${targetLang}:${text.trim().toLowerCase()}`;
  return translationCache.get(key);
}

function setCachedTranslation(text, targetLang, result) {
  if (!result || !result.translated) return;
  const key = `${targetLang}:${text.trim().toLowerCase()}`;
  if (translationCache.size > MAX_CACHE_SIZE) {
    const oldest = translationCache.keys().next().value;
    translationCache.delete(oldest);
  }
  translationCache.set(key, result);
}

async function translateText(text, targetLang = "en") {
  if (!text || !text.trim()) return null;
  
  const cached = getCachedTranslation(text, targetLang);
  if (cached) return cached;

  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9,ar;q=0.8"
  };

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const data = await res.json();
      if (data && data[0]) {
        const translated = data[0].map((item) => item[0]).join("");
        const detectedLang = data[2] || "auto";
        const result = { translated, detectedLang };
        setCachedTranslation(text, targetLang, result);
        return result;
      }
    }
  } catch (err) {}

  try {
    const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=${encodeURIComponent(targetLang)}&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const data = await res.json();
      if (data) {
        let translated = "";
        if (Array.isArray(data[0])) {
          translated = data[0].join("");
        } else if (typeof data[0] === 'string') {
          translated = data[0];
        } else if (typeof data === 'string') {
          translated = data;
        }
        if (translated) {
          const result = { translated, detectedLang: "auto" };
          setCachedTranslation(text, targetLang, result);
          return result;
        }
      }
    }
  } catch (err) {}

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=autodetect|${encodeURIComponent(targetLang)}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const data = await res.json();
      if (data && data.responseData && data.responseData.translatedText) {
        const result = { translated: data.responseData.translatedText, detectedLang: "auto" };
        setCachedTranslation(text, targetLang, result);
        return result;
      }
    }
  } catch (err) {}

  return null;
}

module.exports = { translateText };
