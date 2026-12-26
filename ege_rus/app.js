(() => {
  const STORAGE_KEY = "ege_all_v3";
  const THEME_KEY = "ege_theme_v3";

  // Safe Telegram WebApp init
  try {
    if (window.Telegram && window.Telegram.WebApp) {
      window.Telegram.WebApp.ready();
      window.Telegram.WebApp.expand();
    }
  } catch (_) {}

  // Register Service Worker for OTA auto-updates & offline cache
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  const SUBJECTS = [
    { id: "rus", name: "Русский", full: "Русский язык", sub: "12 номеров КИМ · 1 000+ вариантов из словника ФИПИ", dynamic: true },
    { id: "math_prof", name: "Математика", full: "Математика (профиль)", sub: "Планиметрия, векторы, стереометрия, вероятность, уравнения, производная" },
    { id: "obshestvo", name: "Обществознание", full: "Обществознание", sub: "Мультивыбор 1–5: человек, экономика, социум, политика, право РФ" },
    { id: "history", name: "История", full: "История России", sub: "Мультивыбор 1–5: даты, правители, реформы, ВОВ, культура IX–XX вв." },
    { id: "informatics", name: "Информатика", full: "Информатика", sub: "Фано, кодирование, комбинаторика, объём, системы счисления, логика" },
    { id: "english", name: "Английский", full: "Английский язык", sub: "Грамматика (№19–24), словообразование (№25–29), лексика (№30–36)" },
    { id: "biology", name: "Биология", full: "Биология", sub: "Цитология, генетика, ботаника, зоология, анатомия, эволюция и экология" }
  ];

  const EXTRA = window.EGE_EXTRA_SUBJECTS || {};
  const RUS_TOPICS = window.EGE_TOPICS || [];
  const subjById = Object.fromEntries(SUBJECTS.map(s => [s.id, s]));

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        return {
          subject: s.subject || "rus",
          xp: s.xp || 0,
          solved: s.solved || 0,
          correct: s.correct || 0,
          streak: s.streak || 0,
          lastDay: s.lastDay || "",
          byKey: s.byKey || {},
          bySubject: s.bySubject || {},
          mistakes: Array.isArray(s.mistakes) ? s.mistakes : []
        };
      }
    } catch (_) {}
    return { subject: "rus", xp: 0, solved: 0, correct: 0, streak: 0, lastDay: "", byKey: {}, bySubject: {}, mistakes: [] };
  }

  let state = loadState();
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  // Theme switcher: dark (graphite + blue) / light (white + red)
  const $ = id => document.getElementById(id);

  function applyTheme(theme) {
    const t = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(THEME_KEY, t); } catch (_) {}
    const meta = $("metaThemeColor");
    if (meta) meta.setAttribute("content", t === "light" ? "#ffffff" : "#111318");
    const btn = $("btnTheme");
    if (btn) btn.textContent = t === "light" ? "☀️ День" : "🌙 Ночь";
    const btn2 = $("btnTheme2");
    if (btn2) btn2.textContent = t === "light" ? "Включить Ночь" : "Включить День";
  }

  function toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(cur === "dark" ? "light" : "dark");
  }

  applyTheme((() => { try { return localStorage.getItem(THEME_KEY) || "dark"; } catch (_) { return "dark"; } })());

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

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  let session = {
    mode: "exam",
    modeTitle: "Вариант КИМ",
    subjectId: "rus",
    topicKey: null,
    queue: [],
    idx: 0,
    roundCorrect: 0,
    roundXp: 0,
    selected: new Set(),
    answered: false
  };

  function showScreen(name) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    const el = $("screen" + name);
    if (el) el.classList.add("active");
    $("bottomNav").classList.toggle("hidden", name === "Quiz" || name === "Result");
    document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
  }

  function updateHeader() {
    $("pillStreak").textContent = "🔥 " + state.streak + " дн.";
    $("pillXp").textContent = state.xp + " XP";
    const badge = $("navMistakeBadge");
    if (state.mistakes.length > 0) {
      badge.textContent = String(state.mistakes.length);
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }

  function getAcc(map, key) {
    const st = map[key] || { solved: 0, ok: 0 };
    return { solved: st.solved, ok: st.ok, pct: st.solved ? Math.round((st.ok / st.solved) * 100) : 0 };
  }

  function getExtraTopics(subjId) {
    const list = EXTRA[subjId] || [];
    const byTopic = new Map();
    list.forEach(q => {
      const name = (q.topic || "Общее").split(":")[0].trim();
      if (!byTopic.has(name)) byTopic.set(name, []);
      byTopic.get(name).push(q);
    });
    return [...byTopic.entries()].map(([name, items], idx) => ({
      id: `${subjId}:${name}`,
      num: items[0].kim || `Раздел ${idx + 1}`,
      name,
      desc: `${items.length} заданий КИМ`,
      items
    }));
  }

  function renderSubjects() {
    const bar = $("subjectBar");
    bar.innerHTML = "";
    SUBJECTS.forEach(s => {
      const btn = document.createElement("button");
      btn.className = "subj-chip" + (s.id === state.subject ? " active" : "");
      btn.textContent = s.name;
      btn.addEventListener("click", () => {
        state.subject = s.id;
        saveState();
        renderHome();
      });
      bar.appendChild(btn);
    });
  }

  function renderHome() {
    updateHeader();
    renderSubjects();
    const cur = subjById[state.subject] || SUBJECTS[0];
    $("heroTitle").textContent = cur.full;
    $("heroSub").textContent = cur.sub;
    $("heroTag").textContent = cur.dynamic ? "Формат КИМ · ∞ генерация" : `Формат КИМ · ${(EXTRA[cur.id] || []).length} заданий`;

    const grid = $("topicsGrid");
    grid.innerHTML = "";

    if (cur.dynamic) {
      $("subjectMeta").textContent = `${RUS_TOPICS.length} номеров КИМ`;
      RUS_TOPICS.forEach(t => {
        const k = `rus:${t.id}`;
        const st = getAcc(state.byKey, k);
        const card = document.createElement("button");
        card.className = "topic-card";
        card.innerHTML = `
          <div class="topic-num">Задание ${t.num}</div>
          <div class="topic-name">${t.name}</div>
          <div class="topic-desc">${t.desc}</div>
          <div class="mini-bar"><div class="mini-bar-fill" style="width:${st.pct}%"></div></div>
          <div class="topic-foot"><span>Решено: ${st.solved}</span><span>${st.pct}%</span></div>
        `;
        card.addEventListener("click", () => startRusTopic(t.id));
        grid.appendChild(card);
      });
    } else {
      const sections = getExtraTopics(cur.id);
      $("subjectMeta").textContent = `${sections.length} разделов`;
      sections.forEach(sec => {
        const st = getAcc(state.byKey, sec.id);
        const card = document.createElement("button");
        card.className = "topic-card";
        card.innerHTML = `
          <div class="topic-num">${sec.num}</div>
          <div class="topic-name">${sec.name}</div>
          <div class="topic-desc">${sec.desc}</div>
          <div class="mini-bar"><div class="mini-bar-fill" style="width:${st.pct}%"></div></div>
          <div class="topic-foot"><span>Решено: ${st.solved}</span><span>${st.pct}%</span></div>
        `;
        card.addEventListener("click", () => startExtraTopic(cur.id, sec));
        grid.appendChild(card);
      });
    }
  }

  function startSession(mode, title, queue, subjectId, topicKey = null) {
    session = { mode, modeTitle: title, subjectId, topicKey, queue, idx: 0, roundCorrect: 0, roundXp: 0, selected: new Set(), answered: false };
    $("quizModeLabel").textContent = title;
    showScreen("Quiz");
    renderQuestion();
  }

  function startExam() {
    const sid = state.subject;
    if (sid === "rus") {
      const q = RUS_TOPICS.map(t => Object.assign(window.generateEgeQuestion(t.id), { subject: "rus", statKey: `rus:${t.id}` }));
      startSession("exam", "Русский · КИМ", q, "rus");
    } else {
      const list = shuffle(EXTRA[sid] || []).slice(0, 12).map(x => Object.assign({}, x, { subject: sid, statKey: `${sid}:${(x.topic || "Общее").split(":")[0].trim()}` }));
      startSession("exam", `${subjById[sid].name} · КИМ`, list, sid);
    }
  }

  function startMix() {
    const sid = state.subject;
    if (sid === "rus") {
      const q = [];
      for (let i = 0; i < 10; i++) {
        const t = RUS_TOPICS[Math.floor(Math.random() * RUS_TOPICS.length)];
        q.push(Object.assign(window.generateEgeQuestion(t.id), { subject: "rus", statKey: `rus:${t.id}` }));
      }
      startSession("mix", "Русский · Микс", q, "rus");
    } else {
      const list = shuffle(EXTRA[sid] || []).slice(0, 8).map(x => Object.assign({}, x, { subject: sid, statKey: `${sid}:${(x.topic || "Общее").split(":")[0].trim()}` }));
      startSession("mix", `${subjById[sid].name} · Микс`, list, sid);
    }
  }

  function startRusTopic(topicId) {
    const q = [];
    for (let i = 0; i < 10; i++) {
      q.push(Object.assign(window.generateEgeQuestion(topicId), { subject: "rus", statKey: `rus:${topicId}` }));
    }
    const t = RUS_TOPICS.find(x => x.id === topicId);
    startSession("topic", t ? `Русский ${t.num}` : "Русский", q, "rus", topicId);
  }

  function startExtraTopic(subjId, sec) {
    const q = shuffle(sec.items).map(x => Object.assign({}, x, { subject: subjId, statKey: sec.id }));
    startSession("topic", `${subjById[subjId].name} · ${sec.name}`, q, subjId, sec.id);
  }

  function startMistakes() {
    if (!state.mistakes.length) return;
    startSession("mistakes", "Ошибки", state.mistakes.slice(), state.subject);
  }

  function renderQuestion() {
    if (session.idx >= session.queue.length) {
      finishSession();
      return;
    }
    session.answered = false;
    session.selected = new Set();
    const q = session.queue[session.idx];
    const total = session.queue.length;
    const subjName = (subjById[q.subject] || {}).name || "ЕГЭ";

    $("quizCounter").textContent = `${session.idx + 1} / ${total}`;
    $("quizProgress").style.width = Math.round((session.idx / total) * 100) + "%";
    $("qTopicTag").textContent = `${subjName} · ${q.kim || q.topic}`;
    $("qTypeTag").textContent = q.multi ? "Несколько цифр (1–5)" : "Один ответ";
    $("qText").textContent = q.q;

    if (q.context) {
      $("qContext").textContent = q.context;
      $("qContext").classList.remove("hidden");
    } else {
      $("qContext").classList.add("hidden");
    }

    $("ruleCard").classList.add("hidden");
    $("btnCheck").classList.toggle("hidden", !q.multi);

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
    const sk = q.statKey || `${q.subject}:${q.topic}`;
    const bk = state.byKey[sk] || { solved: 0, ok: 0 };
    const bs = state.bySubject[q.subject] || { solved: 0, ok: 0 };
    bk.solved += 1;
    bs.solved += 1;

    if (isOk) {
      state.correct += 1;
      bk.ok += 1;
      bs.ok += 1;
      state.xp += 15;
      session.roundCorrect += 1;
      session.roundXp += 15;
      state.mistakes = state.mistakes.filter(m => m.id !== q.id);
    } else if (!state.mistakes.some(m => m.id === q.id)) {
      state.mistakes.unshift(q);
      if (state.mistakes.length > 40) state.mistakes.pop();
    }
    state.byKey[sk] = bk;
    state.bySubject[q.subject] = bs;
    saveState();
    updateHeader();

    const btns = [...$("optionsList").querySelectorAll(".opt-btn")];
    btns.forEach((b, i) => {
      b.disabled = true;
      b.classList.remove("selected");
      if (expected.includes(i)) b.classList.add("correct");
      else if (chosen.includes(i)) b.classList.add("wrong");
    });

    const badge = $("ruleBadge");
    badge.textContent = isOk ? "Верно! +15 XP" : "Ошибка — добавлено в «Ошибки»";
    badge.className = "rule-badge " + (isOk ? "ok" : "bad");
    $("ruleAnswer").textContent = q.multi
      ? "Ответ в бланк КИМ: " + expected.map(i => i + 1).join("")
      : "Верный ответ: " + q.options[expected[0]];
    $("ruleText").textContent = q.rule;
    $("ruleCard").classList.remove("hidden");
  }

  function finishSession() {
    const total = session.queue.length || 1;
    const pct = Math.round((session.roundCorrect / total) * 100);
    $("resEmoji").textContent = pct >= 80 ? "ОТЛИЧНО" : pct >= 50 ? "ХОРОШО" : "НУЖНА ПРАКТИКА";
    $("resTitle").textContent = "Вариант завершён";
    $("resScore").textContent = `${session.roundCorrect} / ${total}`;
    $("resSub").textContent = `+${session.roundXp} XP · Точность ${pct}%`;
    showScreen("Result");
  }

  function renderMistakes() {
    updateHeader();
    $("mistakesCountLabel").textContent = state.mistakes.length + " шт.";
    const box = $("mistakesContainer");
    if (!state.mistakes.length) {
      box.innerHTML = `<div class="empty-box">Ошибок пока нет. Все промахи из любого предмета автоматически попадут сюда.</div>`;
      return;
    }
    box.innerHTML = `<button class="btn btn-primary btn-full" id="btnDrillMistakes" style="margin-bottom:12px">Отработать ошибки (${state.mistakes.length})</button>`;
    state.mistakes.forEach(q => {
      const sName = (subjById[q.subject] || {}).name || "ЕГЭ";
      const ans = q.multi ? q.correct.map(i => i + 1).join("") : q.options[q.correct[0]];
      const div = document.createElement("div");
      div.className = "mistake-item";
      div.innerHTML = `
        <div class="mistake-q">${sName} · ${q.topic}</div>
        <div class="mistake-a">Верно: ${ans}</div>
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
    SUBJECTS.forEach(s => {
      const st = getAcc(state.bySubject, s.id);
      const row = document.createElement("div");
      row.className = "mastery-row";
      row.innerHTML = `
        <div class="mastery-top"><span>${s.full}</span><span>${st.pct}% (${st.ok}/${st.solved})</span></div>
        <div class="mini-bar"><div class="mini-bar-fill" style="width:${st.pct}%"></div></div>
      `;
      list.appendChild(row);
    });
  }

  // Auto-update version check
  function checkUpdate(manual = false) {
    fetch("./version.json?t=" + Date.now(), { cache: "no-store" })
      .then(r => r.json())
      .then(v => {
        $("verLabel").textContent = `Версия ${v.version} (${v.updated_at}) · актуально`;
        if (manual) location.reload();
      })
      .catch(() => {
        if (manual) $("verLabel").textContent = "Оффлайн-режим (кэш)";
      });
  }

  // Bindings
  $("btnTheme").addEventListener("click", toggleTheme);
  $("btnTheme2").addEventListener("click", toggleTheme);
  $("btnCheckUpdate").addEventListener("click", () => checkUpdate(true));
  $("btnExam").addEventListener("click", startExam);
  $("btnMix").addEventListener("click", startMix);
  $("btnCheck").addEventListener("click", evaluateCurrent);
  $("btnNext").addEventListener("click", () => { session.idx += 1; renderQuestion(); });
  $("btnBackHome").addEventListener("click", () => { renderHome(); showScreen("Home"); });
  $("btnRetry").addEventListener("click", () => {
    if (session.mode === "exam") startExam();
    else if (session.mode === "mistakes" && state.mistakes.length) startMistakes();
    else startMix();
  });
  $("btnResultHome").addEventListener("click", () => { renderHome(); showScreen("Home"); });
  $("btnReset").addEventListener("click", () => {
    if (!confirm("Удалить весь прогресс, стрик и сохранённые ошибки с этого устройства?")) return;
    state = { subject: "rus", xp: 0, solved: 0, correct: 0, streak: 0, lastDay: "", byKey: {}, bySubject: {}, mistakes: [] };
    saveState();
    renderProgress();
    renderHome();
    alert("Все локальные данные удалены.");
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

  checkUpdate(false);
  renderHome();
  showScreen("Home");
})();
