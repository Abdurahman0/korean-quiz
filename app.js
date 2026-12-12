"use strict";
const $ = (id) => document.getElementById(id);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// Quiz sets: each is a JSON file with {categories, words}. Selected via ?set=<key>.
const SETS = {
  textbook: { file: "words.json", tab: "📘 Darslik (4·6·8과)", lang: "en" },
  market: { file: "market.json", tab: "🛒 Bozor ishi", lang: "uz", track: true },
  chicken: { file: "chicken.json", tab: "🍗 Tovuq do'koni", lang: "uz", track: true, title: "치킨집 일 — Tovuq do'koni",
    summary: (n) => `Tovuq do'konida (oshxona, idish yuvish) ish uchun ${n} ta so'z va ibora. Har safar savollar, variantlar va savol turlari yangidan aralashadi.` },
};
const TEXT = {
  en: {
    title: "한국어 퀴즈", start: "Start", topics: "Topics", questions: "Questions", all: "All", next: "Next →", seeResult: "See result",
    result: "Result", retry: "Retry (new variants)", retryWrong: "Retry only mistakes", home: "Change settings",
    mistakes: "Mistakes", noMistakes: "No mistakes — 잘했어요! 🎉", correct: "✓ Correct!", wrong: "✗ Wrong — correct answer:",
    summary: (n) => `${n} words from your textbook (4과 · 6과 · 8과). Every attempt shuffles questions, answer options and question types.`,
    ko2mean: "Choose the meaning", mean2ko: "Choose the Korean word", counter: "Which counter fits?", digit: "Native Korean number",
    opposite: "Choose the opposite", listen: "Listen and choose the meaning", oppOf: (w) => `opposite of “${w.en}”`, digitSub: () => "하나, 둘, 셋…",
    tapListen: "Tap to listen again", polite: "polite",
  },
  uz: {
    title: "시장 일 — Bozor ishi", start: "Boshlash", topics: "Mavzular", questions: "Savollar soni", all: "Hammasi", next: "Keyingi →", seeResult: "Natijani ko'rish",
    result: "Natija", retry: "Qayta (yangi variantlar)", retryWrong: "Faqat xatolarni qayta", home: "Sozlamalarni o'zgartirish",
    mistakes: "Xatolar", noMistakes: "Xato yo'q — 잘했어요! 🎉", correct: "✓ To'g'ri!", wrong: "✗ Noto'g'ri — to'g'ri javob:",
    summary: (n) => `Bozordagi ish uchun ${n} ta so'z va ibora. Har safar savollar, variantlar va savol turlari yangidan aralashadi.`,
    ko2mean: "Ma'nosini tanlang", mean2ko: "Koreyschasini tanlang", counter: "Qaysi sanoq so'zi?", digit: "Sonni koreyscha tanlang",
    opposite: "Teskarisini tanlang", listen: "Tinglang va ma'nosini tanlang", oppOf: (w) => `“${w.uz}” — teskarisi?`,
    digitSub: (w) => ({ native: "sanash: 하나, 둘…", sino: "pul, kilo: 일, 이…", price: "narx", big: "" }[w.grp] || ""),
    tapListen: "Yana eshitish uchun bosing", polite: "odobli",
    modeLearn: "📚 O'rganish", modeFree: "🎲 Erkin test",
    learnSummary: (n) => `Guruhma-guruh o'rganing. So'zni ${n} marta to'g'ri topsangiz — o'rganildi. Xato javob hisobni 1 taga kamaytiradi.`,
    overall: (t, l) => `${t} tadan <b>${l}</b> ta so'z o'rganildi —`, groupSize: "Guruh hajmi (so'z)", masteryLabel: "Necha marta to'g'ri topilsa — o'rganildi",
    continueGroup: (n) => `▶ Davom etish: ${n}-guruh`, allDone: "🎉 Hammasi o'rganildi — takrorlash", groupsTitle: (n) => `Guruhlar (${n} ta)`,
    groupSuffix: "-guruh", stNew: "boshlanmagan", stProgress: "jarayonda", stDone: "tugadi", nextBadge: "⭐ navbatdagi",
    hardWords: "Qiyin so'zlar", practiceHard: (n) => `Qiyin so'zlarni mashq qilish (${n})`, noHard: "Hali xato qilingan so'z yo'q.",
    progressTitle: "Progress", exportBtn: "⬇ Progressni yuklab olish (fayl)", importBtn: "⬆ Progressni fayldan tiklash", resetBtn: "🗑 Progressni o'chirish",
    resetConfirm: "Barcha o'rganish progressi o'chiriladi. Ishonchingiz komilmi?", resetDone: "Progress o'chirildi", cancel: "Bekor qilish",
    importConfirm: "Hozirgi progress fayldagi progress bilan almashtiriladi. Davom etasizmi?", importDone: "Progress tiklandi ✅", importBad: "Fayl noto'g'ri",
    learnedToast: "✅ O'rganildi!", lostToast: "Bu so'z yana takrorlanadi", roundDone: "Raund tugadi", groupProgress: (l, t) => `Guruh: ${t} tadan ${l} ta o'rganildi`,
    groupDoneTitle: (n) => `🎉 ${n}-guruh tugadi!`, groupDoneText: (t) => `Barcha ${t} ta so'z o'rganildi. Barakalla!`,
    nextGroup: "Keyingi guruh →", keepGoing: "Davom etish", toGroups: "Guruhlar ro'yxati", counter: "hisob",
  },
};

