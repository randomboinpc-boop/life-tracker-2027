// Optional Google Sheets Sync via user-owned Apps Script Web App.
// Config is stored SEPARATELY from exported JSON backups so tokens never leak in exports.
(function () {
  const SYNC_KEY = 'life_tracker_2027_sync_v1';

  const defaultCfg = () => ({
    url: '',
    token: '',
    autoSync: true,
    lastSyncAt: null,
    lastError: null,
    dirty: false,
  });

  function loadCfg() {
    try {
      const raw = localStorage.getItem(SYNC_KEY);
      if (!raw) return defaultCfg();
      const parsed = JSON.parse(raw);
      return { ...defaultCfg(), ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    } catch {
      return defaultCfg();
    }
  }

  let cfg = loadCfg();
  let inFlight = false;
  let debounceTimer = null;
  let status = 'idle'; // 'idle' | 'syncing' | 'error'
  const listeners = new Set();

  function saveCfg() {
    try {
      localStorage.setItem(SYNC_KEY, JSON.stringify(cfg));
    } catch { /* ignore */ }
    notify();
  }

  function notify() {
    listeners.forEach((fn) => fn(getStatus()));
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function isValidUrl(url) {
    try {
      const u = new URL(String(url || '').trim());
      return u.protocol === 'https:' && u.hostname === 'script.google.com' && u.pathname.endsWith('/exec');
    } catch {
      return false;
    }
  }

  function isConfigured() {
    return isValidUrl(cfg.url) && Boolean(String(cfg.token || '').trim());
  }

  function getConfig() {
    return { ...cfg };
  }

  function getStatus() {
    return {
      configured: isConfigured(),
      autoSync: Boolean(cfg.autoSync),
      lastSyncAt: cfg.lastSyncAt,
      lastError: cfg.lastError,
      dirty: Boolean(cfg.dirty),
      state: status,
      inFlight,
    };
  }

  function saveConfig({ url, token, autoSync }) {
    const cleanUrl = String(url || '').trim();
    const cleanToken = String(token || '').trim();
    if (cleanUrl && !isValidUrl(cleanUrl)) {
      return { ok: false, error: 'URL must be an https://script.google.com/.../exec Web App link.' };
    }
    cfg.url = cleanUrl;
    cfg.token = cleanToken;
    cfg.autoSync = Boolean(autoSync);
    cfg.lastError = null;
    saveCfg();
    return { ok: true };
  }

  function disconnect() {
    clearTimeout(debounceTimer);
    cfg = defaultCfg();
    status = 'idle';
    inFlight = false;
    saveCfg();
  }

  async function post(payload) {
    if (!isConfigured()) {
      throw new Error('Google Sheets sync is not configured.');
    }
    // Use text/plain to avoid CORS preflight OPTIONS (which Apps Script rejects).
    const res = await fetch(cfg.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, token: cfg.token }),
      redirect: 'follow',
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from Google Sheets.`);
    }
    const data = await res.json();
    if (!data || !data.ok) {
      throw new Error((data && data.error) || 'Sync failed.');
    }
    return data;
  }

  async function ping() {
    status = 'syncing';
    cfg.lastError = null;
    notify();
    try {
      const data = await post({ action: 'ping' });
      status = 'idle';
      saveCfg();
      return { ok: true, sheetTitle: data.sheetTitle || 'Sheet' };
    } catch (err) {
      status = 'error';
      cfg.lastError = err.message || 'Connection failed';
      saveCfg();
      return { ok: false, error: cfg.lastError };
    }
  }

  async function push(stateObj) {
    if (!isConfigured()) return { ok: false, error: 'Not configured' };
    if (inFlight) return { ok: false, error: 'Sync already running' };
    clearTimeout(debounceTimer);
    inFlight = true;
    status = 'syncing';
    cfg.lastError = null;
    notify();
    try {
      const data = await post({ action: 'push', state: stateObj });
      cfg.lastSyncAt = data.updatedAt || new Date().toISOString();
      cfg.dirty = false;
      cfg.lastError = null;
      status = 'idle';
      inFlight = false;
      saveCfg();
      return { ok: true, updatedAt: cfg.lastSyncAt };
    } catch (err) {
      cfg.dirty = true;
      cfg.lastError = err.message || 'Push failed';
      status = 'error';
      inFlight = false;
      saveCfg();
      return { ok: false, error: cfg.lastError };
    }
  }

  async function pull() {
    if (!isConfigured()) return { ok: false, error: 'Not configured' };
    if (inFlight) return { ok: false, error: 'Sync already running' };
    clearTimeout(debounceTimer);
    inFlight = true;
    status = 'syncing';
    cfg.lastError = null;
    notify();
    try {
      const data = await post({ action: 'pull' });
      if (data.empty || !data.state) {
        status = 'idle';
        inFlight = false;
        saveCfg();
        return { ok: true, empty: true, state: null };
      }
      cfg.lastSyncAt = data.updatedAt || new Date().toISOString();
      cfg.dirty = false;
      cfg.lastError = null;
      status = 'idle';
      inFlight = false;
      saveCfg();
      return { ok: true, empty: false, state: data.state, updatedAt: cfg.lastSyncAt };
    } catch (err) {
      cfg.lastError = err.message || 'Pull failed';
      status = 'error';
      inFlight = false;
      saveCfg();
      return { ok: false, error: cfg.lastError };
    }
  }

  function schedulePush(getStateFn, delayMs = 2500) {
    if (!isConfigured() || !cfg.autoSync) return;
    cfg.dirty = true;
    saveCfg();
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (navigator.onLine === false) return;
      push(getStateFn());
    }, delayMs);
  }

  window.addEventListener('online', () => {
    if (isConfigured() && cfg.autoSync && cfg.dirty && window.Store) {
      push(window.Store.getState());
    }
  });

  window.Sync = {
    isValidUrl,
    isConfigured,
    getConfig,
    getStatus,
    subscribe,
    saveConfig,
    disconnect,
    ping,
    push,
    pull,
    schedulePush,
  };
})();
