# korean-quiz

Static, no-build mobile quiz for Korean vocabulary from the user's textbook (workbook pp. 58-59 4과, 88-89 6과, 115-116 8과).

- Stack: plain HTML/CSS/JS — `index.html`, `style.css`, `app.js`. Two quiz sets (app.js `SETS`, start-screen tabs, `?set=<key>` in URL):
  - `words.json` — textbook set (default): 50 words, en + uz meanings, English UI.
  - `market.json` — "Bozor ishi" set (`?set=market`): 483 market-job items in 13 categories, Uzbek-only meanings (`uz`), Uzbek UI (app.js `TEXT.uz`). Commands carry `polite`; numbers carry `n` + `grp` (native/sino/big/price).
- Run locally: `python3 -m http.server 8765` then open http://localhost:8765 (fetch of words.json needs a server).
- Test: headless Chrome via Playwright (`executable_path="/usr/bin/google-chrome"`, bundled chromium not installed); no unit tests.
- Deploy: Vercel static (`npx vercel deploy --prod`), GitHub repo `Abdurahman0/korean-quiz`.
- Question types (app.js `TYPES`): ko→meaning, meaning→ko, listen→meaning (only when the browser has a ko-KR speechSynthesis voice; 🔊 buttons likewise), item emoji→counter, digit→number, opposite. Each attempt shuffles questions, options and types; distractors prefer the same category. After each tap: options lock, correct option green, wrong pick red, feedback line with meaning; Next button or Enter advances (no auto-skip).
- Add words: edit the set's JSON only (`opp` links antonym pairs; counters need `item`, numbers need `n`; `g` = synonym group, words with the same `g`, Korean form or meaning never appear together as options). Words without `en` show `uz` as the meaning.
- Test: drive every category at 390×844 with Playwright; stub `speechSynthesis.getVoices` to exercise the listen type (headless Chrome has no Korean voice).