let SET, T, DATA, WORDS, OPP = new Map();
let selectedCats = new Set(), count = 20;
let questions = [], idx = 0, correct = 0, mistakes = [], lastPool = [];
let KO_VOICE = null;

// ---------- speech (browser speechSynthesis, ko-KR) ----------
function loadVoice() { if (!("speechSynthesis" in window)) return; KO_VOICE = speechSynthesis.getVoices().find((v) => /^ko/i.test(v.lang)) || null; }
if ("speechSynthesis" in window) { loadVoice(); speechSynthesis.addEventListener?.("voiceschanged", loadVoice); }
function speak(text) {
  if (!KO_VOICE) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\s*\/\s*/g, ", ").replace(/^-/, ""));
  u.lang = "ko-KR"; u.rate = 0.9;
  try { u.voice = KO_VOICE; } catch (e) { /* lang alone is enough */ }
  try { speechSynthesis.speak(u); } catch (e) { console.warn("speech failed", e); }
}
const speakBtn = (text, cls = "say") => (KO_VOICE ? `<button class="${cls}" data-say="${esc(text)}" aria-label="listen">🔊</button>` : "");
document.addEventListener("click", (e) => { const b = e.target.closest("[data-say]"); if (b) { e.stopPropagation(); speak(b.dataset.say); } });

// ---------- words ----------
const koParts = (w) => w.ko.split(" / ");
const meaning = (w) => (w.en !== undefined
  ? { main: w.cat === "numbers" ? `${w.n} · ${w.en}` : w.en, sub: w.uz }
  : { main: w.uz });
const meaningText = (w) => meaning(w).main;
const gloss = (w) => (w.en !== undefined ? `${w.ko} = ${w.en} · ${w.uz}` : `${w.ko} = ${w.uz}`) + (w.polite ? ` · ${T.polite}: ${w.polite}` : "");
// Two words can't both be options if they are synonyms (same g), share a Korean form, or share a meaning.
const clash = (x, w) => x === w || (x.g && x.g === w.g) || koParts(x).some((k) => koParts(w).includes(k)) || meaningText(x) === meaningText(w);

function distractors(w, pool, n = 3, exclude = []) {
  const chosen = [];
  const ok = (x) => !clash(x, w) && !exclude.some((e) => clash(x, e)) && !chosen.some((c) => clash(x, c));
  for (const x of shuffle(pool.filter((x) => x.cat === w.cat)).concat(shuffle(pool.filter((x) => x.cat !== w.cat)))) {
    if (chosen.length >= n) break;
    if (ok(x)) chosen.push(x);
  }
  return chosen;
}

