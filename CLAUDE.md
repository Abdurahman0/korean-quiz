# korean-quiz

Static, no-build mobile quiz for Korean vocabulary from the user's textbook (workbook pp. 58-59 4과, 88-89 6과, 115-116 8과).

- Stack: plain HTML/CSS/JS — `index.html`, `style.css`, `app.js`; data in `words.json` (50 words: counters, native numbers, positions, adjectives; en + uz meanings).
- Run locally: `python3 -m http.server 8765` then open http://localhost:8765 (fetch of words.json needs a server).
- Test: headless Chrome via Playwright (`executable_path="/usr/bin/google-chrome"`, bundled chromium not installed); no unit tests.
- Deploy: Vercel static (`npx vercel deploy --prod`), GitHub repo `Abdurahman0/korean-quiz`.
- Question types (app.js `TYPES`): ko→meaning, meaning→ko, item emoji→counter, digit→native number, opposite. Each attempt shuffles questions, options and types; distractors prefer the same category. After each tap: options lock, correct option green, wrong pick red, feedback line with meaning; Next button or Enter advances (no auto-skip).
- Add words: edit `words.json` only (`opp` links antonym pairs; counters need `item`, numbers need `n`).
