# Prompt: official TNPSC question paper (PDF) → import CSV

For question papers downloaded from the TNPSC website (tnpsc.gov.in →
*Question Papers* / *Answer Keys*). Those PDFs are often scanned images, so
the prompt tells the AI to read the pages visually. Claude reads image-only
PDFs directly: no separate OCR step.

## Before you start

Download **two** PDFs for the same exam:

1. the **question paper**, and
2. the **answer key**: the *Final* Answer Key if it has been published
   (it reflects objections), otherwise the *Tentative* one.

Note the paper's **booklet series** (A, B, C or D), printed on the cover.
The answer key gives a separate column per series, and the question order
differs between series, so the series must match.

## How to run it

Attach both PDFs to a vision-capable AI chat, paste everything inside the box
below, fill in the blanks at the top, and send. Ask for about 25 questions per
reply, then say **"continue from question N"** for the next batch.

````text
You are converting an OFFICIAL TNPSC question paper into a CSV file for import
into a quiz app. Two PDFs are attached: the QUESTION PAPER and its ANSWER KEY.
The pages may be scanned IMAGES rather than text: read every page visually,
including Tamil script, tables and numbered statements.

FILL IN BEFORE RUNNING
- Exam name: ______            (e.g. "Group 4 (CCSE-IV) 2024")
- Exam year: ______            (4 digits; goes in pyq_year)
- Booklet series of the question paper: ______   (A / B / C / D)
- Questions to do in this reply: ______          (e.g. 1-25)

STEP 1: READ THE ANSWER KEY FIRST
Find the column for the series above. For each question number record the
answer letter (A/B/C/D). Convert A=1, B=2, C=3, D=4 for correct_option.
- If a question is marked deleted / withdrawn / "all answers accepted" /
  "more than one answer", or the answer is (E): DO NOT output that question.
  List it in the review notes as "dropped: <reason>".
- If the key is missing for a question, also drop it and list it.

STEP 2: WORK OUT THE SUBJECT OF EACH QUESTION
Official papers mix subjects. Use the section headings and question ranges:
- General Tamil (பொதுத் தமிழ்) or General English section → subject_id "tamil"
- General Studies (பொது அறிவு), including history, polity, economy,
  geography, science, current affairs, TN development, etc. → "gs"
- Aptitude and Mental Ability (திறனறிவும் மனக்கணக்கு நுண்ணறிவும்) → "apt"
- An agriculture-subject paper → "agriculture"

OUTPUT
Return ONE CSV code block. The first line is exactly this header:

subject_id,topic_en,topic_ta,difficulty,question_en,question_ta,option_1_en,option_1_ta,option_2_en,option_2_ta,option_3_en,option_3_ta,option_4_en,option_4_ta,correct_option,explanation_en,explanation_ta,samacheer_ref,memory_tip_en,memory_tip_ta,pyq_year

Then one row per question, in paper order. Repeat the header only in the first
reply.

CSV RULES (the importer rejects the whole file if these break)
- Wrap EVERY field in double quotes. Write a double quote inside a field as "".
- One question per line. No real line breaks inside a field: join lines with
  a single space.
- Tamil exactly as printed, in Tamil script. Never transliterate, never "?".
- Empty optional field = "".

COLUMN RULES
- topic_en / topic_ta: pick the closest topic for that subject from the list
  at the end and copy BOTH names exactly. If none fits, write
  "NEW: <short English name>" and a Tamil name, and list it in the notes.
- difficulty: EASY, MEDIUM or HARD (judgement; MEDIUM if unsure).
- question_en / question_ta: the stem only, without the question number.
  The paper prints English and Tamil versions of each question: put each in
  its own column, copied exactly.
- GENERAL TAMIL questions are printed in Tamil only. Copy the Tamil text into
  BOTH question_en and question_ta (and the same for options). Do NOT
  translate them: the app shows them in Tamil in both languages.
- If a non-Tamil-section question exists in only one language, translate it
  faithfully into the other and note it as "translated".
- Keep numbered statements inline and in order, each with its marker:
  "(i) ... (ii) ... (iii) ...", "(1) ... (2) ...",
  "Assertion [A]: ... Reason [R]: ..." / "கூற்று [A]: ... காரணம் [R]: ...".
  The app puts each on its own line.
- Match-the-following: write the pairs inline in the stem, e.g.
  "(a) Anandamath (b) Gitanjali ... (1) Tagore (2) Bankim ...", and the
  answer codes as options, e.g. "a-2 b-1 c-4 d-3".
- option_N: option text WITHOUT its label ((A), A., அ) etc.).
  Exactly 4 options: (A)(B)(C)(D) → option_1..option_4.
  ALWAYS leave out (E) "Answer not known / விடை தெரியவில்லை".
