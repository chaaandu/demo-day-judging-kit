# 1 · One-time setup

About 45 minutes. You do this once. For later events you only make a new sheet (step 1) and change `SHEET_ID` (step 4).

You will end up with:

- a **Google Sheet** that holds your judges, rubric and startups, and where every score is saved;
- a **Google service account**: a robot Google account the app uses to read and write that sheet;
- the app on **Vercel**, at an address like `https://your-demo-day.vercel.app`.

---

## Step 1 · Make the Google Sheet

1. Go to [sheets.google.com](https://sheets.google.com) and make a blank sheet. Name it, e.g. "Demo Day judging".
2. **File → Import → Upload**, choose `template/Judging-Setup-Template.xlsx` from this repo.
   Pick **Replace spreadsheet**, then **Import data**.
3. You now have the tabs **Read me, Settings, Judges, Rubric, Startups**. Keep the tab names exactly as they are.
4. Copy the sheet's ID from the address bar. It is the long part between `/d/` and `/edit`:

   ```
   https://docs.google.com/spreadsheets/d/1AbC...xYz/edit
                                          ^^^^^^^^^ this is the SHEET_ID
   ```

   Keep it in a note: you need it in step 4.

You fill in the tabs later ([2-FILL-THE-SHEET.md](2-FILL-THE-SHEET.md)). The sample rows are fine for now.

## Step 2 · Make a Google service account (the app's key to the sheet)

1. Open [console.cloud.google.com](https://console.cloud.google.com) with your Google account.
2. At the top, click the project picker → **New project**. Name it "Demo Day judging" → **Create**. Make sure it is selected.
3. Turn on the Sheets API: open [this link](https://console.cloud.google.com/apis/library/sheets.googleapis.com) → **Enable**.
4. Make the account: **☰ menu → IAM & Admin → Service Accounts → + Create service account**.
   - Name: `judging` → **Create and continue** → skip the roles → **Done**.
5. Click the new account (its email looks like `judging@demo-day-judging.iam.gserviceaccount.com`). **Copy that email.**
6. **Keys → Add key → Create new key → JSON → Create.** A `.json` file downloads. This file is a password: don't email it
   or put it in the repo.

> If your organisation blocks key creation ("Service account key creation is disabled"), ask your Google Workspace admin,
> or use a personal Gmail account for the Cloud project. The sheet itself can stay in your work account.

## Step 3 · Share the sheet with the service account

Open your sheet → **Share** → paste the service account email from step 2.5 → **Editor** → untick "Notify people" →
**Share**. Without this, the app can't open the sheet.

## Step 4 · Put the app on Vercel

1. Get this repo into your own GitHub account: on GitHub, click **Use this template** (or **Fork**), or upload the folder
   to a new repository. Private is fine.
2. Go to [vercel.com/new](https://vercel.com/new), sign in with GitHub, and **Import** that repository.
3. Framework preset: **Other**. Leave Build command and Output directory as they are (`vercel.json` sets them).
4. Open **Environment Variables** and add these five, then **Deploy**:

| Name | Value |
|---|---|
| `SHEET_ID` | the ID from step 1.4 |
| `GOOGLE_SA_EMAIL` | the service account email from step 2.5 |
| `GOOGLE_SA_KEY` | open the downloaded `.json` file in a text editor, copy **everything**, paste it here |
| `LINK_SECRET` | a long random text, 32+ characters. Make one at [passwordsgenerator.net](https://passwordsgenerator.net) (length 40, no symbols), or run `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"` |
| `ADMIN_PASSWORD` | a password you choose (8+ characters). It opens the links page. |

If you add or change a variable after the first deploy: **Deployments → ⋯ → Redeploy**, or it won't take effect.

## Step 5 · Check it works

1. Open `https://<your-app>.vercel.app/links`, enter your `ADMIN_PASSWORD`.
2. You see every link: **Control screen**, **Team**, **Big screen**, and one per judge.
   If a yellow box says "Fix these in the sheet", fix those rows: the page updates within seconds.
3. Open the Control link. The app has added two tabs to your sheet: **Live** and **Scores**.
4. Open a judge's link in another window, bring a startup up from the control screen, and score it. A row appears in
   the **Scores** tab.
5. On the control screen: **⋯ → Start fresh** to clear the practice run (rows stay in the sheet, the app ignores them).

That's it. Next: [2-FILL-THE-SHEET.md](2-FILL-THE-SHEET.md).

---

## Optional · Run it on your laptop against your real sheet

Useful for checking photos and links before the day:

```bash
cp .env.example .env.local      # then fill in the five values (same as Vercel)
npm run check                   # checks every tab, ID, date, photo and link
npm run dev                     # http://localhost:3000 (links at /links)
```

For `GOOGLE_SA_KEY` in `.env.local`, paste the JSON on one line, or just the `private_key` value with `\n` for line breaks.

## Who should have what

| Thing | Who |
|---|---|
| The Google Sheet | the organisers (editors). Judges never need it. |
| The `.json` key, `LINK_SECRET`, `ADMIN_PASSWORD` | one or two organisers. Never in chat, email or the repo. |
| The Control link | the person running the event |
| A judge's link | only that judge (it is their identity: anyone with it can score as them) |
