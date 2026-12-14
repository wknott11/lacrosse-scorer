/* Learn-to-score guide content and rendering.
   Content rewritten from the prototype guide; see the Sources section for credit.
   Tags: NFHS = matches an NFHS / USA Lacrosse document, NCAA manual = statisticians' manual,
   Guide = from the 2026 guide only, Check = sources disagree. */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tagClass = (src) => src === 'NFHS' ? 'nfhs' : src === 'NCAA manual' ? 'ncaa' : src === 'Check' ? 'check' : src === 'App math' ? 'app' : 'guide';
  const tag = (src) => '<span class="tag ' + tagClass(src) + '">' + esc(src) + '</span>';

  const STATS = [
    { id: 'goal', name: 'Goal', abbr: 'G', src: 'NFHS', short: 'The whole ball crosses the goal line between the posts and under the crossbar, and the official rules it good. Credit the player who shot it.', counts: ['Shot, kick or deflection into the goal', 'In 2026, a goal counts no matter who caused the ball to cross the line'], notCounts: ['Ball only partly over the line', 'Any goal the official waves off'], log: 'Pick the scorer, tap Goal, type the clock time if you have it, Enter. The app also counts it as a shot and a shot on goal. Then log the Assist, if there was one.', note: 'If a defender puts the ball in his own goal, pick the other team, tap TEAM instead of a number, then Goal: it records a team goal, not a player goal.' },
    { id: 'assist', name: 'Assist', abbr: 'A', src: 'NFHS', short: 'One direct pass to a teammate who then scores without having to dodge anyone except the goalie. At most one assist per goal; it is the scorer’s judgment.', counts: ['The last pass before the goal, when the scorer shoots without beating a defender'], notCounts: ['The scorer dodged a defender after the catch', 'A second pass earlier in the play'], log: 'Right after the goal: pick the passer, tap Assist, Enter. The app links it to that team’s latest goal that has no assist yet.', note: '' },
    { id: 'shot', name: 'Shot', abbr: 'SH', src: 'NCAA manual', short: 'Any ball an offensive player sends toward the goal on purpose, whether or not it is on target.', counts: ['Wide or high shots', 'A shot that hits the pipe'], notCounts: ['A pass that happens to roll toward the goal'], log: 'In the app, Shot means a shot that missed (wide, high, pipe, or blocked by a defender). For a saved shot use Shot on goal; for a goal use Goal. Both count as shots automatically.', note: '' },
    { id: 'sog', name: 'Shot on goal', abbr: 'SOG', src: 'NCAA manual', short: 'A shot that either scores or is saved. Nothing else is on goal.', counts: ['Goals', 'Shots the goalie stops that would have gone in'], notCounts: ['Pipe shots', 'Wide or high shots', 'Shots blocked by a defender who is not the goalie'], log: 'Use Shot on goal for a shot the goalie saved (it also counts as a shot), and log a Save for the other team’s goalie. Goals count as shots on goal automatically. Check: SOG = goals + saves.', note: '' },
    { id: 'save', name: 'Save', abbr: 'SV', src: 'NCAA manual', short: 'The goalie stops or deflects, with body or stick, a shot that would otherwise have scored.', counts: ['Goalie stops a shot that was heading in'], notCounts: ['Goalie touches a shot that was going wide', 'A pipe shot that would not have gone in'], log: 'Goalie number. Log Shot on goal for the shooter on the other team too.', note: '' },
    { id: 'gb', name: 'Ground ball', abbr: 'GB', src: 'Check', short: 'A player gains control of a loose ball during live play, enough to cradle, pass or shoot. It does not have to be on the ground.', counts: ['Off a faceoff', 'A rebound after a shot', 'A loose ball after a check or drop, when contested'], notCounts: ['A player drops his own ball, nobody contests, and he picks it back up', 'Goalie gathers his own save or bobble in the crease'], log: 'Number of the player who came up with it.', note: 'Open question: sources differ on "contested". The guide says an opponent must be within 5 yards; the NCAA manual says both teams must contest it, with some exceptions. Use whichever your coach or league wants, and use it the same way all season.' },
    { id: 'fo', name: 'Faceoff', abbr: 'FO', src: 'NCAA manual', short: 'Won by the side that gains clear possession, not by the referee’s signal. Only the two faceoff players are credited won or lost.', counts: ['Clear possession by either team after the draw'], notCounts: ['Quarter ends or play stops before anyone has possession'], log: 'Pick the winner, tap Faceoff, Enter; the app then asks who lost on the other team. Whoever picks it up gets the ground ball.', note: '' },
    { id: 'to', name: 'Turnover', abbr: 'TO', src: 'NCAA manual', short: 'A player or team loses the ball they had, or were entitled to, live or dead ball.', counts: ['Dropped or thrown-away ball', 'Stepping out of bounds', 'Crease violation, offside, failed clear'], notCounts: ['A missed shot'], log: 'Number of the player responsible, or TEAM if no one player is.', note: '' },
    { id: 'ct', name: 'Caused turnover', abbr: 'CT', src: 'NCAA manual', short: 'A defender’s own action forces the turnover: a check, a takeaway, an interception.', counts: ['One per turnover'], notCounts: ['Turnovers charged to a team', 'Unforced drops or bad passes'], log: 'Defender number. Log the turnover for the other team too.', note: '' },
    { id: 'clear', name: 'Clear', abbr: 'CLR', src: 'Guide', short: 'Moving the ball from your defensive end into your offensive area. Successful when you set up possession there before the other team gets the ball.', counts: ['Possession established past midfield'], notCounts: ['Ball lost before reaching the offensive area: a failed clear, which is also a turnover'], log: 'Team stat: pick the team, tap Clear, Enter, then Successful or Failed (no number needed).', note: 'The NCAA clear rule uses the college shot clock; high school has none, so the guide’s simpler version is used here.' },
    { id: 'emo', name: 'Extra-man', abbr: 'EMO', src: 'Guide', short: 'One team has more players on the field because the other is serving a penalty. A goal while man-up is a successful EMO.', counts: ['Any time a team is man-up'], notCounts: ['Both teams short by the same number (all even)'], log: 'Team stat: when a man-up chance ends, pick the man-up team, tap Extra-man, Enter, then Scored or No goal. If it scored, log the Goal too.', note: '' },
    { id: 'pen', name: 'Penalty', abbr: 'PEN', src: 'NFHS', short: 'Personal fouls are 1 to 3 minutes; technical fouls are 30 seconds. Releasable ones end early if the other team scores.', counts: ['Any time-serving foul the official reports'], notCounts: ['Technical fouls with no possession: just a change of possession, no time'], log: 'Player number (or TEAM for a team or coach foul, served by the in-home player), then Enter: the app asks for the foul, length and whether it is releasable, and shows the release time if you entered the clock.', note: 'Tell the nearest official when a player reaches 5 minutes of personal fouls. The app warns you.' },
    { id: 'timeout', name: 'Timeout', abbr: 'TMO', src: 'NFHS', short: 'Each team gets 2 timeouts per half. The guide adds 1 per team per overtime period.', counts: ['Timeouts granted by an official'], notCounts: ['Officials’ timeouts (injury, equipment)'], log: 'Team stat: pick the team, tap the Timeout button above the event buttons, type the clock time, Enter. The app warns if a team goes over 2 in a half.', note: 'A timeout taken between periods is charged to the earlier period at 0:00.' }
  ];
  const STAT = {}; STATS.forEach((x) => { STAT[x.id] = x; });

  const SECS = [['basics', 'Game basics'], ['stats', 'What counts as a stat'], ['roles', 'The table crew'], ['pen', 'Penalties and release time'], ['check', 'Checklists'], ['new', 'New for 2026'], ['src', 'Sources and credit']];

  const card = (title, src, inner, h = 18) => '<div class="card"><div class="card-h"><h3 style="font-size:' + h + 'px">' + esc(title) + '</h3>' + tag(src) + '</div>' + inner + '</div>';
  const ul = (items) => '<ul>' + items.map((i) => '<li>' + i + '</li>').join('') + '</ul>';

  function basics() {
    return '<h1>Game basics</h1>' +
      '<p class="body-l">Two teams of 10 try to score more goals than the other. Lacrosse is a possession game: most of what a scorer tracks is about who has the ball, how they got it, and what they did with it.</p>' +
      '<div class="grid2">' +
      card('On the field', 'Guide', ul(['3 attack, 3 midfield, 3 defense (long poles), 1 goalie', 'Offside: a team must keep at least 4 on its defensive half and 3 on its offensive half', 'Field width 53.5 to 60 yards; dimensions can vary'])) +
      card('The clock', 'NFHS', ul(['Varsity: four 12-minute quarters, stop time', '10-minute halftime', 'Overtime: 4-minute periods, sudden victory, no ties', 'Faceoff starts each quarter and follows every goal'])) +
      card('Local variations', 'Guide', ul(['JV and freshman often play 10-minute quarters', 'About 2 minutes between quarters 1–2 and 3–4', 'Running clock by agreement of coaches and officials, for example to save daylight']) + '<p class="small" style="margin-top:8px">Confirm quarter length with officials before the game.</p>') +
      card('Running clock (mercy)', 'Check', '<p style="font-size:15px;line-height:1.45">Second half only: once one team leads by 12 or more, the clock runs from the next faceoff. Per the NFHS timer guidelines it keeps running for the rest of the game, stopping only for timeouts and injuries.</p><p class="note" style="margin-top:8px">Open question: the 2026 guide says to go back to stop time if the lead drops under 12. NFHS documents say it stays running. Your state association may differ; ask the officials.</p>') +
      card('Timeouts', 'NFHS', ul(['2 per team per half', '1 per team per overtime period (guide)', 'Taken between periods: charged to the earlier period at 0:00'])) +
      card('Words you will hear', 'Guide', ul(['<b>X</b>: the area directly behind the goal', '<b>GLE</b>: goal line extended, the goal line carried out past the crease', '<b>In-home</b>: the attackman listed first on the roster who serves team and coach penalties'])) +
      '</div>';
  }

  const QUIZ = {
    0: { text: 'Did the ball go in, and did the official signal a goal?', yes: 10, no: 1 },
    1: { text: 'Did the goalie stop or deflect it?', yes: 2, no: 11 },
    2: { text: 'Without the goalie, would it have gone in?', yes: 12, no: 13 },
    10: { text: 'Goal. The shooter gets a shot, a shot on goal and a goal. Then ask: was there an assist?' },
    11: { text: 'Shot only (wide, high, pipe, or blocked by a defender). No save. If someone picks up the loose ball under pressure, that is a ground ball.' },
    12: { text: 'Save for the goalie, shot on goal for the shooter.' },
    13: { text: 'Shot only. The goalie does not get a save for a ball that was missing anyway.' }
  };

  function stats(g) {
    const q = QUIZ[g.q] || QUIZ[0];
    let h = '<h1>What counts as a stat</h1>' +
      '<div class="quiz"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 style="font-size:20px">Helper: shot, shot on goal, or save?</h2><button class="btn-bar" data-act="quizReset">Start over</button></div>' +
      '<p class="qt">' + esc(q.text) + '</p>' +
      (q.yes !== undefined ? '<div style="display:flex;gap:12px"><button class="qb" data-act="quiz" data-arg="' + q.yes + '">Yes</button><button class="qb" data-act="quiz" data-arg="' + q.no + '">No</button></div>' : '') +
      '<p style="font-size:13px;color:#B9C4D4">Quick check from the guide and the NCAA manual: shots on goal = goals + saves.</p></div>' +
      '<div class="grid2">';
    STATS.forEach((s) => {
      h += '<div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="card-h" style="margin:0"><h3>' + esc(s.name) + ' <span style="font-weight:500;color:var(--muted);font-size:15px">' + esc(s.abbr) + '</span></h3>' + tag(s.src) + '</div>' +
        '<p style="font-size:15px;line-height:1.45">' + esc(s.short) + '</p>' +
        '<p style="font-size:14px;line-height:1.4;color:var(--muted)"><b>Not:</b> ' + esc(s.notCounts.join('; ')) + '</p>' +
        (s.note ? '<p style="font-size:13px;line-height:1.4;color:var(--warn-fg)">' + esc(s.note) + '</p>' : '') + '</div>';
    });
    return h + '</div>';
  }

  function roles() {
    return '<h1>The table crew</h1>' +
      '<p class="body-l">The home team supplies the official scorer and timekeeper, plus a table, scorebook, timing device and a working horn at the table. The visiting team may send a scorer and spotter but does not have to. Stay neutral, keep your view clear, and speak up only at dead balls.</p>' +
      '<div class="grid3">' +
      card('Scorer', 'NFHS', ul(['Before: enter both rosters, confirm the in-home player for each team, note officials’ names', 'During: goals with assist, time and quarter; penalties; timeouts', 'Tell the nearest official right away when a player reaches 5 minutes of personal fouls, or gets a second unsportsmanlike conduct', 'After each quarter: confirm the score with officials and the other scorer', 'After: total stats, give the book to the coach, photograph every page']), 19) +
      card('Timekeeper', 'NFHS', ul(['Clock on with the whistle, off with the whistle', 'Horn at the end of every period; a scoreboard horn alone is not enough', 'Double horn only at a dead ball: coach request, table needs the officials, or an early release', 'Run penalty clocks for both teams and count releases out loud', 'No visible clock: count down the last 10 seconds']), 19) +
      card('Spotter', 'Guide', ul(['A second set of eyes, optional', 'Calls each play in short form so the scorer can write', 'Helps watch penalty time']) + '<h3 style="font-size:15px;margin:12px 0 6px">Spotter shorthand</h3>' + ul(['"34 from 32": 34 scored, 32 assisted', '"Blue 14 ground ball"', '"White 20 shot, wide"', '"Possession Blue" after a faceoff', '"Caused turnover White 8, turnover Blue 3"']), 19) +
      '</div>' +
      card('Learn it in three levels', 'Guide', '<div class="grid3" style="font-size:15px;line-height:1.45"><div><b>Level 1, must have</b><br>Rosters and in-home, score, goals, assists, penalties, timeouts. For both teams if you are the home scorer.</div><div><b>Level 2, nice to have</b><br>Shots and shots on goal, saves, ground balls, faceoffs. Start with team tallies, then per player.</div><div><b>Level 3, bonus</b><br>Clears, extra-man, turnovers and caused turnovers.</div></div>');
  }

  const fmt = (t) => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  function calcVals(g, qLenMin) {
    const total = g.clockS, qs = qLenMin * 60;
    const rel = total - g.len;
    const lenTxt = g.len === 30 ? '30 seconds' : (g.len / 60) + ' minute' + (g.len > 60 ? 's' : '');
    if (rel >= 0) return { clock: fmt(total), release: fmt(rel) + ' this quarter', explain: fmt(total) + ' minus ' + lenTxt + ' = ' + fmt(rel) + '. Start counting out loud at ' + fmt(Math.min(rel + 10, total)) + '.' };
    return { clock: fmt(total), release: fmt(qs + rel) + ' next quarter', explain: 'Only ' + fmt(total) + ' is left, so ' + fmt(-rel) + ' carries into the next quarter (' + fmt(qs) + ' minus ' + fmt(-rel) + ').' };
  }

  function pen(g, qLenMin) {
    const c = calcVals(g, qLenMin);
    const clockBtns = [['−1 min', -60], ['+1 min', 60], ['−10 s', -10], ['+10 s', 10], ['−1 s', -1], ['+1 s', 1]];
    const lens = [[':30', 30], ['1:00', 60], ['2:00', 120], ['3:00', 180]];
    return '<h1>Penalties and release time</h1><div class="grid2">' +
      card('Two kinds of foul', 'Guide', ul(['<b>Personal</b> (safety: slash, trip, cross-check, illegal body check, unnecessary roughness, unsportsmanlike): 1, 2 or 3 minutes', '<b>Technical</b> (holding, interference, offside, pushing, warding off, screening, stalling): 30 seconds, or only a change of possession, depending on who had the ball', 'NFHS: 5 minutes of personal fouls and the player has fouled out (30-second fouls do not count)', 'NFHS: 2 unsportsmanlike conduct penalties is an ejection'])) +
      card('Releasable or not', 'NFHS', ul(['<b>Releasable:</b> ends when time runs out or the other team scores', '<b>Non-releasable</b> (officials signal it): full time served no matter what. The guide lists targeting, a thrown stick and illegal stick as examples', 'No release during a faceoff, even if time is up', 'A player with several penalties serves non-releasable time first'])) +
      '</div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:14px"><div class="card-h" style="margin:0"><h2 style="font-size:21px;margin:0">Release-time calculator</h2>' + tag('App math') + '</div>' +
      '<div style="display:flex;gap:28px;align-items:flex-start;flex-wrap:wrap">' +
      '<div style="display:flex;flex-direction:column;gap:8px"><span class="hint">Clock when the penalty starts</span><div class="calc-clock">' + c.clock + '</div><div style="display:flex;gap:6px;flex-wrap:wrap;width:280px">' +
      clockBtns.map(([l, d]) => '<button class="calc-btn" data-act="calcClock" data-arg="' + d + '">' + l + '</button>').join('') + '</div></div>' +
      '<div style="display:flex;flex-direction:column;gap:8px"><span class="hint">Penalty length</span><div style="display:flex;gap:6px">' +
      lens.map(([l, v]) => '<button class="opt" style="min-width:58px" aria-pressed="' + (g.len === v) + '" data-act="calcLen" data-arg="' + v + '">' + l + '</button>').join('') + '</div></div>' +
      '<div style="flex:1;min-width:240px;background:var(--tint);border-radius:12px;padding:16px"><span class="hint">Release at</span><div class="calc-clock" style="font-size:40px">' + esc(c.release) + '</div><p style="font-size:15px;line-height:1.4">' + esc(c.explain) + '</p></div>' +
      '</div>' +
      '<div style="background:var(--ground);border-radius:12px;padding:14px 16px;font-size:15px;line-height:1.45"><b>Mental shortcut for 30 seconds (from the guide):</b> if the seconds on the clock are 30 or more, just subtract 30 (3:53 becomes 3:23). If they are under 30, take one minute off and add 30 to the seconds (8:03 becomes 7:33). Write the release time down; it can change if another penalty stacks.</div>' +
      '<p class="small">Uses this game’s quarter length (' + qLenMin + ' minutes) for carry-over. A substitute can enter for the penalized player about 5 seconds before release (NFHS timer guidelines).</p></div>';
  }

  const CHECKLISTS = [
    { title: 'Goal scored', steps: ['Record scorer number, assist number (or unassisted), time left and quarter', 'The shooter gets a shot, a shot on goal and a goal (the app does this)', 'Log the assist for the passer', 'Update the scoreboard', 'If the scored-on team has a releasable penalty, release it (check with officials when several are serving)'] },
    { title: 'Penalty called', steps: ['Record player number, foul, length, quarter and time on clock', 'Work out the release time and note it', 'Start the penalty clock on the official’s whistle', 'Count down the last 10 seconds out loud, then release'] },
    { title: 'Timeout called', steps: ['Start a 2-minute timer (guide)', 'Record team, quarter and time on clock', 'Tell the nearest official if a team is over its limit'] },
    { title: 'End of quarter', steps: ['Sound the horn at 0:00', 'Confirm the score with officials and the other scorer', 'Switch the quarter in the app', 'Check the quarter’s totals on the Scoresheet screen'] },
    { title: 'Halftime', steps: ['Set the clock for 10 minutes', 'Tell officials when 4 minutes are left (guide)', 'Back up the game (Games screen)'] },
    { title: 'End of game', steps: ['Thank the other table crew', 'Confirm the final score', 'Check totals on the Scoresheet screen', 'Back up the game and print or share the scoresheet for the coach'] }
  ];
  function check() {
    return '<h1>Checklists</h1><p class="body-l">What to do, in order, each time something happens.</p><div class="grid2">' +
      CHECKLISTS.map((c) => '<div class="card"><h3 style="font-size:18px;margin-bottom:8px">' + esc(c.title) + '</h3><ol>' + c.steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ol></div>').join('') +
      '</div><p class="small">Sequence adapted from the 2026 guide; scorer and timer duties cross-checked with NFHS guidelines.</p>';
  }

  const CHANGES = [
    { rule: '1-12', text: 'The home team must have a working horn that can be sounded from the sideline table.', src: 'NFHS' },
    { rule: '1-9-1B', text: 'Mouthguard color limits removed; purely decorative mouth attachments are not allowed.', src: 'NFHS' },
    { rule: '4-3-3e', text: 'Officials may adjust faceoff players; repeated adjustments can be a delay-of-game with the ball to the opponent.', src: 'NFHS' },
    { rule: '4-18-4, 5-6-2', text: 'A non-goalie defender who enters his own crease to block a shot or play goalie is a personal foul for illegal equipment.', src: 'NFHS' },
    { rule: '4-22-1c', text: 'Removed: a goalie who leaves the crease no longer gets 5 seconds to get back in.', src: 'NFHS' },
    { rule: '6-5-2y', text: 'Losing a helmet is an illegal procedure unless it came off from direct head contact; the player leaves until the next dead ball.', src: 'NFHS' },
    { rule: '—', text: 'A goal counts if the ball crosses the goal plane, no matter who caused it.', src: 'Guide' },
    { rule: '—', text: 'Soft cones at the coaches/table box; jersey numbers at least 8 inches tall; an interrupted game is complete after 3 quarters.', src: 'Guide' }
  ];
  function news() {
    return '<h1>New for 2026</h1><p class="body-l">Changes that touch the table or the stats. Checked against USA Lacrosse’s 2026 summary; rule numbers shown where it gives them.</p><div style="display:flex;flex-direction:column;gap:10px">' +
      CHANGES.map((c) => '<div class="card" style="display:flex;gap:16px;align-items:flex-start;padding:14px 18px"><span style="font-size:13px;font-weight:600;color:var(--muted);width:90px;flex-shrink:0;padding-top:2px">' + esc(c.rule) + '</span><p style="font-size:15px;line-height:1.45;flex:1">' + esc(c.text) + '</p>' + tag(c.src) + '</div>').join('') + '</div>';
  }

  function src() {
    return '<h1>Sources and credit</h1><div class="card" style="font-size:15px;line-height:1.55;display:flex;flex-direction:column;gap:10px;max-width:800px">' +
      '<p><b>Built with help from</b> "Boys’ High School Lacrosse Midline Mechanics 2026," designed and compiled by Jennifer Vogel. Explanations here are written fresh, not copied. Her guide is © 2026 Jennifer Vogel, all rights reserved.</p>' +
      '<p><b>Rules checked against</b> NFHS Boys Lacrosse Official Scorer Guidelines, NFHS Boys Lacrosse Official Timer Guidelines, the USA Lacrosse 2026 NFHS vs Collegiate comparison chart, and USA Lacrosse’s 2026 rule changes summary.</p>' +
      '<p><b>Stat definitions</b> follow the NCAA Men’s Lacrosse Statisticians’ Manual, which the NFHS scorer guidelines name as the reference for optional stats.</p>' +
      '<p style="color:var(--muted)">This guide is a learning aid, not the rulebook. Officials’ rulings and your state association’s rules come first.</p></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:10px;max-width:800px"><h3 style="font-size:17px">What the tags mean</h3>' +
      [['NFHS', 'Matches an NFHS or USA Lacrosse document'], ['NCAA manual', 'From the statisticians’ manual'], ['Guide', 'From the 2026 guide only, not independently checked'], ['Check', 'Sources disagree; see the note']].map(([t, d]) => '<div style="display:flex;gap:10px;align-items:center">' + tag(t) + '<span style="font-size:15px">' + d + '</span></div>').join('') + '</div>';
  }

  function render(g, qLenMin) {
    const body = { basics, stats: () => stats(g), roles, pen: () => pen(g, qLenMin), check, new: news, src }[g.sec] || basics;
    return '<div class="learn">' +
      '<nav class="learn-nav" aria-label="Guide sections"><button class="btn-bar" data-act="go" data-arg="score" style="margin-bottom:8px">← Back to scoring</button><div class="nav-t">Learn to score</div>' +
      SECS.map(([id, label]) => '<button class="sec" aria-pressed="' + (g.sec === id) + '" data-act="learnSec" data-arg="' + id + '">' + label + '</button>').join('') +
      '<p class="foot">Boys’ high school, NFHS rules, 2026. Not an official rulebook.</p></nav>' +
      '<main class="learn-main"><div style="display:flex;flex-direction:column;gap:18px;max-width:1100px">' + body() + '</div></main></div>';
  }

  window.LaxGuide = { STATS, STAT, render, tag, esc };
})();
