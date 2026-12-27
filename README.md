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

## One-Click Share From Any App
- **Android (automatic):** After installing from Chrome, **2027 Tracker** appears directly inside Android's native **Share** sheet. Share an article, YouTube video, note, or expense text (`₹450 food`) from any app → preview chip pops up → tap **Log**.
- **iPhone (2-step Shortcut):** Open the **Shortcuts** app → **+** → enable **Show in Share Sheet** → accept **Text & URLs** → add action **URL** `https://randomboinpc-boop.github.io/life-tracker-2027/?text=[Shortcut Input]` (URL-encoded) → add action **Open URLs**.

## Test Locally on Laptop
Double-click `start-laptop.bat` (uses Python's built-in static server on `http://localhost:8080`).

## Optional: Live Google Sheets Sync (2 min, 100% Free)
Syncs your offline phone logs into your **own private Google Sheet** (clean tabs for `Summary`, `Events`, `Weights`, `Workouts`, `Finances`, `Career`, `BrainFood`, `Social`, `SideProject`, `Tasks`, `Milestones`, plus a hidden lossless `State_JSON` tab so you can Pull onto any device):

1. Create a blank private **Google Sheet** (e.g. `2027 Life Tracker`).
2. Open **Extensions → Apps Script**, replace `Code.gs` with [`google-sheets-sync/Code.gs`](./google-sheets-sync/Code.gs), and **Save**.
3. Change `DEFAULT_SYNC_TOKEN` to your own random secret phrase (20+ chars).
4. Click **Deploy → New deployment → Web app**:
   - **Execute as:** Me
   - **Who has access:** Anyone *(requests without your secret token are rejected)*
5. Copy the `https://script.google.com/macros/s/.../exec` URL and paste the **URL + Secret Token** into the app: **Settings (gear) → Google Sheets Sync → Save config → Test link → Push → Sheet**.

Your sync URL and token stay strictly in a separate `localStorage` key and are **never** included in JSON backups.

## Backups
Tap the **Settings (gear)** icon → **Export JSON** once a week. Clearing browser site data wipes local storage, so your JSON file (or Google Sheets Sync) is your permanent safety net. You can also export **Finances CSV** and **Jobs CSV** anytime.

## Quick-Log Examples
- `3 cigs, hair meds done, 1400 cal, 4 job apps, ₹450 food`
- `amla, ro water, 120g protein, 91.4 kg, 45m gym`
- `read atomic habits, tso: shipped landing, 2 outreach, sip 5k`
- `smoke free`
- `applied Google` / `interview Amazon`
- Anything custom → tap the preview chip to cycle its bucket color before hitting **Log**.
