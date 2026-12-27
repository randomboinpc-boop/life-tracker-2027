// Main application controller (zero external dependencies)
(function () {
  const S = window.Store;
  const V = window.Views;
  const P = window.Parser;

  const today = S.dateKey();
  const ui = {
    tab: 'today', // 'today' | 'calendar' | 'buckets' | 'tasks' | 'timeline'
    activeBucket: null, // null or bucket id
    dailyDate: today,
    calYear: Number(today.slice(0, 4)),
    calMonth: Number(today.slice(5, 7)) - 1,
    selectedDate: today,
    filterBuckets: new Set(),
    taskScope: 'daily',
    timelineQuarter: 'ALL',
    tlMode: 'milestones',
    finMonth: S.monthKey(today),
    finKind: 'expense',
    finQuery: '',
    brainStatus: 'All',
    brainQuery: '',
    brainSkip: 0,
    jobStage: 'All',
    qlDate: today,
    qlDraft: [],
    sheet: null, // { type: 'day'|'settings'|'import'|'ai', date?: string }
    pendingImport: null,
    aiMode: 'summarize',
    aiStyle: 'listicle',
    aiInput: '',
    aiQuestion: '',
    aiBusy: false,
    aiError: '',
    aiResult: null,
  };

  // DOM refs
  const mainEl = document.getElementById('main-view');
  const titleEl = document.getElementById('header-title');
  const subtitleEl = document.getElementById('header-subtitle');
  const backBtn = document.getElementById('header-back-btn');
  const settingsBtn = document.getElementById('settings-btn');
  const backupAlertBtn = document.getElementById('backup-alert-btn');
  const syncStatusBtn = document.getElementById('sync-status-btn');
  const aiBtn = document.getElementById('ai-btn');

  const qlForm = document.getElementById('quicklog-form');
  const qlInput = document.getElementById('quicklog-input');
  const qlPreview = document.getElementById('quicklog-preview');
  const qlSubmit = document.getElementById('quicklog-submit');
  const qlDateBtn = document.getElementById('quicklog-date-btn');
  const qlIcon = document.getElementById('quicklog-icon');

  const sheetBackdrop = document.getElementById('sheet-backdrop');
  const sheetTitle = document.getElementById('sheet-title');
  const sheetSubtitle = document.getElementById('sheet-subtitle');
  const sheetBody = document.getElementById('sheet-body');
  const sheetClose = document.getElementById('sheet-close');

  const toastEl = document.getElementById('toast');
  const toastText = document.getElementById('toast-text');
  const toastAction = document.getElementById('toast-action');
  const importInput = document.getElementById('import-file-input');

  let toastTimer = null;
  let undoSnapshot = null;

  // Populate static chrome icons
  backBtn.innerHTML = window.icon('back');
  settingsBtn.innerHTML = window.icon('settings');
  if (aiBtn) aiBtn.innerHTML = window.icon('spark');
  sheetClose.innerHTML = window.icon('x');
  qlIcon.innerHTML = window.icon('spark');
  document.querySelectorAll('.nav-icon').forEach((el) => {
    el.innerHTML = window.icon(el.dataset.icon);
  });

  function showToast(msg, onUndo = null) {
    clearTimeout(toastTimer);
    toastText.textContent = msg;
    if (onUndo) {
      undoSnapshot = onUndo;
      toastAction.classList.remove('hidden');
    } else {
      undoSnapshot = null;
      toastAction.classList.add('hidden');
    }
    toastEl.classList.remove('hidden');
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
      undoSnapshot = null;
    }, onUndo ? 5000 : 2600);
  }

  toastAction.addEventListener('click', () => {
    if (typeof undoSnapshot === 'function') {
      undoSnapshot();
      undoSnapshot = null;
      toastEl.classList.add('hidden');
      showToast('Undone');
    }
  });

  function updateHeader() {
    backBtn.classList.toggle('hidden', !(ui.tab === 'buckets' && ui.activeBucket));
    if (ui.tab === 'today') {
      titleEl.textContent = '2027 Tracker';
      subtitleEl.textContent = ui.dailyDate || S.dateKey();
    } else if (ui.tab === 'calendar') {
      titleEl.textContent = 'Dot Calendar';
      subtitleEl.textContent = 'Monthly streaks & dots';
    } else if (ui.tab === 'buckets' && ui.activeBucket) {
      const b = S.BUCKET_MAP[ui.activeBucket];
      titleEl.textContent = b ? b.name : 'Bucket';
      subtitleEl.textContent = (b && b.subtitle) || 'Focused tracker';
    } else if (ui.tab === 'buckets') {
      titleEl.textContent = 'Life Buckets';
      subtitleEl.textContent = '7 focused trackers';
    } else if (ui.tab === 'tasks') {
      titleEl.textContent = 'Tasks';
      subtitleEl.textContent = 'Daily & weekly checklist';
    } else if (ui.tab === 'timeline') {
      titleEl.textContent = '2027 Timeline';
      subtitleEl.textContent = 'Q1 – Q4 milestones';
    }

    const st = S.getState();
    const dBackup = S.daysSinceBackup();
    const needsBackup = st.events.length >= 5 && (dBackup === null || dBackup >= 7);
    backupAlertBtn.classList.toggle('hidden', !needsBackup);

    updateSyncPill();

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === ui.tab);
    });

    qlDateBtn.textContent = S.formatShortDate(ui.qlDate);
  }

  function renderMain() {
    updateHeader();
    if (ui.tab === 'today') {
      mainEl.innerHTML = V.renderDayPage(ui);
    } else if (ui.tab === 'calendar') {
      mainEl.innerHTML = V.renderCalendar(ui);
    } else if (ui.tab === 'buckets') {
      if (!ui.activeBucket) mainEl.innerHTML = V.renderBucketsOverview();
      else if (ui.activeBucket === 'health') mainEl.innerHTML = V.renderHealthView();
      else if (ui.activeBucket === 'cigs') mainEl.innerHTML = V.renderCigsView();
      else if (ui.activeBucket === 'brain') mainEl.innerHTML = V.renderBrainView(ui);
      else if (ui.activeBucket === 'sex') mainEl.innerHTML = V.renderSexView();
      else if (ui.activeBucket === 'job') mainEl.innerHTML = V.renderJobView(ui);
      else if (ui.activeBucket === 'hustle') mainEl.innerHTML = V.renderHustleView();
      else if (ui.activeBucket === 'finance') mainEl.innerHTML = V.renderFinanceView(ui);
    } else if (ui.tab === 'tasks') {
      mainEl.innerHTML = V.renderTasksView(ui);
    } else if (ui.tab === 'timeline') {
      mainEl.innerHTML = V.renderTimelineView(ui);
    }
  }

  function openSheet(sheet) {
    ui.sheet = sheet;
    renderSheet();
    sheetBackdrop.classList.remove('hidden');
  }

  function renderSheet() {
    if (!ui.sheet) return;
    if (ui.sheet.type === 'day') {
      const dk = ui.sheet.date;
      sheetTitle.textContent = S.formatDatePretty(dk);
      sheetSubtitle.textContent = dk;
      sheetSubtitle.classList.remove('hidden');
      sheetBody.innerHTML = V.renderDayDrawer(dk);
    } else if (ui.sheet.type === 'settings') {
      sheetTitle.textContent = 'Settings & Backup';
      sheetSubtitle.textContent = 'Stored strictly on this device';
      sheetSubtitle.classList.remove('hidden');
      sheetBody.innerHTML = V.renderSettingsSheet();
    } else if (ui.sheet.type === 'import' && ui.pendingImport) {
      sheetTitle.textContent = 'Import Backup';
      sheetSubtitle.textContent = 'Choose how to restore your JSON file';
      sheetSubtitle.classList.remove('hidden');
      sheetBody.innerHTML = V.renderImportPreview(ui.pendingImport.summary);
    } else if (ui.sheet.type === 'ai') {
      sheetTitle.textContent = 'AI Assistant';
      sheetSubtitle.textContent = 'Summarize videos · ask your calendar';
      sheetSubtitle.classList.remove('hidden');
      sheetBody.innerHTML = V.renderAISheet(ui);
    }
  }

  function closeSheet() {
    ui.sheet = null;
    sheetBackdrop.classList.add('hidden');
  }

  function updateSyncPill() {
    if (!syncStatusBtn || !window.Sync) return;
    const ss = window.Sync.getStatus();
    if (!ss.configured) {
      syncStatusBtn.classList.add('hidden');
      return;
    }
    syncStatusBtn.classList.remove('hidden', 'dirty', 'syncing', 'error');
    let label = 'Synced';
    if (ss.state === 'syncing') {
      syncStatusBtn.classList.add('syncing');
      label = 'Sync…';
    } else if (ss.lastError) {
      syncStatusBtn.classList.add('error');
      label = 'Sync!';
    } else if (ss.dirty) {
      syncStatusBtn.classList.add('dirty');
      label = 'Pending';
    }
    syncStatusBtn.innerHTML = `<span class="s-dot"></span>${label}`;
  }

  let suppressAutoPush = false;

  // Re-render on store changes
  S.subscribe(() => {
    renderMain();
    if (ui.sheet && ui.sheet.type !== 'import') renderSheet();
    if (!suppressAutoPush && window.Sync) {
      window.Sync.schedulePush(S.getState);
    }
  });

  if (window.Sync) {
    window.Sync.subscribe(() => {
      updateSyncPill();
      if (ui.sheet && ui.sheet.type === 'settings') {
        const active = document.activeElement;
        const editingSync = active && active.closest && active.closest('#sync-config-form');
        if (!editingSync) renderSheet();
      }
    });
  }

  // ---- Quick-Log Logic ----
  function renderQuickLogPreview() {
    if (!ui.qlDraft.length) {
      qlPreview.classList.add('hidden');
      qlPreview.innerHTML = '';
      qlSubmit.disabled = true;
      return;
    }
    qlSubmit.disabled = false;
    qlPreview.classList.remove('hidden');
    qlPreview.innerHTML = ui.qlDraft.map((item, idx) => {
      const b = S.BUCKET_MAP[item.bucket] || { color: '#A1A1AA', short: '' };
      return `
        <span class="preview-chip" data-ql-cycle="${idx}" title="Tap to change bucket">
          <span class="chip-dot" style="background:${b.color}"></span>
          <span>${S.escapeHtml(item.display)}</span>
          <span class="pc-x" data-ql-drop="${idx}" aria-label="Remove">×</span>
        </span>
      `;
    }).join('');
  }

  qlInput.addEventListener('input', () => {
    ui.qlDraft = P.parseInput(qlInput.value, S.getState().presets);
    renderQuickLogPreview();
  });

  qlPreview.addEventListener('click', (e) => {
    const dropEl = e.target.closest('[data-ql-drop]');
    if (dropEl) {
      e.stopPropagation();
      ui.qlDraft.splice(Number(dropEl.dataset.qlDrop), 1);
      renderQuickLogPreview();
      return;
    }
    const cycleEl = e.target.closest('[data-ql-cycle]');
    if (cycleEl) {
      const idx = Number(cycleEl.dataset.qlCycle);
      const item = ui.qlDraft[idx];
      if (!item) return;
      const curIdx = S.BUCKETS.findIndex((b) => b.id === item.bucket);
      const nextBucket = S.BUCKETS[(curIdx + 1) % S.BUCKETS.length].id;
      item.bucket = nextBucket;
      if (item.type !== 'custom') item.type = 'custom';
      renderQuickLogPreview();
    }
  });

  qlDateBtn.addEventListener('click', () => {
    const t = S.dateKey();
    const y = S.addDays(t, -1);
    if (ui.qlDate === t) ui.qlDate = y;
    else if (ui.qlDate === y && ui.selectedDate !== t && ui.selectedDate !== y) ui.qlDate = ui.selectedDate;
    else ui.qlDate = t;
    qlDateBtn.textContent = S.formatShortDate(ui.qlDate);
    showToast(`Quick-Log date: ${S.formatShortDate(ui.qlDate)}`);
  });

  function commitQuickLog(items, dk) {
    for (const it of items) {
      if (it.type === 'cig') S.addCigs(dk, it.value);
      else if (it.type === 'smoke_free') S.setSmokeFree(dk);
      else if (it.type === 'calories') S.addCalories(dk, it.value, it.note || '');
      else if (it.type === 'protein') S.addProtein(dk, it.value);
      else if (it.type === 'water') S.addWater(dk, it.value || 1);
      else if (it.type === 'weight') S.logWeight(dk, it.value);
      else if (it.type === 'workout') S.addWorkout(dk, it.title || it.label, it.value || 30, it.note || '');
      else if (it.type === 'finance') S.addFinance({ date: dk, kind: it.kind, amount: it.amount, category: it.category, note: it.note });
      else if (it.type === 'job_app') S.addJobAppCount(dk, it.value || 1, it.label);
      else if (it.type === 'job_pipeline') S.addJob({ company: it.company, role: it.role || '', stage: it.stage || 'Applied', appliedDate: dk });
      else if (it.type === 'brain') S.addBrainNote({ date: dk, title: it.title || it.label, kind: it.kind || 'Book', status: 'Reading' });
      else if (it.type === 'outreach' || it.type === 'date' || it.type === 'match' || it.type === 'checkin') {
        S.addSocialEntry({ date: dk, kind: it.type, count: it.value || 1, title: it.title || '' });
      } else if (it.type === 'hustle') {
        S.addEvent({ date: dk, bucket: 'hustle', type: 'hustle', label: it.label, value: 1 });
      } else {
        S.addEvent({ date: dk, bucket: it.bucket, type: it.type || 'custom', label: it.label, value: it.value ?? 1 });
      }
    }
  }

  qlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!ui.qlDraft.length) return;
    const snap = S.snapshot();
    const count = ui.qlDraft.length;
    const targetDate = ui.qlDate;
    commitQuickLog(ui.qlDraft, targetDate);
    ui.selectedDate = targetDate;
    ui.calYear = Number(targetDate.slice(0, 4));
    ui.calMonth = Number(targetDate.slice(5, 7)) - 1;
    ui.qlDraft = [];
    qlInput.value = '';
    qlInput.blur();
    renderQuickLogPreview();
    renderMain();
    showToast(`Logged ${count} dot${count > 1 ? 's' : ''} → ${S.formatShortDate(targetDate)}`, () => S.restoreSnapshot(snap));
  });

  // ---- Header & Nav ----
  document.querySelector('.bottom-nav').addEventListener('click', (e) => {
    const btn = e.target.closest('.nav-btn');
    if (!btn) return;
    ui.tab = btn.dataset.tab;
    if (ui.tab !== 'buckets') ui.activeBucket = null;
    else ui.activeBucket = null;
    window.scrollTo({ top: 0 });
    renderMain();
  });

  backBtn.addEventListener('click', () => {
    ui.activeBucket = null;
    window.scrollTo({ top: 0 });
    renderMain();
  });

  settingsBtn.addEventListener('click', () => openSheet({ type: 'settings' }));
  backupAlertBtn.addEventListener('click', () => openSheet({ type: 'settings' }));
  if (syncStatusBtn) syncStatusBtn.addEventListener('click', () => openSheet({ type: 'settings' }));
  if (aiBtn) aiBtn.addEventListener('click', () => {
    ui.aiError = '';
    openSheet({ type: 'ai' });
  });
  sheetClose.addEventListener('click', closeSheet);
  sheetBackdrop.addEventListener('click', (e) => {
    if (e.target === sheetBackdrop) closeSheet();
  });

  // ---- Delegated Clicks ----
  document.addEventListener('click', (e) => {
    const el = e.target.closest(
      '[data-open-day],[data-filter-bucket],[data-cal-move],[data-cal-jump],[data-del-event],' +
      '[data-daily-move],[data-daily-today],[data-fill-exp],[data-social-quick],[data-hustle-sprint],' +
      '[data-open-bucket],[data-health-habit],[data-water-add],[data-cal-add],[data-prot-add],' +
      '[data-del-weight],[data-del-workout],[data-cig-delta],[data-cig-smokefree],' +
      '[data-brain-filter],[data-brain-done],[data-brain-skip],[data-del-brain],[data-del-social],' +
      '[data-job-quickapp],[data-job-filter],[data-del-job],' +
      '[data-toggle-hustle],[data-del-hustle],' +
      '[data-fin-move],[data-fin-kind],[data-del-fin],[data-export-fin-csv],[data-export-job-csv],' +
      '[data-task-scope],[data-toggle-task],[data-del-task],' +
      '[data-tl-q],[data-tl-mode],[data-del-vision],[data-toggle-ms],[data-del-ms],' +
      '[data-day-preset],[data-backup-export],[data-backup-import],[data-import-confirm],' +
      '[data-sync-test],[data-sync-push],[data-sync-pull],[data-sync-disconnect],' +
      '[data-open-ai],[data-open-settings],[data-ai-mode],[data-ai-style],[data-ai-test],[data-ai-clear],' +
      '[data-ai-save-brain],[data-ai-save-workout],[data-ai-copy],' +
      '[data-del-preset],[data-reset-all]'
    );
    if (!el) return;

    // One Day, One Page navigation
    if (el.dataset.dailyMove) {
      ui.dailyDate = S.addDays(ui.dailyDate, Number(el.dataset.dailyMove));
      ui.qlDate = ui.dailyDate;
      ui.selectedDate = ui.dailyDate;
      renderMain();
      return;
    }
    if ('dailyToday' in el.dataset) {
      ui.dailyDate = S.dateKey();
      ui.qlDate = ui.dailyDate;
      ui.selectedDate = ui.dailyDate;
      renderMain();
      return;
    }
    if (el.dataset.fillExp) {
      const noteEl = document.getElementById('journal-exp-note');
      const amtEl = document.querySelector('#journal-exp-form input[name="amount"]');
      if (noteEl) noteEl.value = el.dataset.fillExp;
      if (amtEl) amtEl.focus();
      return;
    }
    if (el.dataset.socialQuick) {
      const dk = el.dataset.targetDate || ui.dailyDate || S.dateKey();
      S.addSocialEntry({ date: dk, kind: el.dataset.socialQuick, count: 1 });
      showToast(`Logged ${el.dataset.socialQuick}`);
      return;
    }
    if ('hustleSprint' in el.dataset) {
      const dk = el.dataset.targetDate || ui.dailyDate || S.dateKey();
      const preset = S.getState().presets.find((p) => p.label === 'TSO sprint') || { bucket: 'hustle', label: 'TSO sprint', type: 'hustle', value: 1 };
      S.togglePreset(dk, preset);
      return;
    }

    // Calendar
    if (el.dataset.openDay) {
      const dk = el.dataset.openDay;
      ui.selectedDate = dk;
      ui.qlDate = dk;
      renderMain();
      openSheet({ type: 'day', date: dk });
      return;
    }
    if (el.dataset.filterBucket) {
      const bid = el.dataset.filterBucket;
      if (bid === '__all__') ui.filterBuckets.clear();
      else if (ui.filterBuckets.has(bid)) ui.filterBuckets.delete(bid);
      else ui.filterBuckets.add(bid);
      renderMain();
      return;
    }
    if (el.dataset.calMove) {
      const d = Number(el.dataset.calMove);
      let m = ui.calMonth + d;
      let y = ui.calYear;
      if (m < 0) { m = 11; y--; }
      if (m > 11) { m = 0; y++; }
      ui.calYear = y;
      ui.calMonth = m;
      renderMain();
      return;
    }
    if (el.dataset.calJump) {
      if (el.dataset.calJump === '2027') {
        ui.calYear = 2027;
        ui.calMonth = 0;
      } else {
        const t = S.dateKey();
        ui.calYear = Number(t.slice(0, 4));
        ui.calMonth = Number(t.slice(5, 7)) - 1;
        ui.selectedDate = t;
        ui.qlDate = t;
      }
      renderMain();
      return;
    }
    if (el.dataset.delEvent) {
      S.removeEvent(el.dataset.delEvent, true);
      showToast('Dot removed');
      return;
    }

    // Buckets navigation
    if (el.dataset.openBucket) {
      ui.tab = 'buckets';
      ui.activeBucket = el.dataset.openBucket;
      window.scrollTo({ top: 0 });
      renderMain();
      return;
    }

    // Health
    if (el.dataset.healthHabit) {
      S.toggleHealthHabit(el.dataset.targetDate || S.dateKey(), el.dataset.healthHabit);
      return;
    }
    if (el.dataset.waterAdd) {
      S.addWater(el.dataset.targetDate || S.dateKey(), Number(el.dataset.waterAdd));
      return;
    }
    if (el.dataset.calAdd) {
      S.addCalories(S.dateKey(), Number(el.dataset.calAdd));
      showToast(`+${el.dataset.calAdd} kcal`);
      return;
    }
    if (el.dataset.protAdd) {
      S.addProtein(S.dateKey(), Number(el.dataset.protAdd));
      showToast(`+${el.dataset.protAdd}g protein`);
      return;
    }
    if (el.dataset.delWeight) {
      S.deleteWeight(el.dataset.delWeight);
      return;
    }
    if (el.dataset.delWorkout) {
      S.deleteWorkout(el.dataset.delWorkout);
      return;
    }

    // Cigs
    if (el.dataset.cigDelta) {
      S.addCigs(el.dataset.targetDate || S.dateKey(), Number(el.dataset.cigDelta));
      return;
    }
    if ('cigSmokefree' in el.dataset) {
      S.setSmokeFree(el.dataset.targetDate || S.dateKey());
      return;
    }

    // Brain Food
    if (el.dataset.brainFilter) {
      ui.brainStatus = el.dataset.brainFilter;
      renderMain();
      return;
    }
    if (el.dataset.brainDone) {
      S.completeBrainNote(el.dataset.brainDone, el.dataset.targetDate || ui.dailyDate || S.dateKey());
      showToast('Marked Done · dot added');
      return;
    }
    if ('brainSkip' in el.dataset) {
      ui.brainSkip = (ui.brainSkip || 0) + 1;
      renderMain();
      return;
    }
    if (el.dataset.delBrain) {
      S.deleteBrainNote(el.dataset.delBrain);
      return;
    }

    // Social / Sex Life
    if (el.dataset.delSocial) {
      S.deleteSocialEntry(el.dataset.delSocial);
      return;
    }

    // Job
    if ('jobQuickapp' in el.dataset) {
      S.addJobAppCount(el.dataset.targetDate || S.dateKey(), 1);
      showToast('+1 Job app logged');
      return;
    }
    if (el.dataset.jobFilter) {
      ui.jobStage = el.dataset.jobFilter;
      renderMain();
      return;
    }
    if (el.dataset.delJob) {
      S.deleteJob(el.dataset.delJob);
      return;
    }

    // Side Hustle
    if (el.dataset.toggleHustle) {
      S.toggleHustleItem(el.dataset.toggleHustle);
      return;
    }
    if (el.dataset.delHustle) {
      S.deleteHustleItem(el.dataset.delHustle);
      return;
    }

    // Finances
    if (el.dataset.finMove) {
      let [y, m] = ui.finMonth.split('-').map(Number);
      m += Number(el.dataset.finMove);
      if (m < 1) { m = 12; y--; }
      if (m > 12) { m = 1; y++; }
      ui.finMonth = `${y}-${String(m).padStart(2, '0')}`;
      renderMain();
      return;
    }
    if (el.dataset.finKind) {
      ui.finKind = el.dataset.finKind;
      renderMain();
      return;
    }
    if (el.dataset.delFin) {
      S.deleteFinance(el.dataset.delFin);
      return;
    }
    if ('exportFinCsv' in el.dataset) {
      S.exportFinancesCSV();
      showToast('Finances CSV exported');
      return;
    }
    if ('exportJobCsv' in el.dataset) {
      S.exportJobsCSV();
      showToast('Job pipeline CSV exported');
      return;
    }

    // Tasks
    if (el.dataset.taskScope) {
      ui.taskScope = el.dataset.taskScope;
      renderMain();
      return;
    }
    if (el.dataset.toggleTask) {
      S.toggleTask(el.dataset.toggleTask, S.dateKey());
      return;
    }
    if (el.dataset.delTask) {
      S.deleteTask(el.dataset.delTask);
      return;
    }

    // Timeline & Vision Board
    if (el.dataset.tlMode) {
      ui.tlMode = el.dataset.tlMode;
      renderMain();
      return;
    }
    if (el.dataset.delVision && window.Vision) {
      window.Vision.deleteItem(el.dataset.delVision);
      renderMain();
      showToast('Photo removed');
      return;
    }
    if (el.dataset.tlQ) {
      ui.timelineQuarter = el.dataset.tlQ;
      renderMain();
      return;
    }
    if (el.dataset.toggleMs) {
      S.toggleMilestone(el.dataset.toggleMs);
      return;
    }
    if (el.dataset.delMs) {
      S.deleteMilestone(el.dataset.delMs);
      return;
    }

    // Day Drawer Presets
    if (el.dataset.dayPreset) {
      const preset = S.getState().presets.find((p) => p.id === el.dataset.dayPreset);
      if (preset) S.togglePreset(el.dataset.day, preset);
      return;
    }

    // Backup & Settings
    if ('backupExport' in el.dataset) {
      const fname = S.exportBackupJSON();
      showToast(`Exported ${fname}`);
      return;
    }
    if ('backupImport' in el.dataset) {
      importInput.value = '';
      importInput.click();
      return;
    }
    if (el.dataset.importConfirm && ui.pendingImport) {
      const mode = el.dataset.importConfirm;
      S.importBackupJSON(ui.pendingImport.data, mode);
      ui.pendingImport = null;
      closeSheet();
      showToast(mode === 'merge' ? 'Backup merged safely' : 'Backup restored');
      return;
    }
    // Google Sheets Sync actions
    if ('syncTest' in el.dataset && window.Sync) {
      showToast('Testing Google Sheet…');
      window.Sync.ping().then((res) => {
        showToast(res.ok ? `Connected: ${res.sheetTitle}` : `Error: ${res.error}`);
      });
      return;
    }
    if ('syncPush' in el.dataset && window.Sync) {
      showToast('Pushing to Google Sheet…');
      window.Sync.push(S.getState()).then((res) => {
        showToast(res.ok ? 'Pushed to Google Sheet' : `Push failed: ${res.error}`);
      });
      return;
    }
    if ('syncPull' in el.dataset && window.Sync) {
      if (!confirm('Pull latest data from Google Sheet and replace local data on this device?')) return;
      showToast('Pulling from Google Sheet…');
      window.Sync.pull().then((res) => {
        if (!res.ok) { showToast(`Pull failed: ${res.error}`); return; }
        if (res.empty) { showToast('Sheet is empty — tap Push first'); return; }
        const check = S.validateImport(res.state);
        if (!check.ok) { showToast(check.error); return; }
        suppressAutoPush = true;
        try {
          S.importBackupJSON(res.state, 'replace');
        } finally {
          suppressAutoPush = false;
        }
        showToast('Pulled latest from Google Sheet');
      });
      return;
    }
    if ('syncDisconnect' in el.dataset && window.Sync) {
      if (confirm('Disconnect Google Sheets sync? Your local data stays safe on this device.')) {
        window.Sync.disconnect();
        if (ui.sheet && ui.sheet.type === 'settings') renderSheet();
        showToast('Google Sheets disconnected');
      }
      return;
    }

    // AI Assistant actions
    if (el.dataset.openAi) {
      ui.aiMode = el.dataset.openAi;
      ui.aiError = '';
      openSheet({ type: 'ai' });
      return;
    }
    if ('openSettings' in el.dataset) {
      openSheet({ type: 'settings' });
      return;
    }
    if (el.dataset.aiMode) {
      ui.aiMode = el.dataset.aiMode;
      ui.aiError = '';
      ui.aiResult = null;
      renderSheet();
      return;
    }
    if (el.dataset.aiStyle) {
      ui.aiStyle = el.dataset.aiStyle;
      renderSheet();
      return;
    }
    if ('aiTest' in el.dataset && window.AI) {
      showToast('Testing Gemini key…');
      window.AI.testKey().then(() => showToast('Gemini key works!')).catch((err) => showToast(`Key error: ${err.message}`));
      return;
    }
    if ('aiClear' in el.dataset && window.AI) {
      if (confirm('Remove Gemini API key from this device?')) {
        window.AI.clearConfig();
        renderSheet();
        showToast('API key removed');
      }
      return;
    }
    if ('aiSaveBrain' in el.dataset && ui.aiResult && typeof ui.aiResult === 'object') {
      const r = ui.aiResult;
      const noteText = r.url ? `${r.url}\n\n${r.text}` : r.text;
      S.addBrainNote({ date: ui.dailyDate || S.dateKey(), title: r.title, kind: r.kind || 'Video', status: 'Reading', note: noteText });
      closeSheet();
      showToast('Saved to Brain Food');
      return;
    }
    if ('aiSaveWorkout' in el.dataset && ui.aiResult && typeof ui.aiResult === 'object') {
      const r = ui.aiResult;
      S.addWorkout(ui.dailyDate || S.dateKey(), r.title, 30, r.url || '');
      closeSheet();
      showToast('Logged as Workout');
      return;
    }
    if ('aiCopy' in el.dataset && ui.aiResult) {
      const text = typeof ui.aiResult === 'string' ? ui.aiResult : ui.aiResult.text;
      navigator.clipboard.writeText(text).then(() => showToast('Copied to clipboard')).catch(() => showToast('Could not copy'));
      return;
    }

    if (el.dataset.delPreset) {
      S.deletePreset(el.dataset.delPreset);
      return;
    }
    if ('resetAll' in el.dataset) {
      if (confirm('Delete ALL local data on this device? Make sure you exported a JSON backup first.')) {
        if (confirm('Final confirmation: wipe all logs, finances, jobs, and milestones?')) {
          S.resetAllData();
          closeSheet();
          showToast('All local data reset');
        }
      }
      return;
    }
  });

  // Health inline quick custom buttons
  document.addEventListener('click', (e) => {
    if (e.target.id === 'health-cal-btn') {
      const inp = document.getElementById('health-cal-input');
      const v = Number(inp && inp.value);
      if (v > 0) {
        S.addCalories(S.dateKey(), v);
        showToast(`+${v} kcal`);
      }
    }
    if (e.target.id === 'health-prot-btn') {
      const inp = document.getElementById('health-prot-input');
      const v = Number(inp && inp.value);
      if (v > 0) {
        S.addProtein(S.dateKey(), v);
        showToast(`+${v}g protein`);
      }
    }
  });

  // ---- Delegated Form Submits ----
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.id === 'quicklog-form') return; // handled above
    e.preventDefault();
    const fd = new FormData(f);

    if (f.id === 'journal-exp-form') {
      const dk = f.dataset.targetDate || ui.dailyDate || S.dateKey();
      const note = String(fd.get('note') || '').trim();
      const amt = Number(fd.get('amount'));
      if (amt > 0) {
        const cat = /zomato|swiggy|food|chai|coffee|lunch|dinner|breakfast/i.test(note) ? 'Food'
          : /cab|uber|ola|auto|metro/i.test(note) ? 'Transport'
          : /sutta|cig/i.test(note) ? 'Fun'
          : 'Other';
        S.addFinance({ date: dk, kind: 'expense', amount: amt, category: cat, note });
        showToast(`Logged ₹${amt} ${note}`);
      }
    } else if (f.id === 'journal-brain-form') {
      const dk = f.dataset.targetDate || ui.dailyDate || S.dateKey();
      const title = String(fd.get('title') || '').trim();
      if (title) {
        const hasUrl = /https?:\/\//i.test(title);
        S.addBrainNote({ date: dk, title, kind: hasUrl ? 'Article' : 'Article', status: 'Queue', url: hasUrl ? title : '' });
        showToast('Added to reading queue');
      }
    } else if (f.id === 'brain-bulk-form') {
      const n = S.bulkAddBrainQueue(fd.get('lines'));
      showToast(`Added ${n} item${n === 1 ? '' : 's'} to Queue`);
    } else if (f.id === 'day-custom-form') {
      const dk = f.dataset.day;
      const label = fd.get('label');
      const bucket = fd.get('bucket');
      S.addEvent({ date: dk, bucket, type: 'custom', label });
      f.reset();
      showToast('Dot added');
    } else if (f.id === 'health-weight-form') {
      const kg = Number(fd.get('kg'));
      if (kg > 0) { S.logWeight(S.dateKey(), kg); showToast(`Weight logged: ${kg} kg`); }
    } else if (f.id === 'health-workout-form') {
      S.addWorkout(S.dateKey(), fd.get('title'), fd.get('minutes'));
      showToast('Workout logged');
    } else if (f.id === 'brain-form') {
      S.addBrainNote({
        date: S.dateKey(),
        title: fd.get('title'),
        kind: fd.get('kind'),
        status: fd.get('status'),
        note: fd.get('note'),
      });
      showToast('Saved to Brain Food');
    } else if (f.id === 'sex-form') {
      S.addSocialEntry({
        date: S.dateKey(),
        kind: fd.get('kind'),
        count: fd.get('count'),
        title: fd.get('title'),
        note: fd.get('note'),
      });
      showToast('Logged');
    } else if (f.id === 'job-role-form') {
      S.updateCurrentRole({
        title: String(fd.get('title') || '').trim(),
        company: String(fd.get('company') || '').trim(),
        comp: String(fd.get('comp') || '').trim(),
        note: String(fd.get('note') || '').trim(),
      });
      showToast('Current role saved');
    } else if (f.id === 'job-add-form') {
      S.addJob({
        company: fd.get('company'),
        role: fd.get('role'),
        stage: fd.get('stage'),
        followUpDate: fd.get('followUpDate'),
        note: fd.get('note'),
      });
      showToast('Added to job pipeline');
    } else if (f.id === 'hustle-form') {
      S.addHustleItem({ title: fd.get('title'), kind: fd.get('kind') });
      showToast('Added to thesecondorder');
    } else if (f.id === 'fin-form') {
      S.addFinance({
        date: fd.get('date') || S.dateKey(),
        kind: fd.get('kind'),
        amount: fd.get('amount'),
        category: fd.get('category'),
        note: fd.get('note'),
      });
      showToast('Finance entry logged');
    } else if (f.id === 'task-add-form') {
      S.addTask({ title: fd.get('title'), scope: fd.get('scope'), bucket: fd.get('bucket') });
      showToast('Task added');
    } else if (f.id === 'vision-add-form' && window.Vision) {
      const fileInp = f.querySelector('[name="photo"]');
      const file = fileInp && fileInp.files && fileInp.files[0];
      if (!file) { showToast('Pick a photo first'); return; }
      showToast('Adding photo…');
      window.Vision.compressImage(file)
        .then((img) => {
          const res = window.Vision.addItem({
            title: fd.get('title'),
            bucket: fd.get('bucket'),
            targetDays: fd.get('targetDays'),
            blurReveal: f.querySelector('[name="blurReveal"]').checked,
            img,
          });
          if (!res.ok) { showToast(res.error); return; }
          renderMain();
          showToast('Added to Vision Board');
        })
        .catch((err) => showToast(err.message || 'Could not add photo'));
    } else if (f.id === 'milestone-add-form') {
      S.addMilestone({
        title: fd.get('title'),
        quarter: fd.get('quarter'),
        bucket: fd.get('bucket'),
        targetDate: fd.get('targetDate'),
      });
      showToast('Milestone added');
    } else if (f.id === 'settings-targets-form') {
      S.updateSettings({
        cigCap: Number(fd.get('cigCap')) || 0,
        cigPrice: Math.max(0, Number(fd.get('cigPrice')) || 0),
        waterTarget: Math.max(1, Number(fd.get('waterTarget')) || 8),
        calorieTarget: Math.max(500, Number(fd.get('calorieTarget')) || 1800),
        proteinTarget: Math.max(10, Number(fd.get('proteinTarget')) || 120),
        weightBaseline: Number(fd.get('weightBaseline')) || 92,
        weightTarget: Number(fd.get('weightTarget')) || 78,
      });
      showToast('Targets saved');
    } else if (f.id === 'ai-config-form' && window.AI) {
      window.AI.saveConfig({ apiKey: fd.get('apiKey'), model: fd.get('model') });
      renderSheet();
      showToast(window.AI.isConfigured() ? 'Gemini key saved — tap Test key' : 'AI settings saved');
    } else if (f.id === 'ai-summarize-form' && window.AI) {
      ui.aiInput = String(fd.get('input') || '').trim();
      ui.aiBusy = true;
      ui.aiError = '';
      ui.aiResult = null;
      renderSheet();
      window.AI.summarizeContent(ui.aiInput, ui.aiStyle || 'listicle')
        .then((res) => { ui.aiResult = res; })
        .catch((err) => { ui.aiError = err.message || 'Could not summarize.'; })
        .finally(() => { ui.aiBusy = false; if (ui.sheet && ui.sheet.type === 'ai') renderSheet(); });
    } else if (f.id === 'ai-chat-form' && window.AI) {
      ui.aiQuestion = String(fd.get('question') || '').trim();
      ui.aiBusy = true;
      ui.aiError = '';
      ui.aiResult = null;
      renderSheet();
      window.AI.askCalendar(ui.aiQuestion, S.getState())
        .then((text) => { ui.aiResult = text; })
        .catch((err) => { ui.aiError = err.message || 'Request failed.'; })
        .finally(() => { ui.aiBusy = false; if (ui.sheet && ui.sheet.type === 'ai') renderSheet(); });
    } else if (f.id === 'sync-config-form' && window.Sync) {
      const res = window.Sync.saveConfig({
        url: fd.get('url'),
        token: fd.get('token'),
        autoSync: f.querySelector('[name="autoSync"]').checked,
      });
      if (!res.ok) {
        showToast(res.error);
        return;
      }
      renderSheet();
      showToast(window.Sync.isConfigured() ? 'Sync saved — tap Test link' : 'Sync config saved');
    } else if (f.id === 'preset-add-form') {
      S.addPreset({ bucket: fd.get('bucket'), label: fd.get('label'), type: 'habit', value: 1 });
      showToast('Preset added');
    }
  });

  // ---- Delegated Change (select dropdowns) ----
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.brainStatus) {
      S.updateBrainStatus(el.dataset.brainStatus, el.value);
      showToast(`Status: ${el.value}`);
    } else if (el.dataset.jobStage) {
      S.updateJobStage(el.dataset.jobStage, el.value);
      showToast(`Stage: ${el.value}`);
    }
  });

  // ---- Search inputs (preserve focus) ----
  document.addEventListener('input', (e) => {
    if (e.target.id === 'brain-search') {
      const pos = e.target.selectionStart;
      ui.brainQuery = e.target.value;
      renderMain();
      const nf = document.getElementById('brain-search');
      if (nf) { nf.focus(); nf.setSelectionRange(pos, pos); }
    } else if (e.target.id === 'fin-search') {
      const pos = e.target.selectionStart;
      ui.finQuery = e.target.value;
      renderMain();
      const nf = document.getElementById('fin-search');
      if (nf) { nf.focus(); nf.setSelectionRange(pos, pos); }
    }
  });

  // ---- Import Backup File Handler ----
  importInput.addEventListener('change', () => {
    const file = importInput.files && importInput.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('Backup file too large (max 5 MB)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        const check = S.validateImport(obj);
        if (!check.ok) {
          showToast(check.error);
          return;
        }
        ui.pendingImport = { data: obj, summary: check.summary };
        openSheet({ type: 'import' });
      } catch {
        showToast('Could not parse JSON file');
      }
    };
    reader.readAsText(file);
  });

  // ---- Keyboard shortcuts ----
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ui.sheet) closeSheet();
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      qlInput.focus();
    }
  });

  // ---- Incoming One-Click Share Target (?title=&text=&url=) ----
  function handleIncomingShare() {
    if (!location.search) return;
    const params = new URLSearchParams(location.search);
    const title = (params.get('title') || '').trim();
    const text = (params.get('text') || '').trim();
    const url = (params.get('url') || '').trim();
    if (!title && !text && !url) return;

    // Clean query string immediately so refresh never re-triggers the share
    try {
      history.replaceState({}, '', location.pathname);
    } catch { /* ignore */ }

    // Deduplicate (Android apps often repeat title/url inside text)
    const parts = [];
    if (title && !text.includes(title)) parts.push(title);
    if (text) parts.push(text);
    if (url && !text.includes(url)) parts.push(url);
    const combined = parts.join(' ').replace(/\s+/g, ' ').trim();
    if (!combined) return;

    const hasUrl = /https?:\/\/\S+/i.test(combined);
    const parsed = P.parseInput(combined, S.getState().presets);

    // If sharing a link / video and AI key is configured, open AI Summarize sheet straight away!
    if (hasUrl && parsed.length === 1 && parsed[0].isCustom && window.AI && window.AI.isConfigured()) {
      ui.aiMode = 'summarize';
      ui.aiInput = combined;
      ui.aiError = '';
      ui.aiResult = null;
      openSheet({ type: 'ai' });
      showToast('Shared link ready — tap Generate');
      return;
    }

    // Otherwise route cleanly via Quick-Log
    if (hasUrl && parsed.length === 1 && parsed[0].isCustom) {
      const lower = combined.toLowerCase();
      const kind = /youtu\.?be|vimeo|tiktok|instagram\.com\/reel/.test(lower) ? 'Video'
        : /spotify|podcast|apple\.com\/.*podcast/.test(lower) ? 'Podcast'
        : 'Article';
      const label = title || combined;
      ui.qlDraft = [{
        bucket: 'brain',
        type: 'brain',
        kind,
        title: label,
        label,
        display: `${kind}: ${label.slice(0, 42)}${label.length > 42 ? '…' : ''}`,
      }];
      qlInput.value = combined;
      renderQuickLogPreview();
      showToast('Shared link → Brain Food (tap Log)');
    } else {
      qlInput.value = combined;
      ui.qlDraft = parsed;
      renderQuickLogPreview();
      showToast('Shared — review & tap Log');
    }
    qlInput.focus();
  }

  // ---- Offline Service Worker (auto-update) ----
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    let swRefreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (swRefreshing) return;
      swRefreshing = true;
      location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => { reg.update().catch(() => {}); })
        .catch(() => {});
    });
  }

  // Initial paint
  renderMain();
  handleIncomingShare();
})();
