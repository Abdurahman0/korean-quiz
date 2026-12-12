"use strict";
// Step-by-step learning mode for sets with `track: true` (market): groups, per-word mastery counters,
// hard-words practice. Progress lives in localStorage only. Loaded before app.js; uses its globals at call time.

const PKEY = "kq.market.progress.v1";
const MODE_KEY = "kq.market.mode";
const SIZES = [20, 25, 30, 50];
const MASTERY = [5, 6, 7, 8];
const ROUND = 20; // questions per learning round

let PROG = loadProgress();
let session = null; // active learning session (null in free mode)

// Returns a clean progress object, or null if `p` isn't progress-shaped.
function sanitizeProgress(p) {
  if (!p || typeof p !== "object" || !p.words || typeof p.words !== "object" || Array.isArray(p.words)) return null;
  const num = (x) => (Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);
  const words = {};
  Object.entries(p.words).forEach(([ko, st]) => {
    if (st && typeof st === "object") words[ko] = { c: Math.min(num(st.c), Math.max(...MASTERY)), bad: num(st.bad), t: num(st.t) };
  });
  return { v: 1, size: SIZES.includes(p.size) ? p.size : 25, mastery: MASTERY.includes(p.mastery) ? p.mastery : 6, words };
}
function loadProgress() {
  try { const p = sanitizeProgress(JSON.parse(localStorage.getItem(PKEY))); if (p) return p; } catch (e) { /* corrupted -> start fresh */ }
  return { v: 1, size: 25, mastery: 6, words: {} };
}
function saveProgress() { localStorage.setItem(PKEY, JSON.stringify(PROG)); }

const wstat = (w) => PROG.words[w.ko] || { c: 0, bad: 0, t: 0 };
const isLearned = (w) => wstat(w).c >= PROG.mastery;
const learnedCount = (ws) => ws.filter(isLearned).length;
const dots = (c) => "●".repeat(Math.min(c, PROG.mastery)) + "○".repeat(Math.max(0, PROG.mastery - c));

// Correct: +1 (capped at mastery). Wrong: −1 (not reset to zero).
function recordAnswer(w, ok) {
  const s = PROG.words[w.ko] || (PROG.words[w.ko] = { c: 0, bad: 0, t: 0 });
  const was = s.c >= PROG.mastery;
  if (ok) s.c = Math.max(s.c, Math.min(s.c + 1, PROG.mastery));
  else { s.c = Math.max(0, s.c - 1); s.bad++; }
  s.t = Date.now();
  saveProgress();
  return { c: s.c, newly: !was && s.c >= PROG.mastery, lost: was && s.c < PROG.mastery };
}

// ---------- groups ----------
function groups() {
  const out = [];
  for (let i = 0; i < WORDS.length; i += PROG.size) {
    const words = WORDS.slice(i, i + PROG.size);
    const byCat = {};
    words.forEach((w) => { byCat[w.cat] = (byCat[w.cat] || 0) + 1; });
    const top = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const topic = top.slice(0, 2).filter(([, n], j) => j === 0 || n >= 5).map(([c]) => DATA.categories[c]).join(" + ");
    out.push({ n: out.length + 1, from: i + 1, to: i + words.length, words, topic });
  }
  return out;
}
const groupLearned = (g) => learnedCount(g.words);
const groupDone = (g) => groupLearned(g) === g.words.length;
const groupStarted = (g) => g.words.some((w) => wstat(w).t > 0);
const nextGroupIndex = (gs) => { const i = gs.findIndex((g) => !groupDone(g)); return i < 0 ? gs.length - 1 : i; };

function hardWords(limit = 30) {
  return WORDS.filter((w) => wstat(w).bad > 0)
    .sort((a, b) => (wstat(b).bad - wstat(a).bad) || (wstat(a).c - wstat(b).c))
    .slice(0, limit);
}

// ---------- session (adaptive word picking) ----------
function makeSession(words, group = null) {
  return {
    words, group, roundLen: ROUND, recentWrong: new Set(), last: null,
    wasDone: group ? groupDone(group) : false,
    pick() {
      const pool = this.words.length > 1 ? this.words.filter((w) => w !== this.last) : this.words;
      const weight = (w) => {
        if (isLearned(w)) return this.recentWrong.has(w.ko) ? 2 : 0.15; // learned: occasional review
        const s = wstat(w);
        return 1 + (this.recentWrong.has(w.ko) ? 3 : 0) + Math.min(s.bad, 3) * 0.3;
      };
      const ws = pool.map(weight), total = ws.reduce((a, b) => a + b, 0);
      let r = Math.random() * total;
      for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) return (this.last = pool[i]); }
      return (this.last = pool[pool.length - 1]);
    },
    note(w, ok) { if (ok) this.recentWrong.delete(w.ko); else this.recentWrong.add(w.ko); },
    justFinished() { return this.group && !this.wasDone && groupDone(this.group); },
  };
}

function startGroup(i) {
  const gs = groups();
  const g = gs[Math.max(0, Math.min(i, gs.length - 1))];
  startSession(makeSession(g.words, g), `${g.n}${T.groupSuffix}`);
}
function startHard() {
  const hw = hardWords();
  if (hw.length) startSession(makeSession(hw), T.hardWords);
}

