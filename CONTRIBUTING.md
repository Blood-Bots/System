# Contributing to Advanced System Bot

Thank you for your interest in contributing to **Advanced System Bot**, an open-source project by **[Medal Labs](https://medal-labs.com/)**.

## How to Contribute

1. **Fork the repository** and create a new branch from `main` for your feature or bug fix:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. **Follow the project conventions**:
   - Keep code clean and modular; match the existing folder structure (`commands/`, `handlers/`, `systems/`, `utils/`, `views/`).
   - If you add or edit user-facing text, add matching keys to **both** `locales/ar.json` and `locales/en.json`.
   - Never hardcode secrets, tokens, or `.env` values.
3. **Verify before opening a Pull Request**:
   - Run syntax checks (`node --check`) on any modified `.js` files.
   - Ensure `locales/ar.json` and `locales/en.json` are valid JSON with matching keys.
   - Test your changes locally in Discord and the Web Dashboard.
4. **Open a Pull Request** with a clear description of what changed and why.

## Attribution & Rights

All contributions are licensed under the project's [MIT License](LICENSE). Please preserve attribution to **[Medal Labs](https://medal-labs.com/)** and the repository contributors.

