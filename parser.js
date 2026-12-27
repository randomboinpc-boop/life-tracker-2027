// 100% Local Deterministic Quick-Log Parser (zero APIs)
(function () {
  function parseAmount(raw) {
    let s = String(raw).toLowerCase().replace(/,/g, '').trim();
    const mult = s.endsWith('k') ? 1000 : s.endsWith('l') ? 100000 : 1;
    if (mult > 1) s = s.slice(0, -1);
    const n = parseFloat(s);
    return Number.isFinite(n) ? +(n * mult).toFixed(2) : 0;
  }

  function guessFinanceCategory(text, kind) {
    const t = text.toLowerCase();
    if (kind === 'income') {
      if (/salary|paycheck|pay\b/.test(t)) return 'Salary';
      if (/tso|secondorder|hustle|side/.test(t)) return 'Side Hustle';
      if (/freelance|client|gig/.test(t)) return 'Freelance';
      if (/bonus/.test(t)) return 'Bonus';
      return 'Other';
    }
    if (kind === 'saving') {
      if (/sip|mf|mutual/.test(t)) return 'SIP / MF';
      if (/fd|rd/.test(t)) return 'FD / RD';
      if (/stock|equity|nifty/.test(t)) return 'Stocks';
      if (/ppf|nps/.test(t)) return 'PPF / NPS';
      if (/emerg/.test(t)) return 'Emergency Fund';
      return 'SIP / MF';
    }
    if (/food|dinner|lunch|breakfast|chai|coffee|swiggy|zomato|snack|meal|tea|protein/.test(t)) return 'Food';
    if (/uber|ola|auto|cab|metro|bus|petrol|fuel|ride|train|flight/.test(t)) return 'Transport';
    if (/rent|flat|room/.test(t)) return 'Rent';
    if (/wifi|bill|electric|recharge|mobile|net|water|gas/.test(t)) return 'Bills';
    if (/med|hair|minox|amla|gym|doc|clinic|health|whey/.test(t)) return 'Health';
    if (/shop|amazon|flipkart|clothes|shoe/.test(t)) return 'Shopping';
    if (/movie|drink|bar|beer|party|date|fun/.test(t)) return 'Fun';
    return 'Other';
  }

  function titleCase(s) {
    const t = s.trim();
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  }

  function splitClauses(input) {
    // Preserve commas inside numbers like 1,200
    const protectedText = input.replace(/(\d),(?=\d{3}\b)/g, '$1');
    return protectedText
      .split(/[\n,;]+|\s+\+\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function parseClause(raw, presets = []) {
    const s = raw.trim();
    const low = s.toLowerCase();

    // --- 1. Cigarette Intake ---
    if (/\b(smoke[\s-]?free|no cigs?|0 cigs?|zero cigs?|didn'?t smoke)\b/.test(low)) {
      return { bucket: 'cigs', type: 'smoke_free', label: 'Smoke-free', value: 0, display: 'Smoke-free day' };
    }
    let m = low.match(/^(\d+)\s*(?:cigs?|cigarettes?|smokes?|sutta)\b/) ||
            low.match(/^(?:cigs?|cigarettes?|smokes?|sutta)\s*[:=-]?\s*(\d+)\b/);
    if (m) {
      const n = parseInt(m[1], 10);
      return {
        bucket: 'cigs',
        type: 'cig',
        label: n === 1 ? '1 cig' : `${n} cigs`,
        value: n,
        display: n === 1 ? '1 cig' : `${n} cigs`,
      };
    }

    // --- 2. Finances (₹, rs, spent, paid, earned, income, sip, invested) ---
    m = s.match(/^(?:spent|paid|bought)?\s*(?:₹|rs\.?|inr)\s*([\d,.]+k?)\s*(.*)$/i) ||
        s.match(/^([\d,.]+k?)\s*(?:₹|rs\.?|inr)\s*(.*)$/i);
    if (m) {
      const amt = parseAmount(m[1]);
      if (amt > 0) {
        const note = m[2].trim();
        const kind = /\b(earned|received|salary|income)\b/i.test(note) ? 'income'
          : /\b(sip|invest|saved|mf)\b/i.test(note) ? 'saving'
          : 'expense';
        const cat = guessFinanceCategory(note, kind);
        return {
          bucket: 'finance',
          type: 'finance',
          kind,
          amount: amt,
          category: cat,
          note: note || cat,
          label: `${kind === 'income' ? '+' : kind === 'saving' ? 'Save ' : ''}₹${amt.toLocaleString('en-IN')} ${note || cat}`,
          display: `${kind === 'income' ? '+' : kind === 'saving' ? 'Save ' : ''}₹${amt.toLocaleString('en-IN')} ${note || cat}`,
        };
      }
    }

    m = s.match(/^(spent|paid|bought|expense)\s+(?:₹|rs\.?|inr)?\s*([\d,.]+k?)\s*(.*)$/i);
    if (m) {
      const amt = parseAmount(m[2]);
      if (amt > 0) {
        const note = m[3].replace(/^(?:on|for)\s+/i, '').trim();
        const cat = guessFinanceCategory(note, 'expense');
        return {
          bucket: 'finance',
          type: 'finance',
          kind: 'expense',
          amount: amt,
          category: cat,
          note: note || cat,
          label: `₹${amt.toLocaleString('en-IN')} ${note || cat}`,
          display: `₹${amt.toLocaleString('en-IN')} ${note || cat}`,
        };
      }
    }

    m = s.match(/^(earned|income|received|salary|credit(?:ed)?)\s+(?:₹|rs\.?|inr)?\s*([\d,.]+k?)\s*(.*)$/i);
    if (m) {
      const amt = parseAmount(m[2]);
      if (amt > 0) {
        const note = m[3].trim() || titleCase(m[1]);
        const cat = guessFinanceCategory(note + ' ' + m[1], 'income');
        return {
          bucket: 'finance',
          type: 'finance',
          kind: 'income',
          amount: amt,
          category: cat,
          note,
          label: `+₹${amt.toLocaleString('en-IN')} ${note}`,
          display: `+₹${amt.toLocaleString('en-IN')} ${note}`,
        };
      }
    }

    m = s.match(/^(sip|invested|invest|saved|saving|mf|ppf)\s+(?:₹|rs\.?|inr)?\s*([\d,.]+k?)\s*(.*)$/i);
    if (m) {
      const amt = parseAmount(m[2]);
      if (amt > 0) {
        const note = m[3].trim() || m[1].toUpperCase();
        const cat = guessFinanceCategory(note + ' ' + m[1], 'saving');
        return {
          bucket: 'finance',
          type: 'finance',
          kind: 'saving',
          amount: amt,
          category: cat,
          note,
          label: `Saved ₹${amt.toLocaleString('en-IN')} ${note}`,
          display: `Saved ₹${amt.toLocaleString('en-IN')} ${note}`,
        };
      }
    }

    // --- 3. Health: Weight, Calories, Protein, Water, Habits, Workout ---
    m = low.match(/^(?:weight|wt)?\s*(\d{2,3}(?:\.\d+)?)\s*kg\b/) ||
        low.match(/^(?:weight|wt)\s*[:=-]?\s*(\d{2,3}(?:\.\d+)?)\b/);
    if (m) {
      const kg = parseFloat(m[1]);
      if (kg >= 30 && kg <= 250) {
        return { bucket: 'health', type: 'weight', value: kg, label: `Weight ${kg} kg`, display: `${kg} kg` };
      }
    }

    m = low.match(/^(\d{2,4})\s*(?:kcal|cals?|calories?)\b\s*(.*)$/) ||
        low.match(/^(?:kcal|cals?|calories?)\s*[:=-]?\s*(\d{2,4})\b\s*(.*)$/);
    if (m) {
      const cal = parseInt(m[1], 10);
      const note = m[2] ? m[2].trim() : '';
      return {
        bucket: 'health',
        type: 'calories',
        value: cal,
        note,
        label: note ? `${cal} cal · ${note}` : `${cal} cal`,
        display: `${cal} cal`,
      };
    }

    m = low.match(/^(\d{1,3})\s*g?\s*(?:protein|prot)\b/) ||
        low.match(/^(?:protein|prot)\s*[:=-]?\s*(\d{1,3})\s*g?\b/);
    if (m) {
      const g = parseInt(m[1], 10);
      return { bucket: 'health', type: 'protein', value: g, label: `${g}g protein`, display: `${g}g protein` };
    }

    if (/\b(hair\s*meds?|minox(?:idil)?|finasteride|hair\s*medicine)\b/.test(low)) {
      return { bucket: 'health', type: 'habit', value: 1, label: 'Hair meds', display: 'Hair meds' };
    }
    if (/\bamla\b/.test(low)) {
      return { bucket: 'health', type: 'habit', value: 1, label: 'Amla', display: 'Amla' };
    }
    if (/\b(ro\s*water|water)\b/.test(low)) {
      const wm = low.match(/(\d+(?:\.\d+)?)\s*(?:l|litres?|liters?|glasses?|g)?\b/);
      const v = wm ? parseFloat(wm[1]) : 1;
      return { bucket: 'health', type: 'water', value: v > 0 ? v : 1, label: `RO water (${v || 1})`, display: `RO water +${v || 1}` };
    }

    m = s.match(/^(\d+)\s*(?:m|min|mins|minutes?)\s+(gym|workout|run|running|walk|walking|cardio|lift|lifting|yoga|swim|cycle|cycling)\b(.*)$/i) ||
        s.match(/^(gym|workout|run|running|walk|walking|cardio|lift|lifting|yoga|pushups|legs|chest|back|arms|shoulders)\b(?:\s+(\d+)\s*(?:m|min|mins|minutes?)?)?(.*)$/i);
    if (m) {
      const isNumFirst = /^\d+$/.test(m[1]);
      const mins = isNumFirst ? parseInt(m[1], 10) : (m[2] ? parseInt(m[2], 10) : 30);
      const act = titleCase(isNumFirst ? m[2] : m[1]);
      const note = (m[3] || '').trim();
      return {
        bucket: 'health',
        type: 'workout',
        title: act,
        value: mins,
        note,
        label: `${act} (${mins}m)`,
        display: `${act} ${mins}m`,
      };
    }

    // --- 4. Job ---
    m = s.match(/^(\d+)\s*(?:job\s*apps?|apps?|applications?)\b/i) ||
        s.match(/^(?:applied|job\s*apps?)\s*(\d+)\b/i);
    if (m) {
      const n = parseInt(m[1], 10);
      return {
        bucket: 'job',
        type: 'job_app',
        value: n,
        label: n === 1 ? '1 job app' : `${n} job apps`,
        display: n === 1 ? '1 job app' : `${n} job apps`,
      };
    }
    m = s.match(/^(applied(?:\s+to)?|interview(?:\s+with|\s+at)?|offer(?:\s+from)?|screen)\s+(.+)$/i);
    if (m) {
      const verb = m[1].toLowerCase();
      const company = m[2].trim();
      const stage = verb.startsWith('interview') ? 'Interview'
        : verb.startsWith('offer') ? 'Offer'
        : verb.startsWith('screen') ? 'Screen'
        : 'Applied';
      return {
        bucket: 'job',
        type: 'job_pipeline',
        company,
        role: '',
        stage,
        label: `${stage}: ${company}`,
        display: `${stage}: ${company}`,
      };
    }

    // --- 5. Side Hustle (thesecondorder) ---
    m = s.match(/^(?:tso|secondorder|thesecondorder|hustle|side\s*hustle)\s*[:=-]?\s+(.+)$/i);
    if (m) {
      const title = m[1].trim();
      return {
        bucket: 'hustle',
        type: 'hustle',
        title,
        label: `TSO: ${title}`,
        display: `TSO: ${title}`,
      };
    }

    // --- 6. Brain Food ---
    m = s.match(/^(read|reading|book|article|podcast|video|course|watched|learned|note)\s*[:=-]?\s+(.+)$/i);
    if (m) {
      const kw = m[1].toLowerCase();
      const kind = kw === 'article' ? 'Article'
        : kw === 'podcast' ? 'Podcast'
        : kw === 'video' || kw === 'watched' ? 'Video'
        : kw === 'course' ? 'Course'
        : kw === 'note' ? 'Note'
        : 'Book';
      const title = m[2].trim();
      return {
        bucket: 'brain',
        type: 'brain',
        kind,
        title,
        label: title,
        display: `${kind}: ${title}`,
      };
    }

    // --- 7. Sex Life / Dating ---
    m = low.match(/^(\d+)\s*(?:outreach|dms?|approaches?|matches?)\b/);
    if (m) {
      const n = parseInt(m[1], 10);
      const isMatch = /match/.test(low);
      return {
        bucket: 'sex',
        type: isMatch ? 'match' : 'outreach',
        value: n,
        label: isMatch ? `${n} match${n > 1 ? 'es' : ''}` : `${n} outreach`,
        display: isMatch ? `${n} match${n > 1 ? 'es' : ''}` : `${n} outreach`,
      };
    }
    m = s.match(/^(?:date(?:\s+with)?|went\s+on\s+a?\s*date(?:\s+with)?)\s*(.*)$/i);
    if (m) {
      const title = m[1].trim();
      return {
        bucket: 'sex',
        type: 'date',
        value: 1,
        title,
        label: title ? `Date: ${title}` : 'Date',
        display: title ? `Date: ${title}` : 'Date',
      };
    }
    if (/\b(weekly\s*check[\s-]?in|dating\s*check[\s-]?in)\b/.test(low)) {
      return { bucket: 'sex', type: 'checkin', value: 1, label: 'Weekly check-in', display: 'Weekly check-in' };
    }

    // --- 8. Match user's presets ---
    const presetMatch = presets.find((p) => low === p.label.toLowerCase() || low.startsWith(p.label.toLowerCase()));
    if (presetMatch) {
      return {
        bucket: presetMatch.bucket,
        type: presetMatch.type || 'habit',
        value: presetMatch.value ?? 1,
        label: presetMatch.label,
        display: presetMatch.label,
      };
    }

    // --- 9. Fallback custom activity ---
    return {
      bucket: 'health',
      type: 'custom',
      value: 1,
      label: titleCase(s),
      display: titleCase(s),
      isCustom: true,
    };
  }

  function parseInput(input, presets = []) {
    if (!input || !input.trim()) return [];
    return splitClauses(input).map((clause) => parseClause(clause, presets));
  }

  window.Parser = { parseInput, splitClauses };
})();
