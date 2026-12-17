# Demo Day judging kit

Live judging for a Demo Day. Each judge scores on their own iPad, one person runs the lineup from a laptop, and the
results rank every startup by its average score. Everything is kept in one Google Sheet. Nobody needs an account:
each person opens their own private link.

Mesa built this for Demo Day Finals (with Elevation Capital, 28 Nov 2026). This copy runs on its own, with no portal.

## The four screens

| Screen | Who opens it | What it does |
|---|---|---|
| **Judge** | each judge, on their own iPad | The startup on stage opens by itself. The judge taps 1 to 5 for each rubric row, can vote Fund / Don't fund, and can add a note. After Finish, they see every startup's average. |
| **Control** | the person running the event, on a laptop | Pick who is up next, Bring up, End pitch, No show, Undo. A stage clock. Shows which judges have scored. Finish. Results with every score. |
| **Team** | anyone on your team who wants to follow along | The control screen with no buttons. After Finish, only the final order (no scores). |
| **Big screen** | the projector laptop | A wallpaper with your event title. It never shows names or scores. |

## What you need

- A Google account (for the sheet and a free "service account").
- A free [Vercel](https://vercel.com) account (it hosts the app).
- About 45 minutes for the first setup. After that, a new event only needs a new sheet.

## Start here

1. **[docs/1-SETUP.md](docs/1-SETUP.md)**: one-time setup (sheet, Google key, Vercel). Follow it step by step.
2. **[docs/2-FILL-THE-SHEET.md](docs/2-FILL-THE-SHEET.md)**: judges, rubric, startups, photos.
3. **[docs/3-EVENT-DAY.md](docs/3-EVENT-DAY.md)**: the run sheet: dry run, on the day, after.
4. **[docs/4-HOW-IT-WORKS.md](docs/4-HOW-IT-WORKS.md)**: how scores become results, who sees what, where data lives.
5. **[docs/CUSTOMISE.md](docs/CUSTOMISE.md)**: logo, colours, big screen picture, wording.
6. **[docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)**: if something doesn't work.

## Try it on your laptop first (2 minutes, no Google needed)

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm run demo
```

Open http://localhost:3000/links and enter the password `demo-password`. You get every link: open the control screen
in one window and a judge in another, bring a startup up, and score it. Demo scores go to `.data/demo-store.json`;
delete that folder to start again.

## Files

```
api/              the server (Vercel runs each file as a small function)
  index.js        the page for every link
  state.js        what a screen shows now (each screen asks every 2 seconds)
  act.js          a judge's score, or a tap on the control screen
  links.js        /links: every private link, behind your admin password
  _app.html       all four screens (one file: HTML, CSS and JavaScript)
  _lib/           the sheet, the links, the scoring and results
public/           logo, big screen picture, and public/photos for photo files
template/         Judging-Setup-Template.xlsx: import it into Google Sheets
demo/setup.json   the sample sheet used by npm run demo and the tests
scripts/          dev.mjs (run on your laptop), check.mjs (check your sheet)
tests/flow.mjs    a full event, start to finish (npm test)
```

No packages to install: it uses only what comes with Node.js.