// ---------- UI helpers ----------
function toast(msg) {
  const t = $("toast");
  t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.add("hidden"), 1800);
}
function confirmBox(msg, okLabel) {
  return new Promise((resolve) => {
    $("modalText").textContent = msg;
    $("modalOk").textContent = okLabel;
    $("modalCancel").textContent = T.cancel;
    $("modal").classList.remove("hidden");
    const done = (v) => { $("modal").classList.add("hidden"); $("modalOk").onclick = $("modalCancel").onclick = null; resolve(v); };
    $("modalOk").onclick = () => done(true);
    $("modalCancel").onclick = () => done(false);
  });
}
const bar = (pct) => `<div class="pbar"><div style="width:${pct}%"></div></div>`;

// ---------- learn panel (home screen of the market set) ----------
function getMode() { return localStorage.getItem(MODE_KEY) || "learn"; }
function setMode(m) { localStorage.setItem(MODE_KEY, m); renderModeTabs(); }

function renderModeTabs() {
  const tracked = !!SET.track;
  $("modes").classList.toggle("hidden", !tracked);
  const mode = tracked ? getMode() : "free";
  $("learnPanel").classList.toggle("hidden", mode !== "learn");
  $("freePanel").classList.toggle("hidden", mode !== "free");
  $("summary").textContent = mode === "learn" ? T.learnSummary(PROG.mastery) : (SET.summary || T.summary)(WORDS.length);
  if (!tracked) return;
  const box = $("modes"); box.innerHTML = "";
  [["learn", T.modeLearn], ["free", T.modeFree]].forEach(([k, label]) => box.appendChild(chip(label, k === mode, () => setMode(k))));
  if (mode === "learn") renderLearn();
}

function renderLearn() {
  const total = WORDS.length, learned = learnedCount(WORDS), pct = Math.round((learned / total) * 100);
  const gs = groups(), ni = nextGroupIndex(gs);
  const hw = hardWords();
  const p = $("learnPanel");
  p.innerHTML = `
    <div class="overall">
      <div class="overall-num">${T.overall(total, learned)} <b>${pct}%</b></div>
      ${bar(pct)}
    </div>
    <label class="label">${T.groupSize}</label><div id="sizes" class="chips"></div>
    <label class="label">${T.masteryLabel}</label><div id="masts" class="chips"></div>
    <button id="continueBtn" class="primary">${groupDone(gs[ni]) ? T.allDone : T.continueGroup(gs[ni].n)}</button>
    <label class="label">${T.groupsTitle(gs.length)}</label>
    <div id="groupList" class="glist"></div>
    <label class="label">${T.hardWords}</label>
    <div id="hardList"></div>
    <label class="label">${T.progressTitle}</label>
    <div class="row">
      <button id="exportBtn">${T.exportBtn}</button>
      <button id="importBtn">${T.importBtn}</button>
      <button id="resetBtn" class="danger">${T.resetBtn}</button>
    </div>`;
  const sizes = $("sizes");
  SIZES.forEach((s) => sizes.appendChild(chip(String(s), s === PROG.size, () => { PROG.size = s; saveProgress(); renderLearn(); })));
  const masts = $("masts");
  MASTERY.forEach((m) => masts.appendChild(chip(`${m}×`, m === PROG.mastery, () => {
    PROG.mastery = m; saveProgress(); renderModeTabs();
  })));
  $("continueBtn").onclick = () => startGroup(ni);

  const list = $("groupList");
  gs.forEach((g, i) => {
    const l = groupLearned(g), done = l === g.words.length, started = groupStarted(g);
    const status = done ? T.stDone : started ? T.stProgress : T.stNew;
    const lock = done ? "✅" : i <= ni ? "🔓" : "🔒";
    const b = document.createElement("button");
    b.className = "group" + (i === ni && !done ? " next" : "") + (done ? " done" : "") + (i > ni ? " locked" : "");
    b.innerHTML = `<div class="g-head"><span>${lock} <b>${g.n}${T.groupSuffix}</b> <span class="g-range">${g.from}–${g.to}</span></span>
      <span class="g-status">${i === ni && !done ? T.nextBadge : status}</span></div>
      <div class="g-topic">${esc(g.topic)}</div>
      ${bar(Math.round((l / g.words.length) * 100))}<div class="g-count">${l} / ${g.words.length}</div>`;
    b.onclick = () => startGroup(i);
    list.appendChild(b);
  });

  $("hardList").innerHTML = hw.length
    ? `<div class="hard">${hw.slice(0, 10).map((w) => `<div><b>${esc(w.ko)}</b> — ${esc(w.uz)} <span class="bad">✗${wstat(w).bad}</span></div>`).join("")}</div>
       <button id="hardBtn" class="secondary">${T.practiceHard(hw.length)}</button>`
    : `<p class="muted">${T.noHard}</p>`;
  if (hw.length) $("hardBtn").onclick = startHard;

  $("exportBtn").onclick = exportProgress;
  $("importBtn").onclick = () => $("importFile").click();
  $("resetBtn").onclick = async () => {
    if (await confirmBox(T.resetConfirm, T.resetBtn)) {
      PROG = { v: 1, size: PROG.size, mastery: PROG.mastery, words: {} }; saveProgress(); renderLearn(); toast(T.resetDone);
    }
  };
}

function exportProgress() {
  const blob = new Blob([JSON.stringify({ app: "korean-quiz", set: "market", exported: new Date().toISOString(), progress: PROG }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `korean-quiz-progress-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importProgress(file) {
  const r = new FileReader();
  r.onload = async () => {
    let p;
    try { p = sanitizeProgress(JSON.parse(r.result).progress); } catch (e) { p = null; }
    if (!p) { toast(T.importBad); return; }
    if (!(await confirmBox(T.importConfirm, T.importBtn))) return;
    PROG = p; saveProgress(); renderModeTabs(); toast(T.importDone);
  };
  r.readAsText(file);
}