const TYPES = {
  ko2mean: { ok: () => true,
    make: (w) => ({ prompt: { main: w.ko, sub: w.polite ? `${T.polite}: ${w.polite}` : "", say: w.ko }, answer: w, options: [w, ...distractors(w, WORDS)].map((o) => ({ w: o, ...meaning(o) })) }) },
  mean2ko: { ok: () => true,
    make: (w) => { const m = meaning(w); return { prompt: { main: m.main, sub: m.sub }, answer: w, options: [w, ...distractors(w, WORDS)].map((o) => ({ w: o, main: o.ko })) }; } },
  listen: { ok: () => !!KO_VOICE,
    make: (w) => ({ prompt: { main: w.ko, listen: true, say: w.ko }, answer: w, options: [w, ...distractors(w, WORDS)].map((o) => ({ w: o, ...meaning(o) })) }) },
  counter: { ok: (w) => w.cat === "counters" && w.item,
    make: (w) => ({ prompt: { emoji: w.item.emoji, main: w.item.ko, sub: w.item.en }, answer: w, options: [w, ...distractors(w, WORDS.filter((x) => x.cat === "counters"))].map((o) => ({ w: o, main: o.ko })) }) },
  digit: { ok: (w) => w.n !== undefined,
    make: (w) => ({ prompt: { main: fmt(w.n) + (w.grp === "price" ? " ₩" : ""), sub: T.digitSub(w) }, answer: w,
      options: [w, ...distractors(w, WORDS.filter((x) => x.n !== undefined && x.grp === w.grp))].map((o) => ({ w: o, main: o.ko })) }) },
  opposite: { ok: (w) => OPP.has(w),
    make: (w) => { const a = OPP.get(w); return { prompt: { main: w.ko, sub: T.oppOf(w), say: w.ko }, answer: a, options: [a, ...distractors(a, WORDS, 3, [w])].map((o) => ({ w: o, main: o.ko })) }; } },
};

function makeQuestion(w) {
  const types = Object.entries(TYPES).filter(([, t]) => t.ok(w));
  // weight special types higher so they show up often
  const bag = types.flatMap(([k]) => (k === "ko2mean" || k === "mean2ko" ? [k] : [k, k]));
  const key = pick(bag);
  const q = TYPES[key].make(w);
  q.type = key; q.label = T[key]; q.word = w;
  q.options = shuffle(q.options);
  return q;
}

// ---------- quiz flow ----------
function startQuiz(pool) {
  session = null;
  lastPool = pool;
  questions = shuffle(pool).map(makeQuestion);
  idx = 0; correct = 0; mistakes = [];
  show("quiz"); render();
}

function startSession(sess, title) {
  session = sess; session.title = title;
  questions = [makeQuestion(session.pick())]; idx = 0; correct = 0; mistakes = [];
  show("quiz"); render();
}

function render() {
  const q = questions[idx];
  $("progress").textContent = session
    ? `${session.title} · ${idx + 1} / ${session.roundLen}`
    : `${idx + 1} / ${questions.length}`;
  $("score").textContent = `✓ ${correct}`;
  $("barFill").style.width = `${(idx / (session ? session.roundLen : questions.length)) * 100}%`;
  $("qtype").textContent = q.label;
  const p = q.prompt;
  $("prompt").innerHTML = p.listen
    ? `${speakBtn(p.say, "say big")}<span class="sub">${esc(T.tapListen)}</span>`
    : (p.emoji ? `<span class="emoji">${p.emoji}</span>` : "") + esc(p.main) + (p.say ? " " + speakBtn(p.say) : "") + (p.sub ? `<span class="sub">${esc(p.sub)}</span>` : "");
  const box = $("options"); box.innerHTML = "";
  q.options.forEach((o) => {
    const b = document.createElement("button");
    b.className = "opt";
    b.innerHTML = esc(o.main) + (o.sub ? `<span class="sub">${esc(o.sub)}</span>` : "");
    b.onclick = () => answer(q, o, b);
    o.el = b; box.appendChild(b);
  });
  $("nextBtn").classList.add("hidden");
  $("feedback").classList.add("hidden");
  if (p.listen) speak(p.say);
}

