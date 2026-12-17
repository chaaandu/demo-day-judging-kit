# 4 · How it works

## Scores and results

- Each judge gives every rubric row a score from **1 to 5**. A judge's total for a startup is the sum (5 rows → out of 25).
- A judge's total counts only once they've scored **every** row. Fund / Don't fund is optional.
- A startup's **score is the average** of the totals of the judges who scored it completely.
- **Ranking:** highest average first. Ties are broken by more **Fund** votes, then by the best single judge's total. Still
  tied: the startups share the place (marked **Tie**).
- **Low conviction** (a flag on Results): fewer than half the judges could still end up saying Fund.
- After **Finish**, judges see each startup's average and the average per rubric row, never another judge's own scores
  or notes.

Example with 4 judges: totals 23, 20, 15, 20 → average **19.5**.

## Who sees what

| | Judge | Control | Team | Big screen |
|---|---|---|---|---|
| Startup on stage, its founders, deck | ✓ | ✓ | ✓ | |
| Their own scores and notes | ✓ | | | |
| Which judges have scored | | ✓ | ✓ | |
| Other judges' scores and notes | never | ✓ | | |
| Averages after Finish | ✓ | ✓ | | |
| Final order after Finish | ✓ | ✓ | ✓ (order only) | |
| Change the lineup, Finish, Start fresh | | ✓ | | |
| The judges' links | | ✓ | | |

## Links instead of sign-in

There are no accounts. Each link carries a key made from `LINK_SECRET`, the person, and the sheet's **Links version**.

- A key can't be guessed or worked out from another key.
- Links stop at the end of the day after the **Event date**.
- Change **Links version** to retire every link at once. Change `LINK_SECRET` in Vercel for the same effect.
- `/links` (behind `ADMIN_PASSWORD`) and the control screen are the only places that show links.

## Where the data lives

Everything is in your Google Sheet:

- **Settings, Judges, Rubric, Startups**: you write these. The app only reads them.
- **Live**: every control screen action, one row each. The current state (who's on stage, who pitched, finished or not) is
  rebuilt by replaying this tab in order. **Undo** adds an `undo` row that cancels the action before it.
- **Scores**: one row per save. For each judge and startup, the newest row counts.

Nothing is ever edited or deleted, so two iPads saving at the same moment can't overwrite each other, and you always have
the full history. **Start fresh** adds a `reset` row: rows above it are ignored, not removed.

The Vercel app keeps nothing of its own. Each iPad also keeps its own scores in Safari's storage until the sheet
confirms them, so a dropped connection loses nothing.

## Live updates and limits

- Every screen asks the server for news every 2 seconds.
- The server reads the sheet at most once every 2.5 seconds (per running copy), with all six tabs in one request. Google
  allows about 60 reads a minute, so this is comfortable for 10+ iPads.
- If Google is slow for a moment, screens keep showing the last good copy and try again.
- Two people tapping the control screen at once: the second tap is refused with "The lineup just changed", so it can't
  undo the first by accident.

## The code, briefly

| File | Job |
|---|---|
| `api/index.js` | The page. Checks the link's key, then serves `_app.html` with who you are. |
| `api/state.js` | `GET /api/state/?key=…`: what this screen shows now. |
| `api/act.js` | `POST /api/act/?key=…`: a score, or a control action. |
| `api/links.js` | `/links`: every link, after the admin password. |
| `api/_app.html` | All four screens. Plain HTML, CSS and JavaScript, no build step. |
| `api/_lib/config.js` | Reads the four setup tabs: names, photos, rubric, settings. |
| `api/_lib/judging.js` | Replays Live, collects Scores, works out results, decides what each screen gets. |
| `api/_lib/store.js` | Reads and appends rows (Google Sheets, or a local file in demo mode). |
| `api/_lib/sheets.js` | Talks to Google Sheets with the service account. |
| `api/_lib/links.js` | Makes and checks the private links. |

`npm test` runs a full event (50+ checks): links, privacy between judges, lineup, scoring, Finish, results, rescoring,
Start fresh, Closed.
