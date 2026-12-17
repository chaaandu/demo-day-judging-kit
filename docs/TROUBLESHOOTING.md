# Troubleshooting

Start with `npm run check` on a laptop (with `.env.local` filled in), or open `/links`: both name most problems.

| You see | Why | Fix |
|---|---|---|
| "Not set up yet: … SHEET_ID is not set" | a Vercel variable is missing | Add it (setup step 4), then **Deployments → ⋯ → Redeploy**. |
| "… The caller does not have permission" | the sheet isn't shared with the service account | Share it with the `…iam.gserviceaccount.com` email as **Editor** (setup step 3). |
| "… Google Sheets API has not been used in project …" | the Sheets API is off | Enable it (setup step 2.3), wait a minute. |
| "… GOOGLE_SA_KEY is not a valid private key" | the key was pasted partly | Paste the **whole** `.json` file contents into `GOOGLE_SA_KEY` again, redeploy. |
| "The sheet has no Settings tab" | a tab was renamed | Tab names must be exactly Settings, Judges, Rubric, Startups. |
| "LINK_SECRET is missing or too short" | | Set it in Vercel (32+ random characters), redeploy. |
| `/links` says "No links right now" | Event date empty or passed | Fix **Event date** in Settings. Links work until the end of the next day. |
| A judge's link says "does not work any more" | the date passed, **Links version** changed, or `LINK_SECRET` changed | Get the new link from `/links`. |
| A photo shows initials | the photo didn't load | Share the Drive file as **Anyone with the link**. `npm run check` lists them. |
| Deck opens a Google sign-in page on the iPad | the file isn't public | Share it as **Anyone with the link can view**. |
| A judge's scores vanished from Results | their ID (or a rubric or startup ID) was changed in the sheet | Change the ID back: the rows in Scores still use the old one. |
| "The lineup just changed. Check it and try again." | someone else tapped the control screen at the same time | Look at the screen, then tap again if needed. |
| "Scores are final now." on an iPad | you tapped Finish | **Pitched → ⋯ → Let <judge> rescore**, or **⋯ → Reopen scoring for everyone**. |
| Screens are slow to update | Google Sheets is busy | Wait: screens retry by themselves. More than ~15 iPads? Open fewer Team links. |
| Wrong judge on an iPad | the wrong link was opened | Open the right judge's link from `/links`. Each link is one judge. |

## Starting over

- **Practice run:** control screen → **⋯ → Start fresh**.
- **Everything:** delete the **Live** and **Scores** tabs in the sheet. The app makes new, empty ones on the next load.

## Vercel logs

Vercel → your project → **Logs** shows errors from the server, e.g. `state failed: Google Sheets 403: …`. The message after
the colon usually says exactly what's wrong.
