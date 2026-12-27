# 2027 Life & Goal Tracker

A personal, zero-dependency, offline-first mobile PWA. **No build step, no paid APIs, no servers storing your data.**

## Put It on Your Phone (GitHub Pages — 2 minutes)
1. Create a new **public** (free) GitHub repository — e.g. `life-tracker-2027` — and upload all files in this folder (`index.html`, `styles.css`, `app.js`, `store.js`, `parser.js`, `views.js`, `icons.js`, `manifest.json`, `sw.js`, and the `icons/` folder).
   - *Note:* Your personal data is **never** pushed to GitHub. GitHub only serves the blank app shell over HTTPS so your phone can install it offline.
2. In your GitHub repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `/ (root)` → Save**.
3. Open your `https://<username>.github.io/life-tracker-2027/` URL on your phone:
   - **Android (Chrome):** Menu `⋮` → **Add to Home screen / Install app**
   - **iPhone (Safari):** Share button → **Add to Home Screen**

Once installed, it works **100% offline** with your laptop completely turned off.

## Test Locally on Laptop
Double-click `start-laptop.bat` (uses Python's built-in static server on `http://localhost:8080`).

## Backups
Tap the **Settings (gear)** icon → **Export JSON** once a week. Clearing browser site data wipes local storage, so your JSON file is your permanent safety net. You can also export **Finances CSV** and **Jobs CSV** anytime.

## Quick-Log Examples
- `3 cigs, hair meds done, 1400 cal, 4 job apps, ₹450 food`
- `amla, ro water, 120g protein, 91.4 kg, 45m gym`
- `read atomic habits, tso: shipped landing, 2 outreach, sip 5k`
- `smoke free`
- `applied Google` / `interview Amazon`
- Anything custom → tap the preview chip to cycle its bucket color before hitting **Log**.
