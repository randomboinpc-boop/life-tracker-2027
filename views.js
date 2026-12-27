// Clean template renderers for all views (zero external deps)
(function () {
  const S = () => window.Store;
  const esc = (x) => window.Store.escapeHtml(x);
  const ic = (name, cls = '') => window.icon(name, cls);

  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const WEEKDAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

  function renderBucketPills(activeId, actionAttr = 'data-open-bucket') {
    const { BUCKETS } = S();
    return `
      <div class="pill-scroll">
        ${BUCKETS.map((b) => `
          <button class="chip ${activeId === b.id ? 'active' : ''}" type="button" ${actionAttr}="${b.id}">
            <span class="chip-dot" style="background:${b.color}"></span>
            ${esc(b.short)}
          </button>
        `).join('')}
      </div>
    `;
  }

  // ---- TAB 1: ONE DAY, ONE PAGE (Minimalist Journal Format) ----
  function renderDayPage(ui) {
    const st = S();
    const state = st.getState();
    const dk = ui.dailyDate || st.dateKey();
    const s = state.settings;
    const cur = s.currency || '₹';
    const evs = st.getEventsByDate(dk);
    const isToday = dk === st.dateKey();

    // Format date like "Monday, 28 Dec"
    const dObj = st.parseDateKey(dk);
    const dateHeading = dObj.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });

    // Distinct colored dots underneath date
    const seen = new Set();
    const miniDots = [];
    for (const ev of evs) {
      const key = ev.type === 'smoke_free' ? 'sf' : ev.bucket;
      if (!seen.has(key)) {
        seen.add(key);
        miniDots.push(ev);
      }
    }
    const dotRow = miniDots.slice(0, 7).map((ev) => {
      if (ev.type === 'smoke_free') return `<span class="dot-ring" style="width:7px;height:7px"></span>`;
      const col = (st.BUCKET_MAP[ev.bucket] || {}).color || '#A1A1AA';
      return `<span class="dot" style="background:${col}"></span>`;
    }).join('');

    // Health
    const minoxDone = st.hasHabitOnDate(dk, 'Hair meds');
    const amlaDone = st.hasHabitOnDate(dk, 'Amla');
    const water = st.getDailyNumericTotal(dk, 'health', 'water');
    const cals = st.getDailyNumericTotal(dk, 'health', 'calories');
    const prot = st.getDailyNumericTotal(dk, 'health', 'protein');

    // Expenses for this day
    const dayExps = state.finances.filter((f) => f.date === dk && f.kind === 'expense');
    const expTotal = dayExps.reduce((sum, f) => sum + (Number(f.amount) || 0), 0);

    // Cigarette #
    const cigs = st.getDailyCigs(dk);
    const cap = Number(s.cigCap) || 0;
    const isSF = st.hasSmokeFreeBadge(dk);
    const overCap = cigs > cap;

    // Rest of categories (compact journal sections below)
    const brainToday = state.brainNotes.filter((b) => b.date === dk);
    const socToday = state.socialEntries.filter((e) => e.date === dk);
    const outToday = socToday.filter((e) => e.kind === 'outreach').reduce((a, b) => a + (Number(b.count) || 1), 0);
    const dateToday = socToday.filter((e) => e.kind === 'date').length;
    const appsToday = evs.filter((e) => e.bucket === 'job' && (e.type === 'job_app' || e.type === 'job_pipeline')).reduce((a, b) => a + (Number(b.value) || 1), 0);
    const tsoDone = st.hasHabitOnDate(dk, 'TSO sprint');

    return `
      ${!isToday ? `<button class="btn btn-xs btn-block" type="button" data-daily-today>Jump back to Today</button>` : ''}
      <article class="journal-sheet">
        <div class="journal-date-head">
          <button class="icon-btn" type="button" data-daily-move="-1" aria-label="Previous day" style="width:36px;height:36px;background:transparent">${ic('left')}</button>
          <div class="journal-date-center">
            <h2 class="journal-date-title">${esc(dateHeading)}</h2>
            <div class="journal-mini-dots">${dotRow || `<span class="dim" style="font-size:11px">No logs yet</span>`}</div>
          </div>
          <button class="icon-btn" type="button" data-daily-move="1" aria-label="Next day" style="width:36px;height:36px;background:transparent">${ic('right')}</button>
        </div>

        <!-- HEALTH -->
        <section class="journal-sec">
          <div class="journal-h2-row">
            <h3 class="journal-h2">Health</h3>
            <button class="journal-open-ic" type="button" data-open-bucket="health" aria-label="Open Health">${ic('right')}</button>
          </div>
          <div class="journal-rows">
            <button class="journal-row" type="button" data-health-habit="Hair meds" data-target-date="${dk}">
              <span class="journal-row-left">
                <span class="journal-check ${minoxDone ? 'done' : ''}" style="--accent:var(--c-health)">${minoxDone ? ic('checkSimple') : ''}</span>
                <span class="journal-item-text ${minoxDone ? 'done' : ''}">Minoxidil</span>
              </span>
            </button>
            <button class="journal-row" type="button" data-health-habit="Amla" data-target-date="${dk}">
              <span class="journal-row-left">
                <span class="journal-check ${amlaDone ? 'done' : ''}" style="--accent:var(--c-health)">${amlaDone ? ic('checkSimple') : ''}</span>
                <span class="journal-item-text ${amlaDone ? 'done' : ''}">Amla</span>
              </span>
            </button>
            <div class="journal-row" style="cursor:default">
              <button type="button" data-water-add="1" data-target-date="${dk}" style="display:flex;align-items:center;gap:12px;background:none;border:none;color:inherit;padding:0;cursor:pointer;flex:1;text-align:left">
                <span class="journal-check ${water > 0 ? 'done' : ''}" style="--accent:#38BDF8">${water > 0 ? ic('checkSimple') : ''}</span>
                <span class="journal-item-text ${water > 0 ? 'done' : ''}">RO water</span>
              </button>
              <span class="journal-item-right">
                ${water > 0 ? `<button type="button" data-water-add="-1" data-target-date="${dk}" style="background:none;border:none;color:var(--text-3);font-size:18px;padding:0 6px;cursor:pointer" aria-label="Decrease water">−</button>` : ''}
                <span>${water}/${s.waterTarget}</span>
              </span>
            </div>
          </div>
          ${(cals || prot) ? `<div class="journal-quiet-meta"><span class="tnum">${cals} kcal · ${prot}g protein</span></div>` : ''}
        </section>

        <!-- EXPENSE -->
        <section class="journal-sec">
          <div class="journal-h2-row">
            <h3 class="journal-h2">Expense</h3>
            <span class="journal-h2-meta">
              ${expTotal > 0 ? `<span style="color:var(--c-finance)">${st.formatMoney(expTotal, cur)}</span>` : ''}
              <button class="journal-open-ic" type="button" data-open-bucket="finance" aria-label="Open Finances">${ic('right')}</button>
            </span>
          </div>
          ${dayExps.length ? `
            <div class="journal-rows" style="margin-bottom:4px">
              ${dayExps.map((f) => `
                <div class="journal-exp-row">
                  <span class="journal-exp-name">${esc(f.note || f.category)}</span>
                  <span class="journal-exp-amt">${st.formatMoney(f.amount, cur)}</span>
                  <button class="del-btn" type="button" data-del-fin="${f.id}" style="width:26px;height:26px" aria-label="Remove">${ic('x')}</button>
                </div>
              `).join('')}
            </div>
          ` : ''}
          <form class="journal-inline-form" id="journal-exp-form" data-target-date="${dk}">
            <input class="journal-line-input" name="note" id="journal-exp-note" placeholder="Zomato, Sutta…" style="flex:1" required />
            <input class="journal-line-input" name="amount" type="number" step="0.01" inputmode="decimal" placeholder="${esc(cur)}" style="width:76px;text-align:right" required />
            <button class="btn btn-xs btn-primary" type="submit" style="flex-shrink:0">Add</button>
          </form>
          <div class="journal-quick-exp-chips">
            <button class="journal-sub-link" type="button" data-fill-exp="Zomato">Zomato</button>
            <button class="journal-sub-link" type="button" data-fill-exp="Sutta">Sutta</button>
            <button class="journal-sub-link" type="button" data-fill-exp="Cab">Cab</button>
            <button class="journal-sub-link" type="button" data-fill-exp="Chai">Chai</button>
          </div>
        </section>

        <!-- CIGARETTE # -->
        <section class="journal-sec">
          <div class="journal-h2-row">
            <h3 class="journal-h2">Cigarette #</h3>
            <span class="journal-h2-meta">
              ${cigs > 0 ? `<span style="color:var(--c-finance)">${st.formatMoney(cigs * (Number(s.cigPrice ?? 25) || 0), cur)}</span>` : ''}
              <span class="dim">${cur}${Number(s.cigPrice ?? 25)}/ea · cap ${cap}</span>
              <button class="journal-open-ic" type="button" data-open-bucket="cigs" aria-label="Open Habits">${ic('right')}</button>
            </span>
          </div>
          <div class="journal-counter">
            <div class="journal-counter-controls">
              <button class="journal-c-btn" type="button" data-cig-delta="-1" data-target-date="${dk}" aria-label="Decrease">${ic('minus')}</button>
              <span class="journal-c-val" style="color:${overCap ? 'var(--c-cigs)' : (isSF ? 'var(--c-health)' : 'var(--text)')}">${cigs}</span>
              <button class="journal-c-btn" type="button" data-cig-delta="1" data-target-date="${dk}" aria-label="Increase">${ic('plus')}</button>
            </div>
            <button class="journal-sub-link ${isSF ? 'done' : ''}" type="button" data-cig-smokefree data-target-date="${dk}">${isSF ? '✓ Smoke-free' : 'Smoke-free'}</button>
          </div>
        </section>

        <!-- BRAIN FOOD -->
        <section class="journal-sec journal-sec-sm">
          <div class="journal-h2-row">
            <h3 class="journal-h2"><span class="chip-dot" style="background:var(--c-brain)"></span>Brain Food</h3>
            <span class="journal-h2-meta">
              ${(() => {
                const pick = st.getBrainPick(dk, ui.brainSkip || 0);
                return pick ? `<span class="dim">${pick.index}/${pick.total}</span>` : '';
              })()}
              <button class="journal-open-ic" type="button" data-open-bucket="brain" aria-label="Open Brain Food">${ic('right')}</button>
            </span>
          </div>
          ${(() => {
            const pick = st.getBrainPick(dk, ui.brainSkip || 0);
            if (!pick) return '';
            const it = pick.item;
            return `
              <div style="padding:8px 10px;border-radius:10px;background:var(--bg);border:1px solid var(--border);margin-bottom:8px">
                <div style="font-size:11px;color:var(--c-brain);font-weight:700;margin-bottom:2px">UP NEXT · ${esc(it.kind)}</div>
                <div style="font-size:14px;font-weight:600;color:var(--text);margin-bottom:7px;word-break:break-word">${esc(it.title)}</div>
                <div class="journal-chip-row">
                  ${it.url ? `<a class="journal-sub-link" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;border-color:rgba(139,92,246,0.45);color:var(--c-brain)">Open ↗</a>` : ''}
                  <button class="journal-sub-link" type="button" data-brain-done="${it.id}" data-target-date="${dk}" style="border-color:var(--c-health);color:var(--c-health)">✓ Done</button>
                  ${pick.total > 1 ? `<button class="journal-sub-link" type="button" data-brain-skip>Next ›</button>` : ''}
                </div>
              </div>
            `;
          })()}
          ${brainToday.filter((b) => b.status !== 'Queue').map((b) => `
            <div class="journal-exp-row">
              <span class="journal-exp-name" style="font-size:14px">${esc(b.title)}</span>
              <button class="del-btn" type="button" data-del-brain="${b.id}" style="width:26px;height:26px">${ic('x')}</button>
            </div>
          `).join('')}
          <form class="journal-inline-form" id="journal-brain-form" data-target-date="${dk}">
            <input class="journal-line-input" name="title" placeholder="Add article / link to cover…" style="flex:1" required />
            <button class="btn btn-xs" type="submit" style="flex-shrink:0">Queue</button>
          </form>
        </section>

        <!-- SOCIAL -->
        <section class="journal-sec journal-sec-sm">
          <div class="journal-h2-row">
            <h3 class="journal-h2"><span class="chip-dot" style="background:var(--c-sex)"></span>Social</h3>
            <button class="journal-open-ic" type="button" data-open-bucket="sex" aria-label="Open Social">${ic('right')}</button>
          </div>
          <div class="journal-chip-row">
            <button class="journal-sub-link ${outToday > 0 ? 'done' : ''}" style="${outToday > 0 ? 'border-color:var(--c-sex);color:var(--c-sex);background:rgba(236,72,153,0.12)' : ''}" type="button" data-social-quick="outreach" data-target-date="${dk}">+1 Outreach${outToday ? ` (${outToday})` : ''}</button>
            <button class="journal-sub-link ${dateToday > 0 ? 'done' : ''}" style="${dateToday > 0 ? 'border-color:var(--c-sex);color:var(--c-sex);background:rgba(236,72,153,0.12)' : ''}" type="button" data-social-quick="date" data-target-date="${dk}">+1 Date${dateToday ? ` (${dateToday})` : ''}</button>
            <button class="journal-sub-link" type="button" data-social-quick="checkin" data-target-date="${dk}">Check-in</button>
          </div>
        </section>

        <!-- CAREER -->
        <section class="journal-sec journal-sec-sm">
          <div class="journal-h2-row">
            <h3 class="journal-h2"><span class="chip-dot" style="background:var(--c-job)"></span>Career</h3>
            <span class="journal-h2-meta">
              <span>${appsToday} app${appsToday === 1 ? '' : 's'}</span>
              <button class="journal-open-ic" type="button" data-open-bucket="job" aria-label="Open Career">${ic('right')}</button>
            </span>
          </div>
          <div class="journal-chip-row">
            <button class="journal-sub-link" type="button" data-job-quickapp data-target-date="${dk}">+1 Job app</button>
          </div>
        </section>

        <!-- SIDE PROJECT -->
        <section class="journal-sec journal-sec-sm">
          <div class="journal-h2-row">
            <h3 class="journal-h2"><span class="chip-dot" style="background:var(--c-hustle)"></span>Side Project</h3>
            <button class="journal-open-ic" type="button" data-open-bucket="hustle" aria-label="Open Side Project">${ic('right')}</button>
          </div>
          <button class="journal-row" type="button" data-hustle-sprint data-target-date="${dk}" style="min-height:38px">
            <span class="journal-row-left">
              <span class="journal-check ${tsoDone ? 'done' : ''}" style="--accent:var(--c-hustle)">${tsoDone ? ic('checkSimple') : ''}</span>
              <span class="journal-item-text ${tsoDone ? 'done' : ''}" style="font-size:15px">thesecondorder sprint</span>
            </span>
          </button>
        </section>
      </article>
    `;
  }

  // ---- HOME: DOT CALENDAR ----
  function renderCalendar(ui) {
    const st = S();
    const { BUCKETS, BUCKET_MAP } = st;
    const { calYear, calMonth, selectedDate, filterBuckets } = ui;
    const today = st.dateKey();
    const activeFilter = filterBuckets.size > 0 ? filterBuckets : null;

    const consistency = st.getMonthConsistency(calYear, calMonth, activeFilter);
    const streak = st.getLoggingStreak(activeFilter);
    const sfStreak = st.getSmokeFreeStreak();

    const firstDay = new Date(calYear, calMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday start
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

    let cellsHtml = '';
    for (let i = 0; i < startOffset; i++) {
      cellsHtml += `<div class="cal-cell empty"></div>`;
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dk = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const evs = st.getEventsByDate(dk, activeFilter);
      const isToday = dk === today;
      const isSelected = dk === selectedDate;
      const isFuture = dk > today;

      // Show distinct bucket dots first so busy days still reveal every color at a glance
      const maxDots = 8;
      const seenBuckets = new Set();
      const primary = [];
      const rest = [];
      for (const ev of evs) {
        const key = ev.type === 'smoke_free' ? 'smoke_free' : ev.bucket;
        if (!seenBuckets.has(key)) {
          seenBuckets.add(key);
          primary.push(ev);
        } else {
          rest.push(ev);
        }
      }
      const ordered = [...primary, ...rest];
      const shown = ordered.slice(0, maxDots);
      const extra = ordered.length - shown.length;
      const dotsHtml = shown.map((ev) => {
        if (ev.type === 'smoke_free') {
          return `<span class="dot-ring" title="Smoke-free"></span>`;
        }
        const col = (BUCKET_MAP[ev.bucket] || {}).color || '#A1A1AA';
        return `<span class="dot" style="background:${col}"></span>`;
      }).join('') + (extra > 0 ? `<span class="dot-more">+${extra}</span>` : '');

      cellsHtml += `
        <button type="button" class="cal-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${isFuture ? 'future' : ''}" data-open-day="${dk}">
          <span class="cal-day-num">${d}</span>
          <div class="cal-dots">${dotsHtml}</div>
        </button>
      `;
    }

    const isAllActive = filterBuckets.size === 0;
    const isJan27 = calYear === 2027 && calMonth === 0;
    const curTodayMonth = calYear === Number(today.slice(0, 4)) && calMonth === Number(today.slice(5, 7)) - 1;

    return `
      <div class="stats-strip">
        <div class="stat-tile">
          <div class="stat-val tnum">${consistency.pct}%</div>
          <div class="stat-lbl">${consistency.count}/${consistency.denom} days</div>
        </div>
        <div class="stat-tile">
          <div class="stat-val tnum">${streak}d</div>
          <div class="stat-lbl">${activeFilter ? 'Filter streak' : 'Log streak'}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-val tnum" style="color:${sfStreak > 0 ? 'var(--c-health)' : 'var(--text)'}">${sfStreak}d</div>
          <div class="stat-lbl">Smoke-free</div>
        </div>
      </div>

      <div class="pill-scroll">
        <button class="chip ${isAllActive ? 'active' : ''}" type="button" data-filter-bucket="__all__">All</button>
        ${BUCKETS.map((b) => `
          <button class="chip ${filterBuckets.has(b.id) ? 'active' : ''}" type="button" data-filter-bucket="${b.id}">
            <span class="chip-dot" style="background:${b.color}"></span>
            ${esc(b.short)}
          </button>
        `).join('')}
      </div>

      <section class="card card-tight">
        <div class="cal-head">
          <button class="cal-month-btn" type="button" data-cal-jump="today">
            ${MONTHS[calMonth]} ${calYear}
          </button>
          <div class="cal-nav">
            ${!curTodayMonth ? `<button class="cal-jump-pill" type="button" data-cal-jump="today">Today</button>` : (!isJan27 ? `<button class="cal-jump-pill" type="button" data-cal-jump="2027">2027</button>` : '')}
            <button class="icon-btn" type="button" data-cal-move="-1" aria-label="Previous month">${ic('left')}</button>
            <button class="icon-btn" type="button" data-cal-move="1" aria-label="Next month">${ic('right')}</button>
          </div>
        </div>

        <div class="cal-weekdays">
          ${WEEKDAYS.map((w) => `<div>${w}</div>`).join('')}
        </div>
        <div class="cal-grid">
          ${cellsHtml}
        </div>

        <div class="cal-legend">
          <span>Tap any date to add/remove dots</span>
          <span><span class="dot-ring" style="display:inline-block;vertical-align:-1px;margin-right:3px"></span>Smoke-free</span>
        </div>
      </section>

      <section class="card card-tight">
        <div class="card-title-row" style="margin-bottom:8px">
          <h3 class="card-title">${esc(st.formatDatePretty(selectedDate))}</h3>
          <button class="btn btn-xs" type="button" data-open-day="${selectedDate}">Open log</button>
        </div>
        ${renderDayQuickSummary(selectedDate)}
      </section>
    `;
  }

  function renderDayQuickSummary(dk) {
    const st = S();
    const evs = st.getEventsByDate(dk);
    if (evs.length === 0) {
      return `<div class="empty-state" style="padding:10px 4px">No dots logged yet. Use the quick-log bar below or tap <b>Open log</b>.</div>`;
    }
    return `
      <div class="list">
        ${evs.slice(0, 6).map((ev) => {
          const b = st.BUCKET_MAP[ev.bucket] || { color: '#A1A1AA', short: ev.bucket };
          return `
            <div class="list-item" style="padding:8px 10px">
              ${ev.type === 'smoke_free'
                ? `<span class="dot-ring"></span>`
                : `<span class="dot" style="background:${b.color};width:9px;height:9px"></span>`}
              <div class="list-item-body">
                <div class="list-item-title" style="font-size:13px">${esc(ev.label)}</div>
              </div>
              <span class="badge">${esc(b.short)}</span>
              <button class="del-btn" type="button" data-del-event="${ev.id}" aria-label="Remove">${ic('x')}</button>
            </div>
          `;
        }).join('')}
        ${evs.length > 6 ? `<div class="dim" style="font-size:12px;text-align:center">+${evs.length - 6} more — tap Open log</div>` : ''}
      </div>
    `;
  }

  // ---- BUCKETS OVERVIEW ----
  function renderBucketsOverview() {
    const st = S();
    const state = st.getState();
    const today = st.dateKey();
    const curMonth = st.monthKey(today);
    const cur = state.settings.currency || '₹';

    const latestWt = state.weights.length ? state.weights[state.weights.length - 1].kg : state.settings.weightBaseline;
    const cals = st.getDailyNumericTotal(today, 'health', 'calories');
    const prot = st.getDailyNumericTotal(today, 'health', 'protein');
    const cigs = st.getDailyCigs(today);
    const cap = state.settings.cigCap;
    const readingCount = state.brainNotes.filter((b) => b.status === 'Reading').length;
    const activeJobs = state.jobs.filter((j) => j.stage !== 'Rejected').length;
    const tsoOpen = state.hustleItems.filter((h) => !h.done).length;
    const monthExp = state.finances
      .filter((f) => f.date.startsWith(curMonth) && f.kind === 'expense')
      .reduce((s, f) => s + Number(f.amount || 0), 0);
    const weekOutreach = state.socialEntries
      .filter((e) => st.weekKey(e.date) === st.weekKey(today) && e.kind === 'outreach')
      .reduce((s, e) => s + Number(e.count || 1), 0);

    const meta = {
      health: { metric: `${latestWt} kg`, sub: `${cals} kcal · ${prot}g protein today` },
      cigs: { metric: `${cigs} / ${cap}`, sub: cigs === 0 && st.hasSmokeFreeBadge(today) ? 'Cigarette intake · smoke-free today' : `Cigarette intake · ${st.getUnderCapStreak()}d under cap` },
      brain: { metric: `${state.brainNotes.length} ${state.brainNotes.length === 1 ? 'note' : 'notes'}`, sub: readingCount ? `${readingCount} currently reading` : 'Reading, learning & takeaways' },
      sex: { metric: `${weekOutreach} outreach`, sub: `Dating & sex life · ${state.socialEntries.length} total ${state.socialEntries.length === 1 ? 'log' : 'logs'}` },
      job: { metric: `${activeJobs} active`, sub: state.settings.currentRole.title ? `${state.settings.currentRole.title}${state.settings.currentRole.company ? ' @ ' + state.settings.currentRole.company : ''}` : 'Job roles, apps & interviews' },
      hustle: { metric: `${tsoOpen} open`, sub: 'thesecondorder · deliverables & milestones' },
      finance: { metric: st.formatMoney(monthExp, cur), sub: 'Income, expenses & savings' },
    };

    return `
      <div class="bucket-grid">
        ${st.BUCKETS.map((b) => `
          <button class="bucket-card" type="button" data-open-bucket="${b.id}">
            <div class="bucket-icon-wrap" style="background:${b.color}20;color:${b.color}">
              ${ic(b.icon)}
            </div>
            <div class="bucket-card-body">
              <div class="bucket-card-top">
                <span class="bucket-card-name">${esc(b.name)}</span>
                <span class="bucket-card-metric" style="color:${b.color}">${esc(meta[b.id].metric)}</span>
              </div>
              <div class="bucket-card-sub">${esc(meta[b.id].sub)}</div>
            </div>
            <span class="dim">${ic('right')}</span>
          </button>
        `).join('')}
      </div>
    `;
  }

  // ---- INLINE SVG CHARTS ----
  function renderWeightChart(weights, baseline, target) {
    const pts = weights.length
      ? [{ date: 'Start', kg: Number(baseline) || 92 }, ...weights.slice(-14)]
      : [{ date: 'Start', kg: Number(baseline) || 92 }];

    const w = 360, h = 130, pl = 34, pr = 12, pt = 14, pb = 22;
    const vals = pts.map((p) => Number(p.kg));
    if (target) vals.push(Number(target));
    const min = Math.floor(Math.min(...vals) - 1);
    const max = Math.ceil(Math.max(...vals) + 1);
    const span = Math.max(2, max - min);

    const x = (i) => pts.length === 1 ? (pl + w - pr) / 2 : pl + (i / (pts.length - 1)) * (w - pl - pr);
    const y = (v) => pt + (1 - (v - min) / span) * (h - pt - pb);

    const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.kg).toFixed(1)}`).join(' ');
    const targetLine = target ? `<line x1="${pl}" y1="${y(target).toFixed(1)}" x2="${w - pr}" y2="${y(target).toFixed(1)}" stroke="#10B981" stroke-dasharray="4 4" stroke-opacity="0.55" stroke-width="1.2"/><text x="${w - pr}" y="${(y(target) - 4).toFixed(1)}" fill="#10B981" font-size="9" text-anchor="end">goal ${target}</text>` : '';

    return `
      <div class="chart-wrap">
        <svg viewBox="0 0 ${w} ${h}" class="chart-svg">
          <text x="${pl - 6}" y="${pt + 4}" fill="#71717A" font-size="10" text-anchor="end">${max}</text>
          <text x="${pl - 6}" y="${h - pb}" fill="#71717A" font-size="10" text-anchor="end">${min}</text>
          <line x1="${pl}" y1="${h - pb}" x2="${w - pr}" y2="${h - pb}" stroke="#25252E" stroke-width="1"/>
          ${targetLine}
          ${pts.length > 1 ? `<path d="${line}" fill="none" stroke="#10B981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
          ${pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.kg).toFixed(1)}" r="${i === pts.length - 1 ? 4.5 : 3}" fill="#10B981" stroke="#09090B" stroke-width="1.5"/>`).join('')}
          ${pts.length > 1 ? `<text x="${pl}" y="${h - 6}" fill="#71717A" font-size="10">${esc(pts[0].date === 'Start' ? `${baseline}kg base` : pts[0].date.slice(5))}</text>
          <text x="${w - pr}" y="${h - 6}" fill="#A1A1AA" font-size="10" text-anchor="end">${esc(pts[pts.length - 1].date.slice(5))}</text>` : `<text x="${w / 2}" y="${h - 6}" fill="#71717A" font-size="10" text-anchor="middle">Baseline: ${baseline} kg · Log weigh-ins to plot trend</text>`}
        </svg>
      </div>
    `;
  }

  function renderCigBarChart(days = 14) {
    const st = S();
    const today = st.dateKey();
    const cap = Number(st.getState().settings.cigCap) || 0;
    const data = [];
    for (let i = days - 1; i >= 0; i--) {
      const dk = st.addDays(today, -i);
      data.push({ dk, count: st.getDailyCigs(dk), sf: st.hasSmokeFreeBadge(dk) });
    }
    const max = Math.max(cap + 2, ...data.map((d) => d.count), 4);
    const w = 360, h = 115, pl = 20, pr = 8, pt = 12, pb = 20;
    const bw = (w - pl - pr) / data.length;
    const y = (v) => pt + (1 - v / max) * (h - pt - pb);

    return `
      <div class="chart-wrap">
        <svg viewBox="0 0 ${w} ${h}" class="chart-svg">
          <line x1="${pl}" y1="${h - pb}" x2="${w - pr}" y2="${h - pb}" stroke="#25252E" stroke-width="1"/>
          <line x1="${pl}" y1="${y(cap).toFixed(1)}" x2="${w - pr}" y2="${y(cap).toFixed(1)}" stroke="#FACC15" stroke-dasharray="4 3" stroke-opacity="0.7" stroke-width="1.2"/>
          <text x="${pl - 4}" y="${y(cap) + 3}" fill="#FACC15" font-size="9" text-anchor="end">${cap}</text>
          ${data.map((d, i) => {
            const xPos = pl + i * bw + 3;
            const barW = Math.max(6, bw - 6);
            const barH = d.count === 0 ? (d.sf ? 6 : 2) : Math.max(4, (h - pb) - y(d.count));
            const color = d.count === 0 ? (d.sf ? '#10B981' : '#27272A') : (d.count > cap ? '#EF4444' : '#F97316');
            const label = d.dk.slice(8);
            return `
              <rect x="${xPos.toFixed(1)}" y="${(h - pb - barH).toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="3" fill="${color}"/>
              ${i % 2 === 1 || i === data.length - 1 ? `<text x="${(xPos + barW / 2).toFixed(1)}" y="${h - 6}" fill="#71717A" font-size="8.5" text-anchor="middle">${label}</text>` : ''}
            `;
          }).join('')}
        </svg>
      </div>
    `;
  }

  // ---- BUCKET: HEALTH ----
  function renderHealthView() {
    const st = S();
    const state = st.getState();
    const today = st.dateKey();
    const s = state.settings;

    const hairDone = st.hasHabitOnDate(today, 'Hair meds');
    const amlaDone = st.hasHabitOnDate(today, 'Amla');
    const water = st.getDailyNumericTotal(today, 'health', 'water');
    const cals = st.getDailyNumericTotal(today, 'health', 'calories');
    const prot = st.getDailyNumericTotal(today, 'health', 'protein');

    const latestWt = state.weights.length ? state.weights[state.weights.length - 1].kg : s.weightBaseline;
    const delta = +(latestWt - s.weightBaseline).toFixed(1);
    const calPct = Math.min(100, Math.round((cals / Math.max(1, s.calorieTarget)) * 100));
    const protPct = Math.min(100, Math.round((prot / Math.max(1, s.proteinTarget)) * 100));
    const waterPct = Math.min(100, Math.round((water / Math.max(1, s.waterTarget)) * 100));

    return `
      ${renderBucketPills('health')}

      <section class="card">
        <div class="card-title-row">
          <h3 class="card-title">Today's Core Habits</h3>
          <span class="dim" style="font-size:11px">${esc(st.formatShortDate(today))}</span>
        </div>
        <div class="preset-grid">
          <button class="preset-chip ${hairDone ? 'done' : ''}" style="--accent:var(--c-health)" type="button" data-health-habit="Hair meds">
            ${hairDone ? ic('checkSimple') : `<span class="dot" style="background:var(--c-health)"></span>`}
            Hair medicine
          </button>
          <button class="preset-chip ${amlaDone ? 'done' : ''}" style="--accent:var(--c-health)" type="button" data-health-habit="Amla">
            ${amlaDone ? ic('checkSimple') : `<span class="dot" style="background:var(--c-health)"></span>`}
            Amla
          </button>
        </div>

        <div class="divider" style="margin:12px 0"></div>

        <div class="card-title-row" style="margin-bottom:6px">
          <span style="font-size:13px;font-weight:600">RO Water</span>
          <div style="display:flex;align-items:center;gap:6px">
            <span class="tnum" style="font-size:13px;font-weight:700">${water} / ${s.waterTarget}</span>
            <button class="btn btn-xs" type="button" data-water-add="-1">–</button>
            <button class="btn btn-xs btn-primary" type="button" data-water-add="1">+1</button>
          </div>
        </div>
        <div class="prog-track"><div class="prog-fill" style="width:${waterPct}%;background:#38BDF8"></div></div>
      </section>

      <section class="card">
        <div class="card-title-row" style="margin-bottom:6px">
          <h3 class="card-title">Calories</h3>
          <span class="tnum" style="font-size:13px;font-weight:700">${cals} / ${s.calorieTarget} kcal</span>
        </div>
        <div class="prog-track" style="margin-bottom:8px"><div class="prog-fill" style="width:${calPct}%;background:${cals > s.calorieTarget ? '#F97316' : 'var(--c-health)'}"></div></div>
        <div class="input-row">
          <button class="btn btn-xs" type="button" data-cal-add="250">+250</button>
          <button class="btn btn-xs" type="button" data-cal-add="500">+500</button>
          <input class="input" id="health-cal-input" type="number" inputmode="numeric" placeholder="Custom kcal" style="height:34px;padding:4px 9px" />
          <button class="btn btn-xs btn-primary" type="button" id="health-cal-btn">Add</button>
        </div>

        <div class="divider" style="margin:14px 0 12px"></div>

        <div class="card-title-row" style="margin-bottom:6px">
          <h3 class="card-title">Protein</h3>
          <span class="tnum" style="font-size:13px;font-weight:700">${prot} / ${s.proteinTarget} g</span>
        </div>
        <div class="prog-track" style="margin-bottom:8px"><div class="prog-fill" style="width:${protPct}%;background:#8B5CF6"></div></div>
        <div class="input-row">
          <button class="btn btn-xs" type="button" data-prot-add="20">+20g</button>
          <button class="btn btn-xs" type="button" data-prot-add="35">+35g</button>
          <input class="input" id="health-prot-input" type="number" inputmode="numeric" placeholder="Custom g" style="height:34px;padding:4px 9px" />
          <button class="btn btn-xs btn-primary" type="button" id="health-prot-btn">Add</button>
        </div>
      </section>

      <section class="card">
        <div class="card-title-row">
          <h3 class="card-title">Weight Tracker</h3>
          <span class="badge" style="color:${delta <= 0 ? 'var(--c-health)' : '#FCA5A5'}">${delta > 0 ? '+' : ''}${delta} kg vs ${s.weightBaseline} kg</span>
        </div>
        <div class="stats-strip" style="margin-bottom:10px">
          <div class="stat-tile" style="background:var(--bg)">
            <div class="stat-val tnum">${s.weightBaseline}</div>
            <div class="stat-lbl">Baseline kg</div>
          </div>
          <div class="stat-tile" style="background:var(--bg)">
            <div class="stat-val tnum" style="color:var(--c-health)">${latestWt}</div>
            <div class="stat-lbl">Current kg</div>
          </div>
          <div class="stat-tile" style="background:var(--bg)">
            <div class="stat-val tnum">${s.weightTarget}</div>
            <div class="stat-lbl">Target kg</div>
          </div>
        </div>
        ${renderWeightChart(state.weights, s.weightBaseline, s.weightTarget)}
        <form id="health-weight-form" class="input-row" style="margin-top:8px">
          <input class="input" name="kg" type="number" step="0.1" inputmode="decimal" placeholder="Log today's weight (kg)" required />
          <button class="btn btn-primary" type="submit">Log</button>
        </form>
        ${state.weights.length ? `
          <div class="list" style="margin-top:10px">
            ${state.weights.slice().reverse().slice(0, 5).map((w) => `
              <div class="list-item" style="padding:7px 10px">
                <div class="list-item-body"><span class="tnum" style="font-weight:700">${w.kg} kg</span> <span class="dim" style="font-size:12px;margin-left:6px">${esc(w.date)}</span></div>
                <button class="del-btn" type="button" data-del-weight="${w.id}">${ic('trash')}</button>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </section>

      <section class="card">
        <div class="card-title-row">
          <h3 class="card-title">Workout / Exercise Log</h3>
        </div>
        <form id="health-workout-form" class="input-row" style="margin-bottom:10px">
          <input class="input" name="title" placeholder="e.g. Gym push, Run, Walk" required />
          <input class="input" name="minutes" type="number" inputmode="numeric" placeholder="Min" style="max-width:74px" value="30" />
          <button class="btn btn-primary" type="submit">Add</button>
        </form>
        ${state.workouts.length ? `
          <div class="list">
            ${state.workouts.slice(0, 8).map((w) => `
              <div class="list-item">
                <span class="dot" style="background:var(--c-health)"></span>
                <div class="list-item-body">
                  <div class="list-item-title">${esc(w.title)}${w.minutes ? ` · ${w.minutes}m` : ''}</div>
                  <div class="list-item-meta">${esc(w.date)}</div>
                </div>
                <button class="del-btn" type="button" data-del-workout="${w.id}">${ic('trash')}</button>
              </div>
            `).join('')}
          </div>
        ` : `<div class="empty-state">No workouts logged yet.</div>`}
      </section>
    `;
  }

  // ---- BUCKET: CIGARETTES ----
  function renderCigsView() {
    const st = S();
    const state = st.getState();
    const today = st.dateKey();
    const count = st.getDailyCigs(today);
    const cap = Number(state.settings.cigCap) || 0;
    const isSF = st.hasSmokeFreeBadge(today);
    const over = count > cap;
    const pct = cap > 0 ? Math.min(100, Math.round((count / cap) * 100)) : (count > 0 ? 100 : 0);

    const sfStreak = st.getSmokeFreeStreak();
    const ucStreak = st.getUnderCapStreak();
    const curMonth = st.monthKey(today);
    const monthTotal = state.events
      .filter((e) => e.date.startsWith(curMonth) && e.bucket === 'cigs' && e.type === 'cig')
      .reduce((s, e) => s + (Number(e.value) || 0), 0);

    return `
      ${renderBucketPills('cigs')}

      <section class="card">
        <div class="card-title-row">
          <h3 class="card-title">Today's Count</h3>
          <span class="badge" style="color:${over ? '#FCA5A5' : (count === 0 ? 'var(--c-health)' : '#FDE047')}">${over ? 'Over cap' : count === 0 ? 'Clean so far' : 'Within cap'}</span>
        </div>
        <div class="big-counter">
          <button class="counter-btn" type="button" data-cig-delta="-1" aria-label="Decrease">${ic('minus')}</button>
          <div class="counter-center">
            <div class="counter-num" style="color:${over ? 'var(--c-cigs)' : (count === 0 && isSF ? 'var(--c-health)' : 'var(--text)')}">${count}</div>
            <div class="counter-cap">Daily cap: <b>${cap}</b></div>
          </div>
          <button class="counter-btn" type="button" data-cig-delta="1" aria-label="Increase">${ic('plus')}</button>
        </div>
        <div class="prog-track" style="margin:10px 0 12px">
          <div class="prog-fill" style="width:${pct}%;background:${over ? 'var(--c-cigs)' : count === cap ? '#FACC15' : '#F97316'}"></div>
        </div>
        <button class="btn btn-block ${isSF ? '' : ''}" style="${isSF ? 'border-color:var(--c-health);color:var(--c-health);background:rgba(16,185,129,0.12)' : ''}" type="button" data-cig-smokefree>
          ${ic('checkSimple')} ${isSF ? 'Marked smoke-free today (tap to undo)' : 'Mark today smoke-free (0 cigs)'}
        </button>
      </section>

      <div class="stats-strip">
        <div class="stat-tile">
          <div class="stat-val tnum" style="color:var(--c-health)">${sfStreak}d</div>
          <div class="stat-lbl">Smoke-free</div>
        </div>
        <div class="stat-tile">
          <div class="stat-val tnum">${ucStreak}d</div>
          <div class="stat-lbl">Under cap</div>
        </div>
        <div class="stat-tile">
          <div class="stat-val tnum">${monthTotal}</div>
          <div class="stat-lbl">This month</div>
        </div>
      </div>

      <section class="card">
        <div class="card-title-row">
          <h3 class="card-title">Last 14 Days</h3>
          <span class="dim" style="font-size:11px">Dashed line = cap (${cap})</span>
        </div>
        ${renderCigBarChart(14)}
        <div class="dim" style="font-size:11px;margin-top:8px">Tip: Adjust your daily cap anytime in Settings (gear icon).</div>
      </section>
    `;
  }

  // ---- BUCKET: BRAIN FOOD ----
  function renderBrainView(ui) {
    const st = S();
    const q = (ui.brainQuery || '').trim().toLowerCase();
    const filter = ui.brainStatus || 'All';
    const items = st.getState().brainNotes.filter((b) => {
      if (filter !== 'All' && b.status !== filter) return false;
      if (q && !(b.title + ' ' + b.note + ' ' + b.kind).toLowerCase().includes(q)) return false;
      return true;
    });

    const pick = st.getBrainPick(st.dateKey(), ui.brainSkip || 0);

    return `
      ${renderBucketPills('brain')}

      ${pick ? `
        <section class="card" style="border-color:rgba(139,92,246,0.45)">
          <div class="card-title-row" style="margin-bottom:6px">
            <h3 class="card-title" style="color:var(--c-brain)">Today's Pick (${pick.index}/${pick.total})</h3>
            <span class="badge">${esc(pick.item.kind)}</span>
          </div>
          <div style="font-size:15px;font-weight:700;margin-bottom:10px;word-break:break-word">${esc(pick.item.title)}</div>
          <div class="journal-chip-row">
            ${pick.item.url ? `<a class="btn btn-xs btn-primary" href="${esc(pick.item.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Open ↗</a>` : ''}
            <button class="btn btn-xs" type="button" data-brain-done="${pick.item.id}" style="color:var(--c-health);border-color:rgba(16,185,129,0.45)">✓ Mark Done</button>
            ${pick.total > 1 ? `<button class="btn btn-xs" type="button" data-brain-skip>Next Pick ›</button>` : ''}
          </div>
        </section>
      ` : ''}

      <section class="card">
        <div class="card-title-row">
          <h3 class="card-title">Log Reading / Learning</h3>
          <button class="btn btn-xs" type="button" data-open-ai="summarize" style="color:var(--c-brain);border-color:rgba(139,92,246,0.4)">${ic('spark')} AI Summarize</button>
        </div>
        <form id="brain-form" style="display:flex;flex-direction:column;gap:8px">
          <input class="input" name="title" placeholder="Book, article, video, or idea…" required />
          <div class="input-grid-2">
            <select class="select" name="kind">
              <option>Book</option>
              <option>Article</option>
              <option>Video</option>
              <option>Podcast</option>
              <option>Course</option>
              <option>Note</option>
            </select>
            <select class="select" name="status">
              <option>Queue</option>
              <option>Reading</option>
              <option>Done</option>
            </select>
          </div>
          <textarea class="textarea" name="note" placeholder="URL, key takeaway, or note (optional)…"></textarea>
          <button class="btn btn-primary" type="submit">Save</button>
        </form>
      </section>

      <section class="card card-tight">
        <div class="card-title-row" style="margin-bottom:6px">
          <h3 class="card-title">Bulk Add Reading List</h3>
          <span class="dim" style="font-size:11px">1 per line → auto-suggested daily</span>
        </div>
        <form id="brain-bulk-form" style="display:flex;flex-direction:column;gap:8px">
          <textarea class="textarea" name="lines" placeholder="Paste article titles or URLs, one per line…&#10;Deep Work summary&#10;https://paulgraham.com/superlinear.html" required></textarea>
          <button class="btn btn-sm" type="submit">Add all to Queue</button>
        </form>
      </section>

      <div class="pill-scroll">
        ${['All', 'Reading', 'Done', 'Queue'].map((s) => `
          <button class="chip ${filter === s ? 'active' : ''}" type="button" data-brain-filter="${s}">${s}</button>
        `).join('')}
      </div>

      <input class="input" id="brain-search" value="${esc(ui.brainQuery || '')}" placeholder="Search notes & takeaways…" />

      <div class="list">
        ${items.length ? items.map((b) => `
          <div class="card card-tight">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;font-size:14px">${b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--text);text-decoration:none">${esc(b.title)} <span style="color:var(--c-brain)">↗</span></a>` : esc(b.title)}</div>
                <div class="list-item-meta" style="margin-top:3px">
                  <span class="badge" style="color:var(--c-brain)">${esc(b.kind)}</span>
                  <span>${esc(b.date)}</span>
                </div>
              </div>
              <select class="select" style="width:auto;font-size:12px;padding:4px 8px;min-height:30px" data-brain-status="${b.id}">
                ${['Reading', 'Done', 'Queue'].map((stOpt) => `<option ${b.status === stOpt ? 'selected' : ''}>${stOpt}</option>`).join('')}
              </select>
              <button class="del-btn" type="button" data-del-brain="${b.id}">${ic('trash')}</button>
            </div>
            ${b.note ? `<div style="margin-top:8px;font-size:13px;color:var(--text-2);white-space:pre-wrap">${esc(b.note)}</div>` : ''}
          </div>
        `).join('') : `<div class="empty-state">No Brain Food notes yet. Capture something you read or learned today.</div>`}
      </div>
    `;
  }

  // ---- BUCKET: SEX LIFE / DATING ----
  function renderSexView() {
    const st = S();
    const state = st.getState();
    const today = st.dateKey();
    const wk = st.weekKey(today);
    const wkItems = state.socialEntries.filter((e) => st.weekKey(e.date) === wk);
    const wkOutreach = wkItems.filter((e) => e.kind === 'outreach').reduce((s, e) => s + (Number(e.count) || 1), 0);
    const wkDates = wkItems.filter((e) => e.kind === 'date').length;
    const wkCheckin = wkItems.some((e) => e.kind === 'checkin');

    return `
      ${renderBucketPills('sex')}

      <div class="stats-strip">
        <div class="stat-tile">
          <div class="stat-val tnum" style="color:var(--c-sex)">${wkOutreach}</div>
          <div class="stat-lbl">Outreach / wk</div>
        </div>
        <div class="stat-tile">
          <div class="stat-val tnum">${wkDates}</div>
          <div class="stat-lbl">Dates / wk</div>
        </div>
        <div class="stat-tile">
          <div class="stat-val tnum" style="color:${wkCheckin ? 'var(--c-health)' : 'var(--text-3)'}">${wkCheckin ? 'Done' : 'Open'}</div>
          <div class="stat-lbl">Wk check-in</div>
        </div>
      </div>

      <section class="card">
        <div class="card-title-row"><h3 class="card-title">Quick Log</h3></div>
        <form id="sex-form" style="display:flex;flex-direction:column;gap:8px">
          <div class="input-grid-2">
            <select class="select" name="kind">
              <option value="outreach">Outreach</option>
              <option value="date">Date</option>
              <option value="match">Match</option>
              <option value="checkin">Weekly check-in</option>
            </select>
            <input class="input" name="count" type="number" inputmode="numeric" value="1" min="1" placeholder="Count" />
          </div>
          <input class="input" name="title" placeholder="Name / context (optional)" />
          <textarea class="textarea" name="note" placeholder="How it went / reflection (optional)…"></textarea>
          <button class="btn btn-primary" type="submit">Log &amp; drop dot</button>
        </form>
      </section>

      <section class="card">
        <div class="card-title-row"><h3 class="card-title">Recent History</h3></div>
        ${state.socialEntries.length ? `
          <div class="list">
            ${state.socialEntries.slice(0, 20).map((e) => `
              <div class="list-item" style="align-items:flex-start">
                <span class="dot" style="background:var(--c-sex);margin-top:6px"></span>
                <div class="list-item-body">
                  <div class="list-item-title">${esc(e.kind === 'outreach' ? `${e.count} outreach` : e.kind === 'checkin' ? 'Weekly check-in' : (e.kind.charAt(0).toUpperCase() + e.kind.slice(1)))}${e.title ? ` · ${esc(e.title)}` : ''}</div>
                  <div class="list-item-meta">${esc(e.date)}</div>
                  ${e.note ? `<div style="font-size:12px;color:var(--text-2);margin-top:4px;white-space:pre-wrap">${esc(e.note)}</div>` : ''}
                </div>
                <button class="del-btn" type="button" data-del-social="${e.id}">${ic('trash')}</button>
              </div>
            `).join('')}
          </div>
        ` : `<div class="empty-state">No entries yet. Use Quick Log or add a weekly check-in above.</div>`}
      </section>
    `;
  }

  // ---- BUCKET: JOB ----
  function renderJobView(ui) {
    const st = S();
    const state = st.getState();
    const role = state.settings.currentRole || {};
    const stageFilter = ui.jobStage || 'All';
    const items = state.jobs.filter((j) => stageFilter === 'All' || j.stage === stageFilter);
    const today = st.dateKey();
    const todayApps = state.events
      .filter((e) => e.date === today && e.bucket === 'job' && (e.type === 'job_app' || e.type === 'job_pipeline'))
      .reduce((s, e) => s + (Number(e.value) || 1), 0);

    return `
      ${renderBucketPills('job')}

      <section class="card">
        <div class="card-title-row">
          <h3 class="card-title">Current Role</h3>
          <button class="btn btn-xs btn-primary" type="button" data-job-quickapp>+1 App today (${todayApps})</button>
        </div>
        <form id="job-role-form" style="display:flex;flex-direction:column;gap:8px">
          <div class="input-grid-2">
            <input class="input" name="title" value="${esc(role.title || '')}" placeholder="Role title" />
            <input class="input" name="company" value="${esc(role.company || '')}" placeholder="Company" />
          </div>
          <div class="input-grid-2">
            <input class="input" name="comp" value="${esc(role.comp || '')}" placeholder="Current CTC / comp" />
            <input class="input" name="note" value="${esc(role.note || '')}" placeholder="Notice / goal" />
          </div>
          <button class="btn btn-sm" type="submit">Save current role</button>
        </form>
      </section>

      <section class="card">
        <div class="card-title-row"><h3 class="card-title">Add Target / Application</h3></div>
        <form id="job-add-form" style="display:flex;flex-direction:column;gap:8px">
          <div class="input-grid-2">
            <input class="input" name="company" placeholder="Company name" required />
            <input class="input" name="role" placeholder="Target role" />
          </div>
          <div class="input-grid-2">
            <select class="select" name="stage">
              ${st.JOB_STAGES.map((sg) => `<option ${sg === 'Applied' ? 'selected' : ''}>${sg}</option>`).join('')}
            </select>
            <input class="input" name="followUpDate" type="date" aria-label="Follow-up date" />
          </div>
          <input class="input" name="note" placeholder="Referral / link / notes (optional)" />
          <button class="btn btn-primary" type="submit">Add to pipeline</button>
        </form>
      </section>

      <div class="pill-scroll">
        ${['All', ...st.JOB_STAGES].map((sg) => {
          const count = sg === 'All' ? state.jobs.length : state.jobs.filter((j) => j.stage === sg).length;
          return `<button class="chip ${stageFilter === sg ? 'active' : ''}" type="button" data-job-filter="${sg}">${sg} (${count})</button>`;
        }).join('')}
      </div>

      <div class="list">
        ${items.length ? items.map((j) => `
          <div class="card card-tight">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;font-size:15px">${esc(j.company)}</div>
                <div class="muted" style="font-size:12px">${esc(j.role || 'Target role')}</div>
                <div class="list-item-meta" style="margin-top:4px">
                  <span>Applied ${esc(j.appliedDate)}</span>
                  ${j.followUpDate ? `<span class="badge" style="color:var(--c-job)">Follow-up ${esc(j.followUpDate)}</span>` : ''}
                </div>
              </div>
              <select class="select" style="width:auto;font-size:12px;padding:4px 8px;min-height:30px" data-job-stage="${j.id}">
                ${st.JOB_STAGES.map((sg) => `<option ${j.stage === sg ? 'selected' : ''}>${sg}</option>`).join('')}
              </select>
              <button class="del-btn" type="button" data-del-job="${j.id}">${ic('trash')}</button>
            </div>
            ${j.note ? `<div style="margin-top:6px;font-size:12px;color:var(--text-2)">${esc(j.note)}</div>` : ''}
          </div>
        `).join('') : `<div class="empty-state">No applications in this stage yet.</div>`}
      </div>
    `;
  }

  // ---- BUCKET: SIDE HUSTLE (thesecondorder) ----
  function renderHustleView() {
    const st = S();
    const items = st.getState().hustleItems;
    const weekly = items.filter((i) => i.kind === 'weekly');
    const tasks = items.filter((i) => i.kind === 'task');
    const milestones = items.filter((i) => i.kind === 'milestone');
    const wDone = weekly.filter((i) => i.done).length;
    const wPct = weekly.length ? Math.round((wDone / weekly.length) * 100) : 0;

    const renderGroup = (title, arr) => `
      <section class="card">
        <div class="card-title-row">
          <h3 class="card-title">${title}</h3>
          <span class="dim tnum" style="font-size:12px">${arr.filter((x) => x.done).length}/${arr.length}</span>
        </div>
        ${arr.length ? `
          <div class="list">
            ${arr.map((h) => `
              <div class="list-item">
                <button class="check-box ${h.done ? 'checked' : ''}" style="--accent:var(--c-hustle)" type="button" data-toggle-hustle="${h.id}">
                  ${h.done ? ic('checkSimple') : ''}
                </button>
                <div class="list-item-body">
                  <div class="list-item-title ${h.done ? 'checked' : ''}">${esc(h.title)}</div>
                  ${h.note ? `<div class="list-item-meta">${esc(h.note)}</div>` : ''}
                </div>
                <button class="del-btn" type="button" data-del-hustle="${h.id}">${ic('trash')}</button>
              </div>
            `).join('')}
          </div>
        ` : `<div class="empty-state" style="padding:10px">Nothing here yet.</div>`}
      </section>
    `;

    return `
      ${renderBucketPills('hustle')}

      <section class="card">
        <div class="card-title-row" style="margin-bottom:6px">
          <h3 class="card-title">Weekly Ship Progress</h3>
          <span class="tnum" style="font-size:13px;font-weight:700;color:var(--c-hustle)">${wPct}%</span>
        </div>
        <div class="prog-track" style="margin-bottom:12px"><div class="prog-fill" style="width:${wPct}%;background:var(--c-hustle)"></div></div>

        <form id="hustle-form" style="display:flex;flex-direction:column;gap:8px">
          <input class="input" name="title" placeholder="Task, deliverable, or milestone…" required />
          <div class="input-row">
            <select class="select" name="kind" style="flex:1">
              <option value="weekly">Weekly deliverable</option>
              <option value="task">Task</option>
              <option value="milestone">Milestone</option>
            </select>
            <button class="btn btn-primary" type="submit">Add</button>
          </div>
        </form>
      </section>

      ${renderGroup('Weekly Deliverables', weekly)}
      ${renderGroup('Tasks', tasks)}
      ${renderGroup('Milestones', milestones)}
    `;
  }

  // ---- BUCKET: FINANCES ----
  function renderFinanceView(ui) {
    const st = S();
    const state = st.getState();
    const cur = state.settings.currency || '₹';
    const finMonth = ui.finMonth || st.monthKey(st.dateKey());
    const [fy, fm] = finMonth.split('-').map(Number);

    const monthRows = state.finances.filter((f) => f.date.startsWith(finMonth));
    const income = monthRows.filter((f) => f.kind === 'income').reduce((s, f) => s + Number(f.amount || 0), 0);
    const expense = monthRows.filter((f) => f.kind === 'expense').reduce((s, f) => s + Number(f.amount || 0), 0);
    const saving = monthRows.filter((f) => f.kind === 'saving').reduce((s, f) => s + Number(f.amount || 0), 0);
    const net = income - expense;

    const catMap = {};
    for (const f of monthRows.filter((x) => x.kind === 'expense')) {
      catMap[f.category] = (catMap[f.category] || 0) + Number(f.amount || 0);
    }
    const cats = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
    const finKind = ui.finKind || 'expense';
    const finSearch = (ui.finQuery || '').toLowerCase();
    const visibleRows = finSearch
      ? monthRows.filter((f) => (f.category + ' ' + f.note + ' ' + f.kind).toLowerCase().includes(finSearch))
      : monthRows;

    return `
      ${renderBucketPills('finance')}

      <div class="cal-head" style="margin-bottom:0">
        <span style="font-size:16px;font-weight:700">${MONTHS[fm - 1]} ${fy}</span>
        <div class="cal-nav">
          <button class="icon-btn" type="button" data-fin-move="-1">${ic('left')}</button>
          <button class="icon-btn" type="button" data-fin-move="1">${ic('right')}</button>
        </div>
      </div>

      <div class="fin-summary">
        <div class="fin-card">
          <div class="fin-lbl">Income</div>
          <div class="fin-amt" style="color:var(--c-health)">${st.formatMoney(income, cur)}</div>
        </div>
        <div class="fin-card">
          <div class="fin-lbl">Expenses</div>
          <div class="fin-amt" style="color:#FCA5A5">${st.formatMoney(expense, cur)}</div>
        </div>
        <div class="fin-card">
          <div class="fin-lbl">Saved / Invested</div>
          <div class="fin-amt" style="color:var(--c-finance)">${st.formatMoney(saving, cur)}</div>
        </div>
        <div class="fin-card">
          <div class="fin-lbl">Net Cashflow</div>
          <div class="fin-amt" style="color:${net >= 0 ? 'var(--text)' : 'var(--c-cigs)'}">${st.formatMoney(net, cur)}</div>
        </div>
      </div>

      <section class="card">
        <div class="seg" style="margin-bottom:10px">
          ${['expense', 'income', 'saving'].map((k) => `
            <button type="button" class="seg-btn ${finKind === k ? 'active' : ''}" data-fin-kind="${k}">
              ${k === 'expense' ? 'Expense' : k === 'income' ? 'Income' : 'Save/Invest'}
            </button>
          `).join('')}
        </div>
        <form id="fin-form" style="display:flex;flex-direction:column;gap:8px">
          <input type="hidden" name="kind" value="${finKind}" />
          <div class="input-grid-2">
            <input class="input" name="amount" type="number" step="0.01" inputmode="decimal" placeholder="Amount (${esc(cur)})" required />
            <select class="select" name="category">
              ${st.FINANCE_CATEGORIES[finKind].map((c) => `<option>${esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="input-row">
            <input class="input" name="note" placeholder="Note (e.g. Lunch, Uber, SIP)" />
            <input class="input" name="date" type="date" value="${st.dateKey()}" style="max-width:142px" />
          </div>
          <button class="btn btn-primary" type="submit">Add entry</button>
        </form>
      </section>

      ${cats.length ? `
        <section class="card">
          <div class="card-title-row"><h3 class="card-title">Expense Breakdown</h3></div>
          <div style="display:flex;flex-direction:column;gap:9px">
            ${cats.map(([cat, amt]) => {
              const pct = expense ? Math.round((amt / expense) * 100) : 0;
              return `
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
                    <span style="font-weight:600">${esc(cat)}</span>
                    <span class="tnum muted">${st.formatMoney(amt, cur)} · ${pct}%</span>
                  </div>
                  <div class="prog-track"><div class="prog-fill" style="width:${pct}%;background:var(--c-finance)"></div></div>
                </div>
              `;
            }).join('')}
          </div>
        </section>
      ` : ''}

      <section class="card">
        <div class="card-title-row">
          <h3 class="card-title">Ledger (${visibleRows.length})</h3>
          <button class="btn btn-xs" type="button" data-export-fin-csv>CSV</button>
        </div>
        <input class="input" id="fin-search" value="${esc(ui.finQuery || '')}" placeholder="Filter category or note…" style="margin-bottom:10px" />
        ${visibleRows.length ? `
          <div class="list">
            ${visibleRows.map((f) => {
              const sign = f.kind === 'income' ? '+' : f.kind === 'saving' ? '→ ' : '-';
              const col = f.kind === 'income' ? 'var(--c-health)' : f.kind === 'saving' ? 'var(--c-finance)' : '#FCA5A5';
              return `
                <div class="list-item">
                  <div class="list-item-body">
                    <div class="list-item-title">${esc(f.note || f.category)}</div>
                    <div class="list-item-meta"><span>${esc(f.date)}</span><span class="badge">${esc(f.category)}</span></div>
                  </div>
                  <span class="tnum" style="font-weight:700;font-size:14px;color:${col}">${sign}${st.formatMoney(f.amount, cur)}</span>
                  <button class="del-btn" type="button" data-del-fin="${f.id}">${ic('trash')}</button>
                </div>
              `;
            }).join('')}
          </div>
        ` : `<div class="empty-state">No entries for this month yet.</div>`}
      </section>
    `;
  }

  // ---- TASKS VIEW ----
  function renderTasksView(ui) {
    const st = S();
    const state = st.getState();
    const scope = ui.taskScope || 'daily';
    const today = st.dateKey();
    const tasks = state.tasks.filter((t) => t.scope === scope);
    const doneCount = tasks.filter((t) => st.isTaskDone(t, today)).length;
    const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

    return `
      <div class="seg">
        ${['daily', 'weekly', 'once'].map((sc) => `
          <button type="button" class="seg-btn ${scope === sc ? 'active' : ''}" data-task-scope="${sc}">
            ${sc === 'daily' ? 'Daily' : sc === 'weekly' ? 'Weekly' : 'One-off'}
          </button>
        `).join('')}
      </div>

      <section class="card card-tight">
        <div class="card-title-row" style="margin-bottom:6px">
          <span style="font-size:13px;font-weight:600">${scope === 'daily' ? 'Today' : scope === 'weekly' ? 'This week (Mon–Sun)' : 'Backlog'}</span>
          <span class="tnum muted" style="font-size:12px">${doneCount}/${tasks.length} · ${pct}%</span>
        </div>
        <div class="prog-track"><div class="prog-fill" style="width:${pct}%;background:var(--c-health)"></div></div>
      </section>

      <section class="card">
        <form id="task-add-form" style="display:flex;flex-direction:column;gap:8px">
          <input type="hidden" name="scope" value="${scope}" />
          <input class="input" name="title" placeholder="New ${scope} task…" required />
          <div class="input-row">
            <select class="select" name="bucket" style="flex:1">
              ${st.BUCKETS.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}
            </select>
            <button class="btn btn-primary" type="submit">Add</button>
          </div>
        </form>
      </section>

      <div class="list">
        ${tasks.length ? tasks.map((t) => {
          const done = st.isTaskDone(t, today);
          const b = st.BUCKET_MAP[t.bucket] || { color: '#A1A1AA', short: '' };
          return `
            <div class="list-item">
              <button class="check-box ${done ? 'checked' : ''}" style="--accent:${b.color}" type="button" data-toggle-task="${t.id}">
                ${done ? ic('checkSimple') : ''}
              </button>
              <div class="list-item-body">
                <div class="list-item-title ${done ? 'checked' : ''}">${esc(t.title)}</div>
                <div class="list-item-meta"><span class="chip-dot" style="background:${b.color};width:6px;height:6px"></span>${esc(b.short)}</div>
              </div>
              <button class="del-btn" type="button" data-del-task="${t.id}">${ic('trash')}</button>
            </div>
          `;
        }).join('') : `<div class="empty-state">No ${scope} tasks yet.</div>`}
      </div>
    `;
  }

  // ---- 2027 TIMELINE VIEW ----
  function renderTimelineView(ui) {
    const st = S();
    const all = st.getState().milestones;
    const activeQ = ui.timelineQuarter || 'ALL';
    const totalDone = all.filter((m) => m.done).length;
    const totalPct = all.length ? Math.round((totalDone / all.length) * 100) : 0;
    const quarters = [
      { id: 'Q1', range: 'Jan – Mar 2027' },
      { id: 'Q2', range: 'Apr – Jun 2027' },
      { id: 'Q3', range: 'Jul – Sep 2027' },
      { id: 'Q4', range: 'Oct – Dec 2027' },
    ];

    const mode = ui.tlMode || 'milestones';
    if (mode === 'vision') {
      return renderVisionBoard(ui);
    }

    return `
      <div class="seg">
        <button type="button" class="seg-btn active" data-tl-mode="milestones">Milestones</button>
        <button type="button" class="seg-btn" data-tl-mode="vision">Vision Board</button>
      </div>

      <section class="card">
        <div class="card-title-row" style="margin-bottom:6px">
          <h3 class="card-title">2027 Overall Progress</h3>
          <span class="tnum" style="font-size:14px;font-weight:700">${totalDone}/${all.length} · ${totalPct}%</span>
        </div>
        <div class="prog-track"><div class="prog-fill" style="width:${totalPct}%;background:linear-gradient(90deg,var(--c-health),var(--c-job))"></div></div>
      </section>

      <div class="pill-scroll">
        <button class="chip ${activeQ === 'ALL' ? 'active' : ''}" type="button" data-tl-q="ALL">All 2027</button>
        ${quarters.map((q) => `<button class="chip ${activeQ === q.id ? 'active' : ''}" type="button" data-tl-q="${q.id}">${q.id}</button>`).join('')}
      </div>

      <section class="card">
        <form id="milestone-add-form" style="display:flex;flex-direction:column;gap:8px">
          <input class="input" name="title" placeholder="Add a 2027 milestone…" required />
          <div class="input-grid-2">
            <select class="select" name="quarter">
              ${quarters.map((q) => `<option value="${q.id}" ${(activeQ === q.id || (activeQ === 'ALL' && q.id === 'Q1')) ? 'selected' : ''}>${q.id} · ${q.range.split(' ')[0]}–${q.range.split(' ')[2]}</option>`).join('')}
            </select>
            <select class="select" name="bucket">
              ${st.BUCKETS.map((b) => `<option value="${b.id}">${esc(b.short)}</option>`).join('')}
            </select>
          </div>
          <div class="input-row">
            <input class="input" name="targetDate" type="date" value="2027-03-31" />
            <button class="btn btn-primary" type="submit">Add</button>
          </div>
        </form>
      </section>

      ${quarters.filter((q) => activeQ === 'ALL' || activeQ === q.id).map((q) => {
        const items = all.filter((m) => m.quarter === q.id);
        const done = items.filter((m) => m.done).length;
        const pct = items.length ? Math.round((done / items.length) * 100) : 0;
        return `
          <section class="card">
            <div class="card-title-row" style="margin-bottom:4px">
              <h3 class="card-title">${q.id} · ${q.range}</h3>
              <span class="quarter-pct">${pct}%</span>
            </div>
            <div class="quarter-bar">
              <div class="prog-track" style="flex:1"><div class="prog-fill" style="width:${pct}%;background:var(--c-job)"></div></div>
            </div>
            ${items.length ? `
              <div class="list">
                ${items.map((m) => {
                  const b = st.BUCKET_MAP[m.bucket] || { color: '#A1A1AA', short: '' };
                  return `
                    <div class="list-item">
                      <button class="check-box ${m.done ? 'checked' : ''}" style="--accent:${b.color}" type="button" data-toggle-ms="${m.id}">
                        ${m.done ? ic('checkSimple') : ''}
                      </button>
                      <div class="list-item-body">
                        <div class="list-item-title ${m.done ? 'checked' : ''}">${esc(m.title)}</div>
                        <div class="list-item-meta">
                          <span class="badge" style="color:${b.color}">${esc(b.short)}</span>
                          ${m.targetDate ? `<span>Target ${esc(m.targetDate)}</span>` : ''}
                        </div>
                      </div>
                      <button class="del-btn" type="button" data-del-ms="${m.id}">${ic('trash')}</button>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `<div class="empty-state" style="padding:10px">No milestones for ${q.id} yet.</div>`}
          </section>
        `;
      }).join('')}
    `;
  }

  // ---- VISION BOARD (inside 2027 tab, strictly device-only) ----
  function renderVisionBoard() {
    const st = S();
    const items = window.Vision ? window.Vision.getItems() : [];
    const bucketLabel = (id) => {
      if (id === 'all') return 'Daily log streak';
      if (id === 'cigs') return 'Smoke-free streak';
      const b = st.BUCKET_MAP[id];
      return b ? `${b.short} streak` : 'Streak';
    };

    return `
      <div class="seg">
        <button type="button" class="seg-btn" data-tl-mode="milestones">Milestones</button>
        <button type="button" class="seg-btn active" data-tl-mode="vision">Vision Board</button>
      </div>

      <section class="card">
        <div class="card-title-row" style="margin-bottom:6px">
          <h3 class="card-title">Add Goal Photo</h3>
          <span class="badge" style="color:var(--c-health)">Device-only · Private</span>
        </div>
        <p class="dim" style="font-size:12px;margin:0 0 10px">Photos stay strictly in your phone's local storage — never pushed to GitHub, Google Sheets, or JSON backups. Sharpen each photo as your streak grows.</p>
        <form id="vision-add-form" style="display:flex;flex-direction:column;gap:8px">
          <input class="input" name="title" placeholder="Goal title (e.g. Dream vibe, 78 kg fit, Desk)…" required />
          <input class="input" name="photo" type="file" accept="image/*" required style="padding:7px" />
          <div class="input-grid-2">
            <select class="select" name="bucket">
              <option value="all">Overall log streak</option>
              <option value="cigs">Smoke-free streak</option>
              ${st.BUCKETS.filter((b) => b.id !== 'cigs').map((b) => `<option value="${b.id}">${esc(b.short)} streak</option>`).join('')}
            </select>
            <input class="input" name="targetDays" type="number" inputmode="numeric" value="30" min="1" max="365" placeholder="Target days" />
          </div>
          <label class="toggle-row">
            <span>Blur until streak hits 100%</span>
            <input type="checkbox" name="blurReveal" checked />
          </label>
          <button class="btn btn-primary" type="submit">Add to Vision Board</button>
        </form>
      </section>

      ${items.length ? `
        <div class="vb-grid">
          ${items.map((it) => {
            const p = window.Vision.getProgress(it);
            const col = it.bucket === 'all' ? 'var(--c-health)' : (st.BUCKET_MAP[it.bucket] || { color: 'var(--c-health)' }).color;
            return `
              <article class="vb-card">
                <div class="vb-img-wrap">
                  <img class="vb-img" src="${esc(it.img)}" alt="${esc(it.title)}" style="filter:blur(${p.blurPx}px)" />
                  <span class="vb-overlay-badge tnum">${p.pct}% closer</span>
                  <button class="vb-del" type="button" data-del-vision="${it.id}" aria-label="Remove">${ic('x')}</button>
                </div>
                <div class="vb-body">
                  <div class="vb-title-row">
                    <span class="vb-title">${esc(it.title)}</span>
                    <span class="vb-sub">${p.streak} / ${p.target}d</span>
                  </div>
                  <div class="prog-track"><div class="prog-fill" style="width:${p.pct}%;background:${col}"></div></div>
                  <div class="dim" style="font-size:11px">${esc(bucketLabel(it.bucket))}${p.pct >= 100 ? ' · Unlocked!' : ` · ${p.target - p.streak}d to sharpen`}</div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      ` : `<div class="empty-state">No photos yet. Upload any personal goal photo from your gallery to track how close your streak gets you.</div>`}
    `;
  }

  // ---- BOTTOM SHEET: DAY DRAWER ----
  function renderDayDrawer(dk) {
    const st = S();
    const state = st.getState();
    const evs = st.getEventsByDate(dk);
    const cigs = st.getDailyCigs(dk);

    return `
      <div>
        <div class="section-label">Quick Presets (tap to add/remove)</div>
        <div class="preset-grid">
          ${state.presets.map((p) => {
            const b = st.BUCKET_MAP[p.bucket] || { color: '#A1A1AA' };
            const active =
              p.type === 'smoke_free' ? st.hasSmokeFreeBadge(dk)
              : p.type === 'cig_inc' ? cigs > 0
              : p.type === 'water' ? st.getDailyNumericTotal(dk, 'health', 'water') > 0
              : p.type === 'job_app' ? state.events.some((e) => e.date === dk && e.bucket === 'job' && e.type === 'job_app')
              : st.hasHabitOnDate(dk, p.label);
            const label = p.type === 'cig_inc' && cigs > 0 ? `+1 cig (${cigs})` : p.label;
            return `
              <button class="preset-chip ${active ? 'done' : ''}" style="--accent:${p.type === 'smoke_free' ? 'var(--c-health)' : b.color}" type="button" data-day-preset="${p.id}" data-day="${dk}">
                <span class="chip-dot" style="background:${p.type === 'smoke_free' ? 'var(--c-health)' : b.color}"></span>
                ${esc(label)}
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div>
        <div class="section-label">Add Custom Activity</div>
        <form id="day-custom-form" data-day="${dk}" style="display:flex;flex-direction:column;gap:8px">
          <input class="input" name="label" placeholder="e.g. Drank 2L water, Called recruiter…" required />
          <div class="input-row">
            <select class="select" name="bucket" style="flex:1">
              ${st.BUCKETS.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}
            </select>
            <button class="btn btn-primary" type="submit">Add dot</button>
          </div>
        </form>
      </div>

      <div>
        <div class="section-label">Logged Dots (${evs.length})</div>
        ${evs.length ? `
          <div class="list">
            ${evs.map((ev) => {
              const b = st.BUCKET_MAP[ev.bucket] || { color: '#A1A1AA', short: ev.bucket };
              return `
                <div class="list-item">
                  ${ev.type === 'smoke_free'
                    ? `<span class="dot-ring"></span>`
                    : `<span class="dot" style="background:${b.color};width:9px;height:9px"></span>`}
                  <div class="list-item-body">
                    <div class="list-item-title">${esc(ev.label)}</div>
                    <div class="list-item-meta">${esc(b.short)}</div>
                  </div>
                  <button class="del-btn" type="button" data-del-event="${ev.id}" data-refresh-day="${dk}">${ic('trash')}</button>
                </div>
              `;
            }).join('')}
          </div>
        ` : `<div class="empty-state" style="padding:12px">No activities logged on this day yet.</div>`}
      </div>
    `;
  }

  // ---- BOTTOM SHEET: SETTINGS & BACKUP ----
  function renderSettingsSheet() {
    const st = S();
    const state = st.getState();
    const s = state.settings;
    const dBackup = st.daysSinceBackup();
    const backupText = dBackup === null ? 'Never backed up yet' : dBackup === 0 ? 'Backed up today' : `Last backup ${dBackup}d ago`;

    const syncCfg = window.Sync ? window.Sync.getConfig() : { url: '', token: '', autoSync: true, lastSyncAt: null, lastError: null, dirty: false };
    const syncSt = window.Sync ? window.Sync.getStatus() : { configured: false, state: 'idle' };
    const syncBadge = !syncSt.configured
      ? 'Not connected'
      : syncSt.state === 'syncing'
        ? 'Syncing…'
        : syncSt.lastError
          ? 'Sync error'
          : syncSt.dirty
            ? 'Pending push'
            : syncSt.lastSyncAt
              ? `Synced ${new Date(syncSt.lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : 'Connected';
    const syncColor = !syncSt.configured
      ? 'var(--text-3)'
      : syncSt.lastError
        ? '#FCA5A5'
        : syncSt.dirty || syncSt.state === 'syncing'
          ? '#FDE047'
          : 'var(--c-health)';

    return `
      <div class="card card-tight" style="background:var(--bg)">
        <div class="card-title-row">
          <h3 class="card-title">Google Sheets Sync</h3>
          <span class="badge" style="color:${syncColor}">${esc(syncBadge)}</span>
        </div>
        <p class="dim" style="font-size:12px;margin:0 0 10px">Syncs your logs to your own private Google Sheet (for Gemini &amp; spreadsheet access) while keeping instant offline use. Token stays on this device and is never included in JSON backups.</p>
        ${syncSt.lastError ? `<div style="font-size:12px;color:#FCA5A5;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);border-radius:8px;padding:7px 9px;margin-bottom:8px">${esc(syncSt.lastError)}</div>` : ''}
        <form id="sync-config-form" style="display:flex;flex-direction:column;gap:8px">
          <label class="field">
            <span class="field-label">Apps Script Web App URL</span>
            <input class="input" name="url" type="url" value="${esc(syncCfg.url || '')}" placeholder="https://script.google.com/macros/s/…/exec" />
          </label>
          <label class="field">
            <span class="field-label">Secret Sync Token</span>
            <input class="input" name="token" type="password" value="${esc(syncCfg.token || '')}" placeholder="Same token set in Code.gs" autocomplete="off" />
          </label>
          <label class="toggle-row">
            <span>Auto-sync changes when online</span>
            <input type="checkbox" name="autoSync" ${syncCfg.autoSync ? 'checked' : ''} />
          </label>
          <div class="input-grid-2">
            <button class="btn btn-primary btn-sm" type="submit">Save config</button>
            <button class="btn btn-sm" type="button" data-sync-test ${!syncSt.configured ? 'disabled' : ''}>Test link</button>
          </div>
        </form>
        ${syncSt.configured ? `
          <div class="input-grid-2" style="margin-top:8px">
            <button class="btn btn-sm" type="button" data-sync-push>Push → Sheet</button>
            <button class="btn btn-sm" type="button" data-sync-pull>Pull ← Sheet</button>
          </div>
          <button class="btn btn-xs btn-ghost btn-block" style="margin-top:6px;color:#FCA5A5" type="button" data-sync-disconnect>Disconnect Sheet</button>
        ` : ''}
      </div>

      <div class="card card-tight" style="background:var(--bg)">
        <div class="card-title-row">
          <h3 class="card-title">AI Assistant (Gemini)</h3>
          <span class="badge" style="color:${window.AI && window.AI.isConfigured() ? 'var(--c-health)' : 'var(--text-3)'}">${window.AI && window.AI.isConfigured() ? 'Ready' : 'No key yet'}</span>
        </div>
        <p class="dim" style="font-size:12px;margin:0 0 10px">Bring your own free Gemini API key (Google AI Studio) to turn YouTube yoga/tutorial videos into summaries &amp; listicles and chat with your calendar. Stored only on this device — never included in JSON backups or Google Sheets.</p>
        <form id="ai-config-form" style="display:flex;flex-direction:column;gap:8px">
          <label class="field">
            <span class="field-label">Gemini API Key</span>
            <input class="input" name="apiKey" type="password" value="${esc(window.AI ? window.AI.getConfig().apiKey : '')}" placeholder="AIza…" autocomplete="off" />
          </label>
          <label class="field">
            <span class="field-label">Model</span>
            <input class="input" name="model" value="${esc(window.AI ? window.AI.getConfig().model : 'gemini-2.5-flash')}" placeholder="gemini-2.5-flash" />
          </label>
          <div class="input-grid-2">
            <button class="btn btn-primary btn-sm" type="submit">Save key</button>
            <button class="btn btn-sm" type="button" data-ai-test ${!(window.AI && window.AI.isConfigured()) ? 'disabled' : ''}>Test key</button>
          </div>
          ${window.AI && window.AI.isConfigured() ? `<button class="btn btn-xs btn-ghost btn-block" style="color:#FCA5A5" type="button" data-ai-clear>Clear API key</button>` : ''}
        </form>
      </div>

      <div class="card card-tight" style="background:var(--bg)">
        <div class="card-title-row">
          <h3 class="card-title">Backup &amp; Local Data</h3>
          <span class="badge" style="color:${dBackup === null || dBackup >= 7 ? '#FDE047' : 'var(--c-health)'}">${backupText}</span>
        </div>
        <p class="dim" style="font-size:12px;margin:0 0 10px">Export a JSON backup regularly so clearing browser data never loses your year.</p>
        <div class="input-grid-2" style="margin-bottom:8px">
          <button class="btn btn-primary" type="button" data-backup-export>${ic('download')} Export JSON</button>
          <button class="btn" type="button" data-backup-import>${ic('upload')} Import JSON</button>
        </div>
        <div class="input-grid-2">
          <button class="btn btn-sm" type="button" data-export-fin-csv>Finances CSV</button>
          <button class="btn btn-sm" type="button" data-export-job-csv>Jobs CSV</button>
        </div>
      </div>

      <form id="settings-targets-form" style="display:flex;flex-direction:column;gap:10px">
        <div class="section-label">Daily Targets &amp; Baseline</div>
        <div class="input-grid-2">
          <label class="field"><span class="field-label">Cigarette cap / day</span><input class="input" name="cigCap" type="number" inputmode="numeric" value="${s.cigCap}" /></label>
          <label class="field"><span class="field-label">Price / sutta (${esc(s.currency || '₹')})</span><input class="input" name="cigPrice" type="number" step="0.5" inputmode="decimal" value="${s.cigPrice ?? 25}" /></label>
          <label class="field"><span class="field-label">RO water goal</span><input class="input" name="waterTarget" type="number" inputmode="numeric" value="${s.waterTarget}" /></label>
          <label class="field"><span class="field-label">Calorie target (kcal)</span><input class="input" name="calorieTarget" type="number" inputmode="numeric" value="${s.calorieTarget}" /></label>
          <label class="field"><span class="field-label">Protein target (g)</span><input class="input" name="proteinTarget" type="number" inputmode="numeric" value="${s.proteinTarget}" /></label>
          <label class="field"><span class="field-label">Baseline weight (kg)</span><input class="input" name="weightBaseline" type="number" step="0.1" inputmode="decimal" value="${s.weightBaseline}" /></label>
          <label class="field"><span class="field-label">Target weight (kg)</span><input class="input" name="weightTarget" type="number" step="0.1" inputmode="decimal" value="${s.weightTarget}" /></label>
        </div>
        <button class="btn btn-primary" type="submit">Save targets</button>
      </form>

      <div>
        <div class="section-label">Quick Presets (shown in Day Drawer)</div>
        <div class="list" style="margin-bottom:8px">
          ${state.presets.map((p) => {
            const b = st.BUCKET_MAP[p.bucket] || { color: '#A1A1AA', short: '' };
            return `
              <div class="list-item" style="padding:7px 10px">
                <span class="chip-dot" style="background:${b.color}"></span>
                <div class="list-item-body"><span style="font-size:13px;font-weight:600">${esc(p.label)}</span> <span class="dim" style="font-size:11px">· ${esc(b.short)}</span></div>
                <button class="del-btn" type="button" data-del-preset="${p.id}">${ic('trash')}</button>
              </div>
            `;
          }).join('')}
        </div>
        <form id="preset-add-form" class="input-row">
          <input class="input" name="label" placeholder="New preset name" required />
          <select class="select" name="bucket" style="max-width:110px">
            ${st.BUCKETS.map((b) => `<option value="${b.id}">${esc(b.short)}</option>`).join('')}
          </select>
          <button class="btn btn-sm btn-primary" type="submit">Add</button>
        </form>
      </div>

      <div class="divider"></div>

      <div>
        <div class="section-label" style="color:#FCA5A5">Danger Zone</div>
        <button class="btn btn-danger btn-block" type="button" data-reset-all>Reset all local data</button>
      </div>
    `;
  }

  function renderImportPreview(summary) {
    return `
      <div class="card" style="background:var(--bg)">
        <div class="section-label">Backup Contents Detected</div>
        <div class="input-grid-2" style="font-size:13px;margin-top:6px">
          <div>Dots / Events: <b class="tnum">${summary.events}</b></div>
          <div>Finances: <b class="tnum">${summary.finances}</b></div>
          <div>Jobs: <b class="tnum">${summary.jobs}</b></div>
          <div>Weights: <b class="tnum">${summary.weights}</b></div>
          <div>Milestones: <b class="tnum">${summary.milestones}</b></div>
          <div>Tasks: <b class="tnum">${summary.tasks}</b></div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px">
        <button class="btn btn-primary btn-block" type="button" data-import-confirm="merge">Merge with existing data (safe)</button>
        <button class="btn btn-danger btn-block" type="button" data-import-confirm="replace">Replace all current data</button>
      </div>
    `;
  }

  // ---- BOTTOM SHEET: AI ASSISTANT (SUMMARIZE & ASK CALENDAR) ----
  function renderAISheet(ui) {
    const configured = window.AI && window.AI.isConfigured();
    const mode = ui.aiMode || 'summarize';
    const busy = Boolean(ui.aiBusy);
    const err = ui.aiError || '';
    const res = ui.aiResult; // { title, kind, url, text } or string for chat

    const noKeyBanner = !configured ? `
      <div class="card card-tight" style="background:rgba(250,204,21,0.08);border-color:rgba(250,204,21,0.35)">
        <div style="font-size:12px;color:#FDE047;margin-bottom:8px">Add your free Gemini API key (Google AI Studio) in Settings to turn videos into listicles and chat with your calendar.</div>
        <button class="btn btn-sm btn-primary" type="button" data-open-settings>Open Settings</button>
      </div>
    ` : '';

    if (mode === 'chat') {
      return `
        <div class="seg">
          <button type="button" class="seg-btn" data-ai-mode="summarize">Summarize Video / Text</button>
          <button type="button" class="seg-btn active" data-ai-mode="chat">Ask Calendar</button>
        </div>
        ${noKeyBanner}
        <form id="ai-chat-form" style="display:flex;flex-direction:column;gap:8px">
          <textarea class="textarea" name="question" placeholder="Ask: Where am I slipping this week? Compare my cigs vs last week? How much did I spend on food?" required>${esc(ui.aiQuestion || '')}</textarea>
          <button class="btn btn-primary" type="submit" ${busy || !configured ? 'disabled' : ''}>${busy ? 'Thinking…' : 'Ask Gemini'}</button>
        </form>
        ${err ? `<div style="font-size:12px;color:#FCA5A5;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);border-radius:8px;padding:8px 10px">${esc(err)}</div>` : ''}
        ${res && typeof res === 'string' ? `
          <div class="card card-tight" style="background:var(--bg)">
            <div style="font-size:13px;line-height:1.5;white-space:pre-wrap;color:var(--text)">${esc(res)}</div>
            <div style="display:flex;gap:8px;margin-top:10px">
              <button class="btn btn-xs" type="button" data-ai-copy>Copy answer</button>
            </div>
          </div>
        ` : ''}
      `;
    }

    const style = ui.aiStyle || 'listicle';
    return `
      <div class="seg">
        <button type="button" class="seg-btn active" data-ai-mode="summarize">Summarize Video / Text</button>
        <button type="button" class="seg-btn" data-ai-mode="chat">Ask Calendar</button>
      </div>
      ${noKeyBanner}
      <form id="ai-summarize-form" style="display:flex;flex-direction:column;gap:8px">
        <label class="field">
          <span class="field-label">YouTube URL, article text, or notes</span>
          <textarea class="textarea" name="input" placeholder="Paste a YouTube link (e.g. a yoga routine) or article notes…" required>${esc(ui.aiInput || '')}</textarea>
        </label>
        <div class="seg">
          <button type="button" class="seg-btn ${style === 'listicle' ? 'active' : ''}" data-ai-style="listicle">Checklist / Listicle</button>
          <button type="button" class="seg-btn ${style === 'summary' ? 'active' : ''}" data-ai-style="summary">Short Summary</button>
        </div>
        <button class="btn btn-primary" type="submit" ${busy || !configured ? 'disabled' : ''}>${busy ? 'Analyzing…' : `${ic('spark')} Generate`}</button>
      </form>
      ${err ? `<div style="font-size:12px;color:#FCA5A5;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);border-radius:8px;padding:8px 10px">${esc(err)}</div>` : ''}
      ${res && typeof res === 'object' ? `
        <div class="card card-tight" style="background:var(--bg)">
          <div class="card-title-row" style="margin-bottom:6px">
            <span style="font-weight:700;font-size:14px">${esc(res.title)}</span>
            <span class="badge" style="color:var(--c-brain)">${esc(res.kind)}</span>
          </div>
          <div style="font-size:13px;line-height:1.5;white-space:pre-wrap;color:var(--text-2);max-height:260px;overflow-y:auto">${esc(res.text)}</div>
          <div class="input-grid-2" style="margin-top:10px">
            <button class="btn btn-sm btn-primary" type="button" data-ai-save-brain>Save to Brain Food</button>
            <button class="btn btn-sm" type="button" data-ai-save-workout>Log as Workout</button>
          </div>
          <button class="btn btn-xs btn-ghost btn-block" style="margin-top:6px" type="button" data-ai-copy>Copy text</button>
        </div>
      ` : ''}
    `;
  }

  window.Views = {
    renderDayPage,
    renderCalendar,
    renderBucketsOverview,
    renderHealthView,
    renderCigsView,
    renderBrainView,
    renderSexView,
    renderJobView,
    renderHustleView,
    renderFinanceView,
    renderTasksView,
    renderTimelineView,
    renderDayDrawer,
    renderSettingsSheet,
    renderImportPreview,
    renderAISheet,
  };
})();
