# 3 · Event day run sheet

## A week before

- [ ] Sheet filled: judges, rubric, startups, photos, deck links ([2-FILL-THE-SHEET.md](2-FILL-THE-SHEET.md)).
- [ ] **Event date** in Settings is right (links stop at the end of the next day).
- [ ] `npm run check` passes, or `/links` shows no yellow box.
- [ ] Devices: one iPad per judge (charged, on the venue Wi-Fi), one laptop for control, one for the projector.

## The day before: dry run (30 minutes)

1. Open `/links` → copy the links.
2. On each judge's iPad, open their link in Safari → **Share → Add to Home Screen**. It opens full screen, like an app,
   and stays that judge's iPad. Label the iPads with the judge's name.
3. On the control laptop, open the **Control screen** link. On the projector laptop, open **Big screen** and click once
   for full screen.
4. Do a short practice: bring up 2 or 3 startups, have each iPad score, try **No show**, **Undo**, **End pitch**, **Finish**,
   then look at **Results**.
5. Control screen → **⋯ → Start fresh**. Every iPad clears itself. The practice rows stay in the sheet but no longer count.

Don't hand a judge's link to anyone else. Anyone with it can score as that judge.

## On the day

**Before the first pitch:** open every iPad and check its top right shows the right judge's name.

**For each startup (control screen):**

| You do | What happens |
|---|---|
| Tap a startup in **To pitch** | It becomes **Up next** (tap again to clear). |
| **Bring up** | It opens on every iPad, and the stage clock starts. The startup before it moves to **Pitched**. |
| Watch the judges' chips | Each turns solid when that judge has scored every row. |
| **End pitch** | Use this after the last startup, or for a break. Bringing up the next one ends the current one anyway. |
| **⋯ → No show** | Moves it to No show. **⋯ → Move back to lineup** brings it back. |
| **Undo** | Takes back your last tap, never a judge's score. |

Judges can change their scores for any startup that has pitched, any time until you tap Finish. Scores save by
themselves: there's no Submit button.

**If an iPad loses Wi-Fi:** the judge keeps scoring. The iPad holds the scores and sends them when it's back online.

**If a screen looks stuck:** reload the page. Nothing is lost: saved scores are in the sheet, and unsent ones wait on the iPad.

## After the last pitch

1. Check every judge shows **N of N scored** on the control screen.
2. Tap **Finish and show scores**. Scores lock. Every iPad shows each startup's **average** score (never another judge's
   own scores or notes).
3. Open **Results** on the control screen: the ranking, each judge's scores, Fund votes, notes. **Download CSV** saves it all as a spreadsheet file.
4. A judge wants to change a score after Finish? **Pitched → ⋯ → Let <judge> rescore**. Their iPad opens that one startup;
   they tap **Done** when finished, and it locks again.
5. Need everyone to change things? **⋯ → Reopen scoring for everyone**, then Finish again later.

Results stay off the big screen. Announce them yourself.

## After the event

- Settings → **Announced**: the IDs you announced, in order (e.g. `kitchenos, tutorloop, pawpal`). The team link shows
  them first.
- Settings → **Closed: Yes**. Judges' links show an empty page and their iPads forget their scores. You keep the full
  results on the control screen (read only), and the **Scores** tab is your permanent record.
- Links stop working at the end of the day after the event anyway.

## Running another event later

Make a new sheet from the template (setup step 1), share it with the service account (step 3), change `SHEET_ID` in
Vercel and redeploy. New event date = new links, so old links never open the new event. You can also keep the sheet and
set **Links version** to a new number.
