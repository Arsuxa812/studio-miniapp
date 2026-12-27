(() => {
  const EXAM_KEY = "bolshoi_exam_level_v5";
  const ENDLESS_REC_KEY = "bolshoi_endless_best_v5";
  const LIMITS_CONFIG = {
    short_task_daily: 20,   // короткие задания (ударения/тест)
    hard_task_daily: 10,    // сложные задания с разбором
    full_variant_weekly: 1, // полные варианты (бесплатно)
    duel_daily: Infinity    // блиц-дуэли всегда безлимит
  };
  window.BOLSHOI_LIMITS = LIMITS_CONFIG;
  let currentLevel = (() => {
    try { return localStorage.getItem(EXAM_KEY) === "oge" ? "oge" : "ege"; } catch (_) { return "ege"; }
  })();

  const SUBJ_MAP = {
    rus: "Русский язык",
    math_prof: "Математика",
    obshestvo: "Обществознание",
    history: "История",
    informatics: "Информатика",
    english: "Английский язык",
    biology: "Биология",
  };

  // Built-in starter OGE FIPI bank (auto-replaced when Astra's oge_bank.json is present)
  const BUILTIN_OGE = [
    { id: "oge_rus_1", subject: "rus", topic: "ОГЭ №6 · Орфография", question: "Укажите верное объяснение написания слова: НЕПРОЧИТАННАЯ (книга).", options: ["Полное причастие без зависимых слов пишется с НЕ слитно", "Краткое причастие всегда пишется с НЕ слитно", "Прилагательное с НЕ пишется слитно при наличии противопоставления", "Наречие на -о пишется с НЕ раздельно"], correct_answer: 0, explanation: "«Непрочитанная книга» — полное страдательное причастие без зависимых слов и противопоставления, поэтому НЕ пишется слитно." },
    { id: "oge_rus_2", subject: "rus", topic: "ОГЭ №4 · Словосочетание", question: "Замените словосочетание «деревянный стол» (согласование) синонимичным со связью управление.", options: ["стол из дерева", "деревянно стоять", "стол дерева", "столовое дерево"], correct_answer: 0, explanation: "При управлении главное слово «стол» требует от зависимого существительного нужного падежа с предлогом: стол из дерева." },
    { id: "oge_rus_3", subject: "rus", topic: "ОГЭ №3 · Пунктуация", question: "В каком предложении ставится тире между подлежащим и сказуемым?", options: ["Москва столица России.", "Он очень добрый человек.", "Осень была дождливой.", "Спорт это не просто игра, но и дисциплина."], correct_answer: 0, explanation: "Оба главных члена выражены существительными в именительном падеже: Москва — столица России." },
    { id: "oge_math_1", subject: "math_prof", topic: "ОГЭ №6 · Вычисления", question: "Найдите значение выражения: 3/5 + 0,7", options: ["1,3", "1,2", "0,9", "1,4"], correct_answer: 0, explanation: "3/5 = 0,6. Тогда 0,6 + 0,7 = 1,3." },
    { id: "oge_math_2", subject: "math_prof", topic: "ОГЭ №9 · Уравнения", question: "Решите уравнение: x² - 5x + 6 = 0. В ответе укажите больший корень.", options: ["3", "2", "5", "6"], correct_answer: 0, explanation: "По теореме Виета корни 2 и 3. Больший корень равен 3." },
    { id: "oge_math_3", subject: "math_prof", topic: "ОГЭ №10 · Вероятность", question: "В коробке 12 ручек, из них 3 синие. Найдите вероятность вытащить синюю ручку.", options: ["0,25", "0,3", "0,75", "0,2"], correct_answer: 0, explanation: "P = 3 / 12 = 1 / 4 = 0,25." },
    { id: "oge_obs_1", subject: "obshestvo", topic: "ОГЭ №2 · Человек и общество", question: "Что относится к биологическим потребностям человека?", options: ["Потребность в сне и пище", "Потребность в общении", "Потребность в самореализации", "Потребность в уважении"], correct_answer: 0, explanation: "Сон, пища, вода и тепло — базовые биологические (физиологические) потребности." },
    { id: "oge_obs_2", subject: "obshestvo", topic: "ОГЭ №7 · Экономика", question: "Обязательный индивидуально безвозмездный платёж в пользу государства — это:", options: ["Налог", "Дивиденд", "Рента", "Кредит"], correct_answer: 0, explanation: "По Налоговому кодексу РФ именно налог является обязательным безвозмездным платежом." },
    { id: "oge_inf_1", subject: "informatics", topic: "ОГЭ №1 · Кодирование", question: "В кодировке UTF-16 каждый символ весит 2 байта. Сколько байт займёт слово «ИНФОРМАТИКА» (11 букв)?", options: ["22", "11", "44", "16"], correct_answer: 0, explanation: "11 символов × 2 байта = 22 байта." },
    { id: "oge_inf_2", subject: "informatics", topic: "ОГЭ №3 · Логика", question: "Для какого числа X истинно высказывание: (X > 5) И НЕ (X > 7)?", options: ["6", "5", "8", "4"], correct_answer: 0, explanation: "НЕ (X > 7) означает X ≤ 7. Целое число больше 5 и не больше 7: 6 или 7 (из вариантов подходит 6)." },
    { id: "oge_hist_1", subject: "history", topic: "ОГЭ №1 · Хронология", question: "В каком году произошло Крещение Руси?", options: ["988", "862", "1147", "1242"], correct_answer: 0, explanation: "Князь Владимир Святославич крестил Русь в 988 году." },
    { id: "oge_hist_2", subject: "history", topic: "ОГЭ №4 · Даты", question: "В каком году было отменено крепостное право в России?", options: ["1861", "1812", "1825", "1905"], correct_answer: 0, explanation: "Манифест Александра II об отмене крепостного права подписан 19 февраля 1861 года." },
    { id: "oge_bio_1", subject: "biology", topic: "ОГЭ №2 · Цитология", question: "Какой органоид клетки отвечает за синтез АТФ (энергетическая станция клетки)?", options: ["Митохондрия", "Рибосома", "Лизосома", "Аппарат Гольджи"], correct_answer: 0, explanation: "В митохондриях происходит клеточное дыхание и синтез молекул АТФ." },
    { id: "oge_eng_1", subject: "english", topic: "ОГЭ №20 · Грамматика", question: "Choose the right form: Yesterday I ___ a very interesting film.", options: ["watched", "watch", "watching", "have watched"], correct_answer: 0, explanation: "Маркер «Yesterday» указывает на Past Simple -> watched." }
  ];

  let ogeBank = BUILTIN_OGE;
  let fullVariantsData = null;

  // Auto-load Astra's JSON banks if deployed
  fetch("./oge_bank.json", { cache: "no-store" })
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (Array.isArray(data) && data.length > 0) ogeBank = data;
      else if (data && Array.isArray(data.questions) && data.questions.length > 0) ogeBank = data.questions;
      updateLevelUI();
    })
    .catch(() => {});

  fetch("./ege_full_variants.json", { cache: "no-store" })
    .then(r => r.ok ? r.json() : null)
    .then(data => { if (data) fullVariantsData = data; })
    .catch(() => {});

  function getActiveSubjectId() {
    try {
      const s = JSON.parse(localStorage.getItem("ege_all_v3") || "{}");
      if (s.subject) return s.subject;
    } catch (_) {}
    return "rus";
  }

  function updateLevelUI() {
    const btnEge = document.getElementById("btnLevelEge");
    const btnOge = document.getElementById("btnLevelOge");
    const heroTag = document.getElementById("heroTag");
    const brandSub = document.getElementById("brandSub");
    const variantSub = document.getElementById("variantSub");
    if (btnEge && btnOge) {
      btnEge.classList.toggle("active", currentLevel === "ege");
      btnOge.classList.toggle("active", currentLevel === "oge");
    }
    if (heroTag) heroTag.textContent = currentLevel === "oge" ? "Формат ФИПИ ОГЭ 2027" : "Формат КИМ ЕГЭ 2027";
    if (brandSub) brandSub.textContent = currentLevel === "oge" ? "ОГЭ 9 класс" : "ЕГЭ 11 класс";
    if (variantSub) {
      variantSub.textContent = currentLevel === "oge"
        ? "Пробник ОГЭ · таймер и оценка 2–5"
        : "Пробник КИМ · таймер и перевод в 0–100";
    }
  }

  // Full Variant / OGE Runner Modal
  let vTimer = null;
  let vState = null;

  function toTestScore(correct, total, level) {
    if (!total) return level === "oge" ? "Оценка 2" : "0 / 100";
    const pct = correct / total;
    if (level === "oge") {
      if (pct >= 0.85) return "Оценка 5 (отлично)";
      if (pct >= 0.65) return "Оценка 4 (хорошо)";
      if (pct >= 0.40) return "Оценка 3 (зачёт)";
      return "Оценка 2 (нужно повторить)";
    }
    const pts = Math.min(100, Math.round(pct * 100));
    return `${pts} / 100 баллов`;
  }

  function buildVariantQuestions() {
    const subj = getActiveSubjectId();
    const subjName = SUBJ_MAP[subj] || "Русский язык";

    // 1. If OGE mode -> use ogeBank
    if (currentLevel === "oge") {
      const match = ogeBank.filter(q => {
        const s = String(q.subject || "").toLowerCase();
        return s === subj || s.includes(subjName.slice(0, 4).toLowerCase());
      });
      const pool = match.length >= 3 ? match : ogeBank;
      return pool.slice(0, 12).map((q, i) => ({
        num: q.task_number || (i + 1),
        topic: q.topic || `ОГЭ · ${subjName}`,
        question: q.question,
        options: Array.isArray(q.options) ? q.options : [],
        correct: q.correct_answer,
        explanation: q.explanation || "Проверьте правило по кодификатору ФИПИ ОГЭ."
      }));
    }

    // 2. If EGE mode and Astra's ege_full_variants.json is loaded
    if (fullVariantsData && fullVariantsData.subjects && fullVariantsData.subjects[subj]) {
      const sObj = fullVariantsData.subjects[subj];
      const variants = sObj.variants || [];
      if (variants.length > 0) {
        const chosen = variants[Math.floor(Math.random() * variants.length)];
        const qs = chosen.tasks || chosen.questions || [];
        if (qs.length > 0) {
          return {
            timerMin: sObj.timer_minutes || 30,
            scale: Array.isArray(sObj.primary_to_test) ? sObj.primary_to_test : null,
            qs: qs.map((q, i) => ({
              num: q.task_number || (i + 1),
              topic: q.topic || `Задание №${i + 1}`,
              question: q.question || q.q || "",
              options: Array.isArray(q.options) ? q.options : [],
              correct: q.correct_answer,
              explanation: q.explanation || q.rule || ""
            }))
          };
        }
      }
    }

    // 3. Fallback: build full EGE variant from existing EGE_EXTRA_SUBJECTS or EGE_TOPICS
    const extra = (window.EGE_EXTRA_SUBJECTS && window.EGE_EXTRA_SUBJECTS[subj]) || [];
    if (extra.length > 0) {
      const shuffled = extra.slice().sort(() => Math.random() - 0.5).slice(0, 12);
      return shuffled.map((q, i) => ({
        num: q.kim || (i + 1),
        topic: q.section || q.topic || `Задание ${i + 1}`,
        question: q.question || q.q || "",
        options: Array.isArray(q.options) ? q.options : [],
        correct: q.answer !== undefined ? q.answer : q.correct,
        explanation: q.rule || q.explanation || ""
      }));
    }

    // Fallback for Russian dynamic topics
    return BUILTIN_OGE.slice(0, 8).map((q, i) => ({
      num: i + 1,
      topic: q.topic.replace("ОГЭ", "ЕГЭ"),
      question: q.question,
      options: q.options,
      correct: q.correct_answer,
      explanation: q.explanation
    }));
  }

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/&lt;\.\.\.&gt;/g, '<span class="q-gap">[ ... ]</span>');
  }

  function formatQuestionHtml(raw) {
    const txt = String(raw || "").trim();
    if (!txt) return "";
    // 1. If already has paragraph break, split last paragraph as prompt
    if (txt.includes("\n")) {
      const parts = txt.split(/\n+/).map(x => x.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const prompt = parts.pop();
        return `<div class="q-passage">${escHtml(parts.join("\n\n"))}</div><div class="q-task-label">Задание</div><div class="q-task-prompt">${escHtml(prompt)}</div>`;
      }
    }
    // 2. Auto-detect task instruction sentence at the end of a long passage
    const m = txt.match(/^([\s\S]{45,}?[.!?])\s+((?:Подберите|Укажите|Найдите|Выпишите|Определите|Замените|Выберите|Установите|В\s+каком|Какое|Какой|Какие|Сколько|Решите|Назовите|Запишите|Расставьте|Исправьте)[\s\S]+)$/);
    if (m) {
      return `<div class="q-passage">${escHtml(m[1].trim())}</div><div class="q-task-label">Задание</div><div class="q-task-prompt">${escHtml(m[2].trim())}</div>`;
    }
    return `<div class="q-text">${escHtml(txt)}</div>`;
  }

  function renderVariantStep() {
    const body = document.getElementById("variantModalBody");
    const timerEl = document.getElementById("variantTimer");
    if (!body || !vState) return;

    if (vState.idx >= vState.qs.length) {
      clearInterval(vTimer);
      const scoreLabel = toTestScore(vState.correct, vState.qs.length, currentLevel);
      const reviewHtml = vState.log.map((item, idx) => `
        <div class="v-rev-item ${item.ok ? "ok" : "bad"}">
          <div class="v-rev-q">${idx + 1}. ${item.topic} — ${item.ok ? "Верно" : "Ошибка"}</div>
          <div class="v-rev-e">${item.explanation}</div>
        </div>
      `).join("");
      body.innerHTML = `
        <div class="v-done">
          <div class="v-badge">${currentLevel === "oge" ? "ПРОБНИК ОГЭ ЗАВЕРШЁН" : "ЦЕЛЫЙ ВАРИАНТ ЗАВЕРШЁН"}</div>
          <div class="v-score">${scoreLabel}</div>
          <div class="v-sub">Первичный результат: ${vState.correct} из ${vState.qs.length}</div>
          <div class="v-review">${reviewHtml}</div>
          <button class="btn btn-primary btn-full" id="btnVariantRestart">Решить ещё вариант</button>
        </div>
      `;
      document.getElementById("btnVariantRestart").onclick = startFullVariant;
      return;
    }

    const q = vState.qs[vState.idx];
    const pct = Math.round((vState.idx / vState.qs.length) * 100);
    const hasOpts = Array.isArray(q.options) && q.options.length > 0;
    const optsHtml = hasOpts
      ? q.options.map((opt, idx) => `<button class="opt-btn v-opt" data-idx="${idx}"><span class="opt-num">${idx + 1}</span><span>${opt}</span></button>`).join("")
      : `<input id="vInputAns" class="v-input" placeholder="Введите ответ..." /><button class="btn btn-primary btn-full" id="vSubmitInput">Ответить</button>`;

    body.innerHTML = `
      <div class="v-meta"><span>${q.topic}</span><span>${vState.idx + 1} / ${vState.qs.length}</span></div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div class="question-card">${formatQuestionHtml(q.question)}</div>
      <div class="options-list">${optsHtml}</div>
    `;

    function submitAnswer(val) {
      let ok = false;
      if (typeof q.correct === "number") {
        ok = Number(val) === q.correct;
      } else if (Array.isArray(q.correct)) {
        ok = q.correct.includes(Number(val)) || q.correct.map(String).includes(String(val).trim().toLowerCase());
      } else {
        const sVal = String(val).trim().toLowerCase();
        const sCor = String(q.correct).trim().toLowerCase();
        ok = sVal === sCor || (hasOpts && String(q.options[Number(val)] || "").trim().toLowerCase() === sCor);
      }
      if (ok) vState.correct += 1;
      vState.log.push({ topic: q.topic, ok, explanation: q.explanation || `Правильный ответ: ${q.correct}` });
      vState.idx += 1;
      renderVariantStep();
    }

    body.querySelectorAll(".v-opt").forEach(btn => {
      btn.onclick = () => submitAnswer(Number(btn.dataset.idx));
    });
    const subBtn = document.getElementById("vSubmitInput");
    const inpEl = document.getElementById("vInputAns");
    if (subBtn && inpEl) {
      subBtn.onclick = () => submitAnswer(inpEl.value);
      inpEl.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); submitAnswer(inpEl.value); } });
    }
    if (timerEl) {
      const m = Math.floor(vState.secLeft / 60);
      const s = String(vState.secLeft % 60).padStart(2, "0");
      timerEl.textContent = `${m}:${s}`;
    }
  }

  function startFullVariant() {
    const modal = document.getElementById("variantModal");
    if (!modal) return;
    const built = buildVariantQuestions();
    const qs = Array.isArray(built) ? built : built.qs;
    const timerMin = Array.isArray(built) ? (currentLevel === "oge" ? 20 : 30) : (built.timerMin || 30);
    vState = { qs, idx: 0, correct: 0, log: [], secLeft: timerMin * 60 };
    modal.classList.remove("hidden");
    clearInterval(vTimer);
    vTimer = setInterval(() => {
      if (!vState) return;
      vState.secLeft = Math.max(0, vState.secLeft - 1);
      const timerEl = document.getElementById("variantTimer");
      if (timerEl) {
        const m = Math.floor(vState.secLeft / 60);
        const s = String(vState.secLeft % 60).padStart(2, "0");
        timerEl.textContent = `${m}:${s}`;
      }
      if (vState.secLeft <= 0) {
        vState.idx = vState.qs.length;
        renderVariantStep();
      }
    }, 1000);
    renderVariantStep();
  }

  function startEndlessMode() {
    const modal = document.getElementById("variantModal");
    const body = document.getElementById("variantModalBody");
    const timerEl = document.getElementById("variantTimer");
    if (!modal || !body) return;
    clearInterval(vTimer);
    modal.classList.remove("hidden");

    const built = buildVariantQuestions();
    const pool = (Array.isArray(built) ? built : built.qs).slice();
    if (!pool.length) return;

    let streak = 0;
    let best = Number((() => { try { return localStorage.getItem(ENDLESS_REC_KEY) || 0; } catch (_) { return 0; } })());
    let solved = 0;

    function nextEndless() {
      const q = pool[Math.floor(Math.random() * pool.length)];
      if (timerEl) timerEl.textContent = `Серия: ${streak} · Рекорд: ${best}`;
      const hasOpts = Array.isArray(q.options) && q.options.length > 0;
      const optsHtml = hasOpts
        ? q.options.map((opt, idx) => `<button class="opt-btn v-opt" data-idx="${idx}"><span class="opt-num">${idx + 1}</span><span>${opt}</span></button>`).join("")
        : `<input id="vInputAns" class="v-input" placeholder="Введите ответ..." /><button class="btn btn-primary btn-full" id="vSubmitInput">Ответить</button>`;

      body.innerHTML = `
        <div class="v-meta"><span>∞ Бесконечный · ${q.topic}</span><span>Решено: ${solved}</span></div>
        <div class="question-card">${formatQuestionHtml(q.question)}</div>
        <div class="options-list">${optsHtml}</div>
        <div id="endlessFeedback"></div>
      `;

      function checkEndless(val) {
        let ok = false;
        if (typeof q.correct === "number") ok = Number(val) === q.correct;
        else if (Array.isArray(q.correct)) ok = q.correct.includes(Number(val)) || q.correct.map(String).includes(String(val).trim().toLowerCase());
        else {
          const sVal = String(val).trim().toLowerCase();
          const sCor = String(q.correct).trim().toLowerCase();
          ok = sVal === sCor || (hasOpts && String(q.options[Number(val)] || "").trim().toLowerCase() === sCor);
        }
        solved += 1;
        if (ok) {
          streak += 1;
          if (streak > best) {
            best = streak;
            try { localStorage.setItem(ENDLESS_REC_KEY, String(best)); } catch (_) {}
          }
        } else {
          streak = 0;
        }
        if (timerEl) timerEl.textContent = `Серия: ${streak} · Рекорд: ${best}`;
        const fb = document.getElementById("endlessFeedback");
        if (fb) {
          fb.innerHTML = `
            <div class="v-rev-item ${ok ? "ok" : "bad"}" style="margin-bottom:10px">
              <div class="v-rev-q">${ok ? "Верно! +1 к серии" : "Серия сброшена"}</div>
              <div class="v-rev-e">${q.explanation || ("Правильный ответ: " + q.correct)}</div>
            </div>
            <button class="btn btn-primary btn-full" id="btnNextEndless">Следующее задание →</button>
          `;
          document.getElementById("btnNextEndless").onclick = nextEndless;
        }
      }

      body.querySelectorAll(".v-opt").forEach(btn => {
        btn.onclick = () => checkEndless(Number(btn.dataset.idx));
      });
      const subBtn = document.getElementById("vSubmitInput");
      const inpEl = document.getElementById("vInputAns");
      if (subBtn && inpEl) {
        subBtn.onclick = () => checkEndless(inpEl.value);
        inpEl.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); checkEndless(inpEl.value); } });
      }
    }

    nextEndless();
  }

  function init() {
    const btnEge = document.getElementById("btnLevelEge");
    const btnOge = document.getElementById("btnLevelOge");
    const btnFull = document.getElementById("btnFullVariant");
    const btnEndless = document.getElementById("btnEndlessMode");
    const btnPrem = document.getElementById("btnPremOpen");
    const premModal = document.getElementById("premModal");
    const premClose = document.getElementById("btnPremClose");
    const premShare = document.getElementById("btnPremShare");
    const varModal = document.getElementById("variantModal");
    const varClose = document.getElementById("btnVariantClose");

    if (btnEge) btnEge.onclick = () => { currentLevel = "ege"; try { localStorage.setItem(EXAM_KEY, "ege"); } catch (_) {} updateLevelUI(); };
    if (btnOge) btnOge.onclick = () => { currentLevel = "oge"; try { localStorage.setItem(EXAM_KEY, "oge"); } catch (_) {} updateLevelUI(); };
    if (btnFull) btnFull.onclick = startFullVariant;
    if (btnEndless) btnEndless.onclick = startEndlessMode;
    if (varClose && varModal) varClose.onclick = () => { clearInterval(vTimer); varModal.classList.add("hidden"); };
    if (btnPrem && premModal) btnPrem.onclick = () => premModal.classList.remove("hidden");
    if (premClose && premModal) premClose.onclick = () => premModal.classList.add("hidden");
    if (premShare) {
      premShare.onclick = async () => {
        const link = "https://t.me/ege2027bot174_bot";
        try { await navigator.clipboard.writeText(link); premShare.textContent = "Ссылка скопирована! Отправь 3 друзьям"; }
        catch (_) { premShare.textContent = link; }
      };
    }

    const verLabel = document.getElementById("verLabel");
    if (verLabel) verLabel.textContent = "Версия 5.0.0 · ЕГЭ + ОГЭ";
    updateLevelUI();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
