# Security Policy

**Advanced System Bot** is maintained by **[Medal Labs](https://medal-labs.com/)**. We take the security of your Discord server and credentials seriously.

## Best Practices for Self-Hosting

- **Never commit `.env`**: Keep `DISCORD_TOKEN`, `DISCORD_CLIENT_SECRET`, `MONGODB_URI`, and `CLOUDINARY_API_SECRET` strictly in your local `.env` file (already ignored by `.gitignore`).
- **Rotate leaked tokens immediately**: If a Discord token, database URI, or API key is ever exposed, reset it immediately in the Discord Developer Portal, MongoDB Atlas, or Cloudinary.
- **Protect your Dashboard URL**: Always run behind HTTPS in production (`BASE_URL=https://...`) and restrict `OWNER_ID` and Discord `Administrator` roles to trusted staff only.
- **Keep Protection Whitelist minimal**: Only add trusted owners/admins to the Anti-Nuke Protection Whitelist.

## Reporting a Vulnerability

If you discover a security vulnerability:
1. **Do not** open a public GitHub issue with exploit details.
2. Contact **[Medal Labs](https://medal-labs.com/)** directly or reach out to the repository maintainer (`mrvirusdev`) privately with steps to reproduce.
3. Allow reasonable time for a fix before public disclosure.

