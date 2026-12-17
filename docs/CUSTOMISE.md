# Customise

Most things are in the sheet (title, big screen text, rubric, stage clock). For the rest, edit the files below, commit, and
Vercel redeploys by itself in about a minute.

## Logo and pictures

| File | Where it shows | Size |
|---|---|---|
| `public/img/mesa-on-dark.png` | the big screen, under the headline (white logo for a dark background) | about 600 px wide, transparent PNG |
| `public/img/stage-art.webp` | the big screen picture (Mesa's purple illustration) | 16:9, at least 1920 × 1080 |
| `public/icon.png` | the browser tab and the iPad home screen icon | square, 512 × 512 |

Keep the file names, or change them in `api/_app.html` (search for `/img/`).

## Colours

At the top of `api/_app.html`, in `:root { … }`:

- `--violet` main purple (buttons, highlights), `--royal` and `--aub` the darker purples, `--orchid` the light accent.
- `--sweep` the purple gradient behind the startup name on the iPads and control screen.
- `--ink` text, `--paper` background.

Change the hex codes, keep the names.

## Fonts

Loaded from Google Fonts in the `<link>` near the top of `api/_app.html`: Archivo (headings), JetBrains Mono (numbers),
Newsreader (big screen). Change the link and the `--disp` / `--mono` variables together.

## Wording

All on-screen text is in `api/_app.html`. Search for the words you want to change. Keep the `${…}` parts as they are.

## The rubric scale

Scores are 1 to 5. Changing the scale means editing `api/_app.html` (the 1–5 buttons and `*5` totals) and
`api/_lib/judging.js` (the `Math.min(5, …)` and `v <= 5` checks). Run `npm test` afterwards.
