<div align="center">

# Advanced System Bot

**An all-in-one Discord Server Management, Moderation, Ticketing, Analytics, and Web Dashboard system.**

**Official Open-Source Project by [Medal Labs](https://medal-labs.com/)**

[![Medal Labs](https://img.shields.io/badge/Medal%20Labs-Official%20Project-ff3c41?style=for-the-badge)](https://medal-labs.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
[![English](https://img.shields.io/badge/Language-English-blue?style=for-the-badge)](README.md)
[![العربية](https://img.shields.io/badge/Language-%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9-green?style=for-the-badge)](README.ar.md)

<br/>

![Dashboard Preview](https://res.cloudinary.com/shtcjyy6/image/upload/v1796194870/blood_system/docs/dashboard_preview.png)

</div>

---

## Key Features

- **Full Bilingual Support (AR / EN):** Complete localization across Discord bot commands, embeds, panels, tickets, and the Web Dashboard (`BOT_LANG` & `DASHBOARD_LANG`, plus `$lang` / `/lang` commands and live UI toggle).
- **Moderation & Role Hierarchy:** `ban`, `unban`, `kick`, `timeout`, `mute`, `mutevoice`, `prison`, `warn`, `clear`, `lock`/`unlock`, `role`, `rolemultiple`, and custom command-role permissions with `GLOBAL_BYPASS_ROLE_IDS` hierarchy support.
- **Security & Firewall:** Anti-Nuke protection, channel/role/ban monitoring, Anti-Raid defense, and configurable whitelist.
- **Ticket System:** Multi-panel tickets (Support, Staff Apply, Girls Apply, Ads, Responsibilities) with claiming, HTML transcripts, inactivity checks, and staff ratings.
- **Levels & Rewards:** Chat & Voice XP leveling system with automatic role rewards and customizable level-up messages.
- **Analytics & Leaderboards:** Daily/weekly/monthly message & voice tracking, Canvas-rendered activity charts, Boost/Nitro info cards, and invite tracking.
- **Automation:** Auto-replies, auto-interactions, temporary voice channels, Azkar & prayer times, and visual welcome banner editor.
- **Web Dashboard:** Full control panel with Discord OAuth2 login, role/permission management, command toggles, 130+ audit logs, and Cloudinary image gallery.

---

## Tech Stack

- **Runtime:** Node.js (v18+ / v20+)
- **Bot Framework:** Discord.js v14
- **Web Server:** Express + EJS
- **Database:** MongoDB (Mongoose)
- **Image Hosting:** Cloudinary

---

## Quick Start

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Blood-Bots/System.git
   cd System
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create `.env` from `.env.example`:**
   ```bash
   cp .env.example .env
   ```

4. **Fill in `.env` variables** (see the complete guide below), then start the bot & dashboard:
   ```bash
   npm start
   ```

---

## Step-by-Step: How to Get Everything

### 1. Discord Bot, Token & OAuth2 (Dashboard Login)
1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) and click **New Application**.
2. **Bot Token (`DISCORD_TOKEN`):**
   - Open **Bot** in the left sidebar → click **Reset Token** → copy the token.
   - Scroll down to **Privileged Gateway Intents** and enable all 3:
     - `Presence Intent`
     - `Server Members Intent`
     - `Message Content Intent`
3. **OAuth2 (`DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, Redirect URI):**
   - Open **OAuth2** → copy **Client ID** and **Client Secret** (click **Reset Secret** if needed).
   - Under **Redirects**, click **Add Redirect** and add:
     `http://localhost:3000/auth/discord/callback` (replace `http://localhost:3000` with your `BASE_URL` in production).
4. **Invite the Bot to Your Server:**
   - Open **OAuth2 → URL Generator** → check `bot` and `applications.commands`.
   - Under **Bot Permissions**, select **Administrator** → open the generated URL and invite the bot to your server.

### 2. MongoDB Database (`MONGODB_URI`)
1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Go to **Database Access** → create a database user with username & password.
3. Go to **Network Access** → click **Add IP Address** → allow your server IP (or `0.0.0.0/0` for anywhere).
4. Go to **Database** → click **Connect** → **Drivers** → copy the connection string and replace `<password>` with your database user's password.

### 3. Cloudinary Image Hosting (`CLOUDINARY_*`)
1. Sign up for a free account at [Cloudinary](https://cloudinary.com).
2. From the **Dashboard**, copy:
   - **Cloud Name** → `CLOUDINARY_CLOUD_NAME`
   - **API Key** → `CLOUDINARY_API_KEY`
   - **API Secret** → `CLOUDINARY_API_SECRET`

### 4. Discord IDs & Error Webhook
1. Enable **Developer Mode** in Discord: **User Settings → Advanced → Developer Mode**.
2. **`GUILD_ID`:** Right-click your server icon → **Copy Server ID**.
3. **`OWNER_ID`:** Right-click your Discord profile → **Copy User ID** (comma-separated for multiple owners).
4. **`ERROR_WEBHOOK_URL`:** Go to a private error-log channel → **Edit Channel → Integrations → Webhooks → New Webhook → Copy Webhook URL**.

### 5. Language (Optional)
- **Bot & Dashboard Language:** Set `BOT_LANG=ar` or `en` and `DASHBOARD_LANG=ar` or `en` in `.env`, or change them anytime via `$lang ar|en`, `/lang`, or **Dashboard → System Settings → Language & Region**.

---

## Environment Variables (`.env`) Reference

| Variable | Description | Example / Default |
| :--- | :--- | :--- |
| `SERVER_NAME_AR` | Server name in Arabic | `بلود` |
| `SERVER_NAME_EN` | Server name in English | `Blood` |
| `DISCORD_TOKEN` | Discord Bot Token | `MTIz...` |
| `DISCORD_CLIENT_ID` | Discord App Client ID | `123456789012345678` |
| `DISCORD_CLIENT_SECRET` | Discord App Client Secret | `abc...` |
| `SELFBOT_TOKEN` | Optional secondary token | *(optional)* |
| `MONGODB_URI` | MongoDB Atlas connection string | `mongodb+srv://...` |
| `BASE_URL` | Public URL of your dashboard | `http://localhost:3000` |
| `PORT` | Web server port | `3000` |
| `PREFIX` | Bot prefix command symbol | `$` |
| `BOT_LANG` | Server bot language (`ar` / `en`) | `ar` |
| `DASHBOARD_LANG` | Default dashboard language (`ar` / `en`) | `ar` |
| `GUILD_ID` | Target Discord Server ID | `123456789012345678` |
| `OWNER_ID` | Bot owner user ID(s) | `123456789012345678` |
| `ERROR_WEBHOOK_URL` | Discord Webhook URL for error logs | `https://discord.com/api/webhooks/...` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary Cloud Name | `your_cloud` |
| `CLOUDINARY_API_KEY` | Cloudinary API Key | `123456789` |
| `CLOUDINARY_API_SECRET` | Cloudinary API Secret | `xyz...` |

---

## License, Rights & Community Policies

This project is an official open-source release by **[Medal Labs](https://medal-labs.com/)** and is licensed under the **[MIT License](LICENSE)**.

- **License & Copyright:** [LICENSE](LICENSE) — Copyright © 2026 **Medal Labs** ([medal-labs.com](https://medal-labs.com/)). You are free to use, modify, and self-host this project in accordance with the MIT License, while preserving original copyright and license notices.
- **Contributing Guidelines:** [CONTRIBUTING.md](CONTRIBUTING.md)
- **Security Policy:** [SECURITY.md](SECURITY.md)
- **Code of Conduct:** [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

<div align="center">

Made with ❤️ by **[Medal Labs](https://medal-labs.com/)**

</div>
