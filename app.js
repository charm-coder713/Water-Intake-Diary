/* ═══════════════════════════════════════════════════
   Water Intake Diary — app.js
   ═══════════════════════════════════════════════════ */

// ── Helpers ──────────────────────────────────────────
function todayKey() {
  return new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"
}

function formatDate(isoKey) {
  const [y, m, d] = isoKey.split("-");
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

// ── Storage keys ─────────────────────────────────────
const KEY_GOAL    = "wid_goal";
const KEY_TODAY   = "wid_today";   // { date, entries: [timestamp, ...] }
const KEY_HISTORY = "wid_history"; // { "YYYY-MM-DD": { glasses, goal } }

// ── State ─────────────────────────────────────────────
let goal    = parseInt(localStorage.getItem(KEY_GOAL) || "8", 10);
let today   = loadToday();
let history = JSON.parse(localStorage.getItem(KEY_HISTORY) || "{}");

function loadToday() {
  const raw = localStorage.getItem(KEY_TODAY);
  if (raw) {
    const saved = JSON.parse(raw);
    if (saved.date === todayKey()) return saved;
    // New day — archive yesterday before clearing
    archiveDay(saved);
  }
  return { date: todayKey(), entries: [] };
}

function archiveDay(dayData) {
  if (dayData.entries.length === 0) return;
  const hist = JSON.parse(localStorage.getItem(KEY_HISTORY) || "{}");
  hist[dayData.date] = { glasses: dayData.entries.length, goal: dayData.goal || goal };
  localStorage.setItem(KEY_HISTORY, JSON.stringify(hist));
  history = hist;
}

function saveState() {
  today.goal = goal;
  localStorage.setItem(KEY_GOAL,    String(goal));
  localStorage.setItem(KEY_TODAY,   JSON.stringify(today));
  localStorage.setItem(KEY_HISTORY, JSON.stringify(history));
}

// ── DOM refs ──────────────────────────────────────────
const todayDateEl  = document.getElementById("today-date");
const goalInput    = document.getElementById("goal-input");
const setGoalBtn   = document.getElementById("set-goal-btn");
const progressText = document.getElementById("progress-text");
const progressPct  = document.getElementById("progress-pct");
const progressBar  = document.getElementById("progress-bar");
const statusMsg    = document.getElementById("status-msg");
const cupsGrid     = document.getElementById("cups-grid");
const undoBtn      = document.getElementById("undo-btn");
const resetBtn     = document.getElementById("reset-btn");
const logList      = document.getElementById("log-list");
const historyBody  = document.getElementById("history-body");

// ── Render ─────────────────────────────────────────────
function render() {
  const count = today.entries.length;
  const pct   = Math.min(100, Math.round((count / goal) * 100));

  // Date display
  todayDateEl.textContent = formatDate(today.date);

  // Goal input sync
  goalInput.value = goal;

  // Progress bar
  progressText.textContent = `${count} / ${goal} glass${goal !== 1 ? "es" : ""}`;
  progressPct.textContent  = `${pct}%`;
  progressBar.style.width  = `${pct}%`;
  progressBar.classList.toggle("complete", count >= goal);

  // Status message
  statusMsg.className = "status-msg";
  if (count === 0) {
    statusMsg.textContent = "Start logging your water intake!";
  } else if (count >= goal) {
    statusMsg.textContent = "🎉 Daily goal reached! Great job!";
    statusMsg.classList.add("goal-met");
  } else if (pct >= 50) {
    statusMsg.textContent = `Halfway there — ${goal - count} glass${goal - count !== 1 ? "es" : ""} to go!`;
    statusMsg.classList.add("halfway");
  } else {
    statusMsg.textContent = `Keep going — ${goal - count} glass${goal - count !== 1 ? "es" : ""} remaining.`;
  }

  // Cups grid
  renderCups(count);

  // Undo button
  undoBtn.disabled = count === 0;

  // Log list
  renderLog();

  // History table
  renderHistory();
}

function renderCups(filled) {
  cupsGrid.innerHTML = "";
  for (let i = 1; i <= goal; i++) {
    const btn = document.createElement("button");
    btn.className = "cup-btn" + (i <= filled ? " filled" : "");
    btn.setAttribute("aria-label", `Glass ${i}${i <= filled ? " (logged)" : ""}`);
    btn.innerHTML = `<span>${i <= filled ? "🥛" : "🫗"}</span><span class="cup-num">${i}</span>`;
    btn.addEventListener("click", () => addGlass(i, filled));
    cupsGrid.appendChild(btn);
  }
}

function addGlass(cupIndex, currentFilled) {
  // Clicking a filled cup beyond current count adds the next one;
  // clicking any empty cup adds one glass regardless of index.
  if (cupIndex <= currentFilled) return; // already filled — no double-count
  today.entries.push(Date.now());
  saveState();
  render();
}

function renderLog() {
  logList.innerHTML = "";
  if (today.entries.length === 0) {
    logList.innerHTML = '<li class="empty-log">No entries yet.</li>';
    return;
  }
  // Show newest first
  [...today.entries].reverse().forEach((ts, idx) => {
    const li = document.createElement("li");
    li.textContent = `Glass #${today.entries.length - idx} — logged at ${formatTime(ts)}`;
    logList.appendChild(li);
  });
}

function renderHistory() {
  historyBody.innerHTML = "";
  const dates = Object.keys(history).sort().reverse();
  if (dates.length === 0) {
    historyBody.innerHTML = '<tr><td colspan="4" class="empty-log">No history yet.</td></tr>';
    return;
  }
  dates.forEach(d => {
    const { glasses, goal: g } = history[d];
    const met = glasses >= g;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${formatDate(d)}</td>
      <td>${glasses}</td>
      <td>${g}</td>
      <td><span class="badge ${met ? "badge-met" : "badge-miss"}">${met ? "✔ Met" : "✘ Missed"}</span></td>`;
    historyBody.appendChild(tr);
  });
}

// ── Event handlers ─────────────────────────────────────
setGoalBtn.addEventListener("click", () => {
  const val = parseInt(goalInput.value, 10);
  if (!isNaN(val) && val >= 1 && val <= 30) {
    goal = val;
    saveState();
    render();
  } else {
    goalInput.focus();
  }
});

goalInput.addEventListener("keydown", e => {
  if (e.key === "Enter") setGoalBtn.click();
});

undoBtn.addEventListener("click", () => {
  if (today.entries.length > 0) {
    today.entries.pop();
    saveState();
    render();
  }
});

resetBtn.addEventListener("click", () => {
  if (today.entries.length === 0) return;
  if (confirm("Reset all entries for today?")) {
    today.entries = [];
    saveState();
    render();
  }
});

// ── Init ───────────────────────────────────────────────
render();
