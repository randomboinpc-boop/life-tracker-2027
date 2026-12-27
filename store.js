// Local-first single-file store backed by localStorage (zero external deps)
(function () {
  const STORAGE_KEY = 'life_tracker_2027_v1';

  const BUCKETS = [
    { id: 'health', name: 'Health', short: 'Health', subtitle: 'Habits, nutrition, workout & weight', color: '#10B981', icon: 'heart' },
    { id: 'cigs', name: 'Habits', short: 'Habits', subtitle: 'Cigarette intake, daily cap & streaks', color: '#EF4444', icon: 'cigarette' },
    { id: 'brain', name: 'Brain Food', short: 'Brain', subtitle: 'Reading, learning & notes', color: '#8B5CF6', icon: 'book' },
    { id: 'sex', name: 'Social', short: 'Social', subtitle: 'Dating, outreach & weekly check-ins', color: '#EC4899', icon: 'users' },
    { id: 'job', name: 'Career', short: 'Career', subtitle: 'Job role, targets & pipeline', color: '#38BDF8', icon: 'briefcase' },
    { id: 'hustle', name: 'Side Project', short: 'Project', subtitle: 'thesecondorder · deliverables & milestones', color: '#F97316', icon: 'rocket' },
    { id: 'finance', name: 'Finances', short: 'Money', subtitle: 'Income, expenses & savings', color: '#FACC15', icon: 'wallet' },
  ];

  const BUCKET_MAP = Object.fromEntries(BUCKETS.map((b) => [b.id, b]));

  const JOB_STAGES = ['Saved', 'Applied', 'Screen', 'Interview', 'Offer', 'Rejected'];
  const FINANCE_CATEGORIES = {
    expense: ['Food', 'Transport', 'Rent', 'Bills', 'Health', 'Shopping', 'Fun', 'Other'],
    income: ['Salary', 'Side Hustle', 'Freelance', 'Bonus', 'Other'],
    saving: ['SIP / MF', 'FD / RD', 'Stocks', 'Emergency Fund', 'PPF / NPS', 'Other'],
  };

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function dateKey(d = new Date()) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function parseDateKey(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(str, delta) {
    const d = parseDateKey(str);
    d.setDate(d.getDate() + delta);
    return dateKey(d);
  }

  function monthKey(str) {
    return str.slice(0, 7);
  }

  function weekKey(str = dateKey()) {
    // Monday-based week key: YYYY-MM-DD of that Monday
    const d = parseDateKey(str);
    const day = (d.getDay() + 6) % 7; // Mon=0..Sun=6
    d.setDate(d.getDate() - day);
    return dateKey(d);
  }

  function formatDatePretty(str) {
    const today = dateKey();
    const yest = addDays(today, -1);
    const d = parseDateKey(str);
    const base = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    if (str === today) return `Today · ${base}`;
    if (str === yest) return `Yesterday · ${base}`;
    return base;
  }

  function formatShortDate(str) {
    const today = dateKey();
    if (str === today) return 'Today';
    if (str === addDays(today, -1)) return 'Yest';
    const d = parseDateKey(str);
    return `${d.getDate()} ${d.toLocaleDateString('en-IN', { month: 'short' })}`;
  }

  function formatMoney(num, currency = '₹') {
    const abs = Math.abs(Number(num) || 0);
    const formatted = abs.toLocaleString('en-IN', {
      maximumFractionDigits: abs % 1 === 0 ? 0 : 2,
    });
    return `${num < 0 ? '-' : ''}${currency}${formatted}`;
  }

  function escapeHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function defaultState() {
    return {
      schemaVersion: 1,
      settings: {
        cigCap: 3,
        cigPrice: 25,
        calorieTarget: 1800,
        proteinTarget: 120,
        waterTarget: 8,
        weightBaseline: 92,
        weightTarget: 78,
        currency: '₹',
        currentRole: {
          title: '',
          company: '',
          comp: '',
          note: '',
        },
        lastBackupAt: null,
      },
      presets: [
        { id: 'p_hair', bucket: 'health', label: 'Hair meds', type: 'habit', value: 1 },
        { id: 'p_amla', bucket: 'health', label: 'Amla', type: 'habit', value: 1 },
        { id: 'p_water', bucket: 'health', label: 'RO water', type: 'water', value: 1 },
        { id: 'p_workout', bucket: 'health', label: 'Workout', type: 'workout', value: 30 },
        { id: 'p_cig_plus', bucket: 'cigs', label: '+1 cig', type: 'cig_inc', value: 1 },
        { id: 'p_smokefree', bucket: 'cigs', label: 'Smoke-free day', type: 'smoke_free', value: 0 },
        { id: 'p_read', bucket: 'brain', label: 'Reading session', type: 'brain', value: 20 },
        { id: 'p_outreach', bucket: 'sex', label: 'Outreach', type: 'outreach', value: 1 },
        { id: 'p_jobapp', bucket: 'job', label: '+1 Job app', type: 'job_app', value: 1 },
        { id: 'p_tso', bucket: 'hustle', label: 'TSO sprint', type: 'hustle', value: 1 },
      ],
      events: [],
      weights: [], // { id, date, kg }
      workouts: [], // { id, date, title, minutes, note }
      brainNotes: [], // { id, date, title, kind, status, note }
      socialEntries: [], // { id, date, kind: 'outreach'|'date'|'match'|'checkin', count, title, note }
      jobs: [], // { id, company, role, stage, appliedDate, followUpDate, note, link }
      hustleItems: [], // { id, title, kind: 'weekly'|'task'|'milestone', done, weekKey, note }
      finances: [], // { id, date, kind: 'expense'|'income'|'saving', amount, category, note }
      tasks: [
        { id: 't_d1', title: 'Hair medicine', scope: 'daily', bucket: 'health', completedKeys: [] },
        { id: 't_d2', title: 'Amla', scope: 'daily', bucket: 'health', completedKeys: [] },
        { id: 't_d3', title: 'Hit RO water goal', scope: 'daily', bucket: 'health', completedKeys: [] },
        { id: 't_d4', title: 'Log calories & protein', scope: 'daily', bucket: 'health', completedKeys: [] },
        { id: 't_w1', title: 'Ship weekly thesecondorder deliverable', scope: 'weekly', bucket: 'hustle', completedKeys: [] },
        { id: 't_w2', title: 'Weekly dating/social check-in', scope: 'weekly', bucket: 'sex', completedKeys: [] },
        { id: 't_w3', title: 'Review expenses & backup JSON', scope: 'weekly', bucket: 'finance', completedKeys: [] },
      ],
      milestones: [
        { id: 'm_q1_1', quarter: 'Q1', bucket: 'health', title: 'Build consistent hair meds, amla & workout routine', targetDate: '2027-03-31', done: false },
        { id: 'm_q1_2', quarter: 'Q1', bucket: 'cigs', title: 'Drop daily cigarette intake under target cap', targetDate: '2027-03-31', done: false },
        { id: 'm_q1_3', quarter: 'Q1', bucket: 'hustle', title: 'Set weekly shipping cadence for thesecondorder', targetDate: '2027-03-31', done: false },
        { id: 'm_q2_1', quarter: 'Q2', bucket: 'job', title: 'Build target company list & active interview pipeline', targetDate: '2027-06-30', done: false },
        { id: 'm_q2_2', quarter: 'Q2', bucket: 'health', title: 'Check-in weight milestone down from 92 kg', targetDate: '2027-06-30', done: false },
        { id: 'm_q3_1', quarter: 'Q3', bucket: 'finance', title: 'Review mid-year savings rate & investments', targetDate: '2027-09-30', done: false },
        { id: 'm_q4_1', quarter: 'Q4', bucket: 'brain', title: 'Annual review of books, notes & 2027 wins', targetDate: '2027-12-31', done: false },
      ],
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return mergeDefaults(parsed);
    } catch (e) {
      console.warn('Could not read localStorage, using defaults', e);
      return defaultState();
    }
  }

  function stripDangerousKeys(val) {
    if (Array.isArray(val)) return val.map(stripDangerousKeys);
    if (val && typeof val === 'object') {
      const out = Object.create(null);
      for (const k of Object.keys(val)) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        out[k] = stripDangerousKeys(val[k]);
      }
      return { ...out };
    }
    return val;
  }

  function safeId(v, prefix = 'id') {
    const s = String(v ?? '').trim();
    return /^[a-zA-Z0-9_-]{1,80}$/.test(s) ? s : uid(prefix);
  }

  function safeDate(v, fallback = dateKey()) {
    const s = String(v ?? '').trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : fallback;
  }

  function safeNum(v, fallback = 0) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function sanitizeRows(arr, prefix) {
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((r) => r && typeof r === 'object' && !Array.isArray(r))
      .map((r) => {
        const clean = { ...r, id: safeId(r.id, prefix) };
        if ('date' in clean) clean.date = safeDate(clean.date);
        if ('appliedDate' in clean) clean.appliedDate = safeDate(clean.appliedDate);
        if ('bucket' in clean && !BUCKET_MAP[clean.bucket]) clean.bucket = 'health';
        if ('amount' in clean) clean.amount = Math.max(0, safeNum(clean.amount, 0));
        if ('kg' in clean) clean.kg = safeNum(clean.kg, 0);
        if ('count' in clean) clean.count = Math.max(1, Math.round(safeNum(clean.count, 1)));
        if ('minutes' in clean) clean.minutes = Math.max(0, Math.round(safeNum(clean.minutes, 0)));
        return clean;
      });
  }

  function mergeDefaults(rawData) {
    const data = stripDangerousKeys(rawData) || {};
    const def = defaultState();
    const rawSet = data.settings && typeof data.settings === 'object' ? data.settings : {};
    const rawRole = rawSet.currentRole && typeof rawSet.currentRole === 'object' ? rawSet.currentRole : {};
    return {
      schemaVersion: 1,
      settings: {
        cigCap: Math.max(0, Math.round(safeNum(rawSet.cigCap, def.settings.cigCap))),
        cigPrice: Math.max(0, safeNum(rawSet.cigPrice, def.settings.cigPrice)),
        calorieTarget: Math.max(500, Math.round(safeNum(rawSet.calorieTarget, def.settings.calorieTarget))),
        proteinTarget: Math.max(10, Math.round(safeNum(rawSet.proteinTarget, def.settings.proteinTarget))),
        waterTarget: Math.max(1, Math.round(safeNum(rawSet.waterTarget, def.settings.waterTarget))),
        weightBaseline: safeNum(rawSet.weightBaseline, def.settings.weightBaseline),
        weightTarget: safeNum(rawSet.weightTarget, def.settings.weightTarget),
        currency: String(rawSet.currency || def.settings.currency).slice(0, 4),
        currentRole: {
          title: String(rawRole.title || ''),
          company: String(rawRole.company || ''),
          comp: String(rawRole.comp || ''),
          note: String(rawRole.note || ''),
        },
        lastBackupAt: typeof rawSet.lastBackupAt === 'string' ? rawSet.lastBackupAt : null,
      },
      presets: Array.isArray(data.presets) ? sanitizeRows(data.presets, 'p') : def.presets,
      events: sanitizeRows(data.events, 'ev'),
      weights: sanitizeRows(data.weights, 'wt').sort((a, b) => a.date.localeCompare(b.date)),
      workouts: sanitizeRows(data.workouts, 'wo'),
      brainNotes: sanitizeRows(data.brainNotes, 'br'),
      socialEntries: sanitizeRows(data.socialEntries, 'soc'),
      jobs: sanitizeRows(data.jobs, 'job'),
      hustleItems: sanitizeRows(data.hustleItems, 'tso'),
      finances: sanitizeRows(data.finances, 'fin'),
      tasks: Array.isArray(data.tasks) ? sanitizeRows(data.tasks, 'tsk') : def.tasks,
      milestones: Array.isArray(data.milestones) ? sanitizeRows(data.milestones, 'ms') : def.milestones,
    };
  }

  let state = loadState();
  const listeners = new Set();

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Storage quota exceeded or blocked', e);
      alert('Device storage is full or blocked. Please export a JSON backup right away.');
    }
    listeners.forEach((fn) => fn(state));
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    return state;
  }

  function snapshot() {
    return JSON.stringify(state);
  }

  function restoreSnapshot(raw) {
    state = mergeDefaults(JSON.parse(raw));
    save();
  }

  // ---- Core Events (drive the Dot Calendar) ----
  function addEvent(ev) {
    const item = {
      id: ev.id || uid('ev'),
      date: ev.date || dateKey(),
      timestamp: ev.timestamp || Date.now(),
      bucket: ev.bucket || 'health',
      type: ev.type || 'custom',
      label: String(ev.label || 'Activity').trim(),
      value: ev.value ?? null,
      unit: ev.unit || '',
      refTable: ev.refTable || null,
      refId: ev.refId || null,
      note: ev.note || '',
    };
    state.events.push(item);
    save();
    return item;
  }

  function removeEvent(eventId, cascade = true) {
    const idx = state.events.findIndex((e) => e.id === eventId);
    if (idx === -1) return;
    const ev = state.events[idx];
    state.events.splice(idx, 1);

    if (cascade && ev.bucket === 'cigs' && ev.type === 'cig') {
      syncCigExpense(ev.date, 0);
    }
    if (cascade && ev.refTable && ev.refId && Array.isArray(state[ev.refTable])) {
      state[ev.refTable] = state[ev.refTable].filter((r) => r.id !== ev.refId);
    }
    save();
  }

  function getEventsByDate(date, filterBuckets = null) {
    return state.events.filter((e) => {
      if (e.date !== date) return false;
      if (filterBuckets && filterBuckets.size > 0 && !filterBuckets.has(e.bucket)) return false;
      return true;
    });
  }

  function hasHabitOnDate(date, label) {
    const target = label.toLowerCase();
    return state.events.some(
      (e) => e.date === date && e.label.toLowerCase() === target && e.type !== 'smoke_free'
    );
  }

  function togglePreset(date, preset) {
    if (preset.type === 'cig_inc') {
      addCigs(date, 1);
      return;
    }
    if (preset.type === 'smoke_free') {
      setSmokeFree(date);
      return;
    }
    if (preset.type === 'water') {
      addWater(date, preset.value || 1);
      return;
    }
    if (preset.type === 'job_app') {
      addJobAppCount(date, preset.value || 1);
      return;
    }
    // Habit toggle (hair meds, amla, workout, reading, outreach, tso sprint, custom)
    const target = preset.label.toLowerCase();
    const existing = state.events.find(
      (e) => e.date === date && e.bucket === preset.bucket && e.label.toLowerCase() === target
    );
    if (existing) {
      removeEvent(existing.id, true);
    } else {
      addEvent({
        date,
        bucket: preset.bucket,
        type: preset.type || 'habit',
        label: preset.label,
        value: preset.value ?? 1,
      });
    }
  }

  // ---- Health Helpers ----
  function getDailyNumericTotal(date, bucket, type) {
    return state.events
      .filter((e) => e.date === date && e.bucket === bucket && e.type === type)
      .reduce((sum, e) => sum + (Number(e.value) || 0), 0);
  }

  function addCalories(date, kcal, note = '') {
    const v = Math.round(Number(kcal) || 0);
    if (v <= 0) return;
    addEvent({ date, bucket: 'health', type: 'calories', label: note ? `${v} cal · ${note}` : `${v} cal`, value: v, unit: 'kcal' });
  }

  function addProtein(date, grams, note = '') {
    const v = Math.round(Number(grams) || 0);
    if (v <= 0) return;
    addEvent({ date, bucket: 'health', type: 'protein', label: note ? `${v}g protein · ${note}` : `${v}g protein`, value: v, unit: 'g' });
  }

  function addWater(date, glasses = 1) {
    const v = Number(glasses) || 1;
    const existing = state.events.find((e) => e.date === date && e.bucket === 'health' && e.type === 'water');
    if (existing) {
      existing.value = Math.max(0, +(Number(existing.value || 0) + v).toFixed(1));
      existing.label = `RO water (${existing.value})`;
      if (existing.value <= 0) {
        state.events = state.events.filter((e) => e.id !== existing.id);
      }
      save();
    } else if (v > 0) {
      addEvent({ date, bucket: 'health', type: 'water', label: `RO water (${v})`, value: v, unit: 'glasses' });
    }
  }

  function toggleHealthHabit(date, label) {
    const target = label.toLowerCase();
    const existing = state.events.find(
      (e) => e.date === date && e.bucket === 'health' && e.label.toLowerCase() === target
    );
    if (existing) removeEvent(existing.id, false);
    else addEvent({ date, bucket: 'health', type: 'habit', label, value: 1 });
  }

  function addWorkout(date, title, minutes = 30, note = '') {
    const id = uid('wo');
    const cleanTitle = String(title || 'Workout').trim();
    const mins = Math.max(0, Math.round(Number(minutes) || 0));
    state.workouts.unshift({ id, date, title: cleanTitle, minutes: mins, note: note.trim() });
    state.events.push({
      id: uid('ev'),
      date,
      timestamp: Date.now(),
      bucket: 'health',
      type: 'workout',
      label: mins ? `${cleanTitle} (${mins}m)` : cleanTitle,
      value: mins,
      unit: 'm',
      refTable: 'workouts',
      refId: id,
    });
    save();
  }

  function deleteWorkout(id) {
    state.workouts = state.workouts.filter((w) => w.id !== id);
    state.events = state.events.filter((e) => !(e.refTable === 'workouts' && e.refId === id));
    save();
  }

  function logWeight(date, kg) {
    const val = Math.round((Number(kg) || 0) * 10) / 10;
    if (val <= 0) return;
    // Update same-day weight entry if present
    const existing = state.weights.find((w) => w.date === date);
    if (existing) {
      existing.kg = val;
      const ev = state.events.find((e) => e.refTable === 'weights' && e.refId === existing.id);
      if (ev) {
        ev.value = val;
        ev.label = `Weight ${val} kg`;
      }
      save();
      return;
    }
    const id = uid('wt');
    state.weights.push({ id, date, kg: val });
    state.weights.sort((a, b) => a.date.localeCompare(b.date));
    state.events.push({
      id: uid('ev'),
      date,
      timestamp: Date.now(),
      bucket: 'health',
      type: 'weight',
      label: `Weight ${val} kg`,
      value: val,
      unit: 'kg',
      refTable: 'weights',
      refId: id,
    });
    save();
  }

  function deleteWeight(id) {
    state.weights = state.weights.filter((w) => w.id !== id);
    state.events = state.events.filter((e) => !(e.refTable === 'weights' && e.refId === id));
    save();
  }

  // ---- Cigarette Intake ----
  function getDailyCigs(date) {
    const ev = state.events.find((e) => e.date === date && e.bucket === 'cigs' && e.type === 'cig');
    return ev ? Math.max(0, Number(ev.value) || 0) : 0;
  }

  function hasSmokeFreeBadge(date) {
    return state.events.some((e) => e.date === date && e.bucket === 'cigs' && e.type === 'smoke_free');
  }

  function syncCigExpense(date, count) {
    const finId = `fin_cig_${date}`;
    const price = Math.max(0, Number(state.settings.cigPrice ?? 25) || 0);
    const total = Math.round(count * price * 100) / 100;
    const idx = state.finances.findIndex((f) => f.id === finId);
    if (count <= 0 || total <= 0) {
      if (idx !== -1) state.finances.splice(idx, 1);
      return;
    }
    const cur = state.settings.currency || '₹';
    const note = `Sutta (${count} × ${cur}${price})`;
    if (idx !== -1) {
      state.finances[idx].amount = total;
      state.finances[idx].note = note;
      state.finances[idx].date = date;
      state.finances[idx].autoSource = 'cig';
    } else {
      state.finances.unshift({
        id: finId,
        date,
        kind: 'expense',
        amount: total,
        category: 'Fun',
        note,
        autoSource: 'cig',
      });
    }
  }

  function setDailyCigs(date, count) {
    const n = Math.max(0, Math.round(Number(count) || 0));
    const idx = state.events.findIndex((e) => e.date === date && e.bucket === 'cigs' && e.type === 'cig');
    // Remove smoke-free badge if smoking logged
    if (n > 0) {
      state.events = state.events.filter((e) => !(e.date === date && e.bucket === 'cigs' && e.type === 'smoke_free'));
    }
    if (n === 0) {
      if (idx !== -1) state.events.splice(idx, 1);
      syncCigExpense(date, 0);
      save();
      return;
    }
    const price = Math.max(0, Number(state.settings.cigPrice ?? 25) || 0);
    const cur = state.settings.currency || '₹';
    const cost = Math.round(n * price);
    const label = n === 1 ? `1 cig (${cur}${cost})` : `${n} cigs (${cur}${cost})`;
    if (idx !== -1) {
      state.events[idx].value = n;
      state.events[idx].label = label;
      state.events[idx].timestamp = Date.now();
    } else {
      state.events.push({
        id: uid('ev'),
        date,
        timestamp: Date.now(),
        bucket: 'cigs',
        type: 'cig',
        label,
        value: n,
        unit: 'cigs',
      });
    }
    syncCigExpense(date, n);
    save();
  }

  function addCigs(date, delta) {
    setDailyCigs(date, getDailyCigs(date) + delta);
  }

  function setSmokeFree(date) {
    state.events = state.events.filter((e) => !(e.date === date && e.bucket === 'cigs' && e.type === 'cig'));
    syncCigExpense(date, 0);
    const existing = state.events.find((e) => e.date === date && e.bucket === 'cigs' && e.type === 'smoke_free');
    if (existing) {
      state.events = state.events.filter((e) => e.id !== existing.id);
    } else {
      state.events.push({
        id: uid('ev'),
        date,
        timestamp: Date.now(),
        bucket: 'cigs',
        type: 'smoke_free',
        label: 'Smoke-free',
        value: 0,
      });
    }
    save();
  }

  function extractSafeUrl(text) {
    const m = String(text || '').match(/https?:\/\/[^\s"'<>]+/i);
    if (!m) return '';
    try {
      const u = new URL(m[0]);
      return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
    } catch {
      return '';
    }
  }

  // ---- Brain Food ----
  function addBrainNote({ date, title, kind = 'Book', status = 'Reading', note = '', url = '' }) {
    const id = uid('br');
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) return;
    const cleanUrl = extractSafeUrl(url || note || cleanTitle);
    const d = date || dateKey();
    state.brainNotes.unshift({ id, date: d, title: cleanTitle, kind, status, note: note.trim(), url: cleanUrl });
    // Queue items don't drop a calendar dot until actually read/completed
    if (status !== 'Queue') {
      state.events.push({
        id: uid('ev'),
        date: d,
        timestamp: Date.now(),
        bucket: 'brain',
        type: 'brain',
        label: cleanTitle,
        refTable: 'brainNotes',
        refId: id,
      });
    }
    save();
  }

  function bulkAddBrainQueue(rawText) {
    const lines = String(rawText || '').split(/\n+/).map((l) => l.trim()).filter(Boolean);
    let added = 0;
    const d = dateKey();
    for (const line of lines) {
      const cleanUrl = extractSafeUrl(line);
      let title = line;
      if (cleanUrl && line.includes(' ')) {
        title = line.replace(cleanUrl, '').replace(/[-–|:]+\s*$/, '').trim() || cleanUrl;
      }
      const kind = /youtu\.?be|vimeo/i.test(cleanUrl || line) ? 'Video'
        : /podcast|spotify/i.test(cleanUrl || line) ? 'Podcast'
        : cleanUrl ? 'Article'
        : 'Article';
      state.brainNotes.push({
        id: uid('br'),
        date: d,
        title: title.slice(0, 140),
        kind,
        status: 'Queue',
        note: '',
        url: cleanUrl,
      });
      added++;
    }
    if (added > 0) save();
    return added;
  }

  function getBrainSuggestions() {
    const reading = state.brainNotes.filter((b) => b.status === 'Reading');
    const queued = state.brainNotes.filter((b) => b.status === 'Queue');
    return [...reading, ...queued];
  }

  function getBrainPick(date = dateKey(), skipOffset = 0) {
    const pool = getBrainSuggestions();
    if (!pool.length) return null;
    const d = parseDateKey(date);
    const dayNum = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    const idx = ((dayNum + skipOffset) % pool.length + pool.length) % pool.length;
    return { item: pool[idx], index: idx + 1, total: pool.length };
  }

  function completeBrainNote(id, date = dateKey()) {
    const item = state.brainNotes.find((b) => b.id === id);
    if (!item) return;
    item.status = 'Done';
    item.completedDate = date;
    const alreadyDot = state.events.some((e) => e.date === date && e.bucket === 'brain' && e.refTable === 'brainNotes' && e.refId === id);
    if (!alreadyDot) {
      state.events.push({
        id: uid('ev'),
        date,
        timestamp: Date.now(),
        bucket: 'brain',
        type: 'brain',
        label: `Read: ${item.title}`,
        refTable: 'brainNotes',
        refId: id,
      });
    }
    save();
  }

  function updateBrainStatus(id, status) {
    const item = state.brainNotes.find((b) => b.id === id);
    if (!item) return;
    item.status = status;
    save();
  }

  function deleteBrainNote(id) {
    state.brainNotes = state.brainNotes.filter((b) => b.id !== id);
    state.events = state.events.filter((e) => !(e.refTable === 'brainNotes' && e.refId === id));
    save();
  }

  // ---- Sex Life / Dating ----
  function addSocialEntry({ date, kind = 'outreach', count = 1, title = '', note = '' }) {
    const id = uid('soc');
    const c = Math.max(1, Math.round(Number(count) || 1));
    const labels = {
      outreach: c > 1 ? `${c} outreach` : '1 outreach',
      date: title ? `Date: ${title}` : 'Date',
      match: title ? `Match: ${title}` : 'Match',
      checkin: 'Weekly check-in',
    };
    const label = title && kind === 'outreach' ? `${labels.outreach} · ${title}` : (labels[kind] || title || 'Social');
    state.socialEntries.unshift({ id, date: date || dateKey(), kind, count: c, title: title.trim(), note: note.trim() });
    state.events.push({
      id: uid('ev'),
      date: date || dateKey(),
      timestamp: Date.now(),
      bucket: 'sex',
      type: kind,
      label,
      value: c,
      refTable: 'socialEntries',
      refId: id,
    });
    save();
  }

  function deleteSocialEntry(id) {
    state.socialEntries = state.socialEntries.filter((s) => s.id !== id);
    state.events = state.events.filter((e) => !(e.refTable === 'socialEntries' && e.refId === id));
    save();
  }

  // ---- Job ----
  function addJobAppCount(date, count = 1, label = '') {
    const c = Math.max(1, Math.round(Number(count) || 1));
    const text = label || (c === 1 ? '1 job app' : `${c} job apps`);
    addEvent({ date, bucket: 'job', type: 'job_app', label: text, value: c, unit: 'apps' });
  }

  function addJob({ company, role, stage = 'Applied', appliedDate, followUpDate = '', note = '' }) {
    const id = uid('job');
    const d = appliedDate || dateKey();
    state.jobs.unshift({
      id,
      company: String(company || '').trim(),
      role: String(role || '').trim(),
      stage,
      appliedDate: d,
      followUpDate,
      note: note.trim(),
    });
    state.events.push({
      id: uid('ev'),
      date: d,
      timestamp: Date.now(),
      bucket: 'job',
      type: 'job_pipeline',
      label: `${stage}: ${company || role}`,
      value: 1,
      refTable: 'jobs',
      refId: id,
    });
    save();
  }

  function updateJobStage(id, stage) {
    const item = state.jobs.find((j) => j.id === id);
    if (!item) return;
    item.stage = stage;
    const d = dateKey();
    if (stage === 'Interview' || stage === 'Offer') {
      state.events.push({
        id: uid('ev'),
        date: d,
        timestamp: Date.now(),
        bucket: 'job',
        type: 'job_stage',
        label: `${stage}: ${item.company}`,
        value: 1,
      });
    }
    save();
  }

  function deleteJob(id) {
    state.jobs = state.jobs.filter((j) => j.id !== id);
    state.events = state.events.filter((e) => !(e.refTable === 'jobs' && e.refId === id));
    save();
  }

  // ---- Side Hustle (thesecondorder) ----
  function addHustleItem({ title, kind = 'weekly', note = '' }) {
    const clean = String(title || '').trim();
    if (!clean) return;
    state.hustleItems.unshift({
      id: uid('tso'),
      title: clean,
      kind,
      done: false,
      weekKey: weekKey(),
      note: note.trim(),
    });
    save();
  }

  function toggleHustleItem(id) {
    const item = state.hustleItems.find((h) => h.id === id);
    if (!item) return;
    item.done = !item.done;
    if (item.done) {
      addEvent({
        date: dateKey(),
        bucket: 'hustle',
        type: 'hustle',
        label: `TSO: ${item.title}`,
        value: 1,
      });
      return;
    }
    save();
  }

  function deleteHustleItem(id) {
    state.hustleItems = state.hustleItems.filter((h) => h.id !== id);
    save();
  }

  // ---- Finances ----
  function addFinance({ date, kind = 'expense', amount, category = 'Other', note = '' }) {
    const amt = Math.round((Number(amount) || 0) * 100) / 100;
    if (amt <= 0) return;
    const id = uid('fin');
    const d = date || dateKey();
    state.finances.unshift({
      id,
      date: d,
      kind,
      amount: amt,
      category: category || 'Other',
      note: note.trim(),
    });
    const prefix = kind === 'income' ? '+' : kind === 'saving' ? 'Saved ' : '';
    const cur = state.settings.currency || '₹';
    const shortNote = note.trim() || category;
    state.events.push({
      id: uid('ev'),
      date: d,
      timestamp: Date.now(),
      bucket: 'finance',
      type: kind,
      label: `${prefix}${formatMoney(amt, cur)} ${shortNote}`,
      value: amt,
      refTable: 'finances',
      refId: id,
    });
    save();
  }

  function deleteFinance(id) {
    state.finances = state.finances.filter((f) => f.id !== id);
    state.events = state.events.filter((e) => !(e.refTable === 'finances' && e.refId === id));
    save();
  }

  // ---- Tasks (Daily / Weekly / Once) ----
  function getTaskPeriodKey(task, date = dateKey()) {
    if (task.scope === 'daily') return date;
    if (task.scope === 'weekly') return weekKey(date);
    return 'once';
  }

  function isTaskDone(task, date = dateKey()) {
    const key = getTaskPeriodKey(task, date);
    return Array.isArray(task.completedKeys) && task.completedKeys.includes(key);
  }

  function addTask({ title, scope = 'daily', bucket = 'health' }) {
    const clean = String(title || '').trim();
    if (!clean) return;
    state.tasks.push({
      id: uid('tsk'),
      title: clean,
      scope,
      bucket,
      completedKeys: [],
    });
    save();
  }

  function toggleTask(id, date = dateKey()) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    if (!Array.isArray(t.completedKeys)) t.completedKeys = [];
    const key = getTaskPeriodKey(t, date);
    if (t.completedKeys.includes(key)) {
      t.completedKeys = t.completedKeys.filter((k) => k !== key);
    } else {
      t.completedKeys.push(key);
      state.events.push({
        id: uid('ev'),
        date,
        timestamp: Date.now(),
        bucket: t.bucket || 'health',
        type: 'task',
        label: t.title,
        value: 1,
      });
    }
    save();
  }

  function deleteTask(id) {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    save();
  }

  // ---- 2027 Milestones ----
  function addMilestone({ quarter = 'Q1', bucket = 'health', title, targetDate = '' }) {
    const clean = String(title || '').trim();
    if (!clean) return;
    state.milestones.push({
      id: uid('ms'),
      quarter,
      bucket,
      title: clean,
      targetDate,
      done: false,
    });
    save();
  }

  function toggleMilestone(id) {
    const m = state.milestones.find((x) => x.id === id);
    if (!m) return;
    m.done = !m.done;
    save();
  }

  function deleteMilestone(id) {
    state.milestones = state.milestones.filter((m) => m.id !== id);
    save();
  }

  // ---- Settings & Presets ----
  function updateSettings(patch) {
    state.settings = { ...state.settings, ...patch };
    save();
  }

  function updateCurrentRole(patch) {
    state.settings.currentRole = { ...state.settings.currentRole, ...patch };
    save();
  }

  function addPreset({ bucket, label, type = 'habit', value = 1 }) {
    const clean = String(label || '').trim();
    if (!clean) return;
    state.presets.push({ id: uid('p'), bucket, label: clean, type, value });
    save();
  }

  function deletePreset(id) {
    state.presets = state.presets.filter((p) => p.id !== id);
    save();
  }

  // ---- Streaks & Consistency ----
  function getLoggedDateSet(filterBuckets = null) {
    const set = new Set();
    for (const e of state.events) {
      if (filterBuckets && filterBuckets.size > 0 && !filterBuckets.has(e.bucket)) continue;
      set.add(e.date);
    }
    return set;
  }

  function getLoggingStreak(filterBuckets = null) {
    const logged = getLoggedDateSet(filterBuckets);
    const today = dateKey();
    let cursor = logged.has(today) ? today : addDays(today, -1);
    let streak = 0;
    while (logged.has(cursor)) {
      streak++;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  function getSmokeFreeStreak() {
    // Counts consecutive logged days (with any activity or smoke-free badge) ending today/yesterday with 0 cigs
    const loggedAll = getLoggedDateSet(null);
    const today = dateKey();
    let cursor = loggedAll.has(today) ? today : addDays(today, -1);
    let streak = 0;
    while (loggedAll.has(cursor)) {
      if (getDailyCigs(cursor) === 0) {
        streak++;
        cursor = addDays(cursor, -1);
      } else {
        break;
      }
    }
    return streak;
  }

  function getUnderCapStreak() {
    const cap = Number(state.settings.cigCap) || 0;
    const loggedAll = getLoggedDateSet(null);
    const today = dateKey();
    let cursor = loggedAll.has(today) ? today : addDays(today, -1);
    let streak = 0;
    while (loggedAll.has(cursor)) {
      if (getDailyCigs(cursor) <= cap) {
        streak++;
        cursor = addDays(cursor, -1);
      } else {
        break;
      }
    }
    return streak;
  }

  function getMonthConsistency(year, monthIdx, filterBuckets = null) {
    const prefix = `${year}-${pad(monthIdx + 1)}-`;
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const today = dateKey();
    const curY = Number(today.slice(0, 4));
    const curM = Number(today.slice(5, 7)) - 1;
    const curD = Number(today.slice(8, 10));

    let denom = daysInMonth;
    if (year === curY && monthIdx === curM) denom = curD;
    else if (year > curY || (year === curY && monthIdx > curM)) denom = daysInMonth;

    const logged = new Set();
    for (const e of state.events) {
      if (!e.date.startsWith(prefix)) continue;
      if (filterBuckets && filterBuckets.size > 0 && !filterBuckets.has(e.bucket)) continue;
      logged.add(e.date);
    }
    const count = logged.size;
    const pct = denom > 0 ? Math.min(100, Math.round((count / denom) * 100)) : 0;
    return { count, denom, daysInMonth, pct };
  }

  // ---- Backup & CSV Exports ----
  function exportBackupJSON() {
    state.settings.lastBackupAt = new Date().toISOString();
    save();
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const filename = `life-tracker-2027-${dateKey()}.json`;
    downloadBlob(blob, filename);
    return filename;
  }

  function validateImport(obj) {
    if (!obj || typeof obj !== 'object') return { ok: false, error: 'Invalid JSON file.' };
    if (!Array.isArray(obj.events) && !obj.settings) {
      return { ok: false, error: 'This file does not look like a 2027 Tracker backup.' };
    }
    return {
      ok: true,
      summary: {
        events: Array.isArray(obj.events) ? obj.events.length : 0,
        finances: Array.isArray(obj.finances) ? obj.finances.length : 0,
        jobs: Array.isArray(obj.jobs) ? obj.jobs.length : 0,
        weights: Array.isArray(obj.weights) ? obj.weights.length : 0,
        milestones: Array.isArray(obj.milestones) ? obj.milestones.length : 0,
        tasks: Array.isArray(obj.tasks) ? obj.tasks.length : 0,
      },
    };
  }

  function importBackupJSON(obj, mode = 'replace') {
    const incoming = mergeDefaults(obj);
    if (mode === 'replace') {
      state = incoming;
    } else {
      // Safe merge by ID
      const tables = ['events', 'presets', 'weights', 'workouts', 'brainNotes', 'socialEntries', 'jobs', 'hustleItems', 'finances', 'tasks', 'milestones'];
      for (const t of tables) {
        const map = new Map();
        for (const r of state[t]) map.set(r.id, r);
        for (const r of incoming[t]) map.set(r.id, r);
        state[t] = Array.from(map.values());
      }
      state.weights.sort((a, b) => a.date.localeCompare(b.date));
      state.settings = { ...state.settings, ...incoming.settings };
    }
    save();
  }

  function csvEscape(v) {
    let s = String(v ?? '');
    // Mitigate CSV formula injection in Excel / Google Sheets
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  function exportFinancesCSV() {
    const rows = [['Date', 'Type', 'Category', 'Amount', 'Note']];
    for (const f of state.finances) {
      rows.push([f.date, f.kind, f.category, f.amount, f.note]);
    }
    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\n');
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `finances-${dateKey()}.csv`);
  }

  function exportJobsCSV() {
    const rows = [['Company', 'Role', 'Stage', 'Applied Date', 'Follow-Up Date', 'Note']];
    for (const j of state.jobs) {
      rows.push([j.company, j.role, j.stage, j.appliedDate, j.followUpDate, j.note]);
    }
    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\n');
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `job-pipeline-${dateKey()}.csv`);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function daysSinceBackup() {
    if (!state.settings.lastBackupAt) return null;
    const ms = Date.now() - new Date(state.settings.lastBackupAt).getTime();
    return Math.floor(ms / 86400000);
  }

  function resetAllData() {
    state = defaultState();
    save();
  }

  // Expose public API
  window.Store = {
    BUCKETS,
    BUCKET_MAP,
    JOB_STAGES,
    FINANCE_CATEGORIES,
    uid,
    dateKey,
    parseDateKey,
    addDays,
    monthKey,
    weekKey,
    formatDatePretty,
    formatShortDate,
    formatMoney,
    escapeHtml,
    getState,
    subscribe,
    snapshot,
    restoreSnapshot,
    addEvent,
    removeEvent,
    getEventsByDate,
    hasHabitOnDate,
    togglePreset,
    getDailyNumericTotal,
    addCalories,
    addProtein,
    addWater,
    toggleHealthHabit,
    addWorkout,
    deleteWorkout,
    logWeight,
    deleteWeight,
    getDailyCigs,
    hasSmokeFreeBadge,
    setDailyCigs,
    addCigs,
    setSmokeFree,
    addBrainNote,
    bulkAddBrainQueue,
    getBrainSuggestions,
    getBrainPick,
    completeBrainNote,
    updateBrainStatus,
    deleteBrainNote,
    addSocialEntry,
    deleteSocialEntry,
    addJobAppCount,
    addJob,
    updateJobStage,
    deleteJob,
    addHustleItem,
    toggleHustleItem,
    deleteHustleItem,
    addFinance,
    deleteFinance,
    getTaskPeriodKey,
    isTaskDone,
    addTask,
    toggleTask,
    deleteTask,
    addMilestone,
    toggleMilestone,
    deleteMilestone,
    updateSettings,
    updateCurrentRole,
    addPreset,
    deletePreset,
    getLoggingStreak,
    getSmokeFreeStreak,
    getUnderCapStreak,
    getMonthConsistency,
    exportBackupJSON,
    validateImport,
    importBackupJSON,
    exportFinancesCSV,
    exportJobsCSV,
    daysSinceBackup,
    resetAllData,
  };
})();
