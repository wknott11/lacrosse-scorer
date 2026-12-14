# JI Lacrosse Scoring App

Offline scoring app for the scorer's table, built for iPad (Safari, Add to Home Screen).
Plain HTML, CSS and JavaScript: no build step, no server, no accounts.

## What it does
- **Scoring screen:** pick the team, tap a jersey (or TEAM), tap the event, tap Enter. (A clock-time box can be turned on in Games; it is hidden by default.)
  - 12 event buttons: Goal, Assist, Shot, Save, Ground ball, Faceoff, Turnover, Caused turnover, Clear, Penalty, Extra-man, Shot on goal, plus a Timeout button.
  - Assist links to the team's latest unassisted goal; Faceoff asks who lost; Clear and Extra-man ask for the result; Penalty asks foul, length and releasable, and shows the release time.
  - Last 5 entries with edit (pencil) and delete (X). Quarter buttons plus +OT.
  - Warnings for 5:00 of personal fouls, 2 unsportsmanlike, and too many timeouts.
- **My team (James Island):** a saved roster loaded once from a CSV file or a pasted list (Games > Edit saved roster). Every new game starts with a copy, home or away; changes inside a game don't touch the saved roster. Kept on the iPad only, never in this repo.
- **Roster:** per-game Home/Away players with number, name, position and in-home flag. "+ #" adds a number mid-game.
- **Scoresheet:** score by period, scoring summary, penalties, timeouts, player stats; Print/PDF and CSV export.
  This is the app's own layout, not the official NFHS scorebook form.
- **Games:** several games saved on the device; backup all games to a JSON file and restore from it.
- **Learn to score:** guide for new scorers (boys' HS, NFHS 2026), with source tags.

## Data and offline
- Everything is saved in the browser's localStorage on the iPad as you go.
- `sw.js` caches the app so it opens with no internet after the first visit.
- Back up from the Games screen; nothing is sent anywhere.

## Updating
Change files, then bump `VERSION` in `sw.js` so iPads download the new files. The app shows
"A new version is ready" and reloads when you tap it.

## Deploy
Static site: import this repo into Vercel with the default settings (Framework preset "Other", no build command).
