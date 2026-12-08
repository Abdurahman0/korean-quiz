"use strict";
const $ = (id) => document.getElementById(id);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

let DATA, WORDS, OPP = new Map();
let selectedCats = new Set(), count = 20;
let questions = [], idx = 0, correct = 0, mistakes = [], lastPool = [];

const meaning = (w) => ({ main: w.cat === "numbers" ? `${w.n} · ${w.en}` : w.en, sub: w.uz });

// Question types. Each returns {type, prompt:{main,sub,emoji}, answer, options:[{key,main,sub}]}
function distractors(w, pool, n = 3, exclude = []) {
  const same = shuffle(pool.filter((x) => x !== w && x.cat === w.cat && !exclude.includes(x)));
  const other = shuffle(pool.filter((x) => x !== w && x.cat !== w.cat && !exclude.includes(x)));
  return same.concat(other).slice(0, n);
}
const TYPES = {
  ko2mean: { label: "Choose the meaning", ok: () => true,
    make: (w) => { const opts = [w, ...distractors(w, WORDS)]; return { prompt: { main: w.ko }, answer: w, options: opts.map((o) => ({ w: o, ...meaning(o) })) }; } },
  mean2ko: { label: "Choose the Korean word", ok: () => true,
    make: (w) => { const m = meaning(w); const opts = [w, ...distractors(w, WORDS)]; return { prompt: { main: m.main, sub: m.sub }, answer: w, options: opts.map((o) => ({ w: o, main: o.ko })) }; } },
  counter: { label: "Which counter fits?", ok: (w) => w.cat === "counters" && w.item,
    make: (w) => { const opts = [w, ...distractors(w, WORDS.filter((x) => x.cat === "counters"))]; return { prompt: { emoji: w.item.emoji, main: w.item.ko, sub: w.item.en }, answer: w, options: opts.map((o) => ({ w: o, main: o.ko })) }; } },
  digit: { label: "Native Korean number", ok: (w) => w.cat === "numbers",
    make: (w) => { const opts = [w, ...distractors(w, WORDS.filter((x) => x.cat === "numbers"))]; return { prompt: { main: String(w.n), sub: "하나, 둘, 셋…" }, answer: w, options: opts.map((o) => ({ w: o, main: o.ko })) }; } },
  opposite: { label: "Choose the opposite", ok: (w) => OPP.has(w),
    make: (w) => { const a = OPP.get(w); const opts = [a, ...distractors(a, WORDS, 3, [w])]; return { prompt: { main: w.ko, sub: `opposite of “${w.en}”` }, answer: a, options: opts.map((o) => ({ w: o, main: o.ko })) }; } },
};

function makeQuestion(w) {
  const types = Object.entries(TYPES).filter(([, t]) => t.ok(w));
  // weight special types higher so they show up often
  const bag = types.flatMap(([k]) => (k === "ko2mean" || k === "mean2ko" ? [k] : [k, k]));
  const key = pick(bag);
  const q = TYPES[key].make(w);
  q.type = key; q.label = TYPES[key].label; q.word = w;
  q.options = shuffle(q.options);
  return q;
}

function startQuiz(pool) {
  lastPool = pool;
  questions = shuffle(pool).map(makeQuestion);
  idx = 0; correct = 0; mistakes = [];
  show("quiz"); render();
}

function render() {
  const q = questions[idx];
  $("progress").textContent = `${idx + 1} / ${questions.length}`;
  $("score").textContent = `✓ ${correct}`;
  $("barFill").style.width = `${(idx / questions.length) * 100}%`;
  $("qtype").textContent = q.label;
  const p = q.prompt;
  $("prompt").innerHTML = (p.emoji ? `<span class="emoji">${p.emoji}</span>` : "") + esc(p.main) + (p.sub ? `<span class="sub">${esc(p.sub)}</span>` : "");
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
}

