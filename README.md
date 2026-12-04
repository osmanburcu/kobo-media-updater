# Kobo Media Updater (Chrome extension)

Keeps a CSV media file of a Kobo form up to date with what enumerators record. You pick the media
file and a question; the extension finds the answers to that question that are not yet in the file
and adds a row for each. Works with any Kobo form, on kf.kobotoolbox.org, eu.kobotoolbox.org or a
private Kobo server.

## Install
1. Unzip the folder somewhere you'll keep it (Chrome reads the extension from there).
2. Open `chrome://extensions`, turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the `kobo-media-updater` folder.
4. Pin it from the puzzle-piece menu so the icon stays in the toolbar.

To update: replace the folder's files with the new version and click the reload icon on the extension's card.

## Use
1. Open the form in Kobo (the address contains `#/forms/<form id>/…`) and click the extension icon.
   You need **Manage project** permission on the form.
2. **Media file (CSV)** – the form's uploaded CSV files. Files linked by URL can't be updated here.
3. **Question to check** – the form's questions (questions inside repeat groups are not listed).
4. **CSV column to compare with** – the column that holds those values (preselected when a column has
   the question's name, else `name`).
5. Optional: **Fill the other columns of new rows from** – for each other column, a question whose answer
   goes into the new row (preselected when the column has a question's name), or *Leave empty*.
6. Optional: a **submission date** range and **validation status** to choose which submissions count.
7. Click **Scan**. The preview lists one new row per answer that is not in the column yet. Untick rows
   you don't want, then click **Update media**.

Your choices are remembered per form in this browser.

## What Update media does
- Saves a backup of the current file to your Downloads folder (`<file>_backup_<date-time>.csv`).
- Adds the ticked rows at the end of the file. Existing rows are left exactly as they were.
- Replaces the file on the form (same file name) and redeploys the form, if it is deployed, so
  enumerators get the new list after refreshing the blank form.
- Stops without changing anything if the file was changed by someone else after the Scan.
- If the upload fails, it puts the old file back. If even that fails, upload the backup from your
  Downloads folder under **Settings > Media**.

## Matching rules
- Answers are compared with the column exactly, after trimming spaces at both ends. `S1` and `s1`
  are different values, as they are for Kobo's `pulldata()` and `search()`.
- Empty answers are skipped. An answer that appears in several submissions is added once (the
  first submission's other answers fill the row).
- New rows are written with every value in quotes, which Kobo reads the same way.

## Files
`manifest.json`, `background.js` (opens the panel), `panel.js` (Kobo API calls and the tab),
`csv.js` (CSV and matching logic, no network), `ui.js` (panel layout), `icons/`.
`test.html` checks the logic in `csv.js`: open it in Chrome; it should say ALL TESTS PASSED.
