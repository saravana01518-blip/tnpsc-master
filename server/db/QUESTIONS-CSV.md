# Loading questions from CSV

Fill in a spreadsheet, export it, run one command. Start from
[`questions-template.csv`](questions-template.csv) — it has the header row and
three worked examples.

```bash
cd server
node scripts/import-questions.js my-questions.csv                 # check it
node scripts/import-questions.js my-questions.csv --commit        # load it
```

Or, without the command line: in the app's admin panel, open **Questions**,
press the upload button (↑) beside a subject, and choose a `.csv` or `.xlsx`
file. It shows the same checks as a preview before anything is saved, and
every row goes into that subject. Both routes run the same code
(`src/importer.js`), so a file passes or fails the same way in either.

**The first run never writes anything.** It parses, validates and reports, so a
bad spreadsheet costs nothing. Add `--commit` once it reports clean. The commit
runs as a single transaction: either every row lands or none does.

## Save it as UTF-8, or the Tamil is destroyed

This is the one thing that will bite you. In Excel, `File > Save As` and pick:

> **CSV UTF-8 (Comma delimited) (\*.csv)**

**not** the plain `CSV (Comma delimited)` entry above it. The plain one writes
your Windows codepage, which cannot represent Tamil — every Tamil column comes
out as `?????` or worse, and the damage happens on save, before the importer
ever sees the file. Google Sheets has no such trap: `File > Download >
Comma-separated values` is always UTF-8.

The importer refuses files that aren't valid UTF-8, and flags Tamil columns that
are nothing but question marks, so a bad export is caught rather than loaded.

## Columns

Header names are matched case-insensitively. Column order doesn't matter.
Optional columns can be left out of the file entirely.

| Column | Required | Notes |
| --- | --- | --- |
| `subject_id` | yes | `tamil`, `gs`, `apt` or `agriculture` — must already exist. Optional in the admin upload, which fills it in |
| `topic_en` | yes | Must exist under that subject, unless `--create-topics` |
| `topic_ta` | only for new topics | Needed when `--create-topics` creates one |
| `difficulty` | no | `EASY` / `MEDIUM` / `HARD`, defaults to `MEDIUM` |
| `question_en` | yes | |
| `question_ta` | yes | |
| `option_1_en` … `option_6_en` | at least 2 pairs | |
| `option_1_ta` … `option_6_ta` | at least 2 pairs | Each option needs both languages |
| `correct_option` | yes | The number `1`–`6`, not the text |
| `explanation_en` | no | Shown after answering |
| `explanation_ta` | no | |
| `samacheer_ref` | no | e.g. `Std 11 Political Science · Ch. 5` |
| `memory_tip_en` | no | The "memory shortcut" line |
| `memory_tip_ta` | no | |
| `pyq_year` | no | Set it to make the question available as a Previous Year Question |

Four options is the TNPSC norm; the extra two are there if you need them.

## Flags

| Flag | What it does |
| --- | --- |
| `--commit` | Actually write. Without it, nothing changes. |
| `--create-topics` | Create topics that don't exist yet. Needs `topic_ta` filled in. |
| `--skip-invalid` | Load the good rows and leave the bad ones, instead of refusing the file. |

Without `--create-topics`, an unrecognised topic is an error — that way a typo
in `topic_en` doesn't quietly create "Indain Polity" as a second topic beside
the real one.

## Re-running the same file is safe

A question whose `question_en` already exists under the same topic is left
alone, not duplicated. So when the importer rejects a file and you fix three
rows, you re-run the whole file rather than cutting it down to the fixed rows.

## What the errors look like

Every problem is reported against its spreadsheet line number, all at once:

```
9 problem(s):

  line 2: subject_id "nosuch" does not exist (have: apt, gs, tamil)
  line 3: topic "Nonexistent Topic" does not exist under gs — pass --create-topics to add it
  line 4: correct_option "7" must be a number from 1 to 6
  line 4: difficulty "IMPOSSIBLE" must be EASY, MEDIUM or HARD
  line 5: question_en is empty
  line 6: question_ta is only question marks — the file was saved in the wrong encoding
  line 7: only 1 complete option(s); at least 2 needed
  line 7: correct_option is 4 but option_4 is empty
  line 9: same question as line 8

Nothing was written.
```

Line numbers match what the spreadsheet shows, so you can fix them in place.

## One correct answer, always

`correct_option` picks exactly one. The database enforces this independently —
`options` carries a generated column under a unique key that makes a second
correct option on the same question impossible — so a bad import cannot leave a
question with two right answers or none.
