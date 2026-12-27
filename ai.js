// Optional BYO-key Gemini AI Assistant (YouTube/video summarize, listicles, calendar chat, smart log).
// API key is stored in its OWN localStorage key and NEVER included in JSON backups or Sheets sync.
(function () {
  const AI_KEY = 'life_tracker_2027_ai_v1';
  const DEFAULT_MODEL = 'gemini-2.5-flash';

  const defaultCfg = () => ({
    apiKey: '',
    model: DEFAULT_MODEL,
  });

  function loadCfg() {
    try {
      const raw = localStorage.getItem(AI_KEY);
      if (!raw) return defaultCfg();
      const p = JSON.parse(raw);
      return {
        apiKey: String((p && p.apiKey) || '').trim(),
        model: String((p && p.model) || DEFAULT_MODEL).trim() || DEFAULT_MODEL,
      };
    } catch {
      return defaultCfg();
    }
  }

  let cfg = loadCfg();

  function saveConfig({ apiKey, model }) {
    cfg.apiKey = String(apiKey || '').trim();
    cfg.model = String(model || DEFAULT_MODEL).trim().replace(/[^a-zA-Z0-9._-]/g, '') || DEFAULT_MODEL;
    try {
      localStorage.setItem(AI_KEY, JSON.stringify(cfg));
    } catch { /* ignore */ }
    return { ok: true };
  }

  function clearConfig() {
    cfg = defaultCfg();
    try { localStorage.removeItem(AI_KEY); } catch { /* ignore */ }
  }

  function getConfig() {
    return { ...cfg };
  }

  function isConfigured() {
    return Boolean(cfg.apiKey);
  }

  function extractYouTubeUrl(text) {
    const s = String(text || '');
    // Match watch?v=, youtu.be/, shorts/, embed/
    let m = s.match(/https?:\/\/(?:www\.|m\.)?youtube\.com\/(?:watch\?[^\s]*v=|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/i)
         || s.match(/https?:\/\/youtu\.be\/([a-zA-Z0-9_-]{11})/i);
    if (!m) return null;
    return `https://www.youtube.com/watch?v=${m[1]}`;
  }

  async function callGemini(parts, opts = {}) {
    if (!isConfigured()) {
      throw new Error('Add your free Gemini API key in Settings → AI Assistant first.');
    }
    const model = cfg.model || DEFAULT_MODEL;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const body = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: opts.temperature ?? 0.4,
        ...(opts.json ? { responseMimeType: 'application/json' } : {}),
      },
    };
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cfg.apiKey,
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data && data.error && data.error.message) || `HTTP ${res.status} from Gemini API.`;
      throw new Error(msg);
    }
    const text = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts || [])
      .map((p) => p.text || '')
      .join('')
      .trim();
    if (!text) throw new Error('Gemini returned an empty response.');
    return text;
  }

  async function testKey() {
    const out = await callGemini([{ text: 'Reply with exactly: OK' }], { temperature: 0 });
    return { ok: true, reply: out.slice(0, 40) };
  }

  async function summarizeContent(input, style = 'listicle') {
    const raw = String(input || '').trim();
    if (!raw) throw new Error('Paste a YouTube URL, article notes, or text first.');
    const ytUrl = extractYouTubeUrl(raw);
    const fmt = style === 'summary'
      ? 'Give a concise title on the first line, then a crisp 3-5 bullet summary, then 1 key takeaway.'
      : 'Give a concise title on the first line, then a 1-2 line TL;DR, then an actionable numbered listicle / routine checklist (include holds, reps, durations, or timestamps if it is a yoga, workout, or tutorial video). Keep it scannable for a phone screen.';

    if (ytUrl) {
      const prompt = `Analyze this YouTube video carefully.\n${fmt}\n\nExtra context from user (if any): ${raw}\n\nReturn clean plain text with simple bullets/numbers (no markdown tables).`;
      const text = await callGemini([
        { text: prompt },
        { file_data: { mime_type: 'video/youtube', file_uri: ytUrl } },
      ]);
      const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
      const firstLine = (lines[0] || 'Video Summary').replace(/^#+\s*/, '').replace(/^\*\*(.+)\*\*$/, '$1').slice(0, 80);
      return {
        title: firstLine,
        kind: 'Video',
        url: ytUrl,
        text,
        source: 'youtube',
      };
    }

    const prompt = `Summarize the following text/notes/link clearly.\n${fmt}\nNote: If only a non-YouTube URL is given without text, explain briefly that you need the pasted article text or transcript instead of guessing.\n\nContent:\n${raw}`;
    const text = await callGemini([{ text: prompt }]);
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const firstLine = (lines[0] || 'Summary').replace(/^#+\s*/, '').replace(/^\*\*(.+)\*\*$/, '$1').slice(0, 80);
    return {
      title: firstLine,
      kind: /https?:\/\//i.test(raw) ? 'Article' : 'Note',
      url: (raw.match(/https?:\/\/\S+/i) || [''])[0],
      text,
      source: 'text',
    };
  }

  function buildCalendarSnapshot(state) {
    const today = window.Store.dateKey();
    const s = state.settings || {};
    const curMonth = today.slice(0, 7);
    const last30 = window.Store.addDays(today, -30);

    const recentEvents = (state.events || [])
      .filter((e) => e.date >= last30)
      .slice(-120)
      .map((e) => `${e.date} [${e.bucket}] ${e.label}`);

    const weights = (state.weights || []).slice(-10).map((w) => `${w.date}: ${w.kg}kg`);
    const monthFin = (state.finances || []).filter((f) => String(f.date || '').startsWith(curMonth));
    const inc = monthFin.filter((f) => f.kind === 'income').reduce((a, b) => a + (Number(b.amount) || 0), 0);
    const exp = monthFin.filter((f) => f.kind === 'expense').reduce((a, b) => a + (Number(b.amount) || 0), 0);
    const sav = monthFin.filter((f) => f.kind === 'saving').reduce((a, b) => a + (Number(b.amount) || 0), 0);
    const jobs = (state.jobs || []).slice(0, 20).map((j) => `${j.company} (${j.role || ''}) - ${j.stage}`);
    const ms = (state.milestones || []).map((m) => `[${m.done ? 'x' : ' '}] ${m.quarter} ${m.bucket}: ${m.title}`);
    const tso = (state.hustleItems || []).slice(0, 20).map((h) => `[${h.done ? 'x' : ' '}] ${h.kind}: ${h.title}`);
    const brain = (state.brainNotes || []).slice(0, 15).map((b) => `${b.kind} (${b.status}): ${b.title}`);

    return [
      `Today: ${today}`,
      `Targets: cigCap=${s.cigCap}/day, calories=${s.calorieTarget}kcal, protein=${s.proteinTarget}g, water=${s.waterTarget}, weightBaseline=${s.weightBaseline}kg, weightTarget=${s.weightTarget}kg`,
      `Streaks: logging=${window.Store.getLoggingStreak()}d, smokeFree=${window.Store.getSmokeFreeStreak()}d, underCap=${window.Store.getUnderCapStreak()}d`,
      `This month finances (${s.currency || '₹'}): income=${inc}, expenses=${exp}, saved=${sav}`,
      `Recent weights: ${weights.join(', ') || 'none'}`,
      `Career pipeline: ${jobs.join('; ') || 'none'}`,
      `Side project (thesecondorder): ${tso.join('; ') || 'none'}`,
      `Brain Food: ${brain.join('; ') || 'none'}`,
      `2027 milestones: ${ms.join('; ') || 'none'}`,
      `Recent dot events (last 30d):\n${recentEvents.join('\n') || 'none'}`,
    ].join('\n');
  }

  async function askCalendar(question, state) {
    const q = String(question || '').trim();
    if (!q) throw new Error('Type a question first.');
    const snap = buildCalendarSnapshot(state);
    const prompt = `You are a concise, honest, supportive personal tracker assistant analyzing the user's local 2027 Life Tracker data.\nAnswer directly using ONLY the data below (never invent numbers).\nWhen helpful, end with one suggested Quick-Log line (e.g. "2 cigs, hair meds, 1400 cal, ₹450 food").\n\n--- TRACKER SNAPSHOT ---\n${snap}\n\n--- USER QUESTION ---\n${q}`;
    return callGemini([{ text: prompt }], { temperature: 0.3 });
  }

  window.AI = {
    DEFAULT_MODEL,
    saveConfig,
    clearConfig,
    getConfig,
    isConfigured,
    extractYouTubeUrl,
    testKey,
    summarizeContent,
    askCalendar,
  };
})();
