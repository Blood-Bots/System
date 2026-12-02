const axios = require('axios');
const logger = require('../core/logger');

class AzkarApiService {
  constructor() {
    this.onlineAzkarCache = null;
    this.onlineBukhariCache = null;
    this.onlineMuslimCache = null;
  }

  async getRandomAzkar() {
    try {
      if (!this.onlineAzkarCache) {
        const response = await axios.get("https://raw.githubusercontent.com/rn0x/Adhkar-json/main/adhkar.json", { timeout: 8000 });
        if (Array.isArray(response.data) && response.data.length > 0) {
          this.onlineAzkarCache = response.data;
        }
      }

      if (this.onlineAzkarCache && this.onlineAzkarCache.length > 0) {
        const randomCat = this.onlineAzkarCache[Math.floor(Math.random() * this.onlineAzkarCache.length)];
        if (randomCat && Array.isArray(randomCat.array) && randomCat.array.length > 0) {
          const item = randomCat.array[Math.floor(Math.random() * randomCat.array.length)];
          return {
            text: item.text,
            count: item.count || 1,
            category: randomCat.category || "حصن المسلم",
            reward: "من أذكار حصن المسلم المأثورة الموثقة"
          };
        }
      }
    } catch (err) {
      logger.error("AZKAR_API", "Error fetching live Azkar from Hisn Al-Muslim API", err.message);
    }
    return {
      text: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ ، سُبْحَانَ اللَّهِ الْعَظِيمِ",
      count: 100,
      category: "تسبيح",
      reward: "كَلِمَتَانِ خَفِيفَتَانِ عَلَى اللِّسَانِ ثَقِيلَتَانِ فِي الْمِيزَانِ حَبِيبَتَانِ إِلَى الرَّحْمَنِ"
    };
  }

  async getMorningOrEveningAzkar(type = "morning") {
    try {
      if (!this.onlineAzkarCache) {
        const response = await axios.get("https://raw.githubusercontent.com/rn0x/Adhkar-json/main/adhkar.json", { timeout: 8000 });
        if (Array.isArray(response.data) && response.data.length > 0) {
          this.onlineAzkarCache = response.data;
        }
      }

      if (this.onlineAzkarCache && this.onlineAzkarCache.length > 0) {
        const targetKeyword = type === "morning" ? "الصباح" : "المساء";
        const targetCat = this.onlineAzkarCache.find(c => c.category && c.category.includes(targetKeyword));
        if (targetCat && Array.isArray(targetCat.array) && targetCat.array.length > 0) {
          const item = targetCat.array[Math.floor(Math.random() * targetCat.array.length)];
          return {
            text: item.text,
            count: item.count || 1,
            category: type === "morning" ? "أذكار الصباح" : "أذكار المساء",
            reward: type === "morning" ? "من أذكار الصباح المأثورة" : "من أذكار المساء المأثورة"
          };
        }
      }
    } catch (err) {
      logger.error("AZKAR_API", `Error fetching ${type} Azkar from API`, err.message);
    }
    return await this.getRandomAzkar();
  }

  async getPrayerTimes(city = "Cairo", country = "Egypt", method = 5) {
    try {
      const url = `http://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=${method}`;
      const response = await axios.get(url, { timeout: 8000 });
      if (response.data && response.data.data && response.data.data.timings) {
        return {
          success: true,
          timings: response.data.data.timings,
          date: response.data.data.date.readable,
          hijri: response.data.data.date.hijri,
          meta: response.data.data.meta
        };
      }
    } catch (err) {
      logger.error("AZKAR_API", `Error fetching prayer times from AlAdhan API (${city}, ${country})`, err.message);
    }
    return null;
  }
  async getRandomQuranAyah() {
    try {
      const randomAyahNumber = Math.floor(Math.random() * 6236) + 1;
      const url = `https://api.alquran.cloud/v1/ayah/${randomAyahNumber}/editions/quran-uthmani,ar.muyassar`;
      const response = await axios.get(url, { timeout: 8000 });
      if (response.data && response.data.data && response.data.data.length >= 2) {
        const textAyah = response.data.data[0];
        const tafseerAyah = response.data.data[1];
        return {
          surah: textAyah.surah.name,
          surahEnglish: textAyah.surah.englishName,
          surahNumber: textAyah.surah.number,
          ayahNumber: textAyah.numberInSurah,
          text: textAyah.text,
          tafseer: tafseerAyah.text,
          audioUrl: `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${randomAyahNumber}.mp3`
        };
      }
    } catch (err) {
      logger.error("AZKAR_API", "Error fetching Ayah from Quran Cloud API", err.message);
    }
    return null;
  }
  async getRandomHadith() {
    try {
      const useBukhari = Math.random() > 0.5;

      if (useBukhari) {
        if (!this.onlineBukhariCache) {
          const res = await axios.get("https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json", { timeout: 10000 });
          if (res.data && Array.isArray(res.data.hadiths)) {
            this.onlineBukhariCache = res.data.hadiths;
          }
        }
        if (this.onlineBukhariCache && this.onlineBukhariCache.length > 0) {
          const item = this.onlineBukhariCache[Math.floor(Math.random() * this.onlineBukhariCache.length)];
          return {
            text: item.text,
            narrator: "صحيح البخاري",
            source: `رقم الحديث: ${item.hadithnumber || item.arabicnumber || ''}`
          };
        }
      } else {
        if (!this.onlineMuslimCache) {
          const res = await axios.get("https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim.json", { timeout: 10000 });
          if (res.data && Array.isArray(res.data.hadiths)) {
            this.onlineMuslimCache = res.data.hadiths;
          }
        }
        if (this.onlineMuslimCache && this.onlineMuslimCache.length > 0) {
          const item = this.onlineMuslimCache[Math.floor(Math.random() * this.onlineMuslimCache.length)];
          return {
            text: item.text,
            narrator: "صحيح مسلم",
            source: `رقم الحديث: ${item.hadithnumber || item.arabicnumber || ''}`
          };
        }
      }
    } catch (err) {
      logger.error("AZKAR_API", "Error fetching Hadith from Hadith API", err.message);
    }
    return {
      text: "إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى",
      narrator: "عمر بن الخطاب رضي الله عنه",
      source: "صحيح البخاري وصحيح مسلم"
    };
  }

  async getLiveQuranRadios() {
    try {
      const response = await axios.get("https://www.mp3quran.net/api/v3/radios?language=ar", { timeout: 8000 });
      if (response.data && Array.isArray(response.data.radios)) {
        return response.data.radios;
      }
    } catch (err) {
      logger.error("AZKAR_API", "Error fetching radios from MP3Quran API", err.message);
    }
    return [];
  }
}

module.exports = new AzkarApiService();
