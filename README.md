# 한국어 퀴즈 — Korean vocabulary quiz

Mobile-friendly multiple-choice quiz built from textbook vocabulary (4과 counters & native numbers, 6과 positions, 8과 adjectives).
Every attempt shuffles question order, answer options and question types. Shows score, mistake review, "retry" and "retry only mistakes".

Second section **Bozor ishi** (`?set=market`, data in `market.json`): 483 words and phrases for a part-time job at a Korean market (boss commands, sentences, places, tools, foods, colors, numbers/prices, replies), meanings in Uzbek, optional 🔊 pronunciation via the browser's Korean voice.

**Learning mode** (Bozor ishi): groups of 20/25/30/50 words, a word counts as learned after 5–8 correct answers, progress saved in the browser (export/import as a file).

Run locally: `python3 -m http.server` and open http://localhost:8000. Words live in `words.json`.
