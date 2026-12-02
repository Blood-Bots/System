<div align="center" dir="rtl">

# Advanced System Bot

**نظام متكامل لإدارة سيرفرات ديسكورد، الإشراف، التذاكر، التحليلات، ولوحة تحكم ويب احترافية.**

**مشروع مفتوح المصدر رسمي تابع لـ [Medal Labs](https://medal-labs.com/)**

[![Medal Labs](https://img.shields.io/badge/Medal%20Labs-Official%20Project-ff3c41?style=for-the-badge)](https://medal-labs.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
[![English](https://img.shields.io/badge/Language-English-blue?style=for-the-badge)](README.md)
[![العربية](https://img.shields.io/badge/Language-%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9-green?style=for-the-badge)](README.ar.md)

<br/>

![معاينة الداشبورد](https://res.cloudinary.com/shtcjyy6/image/upload/v1796194870/blood_system/docs/dashboard_preview.png)

</div>

---

<div dir="rtl">

## المميزات الرئيسية

- **دعم كامل للغتين (العربية والإنجليزية):** تعريب وترجمة شاملة لأوامر البوت، الإيمبدات، التذاكر، ولوحة التحكم (`BOT_LANG` و `DASHBOARD_LANG`، مع أمر `$lang` / `/lang` وزر التبديل الفوري).
- **الإشراف وترتيب الرتب:** أوامر `ban`، `unban`، `kick`، `timeout`، `mute`، `mutevoice`، `prison`، `warn`، `clear`، `lock`/`unlock`، `role`، `rolemultiple`، مع نظام صلاحيات أوامر مخصص وتجاهل رتبة الأعضاء العامة (`GLOBAL_BYPASS_ROLE_IDS`) في مقارنة الترتيب.
- **الحماية وجدار الحماية (Firewall):** حماية ضد التخريب (Anti-Nuke)، مكافحة الغزو (Anti-Raid)، مراقبة الرومات والرتب والباند، وقائمة بيضاء (Whitelist).
- **نظام التذاكر:** لوحات متعددة (الدعم الفني، التقديم، توثيق البنات، الإعلانات، المسؤوليات) مع الاستلام، سجل المحادثات HTML Transcripts، فحص الخمول، وتقييمات الإدارة.
- **نظام الليفلات والمكافآت:** حساب XP للشات والفويس مع توزيع رتب تلقائي ورسائل تهنئة قابلة للتخصيص.
- **الإحصائيات والمتصدرين:** تتبع الرسائل والفويس يومياً وأسبوعياً وشهرياً، رسوم بيانية بالـ Canvas، كروت البوست والنيترو، وتتبع الدعوات.
- **الأتمتة:** الردود الذكية، التفاعل التلقائي، الرومات الصوتية المؤقتة، الأذكار ومواقيت الصلاة، ومحرر بانر الترحيب البصري.
- **لوحة التحكم (Dashboard):** تسجيل دخول بـ Discord OAuth2، إدارة الرتب والصلاحيات، تفعيل/تعطيل الأوامر، أكثر من 130 سجل تدقيق، ومعرض صور مربوط بـ Cloudinary.

---

## خطوات التشغيل السريع

1. **استنساخ المشروع:**
   ```bash
   git clone https://github.com/Blood-Bots/System.git
   cd System
   ```

2. **تثبيت المكتبات:**
   ```bash
   npm install
   ```

3. **إنشاء ملف `.env` من `.env.example`:**
   ```bash
   cp .env.example .env
   ```

4. **تعبئة البيانات في `.env`** (راجع الدليل التفصيلي بالأسفل)، ثم تشغيل البوت والداشبورد:
   ```bash
   npm start
   ```

---

## الدليل التفصيلي: كيف تحصل على كل متغير؟

### 1. بوت الديسكورد والتوكن و OAuth2 (لتسجيل الدخول في الداشبورد)
1. ادخل إلى [Discord Developer Portal](https://discord.com/developers/applications) واضغط **New Application**.
2. **توكن البوت (`DISCORD_TOKEN`):**
   - من القائمة الجانبية افتح **Bot** ← اضغط **Reset Token** ← انسخ التوكن.
   - انزل إلى **Privileged Gateway Intents** وفعّل الثلاث خيارات:
     - `Presence Intent`
     - `Server Members Intent`
     - `Message Content Intent`
3. **إعدادات OAuth2 (`DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, رابط العودة):**
   - افتح **OAuth2** ← انسخ **Client ID** و **Client Secret** (اضغط **Reset Secret** إذا لزم الأمر).
   - من قسم **Redirects** اضغط **Add Redirect** وأضف الرابط التالي:
     `http://localhost:3000/auth/discord/callback` (استبدل `http://localhost:3000` برابط موقعك `BASE_URL` عند الرفع على استضافة).
4. **دعوة البوت إلى السيرفر:**
   - افتح **OAuth2 ← URL Generator** ← اختر `bot` و `applications.commands`.
   - من **Bot Permissions** اختر **Administrator** ← افتح الرابط الناتج وأضف البوت لسيرفرك.

### 2. قاعدة بيانات MongoDB (`MONGODB_URI`)
1. أنشئ حساباً مجانياً في [MongoDB Atlas](https://www.mongodb.com/atlas) وأنشئ Cluster جديد.
2. من **Database Access** أنشئ مستخدماً (Username & Password).
3. من **Network Access** اضغط **Add IP Address** واسمح لـ IP السيرفر (أو `0.0.0.0/0` للسماح من أي مكان).
4. من **Database** اضغط **Connect** ← **Drivers** ← انسخ رابط الاتصال واستبدل `<password>` بكلمة مرور المستخدم.

### 3. استضافة الصور Cloudinary (`CLOUDINARY_*`)
1. أنشئ حساباً مجانياً في [Cloudinary](https://cloudinary.com).
2. من لوحة التحكم الرئيسية انسخ:
   - **Cloud Name** ← `CLOUDINARY_CLOUD_NAME`
   - **API Key** ← `CLOUDINARY_API_KEY`
   - **API Secret** ← `CLOUDINARY_API_SECRET`

### 4. الـ IDs و Webhook الأخطاء
1. فعّل **Developer Mode** في ديسكورد: **إعدادات المستخدم ← متقدم (Advanced) ← وضع المطور (Developer Mode)**.
2. **`GUILD_ID`:** كليك يمين على أيقونة السيرفر ← **Copy Server ID**.
3. **`OWNER_ID`:** كليك يمين على حسابك ← **Copy User ID** (يمكنك كتابة أكثر من ID مفصولين بفاصلة).
4. **`ERROR_WEBHOOK_URL`:** من روم الأخطاء الخاص ← **تعديل القناة ← التكاملات (Integrations) ← Webhooks ← New Webhook ← Copy Webhook URL**.

### 5. اللغة (اختياري)
- **لغة البوت والداشبورد:** اضبط `BOT_LANG` و `DASHBOARD_LANG` (`ar` أو `en`) في `.env`، أو غيّرها في أي وقت بأمر `$lang ar|en` أو `/lang` أو من **الداشبورد ← إعدادات المنظومة ← إعدادات اللغة**.

---

## مرجع متغيرات ملف `.env`

| المتغير | الوصف | مثال / القيمة الافتراضية |
| :--- | :--- | :--- |
| `SERVER_NAME_AR` | اسم السيرفر بالعربي | `بلود` |
| `SERVER_NAME_EN` | اسم السيرفر بالإنجليزي | `Blood` |
| `DISCORD_TOKEN` | توكن البوت | `MTIz...` |
| `DISCORD_CLIENT_ID` | معرف التطبيق (Client ID) | `123456789012345678` |
| `DISCORD_CLIENT_SECRET` | المفتاح السري للتطبيق | `abc...` |
| `SELFBOT_TOKEN` | توكن إضافي (اختياري) | *(اختياري)* |
| `MONGODB_URI` | رابط قاعدة بيانات MongoDB | `mongodb+srv://...` |
| `BASE_URL` | رابط الداشبورد العام | `http://localhost:3000` |
| `PORT` | بورت خادم الويب | `3000` |
| `PREFIX` | بادئة أوامر البريفكس | `$` |
| `BOT_LANG` | لغة البوت في السيرفر (`ar` / `en`) | `ar` |
| `DASHBOARD_LANG` | لغة الداشبورد الافتراضية (`ar` / `en`) | `ar` |
| `GUILD_ID` | ID السيرفر المستهدف | `123456789012345678` |
| `OWNER_ID` | ID مالك البوت | `123456789012345678` |
| `ERROR_WEBHOOK_URL` | رابط Webhook لتسجيل الأخطاء | `https://discord.com/api/webhooks/...` |
| `CLOUDINARY_CLOUD_NAME` | اسم حساب Cloudinary | `your_cloud` |
| `CLOUDINARY_API_KEY` | مفتاح API لـ Cloudinary | `123456789` |
| `CLOUDINARY_API_SECRET` | المفتاح السري لـ Cloudinary | `xyz...` |

---

## الترخيص والحقوق والقوانين

هذا المشروع هو إصدار رسمي مفتوح المصدر تابع لـ **[Medal Labs](https://medal-labs.com/)** ومُرخّص بموجب **[رخصة MIT](LICENSE)**.

- **الترخيص والحقوق:** [LICENSE](LICENSE) — جميع الحقوق محفوظة © 2026 **Medal Labs** ([medal-labs.com](https://medal-labs.com/)). يمكنك استخدام المشروع وتعديله واستضافته بحرية وفق شروط رخصة MIT مع الإبقاء على إشعار الحقوق والترخيص الأصلي.
- **دليل المساهمة:** [CONTRIBUTING.md](CONTRIBUTING.md)
- **سياسة الأمان:** [SECURITY.md](SECURITY.md)
- **قواعد السلوك:** [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

<div align="center">

تم التطوير بواسطة **[Medal Labs](https://medal-labs.com/)** ❤️

</div>

</div>