function answer(q, o, btn) {
  if (q.answered) return;
  q.answered = true;
  q.options.forEach((x) => { x.el.disabled = true; if (x.w === q.answer) x.el.classList.add("correct"); });
  const a = q.options.find((x) => x.w === q.answer);
  const w = q.answer;
  const gloss = `${esc(w.ko)} = ${esc(w.en)} · ${esc(w.uz)}`;
  const fb = $("feedback");
  if (o.w === q.answer) {
    correct++;
    btn.classList.add("chosen");
    fb.className = "feedback ok";
    fb.innerHTML = `✓ Correct! <span class="sub">${gloss}</span>`;
  } else {
    btn.classList.add("wrong", "chosen");
    mistakes.push({ q, chosen: o });
    fb.className = "feedback bad";
    fb.innerHTML = `✗ Wrong — correct answer: <b>${esc(a.main)}</b><span class="sub">${gloss}</span>`;
  }
  $("score").textContent = `✓ ${correct}`;
  $("nextBtn").textContent = idx + 1 < questions.length ? "Next →" : "See result";
  $("nextBtn").classList.remove("hidden");
  $("nextBtn").focus({ preventScroll: true });
  fb.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function next() { idx++; if (idx < questions.length) render(); else finish(); }

function finish() {
  show("result");
  const pct = Math.round((correct / questions.length) * 100);
  $("final").innerHTML = `${correct} / ${questions.length}<small>${pct}%</small>`;
  $("retryWrongBtn").disabled = mistakes.length === 0;
  const r = $("review");
  if (!mistakes.length) { r.innerHTML = "<h3>No mistakes — 잘했어요! 🎉</h3>"; return; }
  r.innerHTML = `<h3>Mistakes (${mistakes.length})</h3>` + mistakes.map(({ q, chosen }) => {
    const a = q.options.find((x) => x.w === q.answer);
    const w = q.word;
    return `<div class="mist"><div class="muted" style="margin:0">${esc(q.label)}</div>
      <b>${q.prompt.emoji ? q.prompt.emoji + " " : ""}${esc(q.prompt.main)}</b>${q.prompt.sub ? " — " + esc(q.prompt.sub) : ""}<br>
      <span class="bad">✗ ${esc(chosen.main)}</span> &nbsp; <span class="good">✓ ${esc(a.main)}</span><br>
      <span class="muted">${esc(w.ko)} = ${esc(w.en)} · ${esc(w.uz)}</span></div>`;
  }).join("");
}

function show(id) { ["start", "quiz", "result"].forEach((s) => $(s).classList.toggle("hidden", s !== id)); window.scrollTo(0, 0); }

function chip(label, on, onClick) { const b = document.createElement("button"); b.className = "chip" + (on ? " on" : ""); b.textContent = label; b.onclick = () => onClick(b); return b; }

function setup() {
  $("summary").textContent = `${WORDS.length} words from your textbook (4과 · 6과 · 8과). Every attempt shuffles questions, answer options and question types.`;
  const cats = $("cats");
  Object.entries(DATA.categories).forEach(([k, label]) => {
    selectedCats.add(k);
    const n = WORDS.filter((w) => w.cat === k).length;
    cats.appendChild(chip(`${label.split(" — ")[0]} (${n})`, true, (b) => {
      if (selectedCats.has(k)) { if (selectedCats.size > 1) selectedCats.delete(k); } else selectedCats.add(k);
      b.classList.toggle("on", selectedCats.has(k));
    }));
  });
  const counts = $("counts");
  [10, 20, 30, "All"].forEach((c) => counts.appendChild(chip(String(c), c === count, (b) => {
    count = c; [...counts.children].forEach((x) => x.classList.toggle("on", x === b));
  })));
  $("startBtn").onclick = () => {
    const pool = shuffle(WORDS.filter((w) => selectedCats.has(w.cat)));
    startQuiz(count === "All" ? pool : pool.slice(0, count));
  };
  $("nextBtn").onclick = next;
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || document.activeElement === $("nextBtn") || $("quiz").classList.contains("hidden") || $("nextBtn").classList.contains("hidden")) return;
    e.preventDefault(); next();
  });
  $("retryBtn").onclick = () => startQuiz(lastPool);
  $("retryWrongBtn").onclick = () => startQuiz([...new Set(mistakes.map((m) => m.q.word))]);
  $("homeBtn").onclick = () => show("start");
}

fetch("words.json").then((r) => r.json()).then((d) => {
  DATA = d; WORDS = d.words;
  const byKo = new Map(WORDS.map((w) => [w.ko, w]));
  WORDS.forEach((w) => { if (w.opp) { const o = byKo.get(w.opp); OPP.set(w, o); OPP.set(o, w); } });
  setup();
}).catch(() => { $("summary").textContent = "Could not load words.json"; });
