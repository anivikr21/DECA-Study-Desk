# DECA Study Desk

Open `index.html` in Chrome or Edge with the other site files in this folder. The site runs offline and saves sessions, attempts, bookmarks, and the theme in the current browser. Keep the site files on your device with the exam materials.

## Study workflow

1. Start **Baseline A** for a timed snapshot. The 20 questions include eight HRM-related items and twelve wider BMA items. After drilling weak areas, use **Recheck B** to compare your first completed score on each form. The forms share study-area quotas and use different question stems. Adaptive quizzes avoid uncompleted benchmark items when enough other questions match. Direct question practice and full exam modes can still expose those items. The forms can differ in difficulty. Score bands are study targets.
2. Use **Quick quiz** for a mix of fresh items and concepts from your review queue. Use **HRM focus** or **Category drill** to pick a narrower scope. The filter shows the actual number of distinct available items.
3. Mark **Guess** when you select an answer you could not justify. Missed, skipped, and correctly guessed items enter **Review queue**. An item clears when you answer it correctly without marking a guess. Bookmarks stay until removed.
4. Open **Diagnostics** to compare first scored answers by official instructional area and trainer-assigned question type. Priority terms count misses and correct guesses from the latest scored answer per distinct item. Identical stem and choice sets with the same keyed answer share progress across papers.
5. Choose a complete paper under **Full exam** for 100 source-order questions and a 90-minute countdown. The benchmark and exams reveal feedback after submission.

Use **A–D** or **1–4** to choose an answer, **Enter** to check or advance, **←/→** to navigate, and **F** to bookmark.

## Question data

The five user-supplied PDFs provide the 500 questions, answers, rationales, and performance indicators. The trainer adds study terms, HRM focus areas, and question types. The question and answer-key PDF page numbers appear with the explanation. In the supplied papers, HRM uses the Business Management and Administration cluster exam.

To rebuild `bank.js`, run `python tools/build_bank.py "path/to/PDF-folder"` with `pdfplumber` and `pypdf` available. The builder asserts sequential numbering, four choices per question, complete keys, and agreement between two PDF readers for every keyed letter. Keep the original filenames in that folder.
