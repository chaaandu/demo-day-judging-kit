# 2 · Fill the sheet

Four tabs. Delete the sample rows and put in your own. Changes show on every screen within a few seconds: no redeploy.

Run `npm run check` (or open `/links`) afterwards: it lists anything missing or wrong.

## IDs: the one rule

**Judges, Rubric and Startups each have an ID column.** An ID is how the app knows who is who in the **Scores** tab.

- Short, lowercase, no spaces: `asha`, `kitchenos`, `s1`. Leave it blank and the app makes one from the name.
- Every ID in a tab must be different.
- **Never change an ID after scoring has started**, or that person's scores stop counting. Fixing a typo in a *name* is fine.

## Settings

Two columns: **Setting** and **Value**. The third column is only there to explain each row.

| Setting | Example | What it does |
|---|---|---|
| Event title | Demo Day | Top of every screen. |
| Event date | 2027-02-14 | The day of the event. Links stop working at the end of the **next** day. |
| Time zone offset | +05:30 | Your time zone (India is +05:30). |
| Big screen welcome | Welcome to | Small line on the projector. Can be empty. |
| Big screen headline | Demo Day | Big headline on the projector. |
| Organiser name | The organisers | Shown to a judge when you reopen a score for them. |
| Stage clock | Pitch 7, Buffer 3, Q&A 5 | The countdown on the control screen, in minutes. Any labels, any number of parts. |
| Photo style | Round | **Round** for ordinary photos (shown in circles). **Cut-out** for transparent PNG cut-outs of people (they stand on the stage, like at Mesa's Demo Day). |
| Links version | 1 | Change to 2 to retire every link at once. Then get the new links from `/links`. |
| Announced | | Optional, after the event: startup IDs in the order you announced them, e.g. `kitchenos, tutorloop`. The team link then shows these first. |
| Closed | No | **Yes** after the event: judges' links show an empty page and their iPads forget everything; the control screen keeps the results, read only. |

## Judges

| ID | Name | Photo |
|---|---|---|
| asha | Asha Rao | https://drive.google.com/file/d/…/view |

One row per judge. Each judge gets their own link and scores on their own iPad. Any number of judges (3 to 6 works well
on the screens).

## Rubric

| ID | Name | Short name | What is judged | What a 5 looks like |
|---|---|---|---|---|
| s1 | Preparedness | Prep | How well the team presents… | Crisp, rehearsed pitch… |

- Each row is scored **1 to 5** by every judge. A startup's score is the sum, so 5 rows means a score out of 25.
- Any number of rows. 4 to 6 fits an iPad screen without scrolling.
- Judges see *What is judged* and *What a 5 looks like* when they tap ⓘ next to the row.
- The template has the rubric Mesa used (from its judging spec). Keep it or write your own.

## Startups

One row per startup, **in the running order** (you can still bring them up in any order on the day).

| Column | Example | Notes |
|---|---|---|
| ID | kitchenos | |
| Name | KitchenOS | |
| One-liner | Inventory and reorders for cloud kitchens, run from WhatsApp. | One sentence. Long ones get a "View more". |
| Founder 1 / Founder 1 photo / Founder 1 LinkedIn | Rohan Das / (link) / https://linkedin.com/in/… | Up to 3 founders. Leave unused founders blank. |
| Deck | (link) | Optional. Judges get an Open button. |
| One pager | (link) | Optional. |

Share every Deck and One pager as **Anyone with the link can view**, or judges will hit a sign-in wall on the iPad.

## Photos

A photo cell takes any one of:

1. **A Google Drive link.** Upload the photo to Drive → right-click → **Share** → General access: **Anyone with the link**
   → **Copy link**, and paste it. (This is the easiest.)
2. **An image web address** ending in .jpg / .png / .webp.
3. **A file name**, if you put the file in `public/photos/` in the repo, e.g. `asha.jpg`. Needs a redeploy.

Tips:

- Square-ish photos with the face in the top half look best. 600 × 600 is plenty.
- Blank = the person's initials in a circle. That's fine too.
- `npm run check` tells you which photos don't open (usually: not shared as "Anyone with the link").

## The two tabs the app adds

| Tab | What's in it | Can I edit it? |
|---|---|---|
| **Live** | every tap on the control screen: next, up, end, back, noshow, finish, unlock, lock, undo, reset | No. The current state is rebuilt from it. |
| **Scores** | one row each time a judge saves: when, judge, startup, one column per rubric ID, verdict, notes | Not during the event. Afterwards it is your full record. |

Both are **append-only**: the app never edits or deletes a row. "Start fresh" writes a `reset` row, and everything above
it is ignored, but kept.
