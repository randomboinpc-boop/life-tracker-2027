/**
 * 2027 Life & Goal Tracker — Google Sheets Sync Backend (Apps Script)
 *
 * SETUP (2 minutes, 100% free, zero third-party servers):
 * 1. Create a blank private Google Sheet (e.g. "2027 Life Tracker").
 * 2. Open Extensions -> Apps Script, replace Code.gs with this file, and Save.
 * 3. Change SYNC_TOKEN below to your own random secret string (20+ chars).
 * 4. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone   (requests without SYNC_TOKEN are rejected!)
 * 5. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and paste URL + SYNC_TOKEN into your phone app: Settings -> Google Sheets Sync.
 */

// CHANGE THIS to your own secret phrase/token (or set Script Property SYNC_TOKEN).
const DEFAULT_SYNC_TOKEN = 'CHANGE-ME-TO-A-LONG-RANDOM-SECRET';

const CHUNK_SIZE = 40000; // safely below Google Sheets 50,000-char cell limit

function getToken_() {
  const prop = PropertiesService.getScriptProperties().getProperty('SYNC_TOKEN');
  return (prop || DEFAULT_SYNC_TOKEN || '').trim();
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Safe health check only — never expose data over GET.
function doGet() {
  return jsonOut_({ ok: true, app: '2027 Life Tracker Sync', note: 'Use POST with token.' });
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const req = JSON.parse(raw);

    const expected = getToken_();
    if (!expected || expected === 'CHANGE-ME-TO-A-LONG-RANDOM-SECRET') {
      return jsonOut_({ ok: false, error: 'Set SYNC_TOKEN in Code.gs before deploying.' });
    }
    if (!req || req.token !== expected) {
      return jsonOut_({ ok: false, error: 'Unauthorized: invalid sync token.' });
    }

    const action = req.action || 'ping';
    if (action === 'ping') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      return jsonOut_({ ok: true, action: 'ping', sheetTitle: ss.getName(), serverTime: new Date().toISOString() });
    }

    if (action === 'push') {
      if (!req.state || typeof req.state !== 'object') {
        return jsonOut_({ ok: false, error: 'Missing state object.' });
      }
      const lock = LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        const updatedAt = new Date().toISOString();
        writeAllSheets_(req.state, updatedAt);
        return jsonOut_({ ok: true, action: 'push', updatedAt: updatedAt });
      } finally {
        lock.releaseLock();
      }
    }

    if (action === 'pull') {
      const res = readStateJson_();
      if (!res) {
        return jsonOut_({ ok: true, action: 'pull', empty: true, state: null, updatedAt: null });
      }
      return jsonOut_({ ok: true, action: 'pull', empty: false, state: res.state, updatedAt: res.updatedAt });
    }

    return jsonOut_({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

// Mitigate spreadsheet formula injection for user-supplied strings.
function safeCell_(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  const s = String(val);
  if (/^[=+\-@\t\r]/.test(s)) return "'" + s;
  return s;
}

function writeSheet_(ss, name, headers, rows) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  sh.clearContents();
  const data = [headers].concat(rows);
  if (data.length > 0 && headers.length > 0) {
    sh.getRange(1, 1, data.length, headers.length).setValues(data);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
}

function writeAllSheets_(state, updatedAt) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const s = state.settings || {};

  const events = Array.isArray(state.events) ? state.events : [];
  const weights = Array.isArray(state.weights) ? state.weights : [];
  const workouts = Array.isArray(state.workouts) ? state.workouts : [];
  const finances = Array.isArray(state.finances) ? state.finances : [];
  const jobs = Array.isArray(state.jobs) ? state.jobs : [];
  const brain = Array.isArray(state.brainNotes) ? state.brainNotes : [];
  const social = Array.isArray(state.socialEntries) ? state.socialEntries : [];
  const hustle = Array.isArray(state.hustleItems) ? state.hustleItems : [];
  const tasks = Array.isArray(state.tasks) ? state.tasks : [];
  const milestones = Array.isArray(state.milestones) ? state.milestones : [];

  const today = updatedAt.slice(0, 10);
  const curMonth = today.slice(0, 7);
  const monthInc = finances.filter(f => String(f.date || '').startsWith(curMonth) && f.kind === 'income').reduce((a, b) => a + (Number(b.amount) || 0), 0);
  const monthExp = finances.filter(f => String(f.date || '').startsWith(curMonth) && f.kind === 'expense').reduce((a, b) => a + (Number(b.amount) || 0), 0);
  const monthSav = finances.filter(f => String(f.date || '').startsWith(curMonth) && f.kind === 'saving').reduce((a, b) => a + (Number(b.amount) || 0), 0);
  const latestWt = weights.length ? weights[weights.length - 1].kg : (s.weightBaseline || '');
  const todayCigs = events.filter(e => e.date === today && e.bucket === 'cigs' && e.type === 'cig').reduce((a, b) => a + (Number(b.value) || 0), 0);
  const activeJobs = jobs.filter(j => j.stage !== 'Rejected').length;
  const msDone = milestones.filter(m => m.done).length;

  writeSheet_(ss, 'Summary', ['Metric', 'Value'], [
    ['Last Synced (UTC)', updatedAt],
    ['Total Dot Events', events.length],
    ['Current Weight (kg)', latestWt],
    ['Baseline Weight (kg)', s.weightBaseline || ''],
    ['Target Weight (kg)', s.weightTarget || ''],
    ['Daily Cigarette Cap', s.cigCap !== undefined ? s.cigCap : ''],
    ['Logged Cigs (UTC today)', todayCigs],
    ['Calorie Target (kcal)', s.calorieTarget || ''],
    ['Protein Target (g)', s.proteinTarget || ''],
    ['RO Water Goal', s.waterTarget || ''],
    ['Month Income', monthInc],
    ['Month Expenses', monthExp],
    ['Month Saved / Invested', monthSav],
    ['Active Career Pipeline', activeJobs],
    ['Open Side Project Items', hustle.filter(h => !h.done).length],
    ['2027 Milestones Done', msDone + ' / ' + milestones.length],
  ]);

  writeSheet_(ss, 'Events', ['ID', 'Date', 'Bucket', 'Type', 'Label', 'Value', 'Unit', 'Note'],
    events.map(e => [safeCell_(e.id), safeCell_(e.date), safeCell_(e.bucket), safeCell_(e.type), safeCell_(e.label), e.value === null || e.value === undefined ? '' : safeCell_(e.value), safeCell_(e.unit || ''), safeCell_(e.note || '')])
  );

  writeSheet_(ss, 'Weights', ['ID', 'Date', 'Weight (kg)'],
    weights.map(w => [safeCell_(w.id), safeCell_(w.date), Number(w.kg) || 0])
  );

  writeSheet_(ss, 'Workouts', ['ID', 'Date', 'Title', 'Minutes', 'Note'],
    workouts.map(w => [safeCell_(w.id), safeCell_(w.date), safeCell_(w.title), Number(w.minutes) || 0, safeCell_(w.note || '')])
  );

  writeSheet_(ss, 'Finances', ['ID', 'Date', 'Type', 'Category', 'Amount', 'Note'],
    finances.map(f => [safeCell_(f.id), safeCell_(f.date), safeCell_(f.kind), safeCell_(f.category), Number(f.amount) || 0, safeCell_(f.note || '')])
  );

  writeSheet_(ss, 'Career', ['ID', 'Company', 'Role', 'Stage', 'Applied Date', 'Follow-Up', 'Note'],
    jobs.map(j => [safeCell_(j.id), safeCell_(j.company), safeCell_(j.role || ''), safeCell_(j.stage), safeCell_(j.appliedDate || ''), safeCell_(j.followUpDate || ''), safeCell_(j.note || '')])
  );

  writeSheet_(ss, 'BrainFood', ['ID', 'Date', 'Title', 'Kind', 'Status', 'Note'],
    brain.map(b => [safeCell_(b.id), safeCell_(b.date), safeCell_(b.title), safeCell_(b.kind || ''), safeCell_(b.status || ''), safeCell_(b.note || '')])
  );

  writeSheet_(ss, 'Social', ['ID', 'Date', 'Kind', 'Count', 'Title', 'Note'],
    social.map(x => [safeCell_(x.id), safeCell_(x.date), safeCell_(x.kind || ''), Number(x.count) || 1, safeCell_(x.title || ''), safeCell_(x.note || '')])
  );

  writeSheet_(ss, 'SideProject', ['ID', 'Title', 'Kind', 'Done', 'Week', 'Note'],
    hustle.map(h => [safeCell_(h.id), safeCell_(h.title), safeCell_(h.kind || ''), !!h.done, safeCell_(h.weekKey || ''), safeCell_(h.note || '')])
  );

  writeSheet_(ss, 'Tasks', ['ID', 'Title', 'Scope', 'Bucket', 'Completed Keys'],
    tasks.map(t => [safeCell_(t.id), safeCell_(t.title), safeCell_(t.scope), safeCell_(t.bucket), safeCell_(Array.isArray(t.completedKeys) ? t.completedKeys.join(', ') : '')])
  );

  writeSheet_(ss, 'Milestones', ['ID', 'Quarter', 'Bucket', 'Title', 'Target Date', 'Done'],
    milestones.map(m => [safeCell_(m.id), safeCell_(m.quarter), safeCell_(m.bucket), safeCell_(m.title), safeCell_(m.targetDate || ''), !!m.done])
  );

  // Lossless state backup stored in chunks (never touches formula parsing)
  const jsonStr = JSON.stringify(state);
  const chunks = [];
  for (let i = 0; i < jsonStr.length; i += CHUNK_SIZE) {
    chunks.push([i / CHUNK_SIZE, "'" + jsonStr.slice(i, i + CHUNK_SIZE)]);
  }
  if (!chunks.length) chunks.push([0, "'{}"]);
  let sh = ss.getSheetByName('State_JSON');
  if (!sh) sh = ss.insertSheet('State_JSON');
  sh.clearContents();
  sh.getRange(1, 1, 1, 3).setValues([['UpdatedAt', updatedAt, chunks.length]]).setFontWeight('bold');
  sh.getRange(2, 1, chunks.length, 2).setValues(chunks);
  sh.hideSheet();
}

function readStateJson_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('State_JSON');
  if (!sh) return null;
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return null;
  const meta = sh.getRange(1, 1, 1, 3).getValues()[0];
  const updatedAt = String(meta[1] || '');
  const vals = sh.getRange(2, 2, lastRow - 1, 1).getValues();
  const jsonStr = vals.map(r => {
    const s = String(r[0] || '');
    return s.startsWith("'") ? s.slice(1) : s;
  }).join('');
  if (!jsonStr) return null;
  return { state: JSON.parse(jsonStr), updatedAt: updatedAt };
}