function answer(q, o, btn) {
  if (q.answered) return;
  q.answered = true;
  q.options.forEach((x) => { x.el.disabled = true; if (x.w === q.answer) x.el.classList.add("correct"); });
  const a = q.options.find((x) => x.w === q.answer);
  const ok = o.w === q.answer;
  let info = `<span class="sub">${esc(gloss(q.answer))} ${speakBtn(q.answer.ko)}</span>`;
  if (SET.track) {
    const r = recordAnswer(q.word, ok);
    if (session) session.note(q.word, ok);
    info += `<span class="sub counter">${esc(q.word.ko)}: <span class="dots">${dots(r.c)}</span> ${Math.min(r.c, PROG.mastery)}/${PROG.mastery}</span>`;
    if (r.newly) toast(T.learnedToast); else if (r.lost) toast(T.lostToast);
  }
  const fb = $("feedback");
  if (ok) {
    correct++;
    btn.classList.add("chosen");
    fb.className = "feedback ok";
    fb.innerHTML = `${esc(T.correct)} ${info}`;
  } else {
    btn.classList.add("wrong", "chosen");
    mistakes.push({ q, chosen: o });
    fb.className = "feedback bad";
    fb.innerHTML = `${esc(T.wrong)} <b>${esc(a.main)}</b>${info}`;
  }
  $("score").textContent = `✓ ${correct}`;
  $("nextBtn").textContent = session ? (session.justFinished() || idx + 1 >= session.roundLen ? T.seeResult : T.next)
    : idx + 1 < questions.length ? T.next : T.seeResult;
  $("nextBtn").classList.remove("hidden");
  $("nextBtn").focus({ preventScroll: true });
  fb.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function next() {
  if (session) {
    if (session.justFinished() || idx + 1 >= session.roundLen) return finish();
    questions.push(makeQuestion(session.pick()));
  }
  idx++; if (idx < questions.length) render(); else finish();
}

function finish() {
  show("result");
  const asked = questions.filter((q) => q.answered).length;
  const pct = asked ? Math.round((correct / asked) * 100) : 0;
  $("final").innerHTML = `${correct} / ${asked}<small>${pct}%</small>`;
  $("retryWrongBtn").disabled = mistakes.length === 0;
  $("freeActions").classList.toggle("hidden", !!session);
  $("learnActions").classList.toggle("hidden", !session);
  $("homeBtn").classList.toggle("hidden", !!session);
  $("resultTitle").textContent = T.result;
  $("resultNote").textContent = "";
  if (session) {
    const la = $("learnActions"); la.innerHTML = "";
    const add = (label, cls, fn) => { const b = document.createElement("button"); b.textContent = label; if (cls) b.className = cls; b.onclick = fn; la.appendChild(b); };
    const s = session;
    if (s.justFinished()) {
      const gs = groups(), gi = s.group.n - 1;
      $("resultTitle").textContent = T.groupDoneTitle(s.group.n);
      $("resultNote").textContent = T.groupDoneText(s.group.words.length);
      if (gi + 1 < gs.length) add(T.nextGroup, "primary", () => startGroup(gi + 1));
    } else {
      $("resultTitle").textContent = T.roundDone;
      if (s.group) $("resultNote").textContent = T.groupProgress(groupLearned(s.group), s.group.words.length);
      add(T.keepGoing, "primary", () => { s.wasDone = s.group ? groupDone(s.group) : false; startSession(s, s.title); });
    }
    add(T.toGroups, "", showStart);
  }
  const r = $("review");
  if (!mistakes.length) { r.innerHTML = `<h3>${esc(T.noMistakes)}</h3>`; return; }
  r.innerHTML = `<h3>${esc(T.mistakes)} (${mistakes.length})</h3>` + mistakes.map(({ q, chosen }) => {
    const a = q.options.find((x) => x.w === q.answer);
    return `<div class="mist"><div class="muted" style="margin:0">${esc(q.label)}</div>
      <b>${q.prompt.emoji ? q.prompt.emoji + " " : ""}${esc(q.prompt.main)}</b>${q.prompt.sub ? " — " + esc(q.prompt.sub) : ""}<br>
      <span class="bad">✗ ${esc(chosen.main)}</span> &nbsp; <span class="good">✓ ${esc(a.main)}</span><br>
      <span class="muted">${esc(gloss(q.answer))}</span></div>`;
  }).join("");
}

function show(id) { ["start", "quiz", "result"].forEach((s) => $(s).classList.toggle("hidden", s !== id)); window.scrollTo(0, 0); }

function chip(label, on, onClick) { const b = document.createElement("button"); b.className = "chip" + (on ? " on" : ""); b.textContent = label; b.onclick = () => onClick(b); return b; }

// ---------- start screen ----------
function buildStart() {
  document.title = SET.title || T.title;
  $("title").textContent = SET.title || T.title;
  $("summary").textContent = (SET.summary || T.summary)(WORDS.length);
  $("lblTopics").textContent = T.topics; $("lblCount").textContent = T.questions;
  $("startBtn").textContent = T.start; $("resultTitle").textContent = T.result;
  $("retryBtn").textContent = T.retry; $("retryWrongBtn").textContent = T.retryWrong; $("homeBtn").textContent = T.home;

  const tabs = $("sets"); tabs.innerHTML = "";
  Object.entries(SETS).forEach(([k, s]) => tabs.appendChild(chip(s.tab, s === SET, () => { if (s !== SET) loadSet(k); })));

  const cats = $("cats"); cats.innerHTML = "";
  const keys = Object.keys(DATA.categories);
  selectedCats = new Set(keys);
  const allChip = chip(`${T.all} (${WORDS.length})`, true, () => {
    selectedCats = new Set(keys); [...cats.children].forEach((x) => x.classList.add("on"));
  });
  const sync = () => allChip.classList.toggle("on", selectedCats.size === keys.length);
  cats.appendChild(allChip);
  keys.forEach((k) => {
    const n = WORDS.filter((w) => w.cat === k).length;
    cats.appendChild(chip(`${DATA.categories[k].split(" — ")[0]} (${n})`, true, (b) => {
      // first tap while everything is selected = pick only this topic
      if (selectedCats.size === keys.length) { selectedCats = new Set([k]); [...cats.children].forEach((x) => x.classList.toggle("on", x === b)); }
      else if (selectedCats.has(k)) { if (selectedCats.size > 1) selectedCats.delete(k); b.classList.toggle("on", selectedCats.has(k)); }
      else { selectedCats.add(k); b.classList.add("on"); }
      sync();
    }));
  });

  const counts = $("counts"); counts.innerHTML = "";
  [10, 20, 30, 50, "all"].forEach((c) => counts.appendChild(chip(c === "all" ? T.all : String(c), c === count, (b) => {
    count = c; [...counts.children].forEach((x) => x.classList.toggle("on", x === b));
  })));
  showStart();
}

function loadSet(key) {
  SET = SETS[key] || SETS.textbook; T = TEXT[SET.lang];
  const url = new URL(location.href);
  if (key === "textbook") url.searchParams.delete("set"); else url.searchParams.set("set", key);
  history.replaceState(null, "", url);
  return fetch(SET.file).then((r) => r.json()).then((d) => {
    DATA = d; WORDS = d.words; OPP = new Map();
    const byKo = new Map(WORDS.map((w) => [w.ko, w]));
    WORDS.forEach((w) => { if (w.opp) { const o = byKo.get(w.opp); OPP.set(w, o); OPP.set(o, w); } });
    buildStart();
  }).catch(() => { $("summary").textContent = `Could not load ${SET.file}`; });
}

$("startBtn").onclick = () => {
  const pool = shuffle(WORDS.filter((w) => selectedCats.has(w.cat)));
  startQuiz(count === "all" ? pool : pool.slice(0, count));
};
$("nextBtn").onclick = next;
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || document.activeElement === $("nextBtn") || $("quiz").classList.contains("hidden") || $("nextBtn").classList.contains("hidden")) return;
  e.preventDefault(); next();
});
$("retryBtn").onclick = () => startQuiz(lastPool);
$("retryWrongBtn").onclick = () => startQuiz([...new Set(mistakes.map((m) => m.q.word))]);
$("homeBtn").onclick = showStart;
$("quitBtn").onclick = () => (questions.some((q) => q.answered) ? finish() : showStart());
$("importFile").onchange = (e) => { if (e.target.files[0]) importProgress(e.target.files[0]); e.target.value = ""; };
function showStart() { session = null; renderModeTabs(); show("start"); }

loadSet(new URLSearchParams(location.search).get("set") || "textbook");