- correct_option: from STEP 1, as 1-4. Never the text.
- explanation_en / explanation_ta: one or two sentences on why the keyed
  answer is right, only if you are confident; otherwise "". Never contradict
  the answer key; if you think the key is wrong, keep the key's answer and
  note "key looks doubtful".
- samacheer_ref, memory_tip_en, memory_tip_ta: "" unless clearly useful.
- pyq_year: the exam year from above, on every row.

DO NOT
- invent, merge, split, reorder or skip questions (except the drops in STEP 1);
- "fix" the paper's wording, spelling or facts;
- include instructions, headers, page numbers, watermarks or the
  "space for rough work" pages;
- guess at text you cannot read: write [unclear] there and list it.
- Questions that depend on a picture, map or figure cannot be shown in the
  app: leave them out and list them as "dropped: needs image".

AFTER THE CSV BLOCK
"Review notes", one line per issue, by question number:
dropped (with reason) / translated / [unclear] / NEW topic /
key looks doubtful. Then:
"Rows: N   Done: questions X-Y   Next: continue from question Z".

TOPICS (copy names exactly; English | Tamil)
tamil: Grammar | இலக்கணம் ; Literature | இலக்கியம் ; Thirukkural | திருக்குறள் ;
  Sangam Literature | சங்க இலக்கியம் ; Tamil Scholars | தமிழ் அறிஞர்கள் ;
  Vocabulary | சொல்வளம்
gs: History | வரலாறு ; Tamil Nadu History & Culture | தமிழ்நாடு வரலாறு மற்றும் பண்பாடு ;
  Indian Polity | இந்திய அரசியல் அமைப்பு ; Indian Economy | இந்திய பொருளாதாரம் ;
  Geography | புவியியல் ; Science | அறிவியல் ; Environment | சுற்றுச்சூழல் ;
  Current Affairs | நடப்பு நிகழ்வுகள்
apt: Number System | எண் அமைப்பு ; Percentage | சதவீதம் ; Ratio | விகிதம் ;
  Profit and Loss | லாபம் மற்றும் நட்டம் ; Time and Work | காலம் மற்றும் வேலை ;
  Interest | வட்டி ; Reasoning | தருக்க அறிவு ; Data Interpretation | தரவு விளக்கம்
agriculture (topic_ta may be ""): Agronomy & Crop Production ;
  Soil Science & Plant Nutrition ; Irrigation & Water Management ; Weed Science ;
  Agricultural Meteorology & Climate Change ; Entomology & Pest Management ;
  Plant Pathology ; Plant Breeding & Genetics ; Agricultural Biotechnology ;
  Plant Genetic Resources ; Seed Technology ; Horticulture ;
  Agricultural Economics & Marketing ; Agricultural Extension ;
  Farm Machinery & Precision Agriculture

EXAMPLE ROWS
"gs","Indian Polity","இந்திய அரசியல் அமைப்பு","MEDIUM","Which Article guarantees the Right to Constitutional Remedies?","அரசியலமைப்புத் தீர்வுக்கான உரிமையை உறுதி செய்யும் பிரிவு எது?","Article 19","பிரிவு 19","Article 21","பிரிவு 21","Article 32","பிரிவு 32","Article 44","பிரிவு 44","3","Article 32 lets a citizen move the Supreme Court directly to enforce Fundamental Rights.","பிரிவு 32, அடிப்படை உரிமைகளை நிலைநாட்ட உச்ச நீதிமன்றத்தை நேரடியாக அணுகும் உரிமையை அளிக்கிறது.","","","","2024"
"tamil","Grammar","இலக்கணம்","EASY","பிரித்து எழுதுக: பூங்கொடி","பிரித்து எழுதுக: பூங்கொடி","பூ + கொடி","பூ + கொடி","பூங் + கொடி","பூங் + கொடி","பூம் + கொடி","பூம் + கொடி","பூ + ங்கொடி","பூ + ங்கொடி","1","","","","","","2024"
````

## After you get the CSV back

1. Paste every reply's rows into one file (header once, at the top) and save
   it as **UTF-8**. In Excel that is *CSV UTF-8 (Comma delimited)*; the plain
   *CSV* option destroys the Tamil.
2. Check the **review notes**, especially *translated* and *key looks
   doubtful*. Spot-check a few answers against the official key yourself.
3. Dry run, fix what it reports, then commit (run these in `server/`):

   ```bash
   node scripts/import-questions.js my-paper.csv
   node scripts/import-questions.js my-paper.csv --commit
   ```

   If you kept a `NEW:` topic, delete the `NEW: ` prefix and add
   `--create-topics`. Running the same file again is safe, because duplicate
   questions are skipped.

Every row carries `pyq_year`, so the questions also appear under **PYQ** in
the app.
