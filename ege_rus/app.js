(() => {
  const STORAGE_KEY = "ege_rus_v1";

  // Safe Telegram WebApp integration
  try {
    if (window.Telegram && window.Telegram.WebApp) {
      window.Telegram.WebApp.ready();
      window.Telegram.WebApp.expand();
    }
  } catch (_) {}

  const topics = window.EGE_TOPICS || [];
  const questions = window.EGE_QUESTIONS || [];
  const qById = Object.fromEntries(questions.map(q => [q.id, q]));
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
          mistakes: Array.isArray(s.mistakes) ? s.mistakes : [],
          mastered: Array.isArray(s.mastered) ? s.mastered : []
        };
      }
    } catch (_) {}
    return { xp: 0, solved: 0, correct: 0, streak: 0, lastDay: "", mistakes: [], mastered: [] };
  }

  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function touchStreak() {
    const today = new Date().toISOString().slice(0, 10);
    if (state.lastDay === today) return;
    if (state.lastDay) {
      const prev = new Date(state.lastDay);
      const cur = new Date(today);
      const diffDays = Math.round((cur - prev) / 86400000);
      state.streak = diffDays === 1 ? state.streak + 1 : 1;
    } else {
      state.streak = 1;
    }
    state.lastDay = today;
  }

  // Session state
  let session = {
    mode: "mix",
    modeTitle: "Микс",
    topicId: null,
    queue: [],
    idx: 0,
    roundCorrect: 0,
    roundXp: 0,
    answered: false,
    timerSec: 0,
    timerId: null
  };

  const $ = id => document.getElementById(id);

  function showScreen(name) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    const el = $("screen" + name);
    if (el) el.classList.add("active");

    const hideNav = name === "Quiz" || name === "Result";
    $("bottomNav").classList.toggle("hidden", hideNav);

    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === name);
    });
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

  function topicStats(topicId) {
    const list = questions.filter(q => q.topic === topicId);
    const done = list.filter(q => state.mastered.includes(q.id)).length;
    const pct = list.length ? Math.round((done / list.length) * 100) : 0;
    return { total: list.length, done, pct };
  }

  function renderHome() {
    updateHeader();
    $("totalQuestionsLabel").textContent = questions.length + " заданий";
    const grid = $("topicsGrid");
    grid.innerHTML = "";
    topics.forEach(t => {
      const st = topicStats(t.id);
      const btn = document.createElement("button");
      btn.className = "topic-card";
      btn.innerHTML = `
        <div class="topic-num">${t.num}</div>
        <div class="topic-name">${t.name}</div>
        <div class="mini-bar"><div class="mini-bar-fill" style="width:${st.pct}%"></div></div>
        <div class="topic-foot"><span>${st.done}/${st.total}</span><span>${st.pct}%</span></div>
      `;
      btn.addEventListener("click", () => startTopic(t.id));
      grid.appendChild(btn);
    });
  }

  function renderMistakes() {
    updateHeader();
    const list = state.mistakes.map(id => qById[id]).filter(Boolean);
    $("mistakesCountLabel").textContent = list.length + " шт.";
    const box = $("mistakesContainer");
    if (list.length === 0) {
      box.innerHTML = `<div class="empty-box">Ошибок пока нет! Пройди «Быстрый микс» — всё, где ошибёшься, автоматически попадёт сюда на повтор.</div>`;
      return;
    }
    box.innerHTML = `<button class="btn btn-primary btn-full" id="btnDrillMistakes" style="margin-bottom:12px">▶ Отработать ошибки (${list.length})</button>`;
    list.forEach(q => {
      const div = document.createElement("div");
      div.className = "mistake-item";
      const t = topicById[q.topic];
      div.innerHTML = `
        <div class="mistake-q">${t ? t.num + " · " : ""}${q.q}</div>
        <div class="mistake-a">Верно: ${q.options[q.correct]}</div>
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
      const st = topicStats(t.id);
      const row = document.createElement("div");
      row.className = "mastery-row";
      row.innerHTML = `
        <div class="mastery-top"><span>${t.num} · ${t.name}</span><span>${st.pct}% (${st.done}/${st.total})</span></div>
        <div class="mini-bar"><div class="mini-bar-fill" style="width:${st.pct}%"></div></div>
      `;
      list.appendChild(row);
    });
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function stopTimer() {
    if (session.timerId) {
      clearInterval(session.timerId);
      session.timerId = null;
    }
  }

  function startSession(mode, modeTitle, list, topicId = null, blitzSec = 0) {
    stopTimer();
    session = {
      mode,
      modeTitle,
      topicId,
      queue: list,
      idx: 0,
      roundCorrect: 0,
      roundXp: 0,
      answered: false,
      timerSec: blitzSec,
      timerId: null
    };
    $("quizModeLabel").textContent = modeTitle;
    if (blitzSec > 0) {
      $("quizTimer").classList.remove("hidden");
      $("quizTimer").textContent = blitzSec + "с";
      session.timerId = setInterval(() => {
        session.timerSec -= 1;
        $("quizTimer").textContent = Math.max(0, session.timerSec) + "с";
        if (session.timerSec <= 0) {
          stopTimer();
          finishSession();
        }
      }, 1000);
    } else {
      $("quizTimer").classList.add("hidden");
    }
    showScreen("Quiz");
    renderQuestion();
  }

  function startMix() {
    startSession("mix", "Быстрый микс", shuffle(questions).slice(0, 10));
  }

  function startBlitz() {
    startSession("blitz", "Блиц 60 сек", shuffle(questions), null, 60);
  }

  function startTopic(topicId) {
    const t = topicById[topicId];
    const list = shuffle(questions.filter(q => q.topic === topicId));
    startSession("topic", t ? t.num + " · " + t.name : "Тема", list, topicId);
  }

  function startMistakes() {
    const list = shuffle(state.mistakes.map(id => qById[id]).filter(Boolean));
    if (!list.length) return;
    startSession("mistakes", "Ошибки", list);
  }

  function renderQuestion() {
    if (session.idx >= session.queue.length) {
      finishSession();
      return;
    }
    session.answered = false;
    const q = session.queue[session.idx];
    const t = topicById[q.topic];
    const total = session.queue.length;

    $("quizCounter").textContent = session.mode === "blitz"
      ? "Решено: " + session.idx
      : (session.idx + 1) + " / " + total;
    $("quizProgress").style.width = session.mode === "blitz"
      ? Math.min(100, (session.idx / 15) * 100) + "%"
      : Math.round((session.idx / total) * 100) + "%";
    $("qTopicTag").textContent = t ? t.num + " · " + t.name : q.topic;
    $("qText").textContent = q.q;
    $("ruleCard").classList.add("hidden");

    const opts = $("optionsList");
    opts.innerHTML = "";
    q.options.forEach((optText, i) => {
      const btn = document.createElement("button");
      btn.className = "opt-btn";
      btn.textContent = optText;
      btn.addEventListener("click", () => handleAnswer(i));
      opts.appendChild(btn);
    });
  }

  function handleAnswer(chosenIdx) {
    if (session.answered) return;
    session.answered = true;
    const q = session.queue[session.idx];
    const isOk = chosenIdx === q.correct;

    touchStreak();
    state.solved += 1;
    if (isOk) {
      state.correct += 1;
      state.xp += 10;
      session.roundCorrect += 1;
      session.roundXp += 10;
      if (!state.mastered.includes(q.id)) state.mastered.push(q.id);
      state.mistakes = state.mistakes.filter(id => id !== q.id);
    } else {
      if (!state.mistakes.includes(q.id)) state.mistakes.push(q.id);
    }
    saveState();
    updateHeader();

    const btns = [...$("optionsList").querySelectorAll(".opt-btn")];
    btns.forEach((b, i) => {
      b.disabled = true;
      if (i === q.correct) b.classList.add("correct");
      else if (i === chosenIdx && !isOk) b.classList.add("wrong");
    });

    const badge = $("ruleBadge");
    badge.textContent = isOk ? "Верно! +10 XP" : "Ошибка — добавлено в «Ошибки»";
    badge.className = "rule-badge " + (isOk ? "ok" : "bad");
    $("ruleText").textContent = q.rule;
    $("ruleCard").classList.remove("hidden");
  }

  function finishSession() {
    stopTimer();
    const total = session.mode === "blitz" ? Math.max(session.idx, 1) : session.queue.length;
    const pct = Math.round((session.roundCorrect / total) * 100);
    $("resEmoji").textContent = pct >= 80 ? "🔥" : pct >= 50 ? "💪" : "📚";
    $("resTitle").textContent = session.mode === "blitz" ? "Время вышло!" : "Раунд завершён!";
    $("resScore").textContent = session.roundCorrect + " / " + (session.mode === "blitz" ? session.idx : total);
    $("resSub").textContent = `+${session.roundXp} XP · Точность ${pct}%`;
    showScreen("Result");
  }

  // Event bindings
  $("btnMix").addEventListener("click", startMix);
  $("btnBlitz").addEventListener("click", startBlitz);
  $("btnBackHome").addEventListener("click", () => {
    stopTimer();
    renderHome();
    showScreen("Home");
  });
  $("btnNext").addEventListener("click", () => {
    session.idx += 1;
    renderQuestion();
  });
  $("btnRetry").addEventListener("click", () => {
    if (session.mode === "blitz") startBlitz();
    else if (session.mode === "topic" && session.topicId) startTopic(session.topicId);
    else if (session.mode === "mistakes" && state.mistakes.length) startMistakes();
    else startMix();
  });
  $("btnResultHome").addEventListener("click", () => {
    renderHome();
    showScreen("Home");
  });
  $("btnReset").addEventListener("click", () => {
    if (!confirm("Сбросить весь прогресс, стрик и ошибки?")) return;
    state = { xp: 0, solved: 0, correct: 0, streak: 0, lastDay: "", mistakes: [], mastered: [] };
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
