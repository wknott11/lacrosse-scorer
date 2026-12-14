/* Lacrosse Scorer: offline scoring app for iPad (plain JS, no build step).
   Data lives in this device's localStorage. Use Games > Back up to save a copy off the device. */
(function () {
  'use strict';
  const G = window.LaxGuide;
  const esc = G.esc;
  const STORE_KEY = 'laxScorer.v1';

  /* ---------------- events ---------------- */
  // The 12 buttons on the scoring screen (prototype layout). team: true = team stat, no jersey needed.
  const GRID = [
    { id: 'goal', name: 'Goal', abbr: 'G', info: 'goal' },
    { id: 'assist', name: 'Assist', abbr: 'A', info: 'assist' },
    { id: 'shot', name: 'Shot', abbr: 'SH', info: 'shot' },
    { id: 'save', name: 'Save', abbr: 'SV', info: 'save' },
    { id: 'gb', name: 'Ground ball', abbr: 'GB', info: 'gb' },
    { id: 'fow', name: 'Faceoff', abbr: 'FO', info: 'fo' },
    { id: 'to', name: 'Turnover', abbr: 'TO', info: 'to' },
    { id: 'ct', name: 'Caused turnover', abbr: 'CT', info: 'ct' },
    { id: 'clear', name: 'Clear', abbr: 'CLR', info: 'clear', team: true },
    { id: 'pen', name: 'Penalty', abbr: 'PEN', info: 'pen' },
    { id: 'emo', name: 'Extra-man', abbr: 'EMO', info: 'emo', team: true },
    { id: 'sog', name: 'Shot on goal', abbr: 'SOG', info: 'sog' }
  ];
  // Every kind of logged entry, with the name shown in lists.
  const EVENTS = [
    { id: 'goal', name: 'Goal' }, { id: 'assist', name: 'Assist' }, { id: 'shot', name: 'Shot' }, { id: 'sog', name: 'Shot on goal' },
    { id: 'save', name: 'Save' }, { id: 'gb', name: 'Ground ball' }, { id: 'fow', name: 'Faceoff won' }, { id: 'fol', name: 'Faceoff lost' },
    { id: 'to', name: 'Turnover' }, { id: 'ct', name: 'Caused turnover' }, { id: 'pen', name: 'Penalty' },
    { id: 'timeout', name: 'Timeout', team: true }, { id: 'clr', name: 'Clear ✓', team: true }, { id: 'clrf', name: 'Failed clear', team: true },
    { id: 'clear', name: 'Clear', team: true }, { id: 'emo', name: 'Extra-man', team: true }
  ];
  const EV = {}; EVENTS.forEach((e) => { EV[e.id] = e; });
  const FOULS_PERSONAL = ['Slashing', 'Tripping', 'Cross-check', 'Illegal body check', 'Unnecessary roughness', 'Unsportsmanlike', 'Illegal stick', 'Illegal equipment', 'Targeting', 'Other personal'];
  const FOULS_TECH = ['Holding', 'Interference', 'Offside', 'Pushing', 'Warding off', 'Illegal screen', 'Stalling', 'Illegal procedure', 'Crease violation', 'Other technical'];
  const POS = { A: 'Attack', M: 'Midfield', D: 'Defense', G: 'Goalie' };

  /* ---------------- storage ---------------- */
  const DEFAULT_TEAM = 'James Island';
  // Built-in James Island roster (David chose 2026-12-14 to build full names into the public app).
  // Used until a device has its own saved roster (Games > Edit saved roster).
  const PLACEHOLDER = [[1, 'Nolan', 'Robinson', 'A'], [5, 'Gary', 'Styron', 'A'], [7, 'Archer', 'Logan', 'A'], [10, 'Sam', 'Rogers', 'M'], [11, 'Harrison', 'Pait', 'D'], [13, 'Jack', 'Stanton', 'A'], [14, 'Joey', 'Guidry', 'A'], [15, 'Sully', 'King', 'A'], [16, 'Anderson', 'Wright', 'A'], [20, 'Jameson', 'Weaver', 'D'], [21, 'Oliver', 'Ross', 'M'], [22, 'Cody', 'Griffin', 'M'], [23, 'Tripp', 'Knott', 'M'], [30, 'Cruz', 'Connolly', 'D'], [33, 'Mason', 'Tranchida', 'A'], [34, 'Felix', 'Petrowski', 'D'], [35, 'Brandon', 'Moody', 'D'], [40, 'Chandler', 'Brockman', 'G']];
  const placeholderPlayers = () => PLACEHOLDER.map(([n, first, last, pos]) => ({ id: 'ph' + n + '-' + Math.random().toString(36).slice(2, 6), n, first, last, pos, inHome: false, placeholder: true }));
  // A device with no saved roster gets the placeholder roster, and any game of ours with an empty roster
  // and nothing logged yet picks it up, so jersey buttons always show.
  function seedMyTeam(d) {
    if (d.myTeam.players.every((p) => p.placeholder)) d.myTeam.players = placeholderPlayers();
    Object.values(d.games || {}).forEach((g) => {
      ['home', 'away'].forEach((t) => {
        const nm = t === 'home' ? g.homeName : g.awayName;
        if (nm === d.myTeam.name && g.rosters && g.rosters[t].every((p) => p.placeholder) && !g.log.length) g.rosters[t] = d.myTeam.players.map((p) => Object.assign({}, p, { id: Math.random().toString(36).slice(2, 10) }));
      });
    });
  }
  function blankDb() { return { v: 1, games: {}, order: [], currentId: null, lastBackupAt: null, lastChangeAt: null, myTeam: { name: DEFAULT_TEAM, players: placeholderPlayers() } }; }
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return blankDb();
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object' || !d.games) return blankDb();
      const out = Object.assign(blankDb(), d);
      if (!out.myTeam || !Array.isArray(out.myTeam.players)) out.myTeam = { name: DEFAULT_TEAM, players: [] };
      seedMyTeam(out);
      return out;
    } catch (e) { console.error(e); return blankDb(); }
  }
  let db = load();
  let saveError = false;
  function save() {
    db.lastChangeAt = Date.now();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); saveError = false; }
    catch (e) { console.error(e); saveError = true; }
  }
  function saveMeta() { // save without marking a data change (e.g. backup time)
    try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch (e) { saveError = true; }
  }
  function askPersist() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ } }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const game = () => db.currentId ? db.games[db.currentId] : null;
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* ---------------- ui state ---------------- */
  const blankForm = () => ({ num: '', first: '', last: '', pos: '', inHome: false });
  const ui = {
    screen: db.currentId && db.games[db.currentId] ? 'score' : 'games',
    team: 'home', jersey: null, ev: null, editId: null, editQ: null, timeStr: '',
    modal: null, toast: null,
    rosterTeam: 'home', rosterCtx: 'game', form: blankForm(), formEditId: null, formErr: '',
    learn: { sec: 'basics', q: 0, clockS: 483, len: 30 },
    ng: null, updated: false
  };

  /* ---------------- helpers ---------------- */
  const qLabel = (q) => q <= 4 ? 'Q' + q : 'OT' + (q - 4);
  const teamName = (g, t) => (t === 'home' ? g.homeName : g.awayName) || (t === 'home' ? 'Home' : 'Away');
  const other = (t) => t === 'home' ? 'away' : 'home';
  const sortNum = (arr) => arr.slice().sort((a, b) => a.n - b.n);
  const sortRoster = (arr) => arr.slice().sort((a, b) => (Number(b.inHome) - Number(a.inHome)) || (a.n - b.n));
  const lastOf = (g, team, n) => { const p = (g.rosters[team] || []).find((x) => x.n === n); return p ? p.last : ''; };
  // Assist for a goal: an Assist entry linked to it, or (older data) a number stored on the goal itself.
  const assistFor = (g, goal) => { if (goal.assist != null) return goal.assist; const a = g.log.find((x) => x.ev === 'assist' && x.goalId === goal.id); return a ? a.n : null; };
  const goalById = (g, id) => g.log.find((x) => x.id === id && x.ev === 'goal');
  const goals = (g, team, q) => g.log.filter((e) => e.ev === 'goal' && e.team === team && (q == null || e.q === q)).length;
  const fmtS = (t) => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  const periodLen = (g, q) => (q <= 4 ? (g.qLen || 12) : 4) * 60;

  // "741" -> 461 s, "7:41" -> 461, "12" -> 12 s? No: 1–2 digits = seconds only when under 60.
  function parseTime(str) {
    const s = String(str || '').trim();
    if (!s) return { ok: true, sec: null };
    let m, sec;
    if ((m = s.match(/^(\d{1,2}):(\d{2})$/))) sec = (+m[1]) * 60 + (+m[2]), m = [null, m[1], m[2]];
    else if (/^\d{1,4}$/.test(s)) {
      const p = s.padStart(3, '0');
      m = [null, p.slice(0, -2), p.slice(-2)];
      sec = (+m[1]) * 60 + (+m[2]);
    } else return { ok: false };
    if (+m[2] > 59) return { ok: false };
    return { ok: true, sec };
  }

  function entryWho(g, e) {
    const tn = e.team === 'home' ? 'H' : 'A';
    if (EV[e.ev] && EV[e.ev].team) return tn + ' ' + teamName(g, e.team);
    if (e.n == null) return tn + ' TEAM';
    const ln = lastOf(g, e.team, e.n);
    return tn + ' #' + e.n + (ln ? ' ' + ln : '');
  }
  function entryWhat(e) {
    const ev = EV[e.ev]; let t = ev ? ev.name : e.ev;
    if (e.ev === 'goal' && game()) { const as = assistFor(game(), e); if (as != null) t += ' (A #' + as + ')'; }
    if (e.ev === 'assist') { const gl = e.goalId != null ? goalById(game(), e.goalId) : null; t += gl ? ' on #' + (gl.n == null ? 'TEAM' : gl.n) + '’s goal' : ' (no goal linked)'; }
    if (e.ev === 'emo') t += e.scored ? ' – scored' : ' – no goal';
    if (e.ev === 'pen' && e.pen) t += ' ' + fmtS(e.pen.len) + ' ' + e.pen.foul + (e.pen.rel ? '' : ' NR');
    return t;
  }
  const entryWhen = (e) => qLabel(e.q) + (e.t != null ? ' ' + fmtS(e.t) : '');

  let toastTimer = null;
  function toast(msg, warn) {
    ui.toast = { msg, warn: !!warn };
    clearTimeout(toastTimer);
    // Remove only the toast element so a field being typed in keeps focus.
    toastTimer = setTimeout(() => { ui.toast = null; const el = root.querySelector('.toast'); if (el) el.remove(); }, warn ? 7000 : 2500);
  }

  /* ---------------- stats ---------------- */
  function playerStats(g, team) {
    const rows = {};
    const row = (n) => rows[n] || (rows[n] = { n, g: 0, a: 0, sh: 0, sog: 0, sv: 0, gb: 0, fow: 0, fol: 0, to: 0, ct: 0, penN: 0, penS: 0 });
    sortNum(g.rosters[team]).forEach((p) => row(p.n));
    const tot = { n: 'TEAM', g: 0, a: 0, sh: 0, sog: 0, sv: 0, gb: 0, fow: 0, fol: 0, to: 0, ct: 0, penN: 0, penS: 0, clr: 0, clrf: 0, tmo: 0, emo: 0, emoG: 0 };
    const add = (r, k, v) => { if (r) r[k] += v; tot[k] += v; };
    g.log.forEach((e) => {
      if (e.team === team && e.ev === 'goal' && e.assist != null) add(row(e.assist), 'a', 1); // older data
      if (e.team !== team) return;
      const r = e.n == null ? null : row(e.n);
      switch (e.ev) {
        case 'goal': add(r, 'g', 1); if (r || e.n == null) { add(r, 'sh', 1); add(r, 'sog', 1); } break;
        case 'sog': add(r, 'sh', 1); add(r, 'sog', 1); break;
        case 'shot': add(r, 'sh', 1); break;
        case 'save': add(r, 'sv', 1); break;
        case 'gb': add(r, 'gb', 1); break;
        case 'fow': add(r, 'fow', 1); break;
        case 'fol': add(r, 'fol', 1); break;
        case 'to': add(r, 'to', 1); break;
        case 'ct': add(r, 'ct', 1); break;
        case 'pen': add(r, 'penN', 1); add(r, 'penS', e.pen ? e.pen.len : 0); break;
        case 'clr': tot.clr++; break;
        case 'clrf': tot.clrf++; break;
        case 'timeout': tot.tmo++; break;
        case 'assist': add(r, 'a', 1); break;
        case 'emo': tot.emo++; if (e.scored) tot.emoG++; break;
      }
    });
    // own goals with TEAM have no shooter: do not count as team shots
    const ownGoals = g.log.filter((e) => e.team === team && e.ev === 'goal' && e.n == null).length;
    tot.sh -= ownGoals; tot.sog -= ownGoals;
    return { rows: Object.values(rows).sort((a, b) => a.n - b.n), tot };
  }

  function penaltyWarnings(g, e) {
    if (e.ev !== 'pen' || e.n == null || !e.pen) return;
    const mine = g.log.filter((x) => x.ev === 'pen' && x.team === e.team && x.n === e.n && x.pen);
    const personalSecs = mine.filter((x) => x.pen.len >= 60).reduce((s, x) => s + x.pen.len, 0);
    const unsp = mine.filter((x) => /unsportsmanlike/i.test(x.pen.foul)).length;
    if (unsp >= 2) toast('#' + e.n + ' has 2 unsportsmanlike conduct penalties: that is an ejection (NFHS). Tell the nearest official.', true);
    else if (personalSecs >= 300) toast('#' + e.n + ' has ' + fmtS(personalSecs) + ' of personal fouls: fouled out at 5:00 (NFHS). Tell the nearest official.', true);
  }
  function timeoutWarning(g, e) {
    if (e.ev !== 'timeout') return;
    const inSame = (q) => e.q <= 4 ? (q <= 4 && Math.ceil(q / 2) === Math.ceil(e.q / 2)) : q === e.q;
    const n = g.log.filter((x) => x.ev === 'timeout' && x.team === e.team && inSame(x.q)).length;
    const limit = e.q <= 4 ? 2 : 1;
    if (n > limit) toast(teamName(g, e.team) + ' has used ' + n + ' timeouts ' + (e.q <= 4 ? 'this half (limit 2, NFHS)' : 'this overtime (limit 1, per the guide)') + '. Tell the nearest official.', true);
  }

  /* ---------------- entry flow ---------------- */
  function currentQ(g) { return ui.editId ? ui.editQ : g.curQ; }

  function startEnter() {
    const g = game(); if (!g) return;
    if (!ui.ev) { toast('Tap an event first.'); return; }
    const evd = EV[ui.ev];
    if (!evd.team && ui.jersey == null) { toast('Tap a jersey number (or TEAM) first.'); return; }
    const pt = parseTime(ui.timeStr);
    const q = currentQ(g);
    if (!pt.ok) { toast('Clock time not understood. Type it like 741 or 7:41.', true); return; }
    if (pt.sec != null && pt.sec > periodLen(g, q)) { toast('Clock time is longer than the period (' + fmtS(periodLen(g, q)) + ').', true); return; }
    const old = ui.editId ? g.log.find((x) => x.id === ui.editId) : null;
    const e = { id: old ? old.id : null, team: ui.team, q, t: pt.sec, n: evd.team || ui.jersey === 'T' ? null : ui.jersey, ev: ui.ev, ts: old ? old.ts : Date.now() };
    if (old && old.ev === 'goal' && e.ev === 'goal' && old.assist != null) e.assist = old.assist;
    if (e.ev === 'assist') {
      if (old && old.ev === 'assist' && old.team === e.team) e.goalId = old.goalId;
      else {
        const linked = new Set(g.log.filter((x) => x.ev === 'assist' && x.goalId != null && x.id !== e.id).map((x) => x.goalId));
        const gl = g.log.find((x) => x.ev === 'goal' && x.team === e.team && x.assist == null && !linked.has(x.id));
        e.goalId = gl ? gl.id : null;
        if (gl && gl.n === e.n) { toast('#' + e.n + ' scored that goal; a player cannot assist his own goal.', true); render(); return; }
      }
      if (e.goalId == null) { toast('Not logged: no ' + teamName(g, e.team) + ' goal without an assist to link it to. Log the goal first, then the assist.', true); render(); return; }
      else if (e.t == null) { const gl = goalById(g, e.goalId); if (gl) { e.t = gl.t; e.q = gl.q; } }
    }
    if (ui.ev === 'clear') { ui.modal = { type: 'result', entry: e, title: 'Clear · ' + teamName(g, e.team), yes: 'Successful', no: 'Failed', kind: 'clear', cur: old ? (old.ev === 'clr') : null }; render(); return; }
    if (ui.ev === 'emo') { ui.modal = { type: 'result', entry: e, title: 'Extra-man · ' + teamName(g, e.team) + ' man-up', yes: 'Scored', no: 'No goal', kind: 'emo', cur: old ? !!old.scored : null }; render(); return; }
    if (e.ev === 'pen') {
      const op = old && old.pen ? old.pen : null;
      ui.modal = { type: 'pen', entry: e, foul: op ? op.foul : '', len: op ? op.len : 0, rel: op ? op.rel : true, err: '' };
      render(); return;
    }
    if (e.ev === 'fow' && !old) { ui.modal = { type: 'folost', entry: e }; render(); return; }
    commit(e);
  }

  function commit(e, extra) {
    const g = game();
    if (e.id) g.log = g.log.map((x) => x.id === e.id ? e : x);
    else { e.id = g.nextId++; g.log.unshift(e); }
    if (extra) { extra.id = g.nextId++; g.log.unshift(extra); }
    save();
    const wasEdit = !!ui.editId;
    ui.editId = null; ui.editQ = null; ui.ev = null; ui.jersey = null; ui.timeStr = ''; ui.modal = null;
    if (saveError) toast('Could not save to this iPad! Back up now from the Games screen.', true);
    else toast((wasEdit ? 'Updated: ' : 'Logged: ') + entryWhat(e));
    penaltyWarnings(g, e); timeoutWarning(g, e);
    render();
  }

  /* ---------------- roster import ---------------- */
  const POS_WORDS = { a: 'A', att: 'A', attack: 'A', attackman: 'A', m: 'M', mid: 'M', middie: 'M', midfield: 'M', midfielder: 'M', fo: 'M', fogo: 'M', ssdm: 'M', dm: 'M', lsm: 'M', d: 'D', def: 'D', defense: 'D', defence: 'D', defenseman: 'D', g: 'G', gk: 'G', goalie: 'G', goalkeeper: 'G' };
  const posOf = (cell) => { const k = String(cell || '').toLowerCase().replace(/[^a-z/]/g, ''); if (POS_WORDS[k]) return POS_WORDS[k]; const first = k.split('/')[0]; return POS_WORDS[first] || null; };
  const numOf = (cell) => { const m = String(cell || '').trim().match(/^#?(\d{1,2})$/); return m ? parseInt(m[1], 10) : null; };
  function splitCsvLine(line, delim) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === delim) { out.push(cur.trim()); cur = ''; } else cur += c;
    }
    out.push(cur.trim()); return out;
  }
  const cap = (w) => w ? w.charAt(0).toUpperCase() + w.slice(1) : '';
  const tidy = (w) => { const t = String(w || '').trim().replace(/\s+/g, ' '); return t === t.toUpperCase() && /[A-Z]/.test(t) ? t.toLowerCase().split(/([ \-'])/).map(cap).join('') : t; };
  // Returns { players, skipped, note }. Reads CSV/TSV (with or without a header row) or plain lines like "14 David Knott".
  function parseRoster(text) {
    const lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const players = [], skipped = []; let note = '';
    if (!lines.length) return { players, skipped, note: 'The file is empty.' };
    const delim = ['\t', ',', ';'].find((d) => lines.filter((l) => l.includes(d)).length >= Math.max(1, Math.floor(lines.length / 2))) || null;
    let cols = null, start = 0;
    if (delim) {
      const head = splitCsvLine(lines[0], delim).map((h) => h.toLowerCase());
      if (!head.some((h) => numOf(h) != null)) {
        const find = (re) => head.findIndex((h) => re.test(h));
        cols = { n: find(/^(#|no\.?|num|number|jersey|jersey ?#|jersey number)$|jersey|number|^#/), last: find(/last|surname/), first: find(/first|given/), name: find(/^(name|player|player name|full name)$/), pos: find(/^pos|position/) };
        start = 1;
        if (cols.n < 0) cols = null;
      }
    }
    for (let i = start; i < lines.length; i++) {
      const raw = lines[i];
      const cells = delim ? splitCsvLine(raw, delim) : raw.split(/\s+/);
      let n = null, first = '', last = '', pos = '';
      if (cols) {
        n = numOf(cells[cols.n]);
        if (cols.last >= 0) last = cells[cols.last] || '';
        if (cols.first >= 0) first = cells[cols.first] || '';
        if (cols.name >= 0 && !last && !first) { const w = (cells[cols.name] || '').trim(); if (w.includes(',')) { [last, first] = w.split(',').map((x) => x.trim()); } else { const parts = w.split(/\s+/); last = parts.pop() || ''; first = parts.join(' '); } }
        if (cols.pos >= 0) pos = posOf(cells[cols.pos]) || '';
      } else {
        const ni = cells.findIndex((c) => numOf(c) != null);
        if (ni >= 0) n = numOf(cells[ni]);
        const rest = cells.filter((c, j) => j !== ni && c !== '');
        const pi = rest.findIndex((c) => posOf(c));
        if (pi >= 0) { pos = posOf(rest[pi]); rest.splice(pi, 1); }
        const names = rest.filter((c) => /[A-Za-z]/.test(c) && !/^(fr|so|jr|sr|freshman|sophomore|junior|senior|\d+(th)?)$/i.test(c));
        if (delim) { last = names[0] || ''; first = names[1] || ''; } // number, last, first
        else { last = names.length ? names[names.length - 1] : ''; first = names.slice(0, -1).join(' '); } // 14 David Knott
      }
      if (n == null) { skipped.push(raw); continue; }
      if (players.some((p) => p.n === n)) { skipped.push(raw + ' (number ' + n + ' twice)'); continue; }
      players.push({ id: uid(), n, first: tidy(first), last: tidy(last), pos, inHome: false });
    }
    if (!cols && delim) note = 'No header row found, so each line was read as number, last name, first name.';
    if (!delim) note = 'Each line was read as number, then first name, then last name.';
    return { players, skipped, note };
  }

  /* ---------------- backup / export ---------------- */
  async function shareOrDownload(filename, text, mime) {
    const blob = new Blob([text], { type: mime });
    try {
      const file = new File([blob], filename, { type: mime });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return true;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return false;
      console.warn('share failed, falling back to download', e);
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
    return true;
  }
  const stamp = () => { const d = new Date(); return today() + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0'); };
  async function backupAll() {
    const data = { app: 'lacrosse-scorer', format: 1, exportedAt: new Date().toISOString(), myTeam: db.myTeam, games: db.order.map((id) => db.games[id]).filter(Boolean) };
    const ok = await shareOrDownload('lacrosse-backup-' + stamp() + '.json', JSON.stringify(data, null, 1), 'application/json');
    if (ok) { db.lastBackupAt = Date.now(); saveMeta(); toast('Backup created. Keep it in Files, iCloud Drive or email it to yourself.'); render(); }
  }
  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      let data;
      try { data = JSON.parse(reader.result); } catch (e) { toast('That file is not a backup from this app.', true); render(); return; }
      if (!data || data.app !== 'lacrosse-scorer' || !Array.isArray(data.games)) { toast('That file is not a backup from this app.', true); render(); return; }
      const valid = data.games.filter((x) => x && x.id && x.rosters && Array.isArray(x.log));
      const dup = valid.filter((x) => db.games[x.id]).length;
      const hasTeam = data.myTeam && Array.isArray(data.myTeam.players) && data.myTeam.players.length;
      if (!confirm('Restore ' + valid.length + ' game(s) from this backup?' + (dup ? ' ' + dup + ' already on this iPad will be replaced by the backup copy.' : '') + (hasTeam ? ' Your saved ' + (data.myTeam.name || 'team') + ' roster will also be replaced by the backup copy.' : ''))) return;
      valid.forEach((x) => { if (!db.games[x.id]) db.order.unshift(x.id); db.games[x.id] = x; });
      if (hasTeam) db.myTeam = data.myTeam;
      save(); toast('Restored ' + valid.length + ' game(s).'); render();
    };
    reader.readAsText(file);
  }
  const csvCell = (v) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function exportCsv() {
    const g = game(); if (!g) return;
    const lines = [];
    const L = (arr) => lines.push(arr.map(csvCell).join(','));
    L(['Game', teamName(g, 'home') + ' vs ' + teamName(g, 'away'), g.date, g.location || '']);
    L([]); L(['Score by period']); const qs = periods(g);
    L(['Team'].concat(qs.map(qLabel), ['Final']));
    ['home', 'away'].forEach((t) => L([teamName(g, t)].concat(qs.map((q) => goals(g, t, q)), [goals(g, t)])));
    L([]); L(['Scoring summary']); L(['Period', 'Time left', 'Team', 'Scorer', 'Assist']);
    g.log.slice().reverse().filter((e) => e.ev === 'goal').forEach((e) => L([qLabel(e.q), e.t != null ? fmtS(e.t) : '', teamName(g, e.team), e.n == null ? 'TEAM' : e.n, assistFor(g, e) != null ? assistFor(g, e) : '']));
    L([]); L(['Penalties']); L(['Period', 'Time left', 'Team', 'Number', 'Foul', 'Length', 'Releasable', 'Release time']);
    g.log.slice().reverse().filter((e) => e.ev === 'pen').forEach((e) => L([qLabel(e.q), e.t != null ? fmtS(e.t) : '', teamName(g, e.team), e.n == null ? 'TEAM' : e.n, e.pen ? e.pen.foul : '', e.pen ? fmtS(e.pen.len) : '', e.pen && e.pen.rel ? 'Yes' : 'No', e.pen && e.pen.release ? e.pen.release : '']));
    ['home', 'away'].forEach((t) => {
      const st = playerStats(g, t);
      L([]); L(['Player stats', teamName(g, t)]);
      L(['Number', 'Name', 'G', 'A', 'Pts', 'Sh', 'SOG', 'GB', 'FO W', 'FO L', 'TO', 'CT', 'Saves', 'Pen', 'Pen time']);
      st.rows.forEach((r) => { const p = g.rosters[t].find((x) => x.n === r.n); L([r.n, p ? [p.first, p.last].filter(Boolean).join(' ') : '', r.g, r.a, r.g + r.a, r.sh, r.sog, r.gb, r.fow, r.fol, r.to, r.ct, r.sv, r.penN, fmtS(r.penS)]); });
      const T = st.tot; L(['Total', '', T.g, T.a, T.g + T.a, T.sh, T.sog, T.gb, T.fow, T.fol, T.to, T.ct, T.sv, T.penN, fmtS(T.penS)]);
      L(['Clears', T.clr + ' of ' + (T.clr + T.clrf)]); L(['Extra-man goals', T.emoG + ' of ' + T.emo]); L(['Timeouts', T.tmo]);
    });
    L([]); L(['Full log (oldest first)']); L(['Period', 'Time left', 'Team', 'Number', 'Event', 'Detail']);
    g.log.slice().reverse().forEach((e) => L([qLabel(e.q), e.t != null ? fmtS(e.t) : '', teamName(g, e.team), e.n == null ? '' : e.n, EV[e.ev] ? EV[e.ev].name : e.ev, entryWhat(e)]));
    const nm = (teamName(g, 'home') + '-vs-' + teamName(g, 'away')).replace(/[^A-Za-z0-9-]+/g, '_');
    shareOrDownload('lacrosse-' + nm + '-' + g.date + '.csv', lines.join('\n'), 'text/csv');
  }
  function periods(g) { const maxQ = Math.max(4, g.curQ || 1, ...g.log.map((e) => e.q)); return Array.from({ length: maxQ }, (_, i) => i + 1); }

  /* ---------------- icons ---------------- */
  const svg = (p, w = 20) => '<svg width="' + w + '" height="' + w + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const IC = {
    users: svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.9"></path><path d="M16 3.1a4 4 0 0 1 0 7.8"></path>'),
    book: svg('<path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z"></path><path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"></path>'),
    sheet: svg('<rect x="3" y="3" width="18" height="18" rx="2"></rect><path d="M3 9h18"></path><path d="M9 21V9"></path>'),
    list: svg('<path d="M8 6h13"></path><path d="M8 12h13"></path><path d="M8 18h13"></path><path d="M3 6h.01"></path><path d="M3 12h.01"></path><path d="M3 18h.01"></path>'),
    edit: svg('<path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"></path>'),
    x: svg('<path d="M18 6 6 18"></path><path d="M6 6l12 12"></path>'),
    info: svg('<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-5"></path><path d="M12 8h.01"></path>', 24)
  };

  /* ---------------- views ---------------- */
  function topBar(g, extraLeft) {
    return '<header class="bar"><div class="bar-left"><img class="logo" src="icons/logo.png" alt="JI Lacrosse">' + extraLeft + '</div><div class="bar-right">' +
      '<button class="btn-bar" data-act="go" data-arg="roster">' + IC.users + 'Roster</button>' +
      '<button class="btn-bar" data-act="go" data-arg="sheet">' + IC.sheet + 'Scoresheet</button>' +
      '<button class="btn-bar" data-act="go" data-arg="games">' + IC.list + 'Games</button>' +
      '<button class="btn-bar solid" data-act="go" data-arg="learn">' + IC.book + 'Learn</button>' +
      '</div></header>';
  }

  function backupBanner() {
    const n = db.order.length;
    if (!n || !db.lastChangeAt) return '';
    const stale = !db.lastBackupAt || (db.lastChangeAt - db.lastBackupAt > 0 && Date.now() - db.lastBackupAt > 1000 * 60 * 60 * 12);
    if (saveError) return '<div class="banner"><b>Saving to this iPad failed.</b> Back up now so nothing is lost.<button class="btn-danger" data-act="backup">Back up now</button></div>';
    return stale && ui.screen === 'games' ? '<div class="banner">You have changes that are not in a backup yet.<button class="btn-outline" data-act="backup">Back up now</button></div>' : '';
  }

  function viewScore(g) {
    const q = currentQ(g);
    const maxQ = Math.max(4, g.curQ, q);
    const qBtns = Array.from({ length: maxQ }, (_, i) => i + 1).map((n) => '<button aria-pressed="' + (n === q) + '" data-act="setQ" data-arg="' + n + '">' + qLabel(n) + '</button>').join('') +
      '<button data-act="addOT" aria-label="Add overtime period">+OT</button>';
    const scoreHtml = '<div class="score"><span class="tn">' + esc(teamName(g, 'home')) + '</span> ' + goals(g, 'home') + '<span class="dash">–</span>' + goals(g, 'away') + ' <span class="tn">' + esc(teamName(g, 'away')) + '</span></div>' +
      '<div class="seg" role="group" aria-label="Period">' + qBtns + '</div>';

    const roster = sortNum(g.rosters[ui.team]);
    const teamBtns = ['home', 'away'].map((t) => '<button class="pill" aria-pressed="' + (ui.team === t) + '" data-act="team" data-arg="' + t + '">' + esc(teamName(g, t)) + '</button>').join('');
    let jg = roster.map((p) => '<button class="jersey" aria-pressed="' + (ui.jersey === p.n) + '" data-act="jersey" data-arg="' + p.n + '" aria-label="' + esc(p.last || 'Player') + ', number ' + p.n + '">' + (p.last ? '<span class="ln">' + esc(p.last) + '</span>' : '') + '<span>' + p.n + '</span></button>').join('');
    if (!roster.length) jg += '<p class="empty-note">No players on this roster yet. Tap “+ #” to add a number now, or use Roster.</p>';
    jg += '<button class="jersey team" aria-pressed="' + (ui.jersey === 'T') + '" data-act="jersey" data-arg="T">TEAM</button>';
    jg += '<button class="jersey add" data-act="addNum">+ #</button>';

    const recent = g.log.slice(0, 5).map((e) => '<div class="row' + (ui.editId === e.id ? ' editing' : '') + '"><span class="when">' + esc(entryWhen(e)) + '</span><span class="who">' + esc(entryWho(g, e)) + '</span><span class="what">' + esc(entryWhat(e)) + '</span>' +
      '<button class="icon-btn" data-act="edit" data-arg="' + e.id + '" aria-label="Edit ' + esc(entryWhat(e)) + '">' + IC.edit + '</button>' +
      '<button class="icon-btn danger" data-act="del" data-arg="' + e.id + '" aria-label="Delete ' + esc(entryWhat(e)) + '">' + IC.x + '</button></div>').join('');

    const evs = GRID.map((e) => '<div class="ev" data-on="' + (ui.ev === e.id ? 1 : 0) + '"><button class="ev-main" data-act="ev" data-arg="' + e.id + '"><span class="ev-name">' + esc(e.name) + '</span><span class="ev-abbr">' + esc(e.abbr) + '</span></button>' +
      '<button class="ev-info" data-act="info" data-arg="' + e.info + '" aria-label="What counts as ' + esc(e.name) + '">' + IC.info + '</button></div>').join('');

    let pend;
    const evd = ui.ev ? EV[ui.ev] : null;
    if (evd && evd.team) pend = teamName(g, ui.team) + ' · ' + evd.name;
    else {
      const who = ui.jersey === 'T' ? 'TEAM' : ui.jersey != null ? '#' + ui.jersey + (lastOf(g, ui.team, ui.jersey) ? ' ' + lastOf(g, ui.team, ui.jersey) : '') : 'pick a number';
      pend = who + ' · ' + (evd ? evd.name : 'pick an event');
    }

    return topBar(g, scoreHtml) + backupBanner() +
      '<div class="score-body">' +
      '<section class="col-left"><div class="step-h"><h2>1 · Team and jersey</h2><div class="pill-group" role="group" aria-label="Team">' + teamBtns + '</div></div>' +
      '<div class="jersey-grid" data-keep="jg">' + jg + '</div>' +
      '<div class="recent"><div class="recent-h"><h2>Last 5 entries</h2><span class="hint">' + g.log.length + ' this game</span></div>' + (recent || '<p class="hint" style="padding:8px 0">Nothing logged yet.</p>') + '</div></section>' +
      '<section class="col-right"><div class="step-h"><h2>2 · Tap the event</h2><span style="display:flex;align-items:center;gap:12px"><span class="hint">Tap <b>i</b> for the rule</span><button class="pill" aria-pressed="' + (ui.ev === 'timeout') + '" data-act="ev" data-arg="timeout">Timeout</button></span></div>' +
      '<div class="ev-grid">' + evs + '</div>' +
      '<div class="enter-row">' +
      (ui.editId ? '<button class="btn-outline" data-act="cancelEdit">Cancel</button>' : '') +
      (db.showClock ? '<div class="time-box"><label for="clock">Clock (optional)</label><input id="clock" inputmode="numeric" placeholder="7:41" autocomplete="off" data-bind="timeStr" value="' + esc(ui.timeStr) + '"></div>' : '') +
      '<button class="btn-primary enter-main" data-act="enter"><span>' + (ui.editId ? 'Save change' : '3 · Enter') + '</span><span class="pend">' + esc(pend) + '</span></button>' +
      '</div>' + (ui.editId ? '<p class="hint">Editing an entry from ' + qLabel(ui.editQ) + '. Tap a period above to move it.</p>' : '') +
      '</section></div>';
  }

  function viewRoster(g) {
    const my = ui.rosterCtx === 'my';
    const rt = ui.rosterTeam, f = ui.form;
    const tabs = my ? '' : ['home', 'away'].map((t) => '<button aria-pressed="' + (rt === t) + '" data-act="rosterTeam" data-arg="' + t + '">' + esc(teamName(g, t)) + '</button>').join('');
    const list = sortRoster(rosterList());
    const label = my ? db.myTeam.name : teamName(g, rt);
    const rows = list.map((p) => '<div class="rl-row' + (ui.formEditId === p.id ? ' editing' : '') + '"><span class="num">' + p.n + '</span><span class="nm">' + esc([p.first, p.last].filter(Boolean).join(' ') || '—') + '</span><span class="pos">' + (POS[p.pos] || '—') + '</span><span class="ih">' + (p.inHome ? 'In-home' : '') + '</span>' +
      '<span class="acts"><button class="icon-btn" data-act="pEdit" data-arg="' + p.id + '" aria-label="Edit number ' + p.n + '">' + IC.edit + '</button><button class="icon-btn danger" data-act="pDel" data-arg="' + p.id + '" aria-label="Remove number ' + p.n + '">' + IC.x + '</button></span></div>').join('');
    const posBtns = Object.keys(POS).map((k) => '<button class="opt" aria-pressed="' + (f.pos === k) + '" data-act="fPos" data-arg="' + k + '">' + POS[k] + '</button>').join('');
    const header = my
      ? '<header class="bar"><div class="bar-left"><button class="btn-bar" data-act="go" data-arg="games">← Back to games</button><h1>My team roster</h1></div><div class="bar-right"><button class="btn-bar solid" data-act="teamImport">Load from a file</button><button class="btn-bar" data-act="teamPaste">Paste a list</button></div></header>' +
        '<div class="banner" style="background:var(--tint);color:var(--navy)"><span>This is your saved roster. Every new game starts with a copy of it. Changes you make inside a game do not change it.</span><span style="display:flex;align-items:center;gap:8px"><label for="my-name" style="font-weight:600">Team name</label><input id="my-name" data-myname="1" value="' + esc(db.myTeam.name) + '" style="min-height:40px;border-radius:8px;border:2px solid #C9D0DA;padding:0 10px;font-size:16px"></span></div>' +
        '<input type="file" id="rosterFile" accept=".csv,.txt,.tsv,text/csv,text/plain,text/tab-separated-values" hidden>'
      : '<header class="bar"><div class="bar-left"><button class="btn-bar" data-act="go" data-arg="score">← Back to scoring</button><h1>Roster</h1></div><div class="bar-right">' + (isMine(g, rt) ? '<button class="btn-bar" data-act="resetFromMy">Reset to saved roster</button>' : '') + '<div class="seg" role="group" aria-label="Roster team">' + tabs + '</div></div></header>';
    return header +
      '<div class="roster-body"><div class="panel roster-list"><div class="rl-h"><span style="width:56px">#</span><span style="flex:1">Name</span><span style="width:90px">Position</span><span style="width:80px">In-home</span><span style="width:96px;text-align:right">' + list.length + ' players</span></div>' +
      '<div class="rl-rows" data-keep="rl">' + (rows || '<p class="hint" style="padding:20px 16px">No players yet. Add the first one on the right.</p>') + '</div></div>' +
      '<div class="panel roster-form" style="display:flex;flex-direction:column"><h2 style="font-size:21px">' + (ui.formEditId ? 'Edit player' : 'Add player') + ' · ' + esc(label) + '</h2>' +
      '<div style="display:flex;gap:12px"><div class="field" style="width:90px"><label for="f-num">Number</label><input id="f-num" inputmode="numeric" maxlength="2" data-bind="form.num" value="' + esc(f.num) + '"></div>' +
      '<div class="field" style="flex:1"><label for="f-last">Last name</label><input id="f-last" autocapitalize="words" data-bind="form.last" value="' + esc(f.last) + '"></div></div>' +
      '<div class="field"><label for="f-first">First name <span style="font-weight:400;color:var(--muted)">(optional)</span></label><input id="f-first" autocapitalize="words" data-bind="form.first" value="' + esc(f.first) + '"></div>' +
      '<div class="field"><span class="lbl">Position</span><div class="two" style="gap:8px">' + posBtns + '</div></div>' +
      '<button class="ih-btn" aria-pressed="' + f.inHome + '" data-act="fIH"><span class="t1">' + (f.inHome ? '✓ In-home player' : 'Make in-home player') + '</span><span class="t2">Listed first in the book; serves team and coach penalties. One per team.</span></button>' +
      (ui.formErr ? '<p class="err">' + esc(ui.formErr) + '</p>' : '') +
      '<div style="display:flex;gap:10px;margin-top:auto">' + (ui.formEditId ? '<button class="btn-outline" data-act="fCancel">Cancel</button>' : '') + '<button class="btn-primary" style="flex:1;min-height:52px" data-act="fSave">' + (ui.formEditId ? 'Save changes' : 'Add to roster') + '</button></div></div></div>';
  }

  function statTable(g, team) {
    const st = playerStats(g, team);
    const name = (n) => { const p = g.rosters[team].find((x) => x.n === n); return p ? [p.first, p.last].filter(Boolean).join(' ') : ''; };
    const tr = (r, nm, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + r.n + '</td><td class="l">' + esc(nm) + '</td><td>' + r.g + '</td><td>' + r.a + '</td><td>' + (r.g + r.a) + '</td><td>' + r.sh + '</td><td>' + r.sog + '</td><td>' + r.gb + '</td><td>' + r.fow + '-' + r.fol + '</td><td>' + r.to + '</td><td>' + r.ct + '</td><td>' + r.sv + '</td><td>' + r.penN + (r.penS ? ' / ' + fmtS(r.penS) : '') + '</td></tr>';
    const T = st.tot;
    return '<div class="card"><div class="card-h"><h3>' + esc(teamName(g, team)) + ' · player stats</h3><span class="hint">Clears ' + T.clr + ' of ' + (T.clr + T.clrf) + ' · Extra-man ' + T.emoG + ' of ' + T.emo + ' · Timeouts ' + T.tmo + '</span></div><div class="tbl-wrap"><table class="sheet-t"><thead><tr><th>#</th><th class="l">Name</th><th>G</th><th>A</th><th>Pts</th><th>Sh</th><th>SOG</th><th>GB</th><th>FO W-L</th><th>TO</th><th>CT</th><th>Sv</th><th>Pen / time</th></tr></thead><tbody>' +
      st.rows.map((r) => tr(r, name(r.n))).join('') + tr(T, 'Total (incl. TEAM)', 'tot') + '</tbody></table></div></div>';
  }

  function viewSheet(g) {
    const qs = periods(g);
    const scoreRows = ['home', 'away'].map((t) => '<tr><td class="l"><b>' + esc(teamName(g, t)) + '</b></td>' + qs.map((q) => '<td>' + goals(g, t, q) + '</td>').join('') + '<td><b>' + goals(g, t) + '</b></td></tr>').join('');
    const chron = g.log.slice().reverse();
    const goalRows = chron.filter((e) => e.ev === 'goal').map((e, i) => '<tr><td>' + (i + 1) + '</td><td>' + qLabel(e.q) + '</td><td>' + (e.t != null ? fmtS(e.t) : '') + '</td><td class="l">' + esc(teamName(g, e.team)) + '</td><td>' + (e.n == null ? 'TEAM' : e.n) + '</td><td>' + (assistFor(g, e) != null ? assistFor(g, e) : e.n == null ? '' : '—') + '</td></tr>').join('');
    const penRows = chron.filter((e) => e.ev === 'pen').map((e) => '<tr><td>' + qLabel(e.q) + '</td><td>' + (e.t != null ? fmtS(e.t) : '') + '</td><td class="l">' + esc(teamName(g, e.team)) + '</td><td>' + (e.n == null ? 'TEAM' : e.n) + '</td><td class="l">' + esc(e.pen ? e.pen.foul : '') + '</td><td>' + (e.pen ? fmtS(e.pen.len) : '') + '</td><td>' + (e.pen && e.pen.rel ? 'R' : 'NR') + '</td><td>' + esc(e.pen && e.pen.release ? e.pen.release : '') + '</td></tr>').join('');
    const tmoRows = chron.filter((e) => e.ev === 'timeout').map((e) => '<tr><td>' + qLabel(e.q) + '</td><td>' + (e.t != null ? fmtS(e.t) : '') + '</td><td class="l">' + esc(teamName(g, e.team)) + '</td></tr>').join('');
    const logRows = g.log.map((e) => '<div class="row" style="background:var(--ground)"><span class="when">' + esc(entryWhen(e)) + '</span><span class="who" style="width:180px">' + esc(entryWho(g, e)) + '</span><span class="what">' + esc(entryWhat(e)) + '</span>' +
      '<button class="icon-btn no-print" data-act="edit" data-arg="' + e.id + '" aria-label="Edit">' + IC.edit + '</button><button class="icon-btn danger no-print" data-act="del" data-arg="' + e.id + '" aria-label="Delete">' + IC.x + '</button></div>').join('');
    const fld = (k, label, ph) => '<div class="field"><label for="gi-' + k + '">' + label + '</label><input id="gi-' + k + '" data-gfield="' + k + '" value="' + esc(g[k] || '') + '" placeholder="' + esc(ph || '') + '"></div>';
    return '<header class="bar"><div class="bar-left"><button class="btn-bar" data-act="go" data-arg="score">← Back to scoring</button><h1>Scoresheet</h1></div><div class="bar-right">' +
      '<button class="btn-bar" data-act="print">Print / PDF</button><button class="btn-bar" data-act="csv">Export CSV</button><button class="btn-bar solid" data-act="backup">Back up</button></div></header>' +
      '<div class="page" data-keep="sheet"><div class="page-inner">' +
      '<div class="card"><h2>' + esc(teamName(g, 'home')) + ' vs ' + esc(teamName(g, 'away')) + ' · ' + esc(g.date || '') + '</h2>' +
      '<div class="grid3">' + fld('homeName', 'Home team') + fld('awayName', 'Away team') + fld('date', 'Date', 'YYYY-MM-DD') + fld('location', 'Location') + fld('level', 'Level', 'Varsity') + fld('officials', 'Officials') + '</div>' +
      '<p class="small" style="margin-top:10px">This is the app’s own summary layout, not the official NFHS scorebook form. Check with your league or athletic director whether they accept it in place of the paper book.</p></div>' +
      '<div class="card"><h2>Score by period</h2><div class="tbl-wrap"><table class="sheet-t"><thead><tr><th class="l">Team</th>' + qs.map((q) => '<th>' + qLabel(q) + '</th>').join('') + '<th>Final</th></tr></thead><tbody>' + scoreRows + '</tbody></table></div></div>' +
      '<div class="grid2"><div class="card"><h2>Scoring summary</h2><div class="tbl-wrap"><table class="sheet-t"><thead><tr><th>#</th><th>Per.</th><th>Time</th><th class="l">Team</th><th>Goal</th><th>Assist</th></tr></thead><tbody>' + (goalRows || '<tr><td colspan="6">No goals yet</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card"><h2>Timeouts</h2><div class="tbl-wrap"><table class="sheet-t"><thead><tr><th>Per.</th><th>Time</th><th class="l">Team</th></tr></thead><tbody>' + (tmoRows || '<tr><td colspan="3">None</td></tr>') + '</tbody></table></div></div></div>' +
      '<div class="card"><h2>Penalties</h2><div class="tbl-wrap"><table class="sheet-t"><thead><tr><th>Per.</th><th>Time</th><th class="l">Team</th><th>#</th><th class="l">Foul</th><th>Length</th><th>R / NR</th><th>Release</th></tr></thead><tbody>' + (penRows || '<tr><td colspan="8">None</td></tr>') + '</tbody></table></div><p class="small" style="margin-top:6px">Release times are worked out from the clock time you typed; they do not account for early release on a goal or stacked penalties.</p></div>' +
      statTable(g, 'home') + statTable(g, 'away') +
      '<div class="card no-print"><h2>Every entry (newest first)</h2><div style="display:flex;flex-direction:column;gap:5px">' + (logRows || '<p class="hint">Nothing logged yet.</p>') + '</div></div>' +
      '</div></div>';
  }

  function viewGames() {
    const g = game();
    const rows = db.order.map((id) => db.games[id]).filter(Boolean).map((x) => '<div class="game-row"><div class="gi"><div class="gt">' + esc(teamName(x, 'home')) + ' ' + goals(x, 'home') + ' – ' + goals(x, 'away') + ' ' + esc(teamName(x, 'away')) + (x.id === db.currentId ? '<span class="current-chip">OPEN</span>' : '') + '</div><div class="gs">' + esc(x.date || '') + (x.location ? ' · ' + esc(x.location) : '') + ' · ' + x.log.length + ' entries</div></div>' +
      '<div class="btns"><button class="btn-primary" style="min-height:48px" data-act="openGame" data-arg="' + x.id + '">Open</button><button class="btn-danger" style="min-height:48px" data-act="delGame" data-arg="' + x.id + '">Delete</button></div></div>').join('');
    const lb = db.lastBackupAt ? new Date(db.lastBackupAt).toLocaleString() : 'never';
    const ng = ui.ng;
    let ngHtml = '';
    if (ng) {
      const srcOpts = '<option value="">Start empty</option>' + '<option value="my">' + esc(db.myTeam.name) + ' saved roster (' + db.myTeam.players.length + ' players)</option>' + db.order.map((id) => db.games[id]).filter(Boolean).flatMap((x) => ['home', 'away'].filter((t) => x.rosters[t].length).map((t) => '<option value="' + x.id + ':' + t + '">' + esc(teamName(x, t)) + ' (' + x.rosters[t].length + ' players, ' + esc(x.date || '') + ')</option>')).join('');
      const sel = (k, v) => srcOpts.replace('value="' + v + '"', 'value="' + v + '" selected');
      ngHtml = '<div class="card"><h2>New game</h2>' +
        '<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap"><span style="font-weight:600">' + esc(db.myTeam.name) + ' is</span><div class="pill-group"><button class="pill" aria-pressed="' + (ng.side === 'home') + '" data-act="ngSide" data-arg="home">Home</button><button class="pill" aria-pressed="' + (ng.side === 'away') + '" data-act="ngSide" data-arg="away">Away</button><button class="pill" aria-pressed="' + (ng.side === 'none') + '" data-act="ngSide" data-arg="none">Not playing</button></div></div>' +
        '<div class="grid3">' +
        '<div class="field"><label for="ng-home">Home team</label><input id="ng-home" autocapitalize="words" data-bind="ng.homeName" value="' + esc(ng.homeName) + '"></div>' +
        '<div class="field"><label for="ng-away">Away team</label><input id="ng-away" autocapitalize="words" data-bind="ng.awayName" value="' + esc(ng.awayName) + '"></div>' +
        '<div class="field"><label for="ng-date">Date</label><input id="ng-date" type="date" data-bind="ng.date" value="' + esc(ng.date) + '"></div>' +
        '<div class="field"><label for="ng-loc">Location (optional)</label><input id="ng-loc" data-bind="ng.location" value="' + esc(ng.location) + '"></div>' +
        '<div class="field"><label for="ng-level">Level</label><input id="ng-level" data-bind="ng.level" value="' + esc(ng.level) + '"></div>' +
        '<div class="field"><label for="ng-q">Quarter length (minutes)</label><input id="ng-q" inputmode="numeric" data-bind="ng.qLen" value="' + esc(ng.qLen) + '"></div>' +
        '<div class="field"><label for="ng-hr">Home roster</label><select id="ng-hr" data-bind="ng.homeFrom">' + sel('h', ng.homeFrom) + '</select></div>' +
        '<div class="field"><label for="ng-ar">Away roster</label><select id="ng-ar" data-bind="ng.awayFrom">' + sel('a', ng.awayFrom) + '</select></div>' +
        '</div><p class="small" style="margin-top:8px">Varsity is 12-minute quarters (NFHS); JV often 10. Confirm with the officials.</p>' +
        (ng.err ? '<p class="err" style="margin-top:8px">' + esc(ng.err) + '</p>' : '') +
        '<div class="sheet-actions" style="margin-top:12px"><button class="btn-outline" data-act="ngCancel">Cancel</button><button class="btn-primary" style="min-height:52px" data-act="ngCreate">Start game</button></div></div>';
    }
    return '<header class="bar"><div class="bar-left">' + (g ? '<button class="btn-bar" data-act="go" data-arg="score">← Back to scoring</button>' : '') + '<img class="logo" src="icons/logo.png" alt=""><h1>JI Lacrosse Scoring App</h1></div><div class="bar-right">' +
      (g ? '' : '<button class="btn-bar solid" data-act="go" data-arg="learn">' + IC.book + 'Learn to score</button>') + '</div></header>' + backupBanner() +
      '<div class="page" data-keep="games"><div class="page-inner">' + ngHtml +
      (ng ? '' : '<div class="btns"><button class="btn-primary" data-act="ngOpen">+ New game</button></div>') +
      '<div class="card"><div class="card-h"><h2 style="margin:0">My team: ' + esc(db.myTeam.name) + '</h2><button class="btn-outline" style="min-height:48px" data-act="openMyTeam">Edit saved roster</button></div><p class="hint">' + (db.myTeam.players.some((p) => p.placeholder) ? db.myTeam.players.length + ' players (the built-in James Island roster). New games start with this roster.' : db.myTeam.players.length + ' players saved on this device. New games start with this roster.') + '</p></div>' +
      '<div class="card"><h2>Saved games</h2>' + (rows || '<p class="hint">No games yet. Tap New game to start.</p>') + '</div>' +
      '<div class="card"><h2>Backup</h2><p style="font-size:15px;line-height:1.5">Games are saved on this iPad as you go, even with no internet. To protect them if the iPad is lost, reset, or the app is deleted, make a backup file and keep it in Files, iCloud Drive or email.</p>' +
      '<p class="hint" style="margin:8px 0 12px">Last backup: ' + esc(lb) + '</p><div class="btns"><button class="btn-primary" data-act="backup">Back up all games</button><button class="btn-outline" data-act="restore">Restore from a backup file</button></div>' +
      '<input type="file" id="importFile" accept="application/json,.json" hidden></div>' +
      '<div class="card"><div class="card-h"><h2 style="margin:0">Clock time box</h2><div class="pill-group"><button class="pill" aria-pressed="' + !db.showClock + '" data-act="setClock" data-arg="0">Hidden</button><button class="pill" aria-pressed="' + !!db.showClock + '" data-act="setClock" data-arg="1">Shown</button></div></div><p class="hint">When shown, you can type the time left on the game clock with each entry, which also lets the app work out penalty release times. Hidden by default.</p></div>' +
      '<p class="small">JI Lacrosse Scoring App · works offline once opened. Data stays on this device unless you share a backup.</p>' +
      '</div></div>';
  }

  /* ---------------- modals ---------------- */
  function viewModal(g) {
    const m = ui.modal; if (!m) return '';
    const head = (title, extra) => '<div class="sheet-h"><div style="display:flex;align-items:center;gap:12px"><h2>' + esc(title) + '</h2>' + (extra || '') + '</div><button class="close" data-act="closeModal" aria-label="Close">✕</button></div>';
    let inner = '';
    if (m.type === 'rosterPreview') {
      const r = m.res;
      inner = head('Load ' + r.players.length + ' players into ' + db.myTeam.name) +
        (r.note ? '<p class="hint">' + esc(r.note) + ' If first and last names look swapped, tap Swap.</p>' : '') +
        '<div class="tbl-wrap" style="max-height:340px;overflow:auto"><table class="sheet-t"><thead><tr><th>#</th><th class="l">First</th><th class="l">Last</th><th>Pos</th></tr></thead><tbody>' +
        r.players.map((p) => '<tr><td>' + p.n + '</td><td class="l">' + esc(p.first) + '</td><td class="l">' + esc(p.last) + '</td><td>' + (p.pos || '—') + '</td></tr>').join('') + '</tbody></table></div>' +
        (r.skipped.length ? '<p class="note">Skipped ' + r.skipped.length + ' line(s) with no jersey number or a repeated number: ' + esc(r.skipped.slice(0, 5).join(' · ')) + (r.skipped.length > 5 ? ' …' : '') + '</p>' : '') +
        (db.myTeam.players.length ? '<p class="hint">This replaces the ' + db.myTeam.players.length + ' players saved now. Games already created keep their own rosters.</p>' : '') +
        '<div class="sheet-actions"><button class="btn-outline" data-act="closeModal">Cancel</button><button class="btn-outline" data-act="teamSwap">Swap first / last</button><button class="btn-primary" style="min-height:52px" data-act="teamSave"' + (r.players.length ? '' : ' disabled') + '>Save roster</button></div>';
    } else if (m.type === 'rosterPaste') {
      inner = head('Paste a roster') + '<p class="hint">One player per line, for example <b>14, Knott, David, M</b> (number, last, first, position) or <b>14 David Knott</b>. Copying rows from a spreadsheet works too.</p>' +
        '<div class="field"><textarea id="paste-box" rows="10" data-bind="modal.text" style="min-height:220px;font-size:16px">' + esc(m.text || '') + '</textarea></div>' +
        '<div class="sheet-actions"><button class="btn-outline" data-act="closeModal">Cancel</button><button class="btn-primary" style="min-height:52px" data-act="teamPasteRead">Read list</button></div>';
    } else if (!g) {
      return '';
    } else if (m.type === 'info') {
      const s = G.STAT[m.id];
      inner = head(s.name, G.tag(s.src)) + '<p style="font-size:17px;line-height:1.45">' + esc(s.short) + '</p>' +
        '<div class="two"><div class="box-blue"><h3>Counts</h3><ul>' + s.counts.map((c) => '<li>' + esc(c) + '</li>').join('') + '</ul></div><div class="box-orange"><h3>Does not count</h3><ul>' + s.notCounts.map((c) => '<li>' + esc(c) + '</li>').join('') + '</ul></div></div>' +
        '<p style="font-size:15px;line-height:1.4"><b>In the app:</b> ' + esc(s.log) + '</p>' + (s.note ? '<p class="note">' + esc(s.note) + '</p>' : '') +
        '<div class="sheet-actions" style="justify-content:flex-start"><button class="btn-outline" data-act="openLesson" data-arg="' + m.id + '">Open full lesson →</button></div>';
    } else if (m.type === 'assist') {
      const e = m.entry;
      const mates = sortNum(g.rosters[e.team]).filter((p) => p.n !== e.n);
      inner = head('Goal #' + e.n + ' · who assisted?') + '<p class="hint">Only a direct last pass where the scorer did not have to beat a defender. Tap <b>i</b> on Goal for details.</p>' +
        '<div class="opt-grid"><button class="opt" style="grid-column:span 2" aria-pressed="' + (m.assist === null) + '" data-act="assistPick" data-arg="none">Unassisted</button>' +
        mates.map((p) => '<button class="opt" aria-pressed="' + (m.assist === p.n) + '" data-act="assistPick" data-arg="' + p.n + '">#' + p.n + (p.last ? '<br><span style="font-size:11px;font-weight:600">' + esc(p.last.toUpperCase()) + '</span>' : '') + '</button>').join('') + '</div>' +
        '<div class="field" style="max-width:260px"><label for="as-num">Number not listed? Type it</label><input id="as-num" inputmode="numeric" maxlength="2" data-bind="modal.typed" value="' + esc(m.typed || '') + '"></div>' +
        '<div class="sheet-actions"><button class="btn-outline" data-act="closeModal">Cancel</button><button class="btn-primary" style="min-height:52px" data-act="assistTyped">Use typed number</button></div>';
    } else if (m.type === 'folost') {
      const e = m.entry, ot = other(e.team);
      inner = head('Faceoff won by #' + (e.n == null ? 'TEAM' : e.n) + ' · who lost it?') + '<p class="hint">Pick the ' + esc(teamName(g, ot)) + ' faceoff player, or skip.</p>' +
        '<div class="opt-grid">' + sortNum(g.rosters[ot]).map((p) => '<button class="opt" data-act="foLost" data-arg="' + p.n + '">#' + p.n + (p.last ? '<br><span style="font-size:11px;font-weight:600">' + esc(p.last.toUpperCase()) + '</span>' : '') + '</button>').join('') + '</div>' +
        '<div class="sheet-actions"><button class="btn-outline" data-act="closeModal">Cancel</button><button class="btn-primary" style="min-height:52px" data-act="foLost" data-arg="skip">Skip</button></div>';
    } else if (m.type === 'pen') {
      const e = m.entry;
      const lens = [[30, ':30'], [60, '1:00'], [120, '2:00'], [180, '3:00']];
      let rel = '';
      if (e.t != null && m.len) { const r = e.t - m.len; rel = r >= 0 ? fmtS(r) + ' ' + qLabel(e.q) : fmtS(periodLen(g, e.q + 1) + r) + ' ' + qLabel(e.q + 1); }
      inner = head('Penalty · ' + teamName(g, e.team) + ' ' + (e.n == null ? 'TEAM' : '#' + e.n)) +
        '<div class="field"><span class="lbl">Length</span><div class="opt-grid">' + lens.map(([v, l]) => '<button class="opt" aria-pressed="' + (m.len === v) + '" data-act="penLen" data-arg="' + v + '">' + l + '</button>').join('') + '</div></div>' +
        '<div class="field"><span class="lbl">Personal foul</span><div class="opt-grid wide">' + FOULS_PERSONAL.map((f) => '<button class="opt" aria-pressed="' + (m.foul === f) + '" data-act="penFoul" data-arg="' + esc(f) + '">' + esc(f) + '</button>').join('') + '</div></div>' +
        '<div class="field"><span class="lbl">Technical foul</span><div class="opt-grid wide">' + FOULS_TECH.map((f) => '<button class="opt" aria-pressed="' + (m.foul === f) + '" data-act="penFoul" data-arg="' + esc(f) + '">' + esc(f) + '</button>').join('') + '</div></div>' +
        '<div class="field"><span class="lbl">Releasable?</span><div class="opt-grid"><button class="opt" aria-pressed="' + m.rel + '" data-act="penRel" data-arg="1">Releasable</button><button class="opt" aria-pressed="' + !m.rel + '" data-act="penRel" data-arg="0">Non-releasable</button></div></div>' +
        (rel ? '<p class="box-blue" style="font-size:16px">Release at <b>' + rel + '</b> (from the clock time you typed; ends early on a goal if releasable).</p>' : db.showClock ? '<p class="hint">Type the clock time before tapping Enter to get a release time.</p>' : '') +
        (m.err ? '<p class="err">' + esc(m.err) + '</p>' : '') +
        '<div class="sheet-actions"><button class="btn-outline" data-act="closeModal">Cancel</button><button class="btn-primary" style="min-height:52px" data-act="penSave">Save penalty</button></div>';
    } else if (m.type === 'result') {
      inner = head(m.title) + '<div class="opt-grid wide"><button class="opt" style="min-height:64px;font-size:18px" aria-pressed="' + (m.cur === true) + '" data-act="resultPick" data-arg="1">' + esc(m.yes) + '</button><button class="opt" style="min-height:64px;font-size:18px" aria-pressed="' + (m.cur === false) + '" data-act="resultPick" data-arg="0">' + esc(m.no) + '</button></div>' +
        '<div class="sheet-actions"><button class="btn-outline" data-act="closeModal">Cancel</button></div>';
    } else if (m.type === 'addNum') {
      inner = head('Add a number · ' + teamName(g, ui.team)) + '<p class="hint">Adds the number to this game’s roster so you can tap it. Add a name later in Roster.</p>' +
        '<div class="field" style="max-width:200px"><label for="add-num">Jersey number</label><input id="add-num" inputmode="numeric" maxlength="2" data-bind="modal.val" value="' + esc(m.val || '') + '"></div>' +
        (m.err ? '<p class="err">' + esc(m.err) + '</p>' : '') +
        '<div class="sheet-actions"><button class="btn-outline" data-act="closeModal">Cancel</button><button class="btn-primary" style="min-height:52px" data-act="addNumSave">Add and select</button></div>';
    }
    return '<div class="scrim" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true">' + inner + '</div></div>';
  }

  /* ---------------- render ---------------- */
  const root = document.getElementById('app');
  function render() {
    const keep = {};
    root.querySelectorAll('[data-keep]').forEach((el) => { keep[el.dataset.keep] = el.scrollTop; });
    const focusId = document.activeElement && document.activeElement.id;
    const g = game();
    let html;
    if (!g && ['score', 'sheet'].includes(ui.screen)) ui.screen = 'games';
    if (!g && ui.screen === 'roster' && ui.rosterCtx !== 'my') ui.screen = 'games';
    if (ui.screen === 'games' && !db.order.length && !ui.ng) openNewGame();
    switch (ui.screen) {
      case 'score': html = viewScore(g); break;
      case 'roster': html = viewRoster(g); break;
      case 'sheet': html = viewSheet(g); break;
      case 'learn': html = G.render(ui.learn, g ? g.qLen || 12 : 12); break;
      default: html = viewGames();
    }
    if (ui.updated) html = '<div class="banner">A new version of the app is ready.<button class="btn-outline" data-act="reload">Reload now</button></div>' + html;
    html = '<div class="screen">' + html + '</div>' + viewModal(g) + (ui.toast ? '<div class="toast' + (ui.toast.warn ? ' warn' : '') + '" role="status">' + esc(ui.toast.msg) + '</div>' : '');
    root.innerHTML = html;
    root.querySelectorAll('[data-keep]').forEach((el) => { if (keep[el.dataset.keep] != null) el.scrollTop = keep[el.dataset.keep]; });
    if (focusId) { const el = document.getElementById(focusId); if (el && el.tagName === 'INPUT') { /* do not steal focus to avoid keyboard pop */ } }
  }

  /* ---------------- actions ---------------- */
  function openNewGame() {
    const last = db.order.map((id) => db.games[id]).find(Boolean);
    ui.ng = { side: 'home', homeName: db.myTeam.name, awayName: '', date: today(), location: '', level: last ? last.level : 'Varsity', qLen: last ? String(last.qLen) : '12', homeFrom: 'my', awayFrom: '', err: '' };
  }
  function rosterList() { return ui.rosterCtx === 'my' ? db.myTeam.players : game().rosters[ui.rosterTeam]; }
  function setRosterList(list) { if (ui.rosterCtx === 'my') db.myTeam.players = list; else game().rosters[ui.rosterTeam] = list; }
  const isMine = (g, t) => !!g && (t === 'home' ? g.homeName : g.awayName) === db.myTeam.name && db.myTeam.players.length > 0;
  function copyRoster(src) {
    if (!src) return [];
    if (src === 'my') return db.myTeam.players.map((p) => Object.assign({}, p, { id: uid() }));
    const [gid, t] = src.split(':'); const x = db.games[gid];
    return x ? x.rosters[t].map((p) => Object.assign({}, p, { id: uid() })) : [];
  }
  const parseNum = (v) => { const s = String(v || '').trim(); if (!/^\d{1,2}$/.test(s)) return null; return parseInt(s, 10); };

  const A = {
    go(arg) { ui.screen = arg; ui.modal = null; if (arg === 'roster') { ui.rosterCtx = 'game'; ui.rosterTeam = ui.team; A.fCancel(); } if (arg === 'games') { ui.ng = null; } },
    setClock(arg) { db.showClock = arg === '1'; if (!db.showClock) ui.timeStr = ''; saveMeta(); },
    openMyTeam() { ui.screen = 'roster'; ui.rosterCtx = 'my'; A.fCancel(); },
    teamImport() { const el = document.getElementById('rosterFile'); if (el) el.click(); return false; },
    teamPaste() { ui.modal = { type: 'rosterPaste', text: '' }; },
    teamPasteRead() { const res = parseRoster(ui.modal.text); if (!res.players.length) { toast('No players found. Each line needs a jersey number.', true); return; } ui.modal = { type: 'rosterPreview', res }; },
    teamSwap() { ui.modal.res.players.forEach((p) => { const t = p.first; p.first = p.last; p.last = t; }); },
    teamSave() { db.myTeam.players = ui.modal.res.players; save(); ui.modal = null; toast('Saved ' + db.myTeam.players.length + ' players to ' + db.myTeam.name + '.'); },
    resetFromMy() {
      const g = game(); const rt = ui.rosterTeam;
      if (!confirm('Replace this game’s ' + teamName(g, rt) + ' roster with your saved roster (' + db.myTeam.players.length + ' players)? Entries already logged stay.')) return false;
      g.rosters[rt] = copyRoster('my'); save(); A.fCancel();
    },
    ngSide(arg) {
      const ng = ui.ng; const nm = db.myTeam.name; const opp = ng.side === 'home' ? ng.awayName : ng.side === 'away' ? ng.homeName : '';
      ng.side = arg;
      if (arg === 'home') { ng.homeName = nm; ng.awayName = opp; ng.homeFrom = 'my'; ng.awayFrom = ''; }
      else if (arg === 'away') { ng.awayName = nm; ng.homeName = opp; ng.awayFrom = 'my'; ng.homeFrom = ''; }
      else { if (ng.homeName === nm) ng.homeName = ''; if (ng.awayName === nm) ng.awayName = ''; ng.homeFrom = ''; ng.awayFrom = ''; }
    },
    reload() { location.reload(); },
    setQ(arg) { const g = game(); const q = +arg; if (ui.editId) ui.editQ = q; else { g.curQ = q; save(); } },
    addOT() { const g = game(); const nq = Math.max(4, g.curQ, ...g.log.map((e) => e.q)) + 1; if (ui.editId) ui.editQ = nq; else { g.curQ = nq; save(); } },
    team(arg) { if (ui.team !== arg) { ui.team = arg; ui.jersey = null; } },
    jersey(arg) { ui.jersey = arg === 'T' ? 'T' : +arg; },
    ev(arg) { ui.ev = arg; },
    resultPick(arg) {
      const m = ui.modal; const e = m.entry; const yes = arg === '1';
      if (m.kind === 'clear') e.ev = yes ? 'clr' : 'clrf';
      else { e.ev = 'emo'; e.scored = yes; }
      commit(e); return false;
    },
    info(arg) { ui.modal = { type: 'info', id: arg }; },
    openLesson(arg) { ui.modal = null; ui.screen = 'learn'; ui.learn.sec = arg === 'pen' ? 'pen' : 'stats'; },
    closeModal() { ui.modal = null; },
    scrim(arg, el, evt) { if (evt.target === el) ui.modal = null; else return false; },
    enter() { startEnter(); return false; },
    cancelEdit() { ui.editId = null; ui.editQ = null; ui.ev = null; ui.jersey = null; ui.timeStr = ''; },
    edit(arg) {
      const g = game(); const e = g.log.find((x) => x.id === +arg); if (!e) return;
      ui.screen = 'score'; ui.editId = e.id; ui.editQ = e.q; ui.team = e.team; ui.ev = e.ev === 'clr' || e.ev === 'clrf' ? 'clear' : e.ev;
      ui.jersey = EV[e.ev] && EV[e.ev].team ? null : e.n == null ? 'T' : e.n;
      ui.timeStr = e.t != null ? fmtS(e.t) : '';
    },
    del(arg) {
      const g = game(); const e = g.log.find((x) => x.id === +arg); if (!e) return;
      if (!confirm('Delete this entry?\n' + entryWhen(e) + ' · ' + entryWho(g, e) + ' · ' + entryWhat(e))) return false;
      g.log = g.log.filter((x) => x.id !== e.id);
      if (ui.editId === e.id) A.cancelEdit();
      save(); toast('Deleted.');
    },
    assistPick(arg) { const m = ui.modal; m.entry.assist = arg === 'none' ? null : +arg; commit(m.entry); return false; },
    assistTyped() {
      const m = ui.modal; const n = parseNum(m.typed);
      if (n == null) { toast('Type a number from 0 to 99.', true); return; }
      if (n === m.entry.n) { toast('A player cannot assist his own goal.', true); return; }
      m.entry.assist = n; commit(m.entry); return false;
    },
    foLost(arg) {
      const m = ui.modal; const e = m.entry;
      if (arg === 'skip') { commit(e); return false; }
      commit(e, { team: other(e.team), q: e.q, t: e.t, n: +arg, ev: 'fol', ts: Date.now() });
      return false;
    },
    penLen(arg) { ui.modal.len = +arg; ui.modal.err = ''; },
    penFoul(arg) { ui.modal.foul = arg; ui.modal.err = ''; if (!ui.modal.len) ui.modal.len = FOULS_TECH.includes(arg) ? 30 : 60; },
    penRel(arg) { ui.modal.rel = arg === '1'; },
    penSave() {
      const g = game(); const m = ui.modal; const e = m.entry;
      if (!m.len) { m.err = 'Pick the penalty length.'; return; }
      if (!m.foul) { m.err = 'Pick the foul.'; return; }
      let release = '';
      if (e.t != null) { const r = e.t - m.len; release = r >= 0 ? fmtS(r) + ' ' + qLabel(e.q) : fmtS(periodLen(g, e.q + 1) + r) + ' ' + qLabel(e.q + 1); }
      e.pen = { foul: m.foul, len: m.len, rel: m.rel, release };
      commit(e); return false;
    },
    addNum() { ui.modal = { type: 'addNum', val: '', err: '' }; },
    addNumSave() {
      const g = game(); const m = ui.modal; const n = parseNum(m.val);
      if (n == null) { m.err = 'Type a number from 0 to 99.'; return; }
      if (!g.rosters[ui.team].some((p) => p.n === n)) g.rosters[ui.team].push({ id: uid(), n, first: '', last: '', pos: '', inHome: false });
      save(); ui.jersey = n; ui.modal = null;
    },
    rosterTeam(arg) { ui.rosterTeam = arg; ui.formEditId = null; ui.form = blankForm(); ui.formErr = ''; },
    pEdit(arg) { const p = rosterList().find((x) => x.id === arg); if (!p) return; ui.formEditId = p.id; ui.formErr = ''; ui.form = { num: String(p.n), first: p.first, last: p.last, pos: p.pos, inHome: p.inHome }; },
    pDel(arg) {
      const p = rosterList().find((x) => x.id === arg); if (!p) return;
      if (!confirm('Remove #' + p.n + (p.last ? ' ' + p.last : '') + (ui.rosterCtx === 'my' ? ' from your saved roster? Games already created are not changed.' : ' from this game’s roster? Entries already logged for this number stay. Your saved roster is not changed.'))) return false;
      setRosterList(rosterList().filter((x) => x.id !== arg));
      if (ui.formEditId === arg) { ui.formEditId = null; ui.form = blankForm(); }
      save();
    },
    fPos(arg) { ui.form.pos = ui.form.pos === arg ? '' : arg; ui.formErr = ''; },
    fIH() { ui.form.inHome = !ui.form.inHome; },
    fCancel() { ui.formEditId = null; ui.form = blankForm(); ui.formErr = ''; },
    fSave() {
      const f = ui.form; const cur = rosterList();
      const num = parseNum(f.num);
      if (num == null) { ui.formErr = 'Enter a jersey number from 0 to 99.'; return; }
      if (cur.some((x) => x.n === num && x.id !== ui.formEditId)) { ui.formErr = 'Number ' + num + ' is already on this roster.'; return; }
      let list = cur.map((x) => f.inHome ? Object.assign({}, x, { inHome: false }) : x);
      const rec = { n: num, first: f.first.trim(), last: f.last.trim(), pos: f.pos, inHome: f.inHome };
      if (ui.formEditId) list = list.map((x) => x.id === ui.formEditId ? Object.assign({}, x, rec) : x);
      else list.push(Object.assign({ id: uid() }, rec));
      setRosterList(list); save();
      ui.formEditId = null; ui.form = blankForm(); ui.formErr = '';
      setTimeout(() => { const el = document.getElementById('f-num'); if (el) el.focus(); }, 0);
    },
    learnSec(arg) { ui.learn.sec = arg; const m = root.querySelector('.learn-main'); if (m) m.scrollTop = 0; },
    quiz(arg) { ui.learn.q = +arg; },
    quizReset() { ui.learn.q = 0; },
    calcClock(arg) { const g = game(); const max = (g ? g.qLen || 12 : 12) * 60; ui.learn.clockS = Math.max(1, Math.min(max, ui.learn.clockS + +arg)); },
    calcLen(arg) { ui.learn.len = +arg; },
    print() { window.print(); return false; },
    csv() { exportCsv(); return false; },
    backup() { backupAll(); return false; },
    restore() { const el = document.getElementById('importFile'); if (el) el.click(); return false; },
    ngOpen() { openNewGame(); },
    ngCancel() { ui.ng = null; if (!db.order.length) openNewGame(); },
    ngCreate() {
      const ng = ui.ng;
      const q = parseInt(ng.qLen, 10);
      if (!ng.homeName.trim() || !ng.awayName.trim()) { ng.err = 'Enter both team names.'; return; }
      if (!(q >= 1 && q <= 20)) { ng.err = 'Quarter length should be a number of minutes, like 12 or 10.'; return; }
      const id = uid();
      const home = copyRoster(ng.homeFrom), away = copyRoster(ng.awayFrom);
      db.games[id] = { id, created: Date.now(), date: ng.date || today(), homeName: ng.homeName.trim(), awayName: ng.awayName.trim(), location: ng.location.trim(), level: ng.level.trim(), officials: '', qLen: q, curQ: 1, rosters: { home, away }, log: [], nextId: 1 };
      db.order.unshift(id); db.currentId = id; save(); askPersist();
      ui.ng = null; ui.screen = home.length || away.length ? 'score' : 'roster'; ui.team = 'home'; ui.rosterTeam = 'home'; ui.jersey = null; ui.ev = null; A.cancelEdit();
      toast(ui.screen === 'roster' ? 'Game created. Add players, then go back to scoring.' : 'Game created.');
    },
    openGame(arg) { db.currentId = arg; saveMeta(); ui.screen = 'score'; ui.team = 'home'; A.cancelEdit(); },
    delGame(arg) {
      const x = db.games[arg]; if (!x) return;
      if (!confirm('Delete the game ' + teamName(x, 'home') + ' vs ' + teamName(x, 'away') + ' (' + (x.date || '') + ')? This cannot be undone unless you have a backup.')) return false;
      delete db.games[arg]; db.order = db.order.filter((id) => id !== arg);
      if (db.currentId === arg) db.currentId = null;
      save();
    }
  };

  root.addEventListener('click', (evt) => {
    const el = evt.target.closest('[data-act]'); if (!el || !root.contains(el)) return;
    const fn = A[el.dataset.act]; if (!fn) return;
    const r = fn(el.dataset.arg, el, evt);
    if (r !== false) render();
  });
  root.addEventListener('input', (evt) => {
    const el = evt.target;
    if (el.dataset.bind) {
      const parts = el.dataset.bind.split('.');
      let obj = ui; for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
      obj[parts[parts.length - 1]] = el.value;
    }
  });
  root.addEventListener('change', (evt) => {
    const el = evt.target;
    if (el.dataset.bind) { // selects fire change only
      const parts = el.dataset.bind.split('.');
      let obj = ui; for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
      obj[parts[parts.length - 1]] = el.value;
    }
    if (el.dataset.gfield) { const g = game(); if (g) { g[el.dataset.gfield] = el.value; save(); } }
    if (el.id === 'importFile' && el.files && el.files[0]) importBackup(el.files[0]);
    if (el.dataset.myname) { const v = el.value.trim() || DEFAULT_TEAM; const old = db.myTeam.name; db.myTeam.name = v; save(); if (ui.ng) { if (ui.ng.homeName === old) ui.ng.homeName = v; if (ui.ng.awayName === old) ui.ng.awayName = v; } }
    if (el.id === 'rosterFile' && el.files && el.files[0]) {
      const file = el.files[0];
      if (/\.(xlsx|xls|numbers)$/i.test(file.name)) { toast('That is a spreadsheet file. In Numbers or Excel use Export / Save As CSV, then load the .csv file. Or copy the rows and use Paste a list.', true); render(); return; }
      const reader = new FileReader();
      reader.onload = () => { const res = parseRoster(reader.result); if (!res.players.length) toast('No players found in that file. Each line needs a jersey number.', true); else ui.modal = { type: 'rosterPreview', res }; render(); };
      reader.readAsText(file);
    }
  });
  root.addEventListener('keydown', (evt) => {
    if (evt.key === 'Enter' && evt.target.id === 'clock') { evt.target.blur(); startEnter(); }
  });

  /* ---------------- service worker ---------------- */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW registration failed', e));
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) { ui.updated = true; render(); } });
  }

  window.addEventListener('storage', (e) => { if (e.key === STORE_KEY) { db = load(); render(); } });
  render();
})();
