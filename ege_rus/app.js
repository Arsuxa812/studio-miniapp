(() => {
  const STORAGE_KEY = "ege_rus_kim_v2";

  try {
    if (window.Telegram && window.Telegram.WebApp) {
      window.Telegram.WebApp.ready();
      window.Telegram.WebApp.expand();
    }
  } catch (_) {}

  const topics = window.EGE_TOPICS || [];
  const topicById = Object.fromEntries(topics.map(t => [t.id, t]));

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        return {
          xp: s.xp || 0,
          solved: s.solved || 0,
          correct: s.correct || 0,
          streak: s.streak || 0,
          lastDay: s.lastDay || "",
          byTopic: s.byTopic || {},
          mistakes: Array.isArray(s.mistakes) ? s.mistakes : []
        };
      }
    } catch (_) {}
    return { xp: 0, solved: 0, correct: 0, streak: 0, lastDay: "", byTopic: {}, mistakes: [] };
  }

  let state = loadState();
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  function touchStreak() {
    const today = new Date().toISOString().slice(0, 10);
    if (state.lastDay === today) return;
    if (state.lastDay) {
      const diff = Math.round((new Date(today) - new Date(state.lastDay)) / 86400000);
      state.streak = diff === 1 ? state.streak + 1 : 1;
    } else {
      state.streak = 1;
    }
    state.lastDay = today;
  }

  let session = {
    mode: "exam",
    modeTitle: "Вариант КИМ",
    topicId: null,
    queue: [],
    idx: 0,
    roundCorrect: 0,
    roundXp: 0,
    selected: new Set(),
    answered: false
  };

  const $ = id => document.getElementById(id);

  function showScreen(name) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    const el = $("screen" + name);
    if (el) el.classList.add("active");
    $("bottomNav").classList.toggle("hidden", name === "Quiz" || name === "Result");
    document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
  }

  function updateHeader() {
    $("pillStreak").textContent = "🔥 " + state.streak;
    $("pillXp").textContent = "⚡ " + state.xp + " XP";
    const badge = $("navMistakeBadge");
    if (state.mistakes.length > 0) {
      badge.textContent = String(state.mistakes.length);
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }

  function getTopicAcc(id) {
    const st = state.byTopic[id] || { solved: 0, ok: 0 };
    const pct = st.solved ? Math.round((st.ok / st.solved) * 100) : 0;
    return { solved: st.solved, ok: st.ok, pct };
  }

  function renderHome() {
    updateHeader();
    const grid = $("topicsGrid");
    grid.innerHTML = "";
    topics.forEach(t => {
      const st = getTopicAcc(t.id);
      const btn = document.createElement("button");
      btn.className = "topic-card";
      btn.innerHTML = `
        <div class="topic-num">Задание ${t.num}</div>
        <div class="topic-name">${t.name}</div>
        <div class="topic-desc">${t.desc}</div>
        <div class="mini-bar"><div class="mini-bar-fill" style="width:${st.pct}%"></div></div>
        <div class="topic-foot"><span>Решено: ${st.solved}</span><span>${st.pct}%</span></div>
      `;
      btn.addEventListener("click", () => startTopic(t.id));
      grid.appendChild(btn);
    });
  }

  function renderMistakes() {
    updateHeader();
    $("mistakesCountLabel").textContent = state.mistakes.length + " шт.";
    const box = $("mistakesContainer");
    if (!state.mistakes.length) {
      box.innerHTML = `<div class="empty-box">Ошибок пока нет! Реши «Вариант КИМ» — все промахи автоматически сохранятся сюда с разбором.</div>`;
      return;
    }
    box.innerHTML = `<button class="btn btn-primary btn-full" id="btnDrillMistakes" style="margin-bottom:12px">▶ Отработать ошибки (${state.mistakes.length})</button>`;
    state.mistakes.forEach(q => {
      const t = topicById[q.topic];
      const ansDigits = q.correct.map(i => i + 1).join("");
      const div = document.createElement("div");
      div.className = "mistake-item";
      div.innerHTML = `
        <div class="mistake-q">${t ? "Задание " + t.num + " · " + t.name : ""}</div>
        <div class="mistake-a">Верный ответ (бланк): ${ansDigits}</div>
        <div class="mistake-r">${q.rule}</div>
      `;
      box.appendChild(div);
    });
    $("btnDrillMistakes").addEventListener("click", startMistakes);
  }

  function renderProgress() {
    updateHeader();
    const acc = state.solved ? Math.round((state.correct / state.solved) * 100) : 0;
    $("kpiSolved").textContent = String(state.solved);
    $("kpiAcc").textContent = acc + "%";
    $("kpiXp").textContent = String(state.xp);

    const list = $("masteryList");
    list.innerHTML = "";
    topics.forEach(t => {
      const st = getTopicAcc(t.id);
      const row = document.createElement("div");
      row.className = "mastery-row";
      row.innerHTML = `
        <div class="mastery-top"><span>Задание ${t.num} · ${t.name}</span><span>${st.pct}% (${st.ok}/${st.solved})</span></div>
        <div class="mini-bar"><div class="mini-bar-fill" style="width:${st.pct}%"></div></div>
      `;
      list.appendChild(row);
    });
  }

  function startSession(mode, title, queue, topicId = null) {
    session = { mode, modeTitle: title, topicId, queue, idx: 0, roundCorrect: 0, roundXp: 0, selected: new Set(), answered: false };
    $("quizModeLabel").textContent = title;
    showScreen("Quiz");
    renderQuestion();
  }

  function startExam() {
    const q = topics.map(t => window.generateEgeQuestion(t.id));
    startSession("exam", "Вариант КИМ", q);
  }

  function startMix() {
    const q = [];
    for (let i = 0; i < 10; i++) {
      const t = topics[Math.floor(Math.random() * topics.length)];
      q.push(window.generateEgeQuestion(t.id));
    }
    startSession("mix", "Микс КИМ", q);
  }

  function startTopic(topicId) {
    const t = topicById[topicId];
    const q = [];
    for (let i = 0; i < 10; i++) q.push(window.generateEgeQuestion(topicId));
    startSession("topic", t ? "Задание " + t.num : "Тема", q, topicId);
  }

  function startMistakes() {
    if (!state.mistakes.length) return;
    startSession("mistakes", "Ошибки", state.mistakes.slice());
  }

  function renderQuestion() {
    if (session.idx >= session.queue.length) {
      finishSession();
      return;
    }
    session.answered = false;
    session.selected = new Set();
    const q = session.queue[session.idx];
    const t = topicById[q.topic];
    const total = session.queue.length;

    $("quizCounter").textContent = `${session.idx + 1} / ${total}`;
    $("quizProgress").style.width = Math.round((session.idx / total) * 100) + "%";
    $("qTopicTag").textContent = t ? `Задание ${t.num} · ${t.name}` : q.topic;
    $("qTypeTag").textContent = q.multi ? "Выбери все верные (1–5)" : "Выбери 1 вариант";
    $("qText").textContent = q.q;

    if (q.context) {
      $("qContext").textContent = q.context;
      $("qContext").classList.remove("hidden");
    } else {
      $("qContext").classList.add("hidden");
    }

    $("ruleCard").classList.add("hidden");
    const checkBtn = $("btnCheck");
    checkBtn.classList.toggle("hidden", !q.multi);
    checkBtn.disabled = false;

    const list = $("optionsList");
    list.innerHTML = "";
    q.options.forEach((optText, i) => {
      const btn = document.createElement("button");
      btn.className = "opt-btn";
      btn.innerHTML = `<span class="opt-num">${i + 1}</span><span>${optText}</span>`;
      btn.addEventListener("click", () => {
        if (session.answered) return;
        if (!q.multi) {
          session.selected = new Set([i]);
          evaluateCurrent();
        } else {
          if (session.selected.has(i)) {
            session.selected.delete(i);
            btn.classList.remove("selected");
          } else {
            session.selected.add(i);
            btn.classList.add("selected");
          }
        }
      });
      list.appendChild(btn);
    });
  }

  function evaluateCurrent() {
    if (session.answered) return;
    const q = session.queue[session.idx];
    if (q.multi && session.selected.size === 0) return;
    session.answered = true;
    $("btnCheck").classList.add("hidden");

    const chosen = [...session.selected].sort((a, b) => a - b);
    const expected = [...q.correct].sort((a, b) => a - b);
    const isOk = chosen.length === expected.length && chosen.every((v, idx) => v === expected[idx]);

    touchStreak();
    state.solved += 1;
    const bt = state.byTopic[q.topic] || { solved: 0, ok: 0 };
    bt.solved += 1;
    if (isOk) {
      state.correct += 1;
      bt.ok += 1;
      state.xp += 15;
      session.roundCorrect += 1;
      session.roundXp += 15;
      state.mistakes = state.mistakes.filter(m => m.id !== q.id);
    } else {
      if (!state.mistakes.some(m => m.id === q.id)) {
        state.mistakes.unshift(q);
        if (state.mistakes.length > 30) state.mistakes.pop();
      }
    }
    state.byTopic[q.topic] = bt;
    saveState();
    updateHeader();

    const btns = [...$("optionsList").querySelectorAll(".opt-btn")];
    btns.forEach((b, i) => {
      b.disabled = true;
      b.classList.remove("selected");
      const inExp = expected.includes(i);
      const inCh = chosen.includes(i);
      if (inExp) b.classList.add("correct");
      else if (inCh && !inExp) b.classList.add("wrong");
    });

    const badge = $("ruleBadge");
    badge.textContent = isOk ? "✅ Верно! +15 XP" : "❌ Ошибка — сохранено в «Ошибки»";
    badge.className = "rule-badge " + (isOk ? "ok" : "bad");
    $("ruleAnswer").textContent = "Ответ в бланк КИМ: " + expected.map(i => i + 1).join("");
    $("ruleText").textContent = q.rule;
    $("ruleCard").classList.remove("hidden");
  }

  function finishSession() {
    const total = session.queue.length || 1;
    const pct = Math.round((session.roundCorrect / total) * 100);
    $("resEmoji").textContent = pct >= 80 ? "🔥" : pct >= 50 ? "💪" : "📚";
    $("resTitle").textContent = "Вариант завершён!";
    $("resScore").textContent = `${session.roundCorrect} / ${total}`;
    $("resSub").textContent = `+${session.roundXp} XP · Точность ${pct}%`;
    showScreen("Result");
  }

  $("btnExam").addEventListener("click", startExam);
  $("btnMix").addEventListener("click", startMix);
  $("btnCheck").addEventListener("click", evaluateCurrent);
  $("btnNext").addEventListener("click", () => { session.idx += 1; renderQuestion(); });
  $("btnBackHome").addEventListener("click", () => { renderHome(); showScreen("Home"); });
  $("btnRetry").addEventListener("click", () => {
    if (session.mode === "exam") startExam();
    else if (session.mode === "topic" && session.topicId) startTopic(session.topicId);
    else if (session.mode === "mistakes" && state.mistakes.length) startMistakes();
    else startMix();
  });
  $("btnResultHome").addEventListener("click", () => { renderHome(); showScreen("Home"); });
  $("btnReset").addEventListener("click", () => {
    if (!confirm("Сбросить весь прогресс, стрик и ошибки?")) return;
    state = { xp: 0, solved: 0, correct: 0, streak: 0, lastDay: "", byTopic: {}, mistakes: [] };
    saveState();
    renderProgress();
  });

  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      if (tab === "Home") renderHome();
      else if (tab === "Mistakes") renderMistakes();
      else if (tab === "Progress") renderProgress();
      showScreen(tab);
    });
  });

  renderHome();
  showScreen("Home");
})();
