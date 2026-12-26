(() => {
  const STORAGE_KEY = "ege_all_v3";
  const THEME_KEY = "ege_theme_v3";

  const VERSION = "4.0.0";
  const A = window.EgeAnswers, D = window.EgeDuel;
  let clock, invite, lastUrl, deferredUpdate=false;
  const query = new URLSearchParams(location.search);
  function telegram() {
    const tg = window.Telegram?.WebApp;
    try { tg?.ready(); tg?.expand(); } catch (_) {}
    return tg;
  }
  const tg = telegram();
  window.addEventListener("tgReady",telegram);
  let service;
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    const controlled=!!navigator.serviceWorker.controller;
    service = navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).catch(()=>null);
    navigator.serviceWorker.addEventListener("controllerchange",()=>{
      if (!controlled) return;
      if (document.querySelector("#screenQuiz.active,#screenResult.active")) deferredUpdate=true;
      else location.reload();
    });
  }

  const SUBJECTS = [
    { id: "rus", name: "Русский", full: "Русский язык", sub: "Орфография, ударения, грамматика и пунктуация", dynamic: true },
    { id: "math_prof", name: "Математика", full: "Математика (профиль)", sub: "Планиметрия, векторы, стереометрия, вероятность, уравнения, производная" },
    { id: "obshestvo", name: "Обществознание", full: "Обществознание", sub: "Человек, экономика, общество, политика, право РФ и анализ данных" },
    { id: "history", name: "История", full: "История России", sub: "Хронология, деятели, культура и разбор исторических источников" },
    { id: "informatics", name: "Информатика", full: "Информатика", sub: "Фано, кодирование, комбинаторика, объём, системы счисления, логика" },
    { id: "english", name: "Английский", full: "Английский язык", sub: "Грамматика (№19-24), словообразование (№25-29), лексика (№30-36)" },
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
          subject: Object.hasOwn(subjById,s.subject) ? s.subject : "rus",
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
  const sectionName = q => q.section || (q.topic || "Общее").split(":")[0].trim();
  const lookup = new Map(Object.values(EXTRA).flat().map(x=>[x.id,x]));
  state.mistakes=state.mistakes.filter(m=>m && typeof m.id==="string").map(m=>{
    const current=lookup.get(m.id);
    return current ? {...current,subject:m.subject,statKey:m.subject+":"+sectionName(current)} : m;
  });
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
    if (btn) btn.textContent = t === "light" ? "День" : "Ночь";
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
    modeTitle: "Практика",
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
    if(name==="Home" && deferredUpdate){location.reload();return}
    if(name!=="Quiz") clearInterval(clock);
    window.scrollTo(0,0);
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    const el = $("screen" + name);
    if (el) el.classList.add("active");
    $("bottomNav").classList.toggle("hidden", name === "Quiz" || name === "Result");
    document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
  }

  function updateHeader() {
    $("pillStreak").textContent = state.streak + " дн.";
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
      const name = sectionName(q);
      if (!byTopic.has(name)) byTopic.set(name, []);
      byTopic.get(name).push(q);
    });
    return [...byTopic.entries()].map(([name, items], idx) => ({
      id: `${subjId}:${name}`,
      num: items.every(x=>x.kim===items[0].kim) && items[0].kim || `Раздел ${idx + 1}`,
      name,
      desc: "Заданий · "+items.length,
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
    $("heroTag").textContent = cur.dynamic ? "Тренажёр · 12 тем" : `Задачи · ${(EXTRA[cur.id] || []).length} задания`;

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
    clearInterval(clock);
    $("duelTime").classList.toggle("hidden",mode!=="duel");
    session = { mode, modeTitle: title, subjectId, topicKey, queue, idx: 0, roundCorrect: 0, roundXp: 0, selected: new Set(), answered: false };
    $("quizModeLabel").textContent = title;
    showScreen("Quiz");
    renderQuestion();
  }

  function startExam() {
    const sid = state.subject;
    if (sid === "rus") {
      const q = RUS_TOPICS.map(t => Object.assign(window.generateEgeQuestion(t.id), { subject: "rus", statKey: `rus:${t.id}` }));
      startSession("exam", "Русский · Практика", q, "rus");
    } else {
      const list = shuffle(EXTRA[sid] || []).slice(0, 12).map(x => Object.assign({}, x, { subject: sid, statKey: `${sid}:${sectionName(x)}` }));
      startSession("exam", `${subjById[sid].name} · Практика`, list, sid);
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
      const list = shuffle(EXTRA[sid] || []).slice(0, 8).map(x => Object.assign({}, x, { subject: sid, statKey: `${sid}:${sectionName(x)}` }));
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
    window.scrollTo(0,0);
    session.answered = false;
    session.selected = new Set();
    const q = session.queue[session.idx];
    const total = session.queue.length;
    const subjName = (subjById[q.subject] || {}).name || "ЕГЭ";

    $("quizCounter").textContent = `${session.idx + 1} / ${total}`;
    $("quizProgress").style.width = Math.round((session.idx / total) * 100) + "%";
    $("qTopicTag").textContent = `${subjName} · ${q.kim || q.topic}`;
    $("qTypeTag").textContent = ({order:"Последовательность",match:"Соответствие",text:"Краткий ответ",number:"Число",pair:"Два ответа"})[q.kind] || (q.multi ? "Выберите несколько" : "Один ответ");
    $("qText").textContent = q.q;

    if (q.context) {
      $("qContext").textContent = q.context;
      $("qContext").classList.remove("hidden");
    } else {
      $("qContext").classList.add("hidden");
    }

    $("ruleCard").classList.add("hidden");
    const check = $("btnCheck");
    check.disabled = false;
    check.classList.toggle("hidden",!!q.options && !q.multi);
    $("origin").classList.add("hidden");

    const list = $("optionsList");
    list.innerHTML = "";
    session.read=null;
    if(!q.options) {
      session.read=A.fields(q,list,check,evaluateCurrent);
      return;
    }
    q.options.forEach((optText, i) => {
      const btn = document.createElement("button");
      btn.className = "opt-btn";
      const num=document.createElement("span"), text=document.createElement("span");
      num.className="opt-num"; num.textContent=i+1; text.textContent=optText;
      btn.append(num,text);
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
    if (session.finished || (q.multi && !session.selected.size) || $("btnCheck").disabled) return;
    if(session.mode==="duel" && tick())return;
    session.answered=true;
    $("btnCheck").classList.add("hidden");
    const chosen = session.read ? session.read() : [...session.selected].sort((a,b)=>a-b);
    const expected=q.correct || [];
    const isOk = A.evaluate(q,chosen);
    document.querySelectorAll("#optionsList input,#optionsList select").forEach(c=>c.disabled=true);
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

    if(session.mode==="duel") {
      session.marks.push(isOk);
      session.idx++;
      if(session.idx===10) finishSession();
      else renderQuestion();
      return;
    }
    const btns = [...$("optionsList").querySelectorAll(".opt-btn")];
    btns.forEach((b, i) => {
      b.disabled = true;
      b.classList.remove("selected");
      if (expected.includes(i)) b.classList.add("correct");
      else if (chosen.includes(i)) b.classList.add("wrong");
    });

    const badge = $("ruleBadge");
    badge.textContent = isOk ? "Верно! +15 XP" : "Добавлено в «Ошибки»";
    badge.className = "rule-badge " + (isOk ? "ok" : "bad");
    $("ruleAnswer").textContent="Верный ответ: "+A.answer(q);
    $("ruleText").textContent=q.rule;
    if(q.source && q.source.startsWith("https://")){
      $("origin").href=q.source;
      $("origin").classList.remove("hidden");
    }
    $("ruleCard").classList.remove("hidden");
    $("ruleCard").scrollIntoView({block:"nearest"});
  }

  function tick() {
    if(session.mode!=="duel" || session.finished)return true;
    const left=Math.max(0,session.end-Date.now());
    $("duelTime").textContent=Math.ceil(left/1000)+" с";
    $("duelTime").classList.toggle("urgent",left<=10000);
    if(!left){finishSession();return true}
    return false;
  }
  function startDuel(rival=null) {
    const subject=rival?.subject || state.subject;
    const seed=rival?.seed ?? Math.floor(Math.random()*4294967296);
    $("invite").classList.add("hidden");
    state.subject=subject;
    startSession("duel","Блиц",D.round(subject,seed),subject);
    Object.assign(session,{rival,seed,end:Date.now()+60000,marks:[]});
    tick();
    clock=setInterval(tick,150);
  }
  function finishSession() {
    if(session.finished)return;
    session.finished=true;
    clearInterval(clock);
    const total=session.queue.length, score=session.roundCorrect, pct=Math.round(score/total*100);
    const duel=session.mode==="duel";
    $("resEmoji").textContent=duel ? subjById[session.subjectId].name : pct>=80?"ОТЛИЧНО":pct>=50?"ХОРОШО":"НУЖНА ПРАКТИКА";
    $("resTitle").textContent=duel ? (session.idx<10?"Время вышло":"Блиц-дуэль") : "Тренировка завершена";
    $("resScore").textContent=score+" / "+total;
    $("resSub").textContent="+"+session.roundXp+" XP · Точность "+pct+"%";
    $("btnRetry").textContent=duel?"Новая дуэль":"Ещё раз";
    $("duelResult").classList.toggle("hidden",!duel);
    if(duel) {
      const elapsed=Math.max(100,Math.min(60000,Math.ceil((Date.now()+60000-session.end)/100)*100));
      $("resSub").textContent=D.seconds(elapsed)+" · Ответов "+session.idx+" · +"+session.roundXp+" XP\n"+D.outcome(score,elapsed,session.rival);
      lastUrl=D.link({subject:session.subjectId,seed:session.seed,elapsed,score});
      $("duelLink").value=lastUrl;
      $("duelLink").classList.add("hidden");
      $("shareStatus").textContent="";
      const canvas=$("duelCard");
      const ok=D.draw(canvas,subjById[session.subjectId].name,score,elapsed,session.marks,session.seed,document.documentElement.dataset.theme==="light");
      canvas.classList.toggle("hidden",!ok);
      $("download").classList.toggle("hidden",!ok);
      $("duelReview").replaceChildren();
      $("duelReview").parentNode.open=false;
      session.queue.forEach((q,i)=>{
        const row=document.createElement("p");
        const status=session.marks[i]==null?"Без ответа":session.marks[i]?"Верно":"Ошибка";
        row.textContent=(i+1)+". "+q.q+"\n"+status+" · "+A.answer(q)+"\n"+q.rule;
        $("duelReview").appendChild(row);
      });
    }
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
      const div = document.createElement("div");
      div.className = "mistake-item";
      for(const [name,value] of [["mistake-q",sName+" · "+q.q],["mistake-a","Верно: "+A.answer(q)],["mistake-r",q.rule]]) {
        const node=document.createElement("div");
        node.className=name; node.textContent=value; div.appendChild(node);
      }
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

  async function checkUpdate() {
    const label=$("verLabel");
    try {
      const response=await fetch("./version.json?t="+Date.now(),{cache:"no-store"});
      if(!response.ok)throw Error();
      const v=await response.json();
      if(v.version===VERSION){
        label.textContent="Версия "+VERSION+" · актуально";
        return;
      }
      label.textContent="Доступна версия "+v.version;
      const registration=await service;
      if(registration)await registration.update();
      else label.textContent+=" · откройте приложение заново";
    } catch {label.textContent="Версия "+VERSION+" · нет связи с сервером"}
  }
  $("btnDuel").onclick=()=>startDuel();
  $("acceptDuel").onclick=()=>startDuel(invite);
  $("leaveInvite").onclick=()=>$("invite").classList.add("hidden");
  $("challenge").onclick=async()=>{
    const text="Мой результат в блиц-дуэли по предмету «"+subjById[session.subjectId].name+"» "+session.roundCorrect+"/10. Попробуй за 60 секунд!";
    if(navigator.share){
      try { await navigator.share({title:"ЕГЭ 2027",text,url:lastUrl}); return; }
      catch(e) { if(e.name==="AbortError")return; }
    }
    const box=$("duelLink");
    box.classList.remove("hidden");
    try{
      await navigator.clipboard.writeText(text+" "+lastUrl);
      $("shareStatus").textContent="Приглашение скопировано";
    } catch {
      box.focus();box.select();
      $("shareStatus").textContent="Скопируйте ссылку на дуэль";
    }
  };
  $("download").onclick=()=>{
    const a=document.createElement("a");
    a.href=$("duelCard").toDataURL("image/png");a.download="ege-duel.png";
    a.click();
  };
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden && document.querySelector("#screenQuiz.active") && session.mode==="duel")tick();
    else if(!document.hidden)checkUpdate();
  });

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
    if (session.mode==="duel")startDuel();
    else if(session.mode==="topic") {
      if(session.subjectId==="rus")startRusTopic(session.topicKey);
      else startExtraTopic(session.subjectId,getExtraTopics(session.subjectId).find(t=>t.id===session.topicKey));
    }
    else if (session.mode === "exam") startExam();
    else if (session.mode === "mistakes" && state.mistakes.length) startMistakes();
    else startMix();
  });
  $("btnResultHome").addEventListener("click", () => { renderHome(); showScreen("Home"); });
  $("btnReset").addEventListener("click", () => {
    if (!confirm("Удалить весь прогресс, стрик и сохранённые ошибки с этого устройства?")) return;
    state = { subject: "rus", xp: 0, solved: 0, correct: 0, streak: 0, lastDay: "", byKey: {}, bySubject: {}, mistakes: [] };
    applyTheme("dark");
    try {localStorage.removeItem(STORAGE_KEY);localStorage.removeItem(THEME_KEY)} catch {}
    renderMistakes(); renderProgress();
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

  checkUpdate();
  renderHome();
  showScreen("Home");
  const raw=query.get("tgWebAppStartParam") || query.get("startapp") || tg?.initDataUnsafe?.start_param;
  invite=D.parse(raw);
  if(invite){
    $("challengeText").textContent=subjById[invite.subject].name+" · у друга "+invite.score+"/10 за "+D.seconds(invite.elapsed)+". Те же 10 вопросов за 60 секунд. При равном счёте побеждает быстрейший.";
    $("invite").classList.remove("hidden");
  } else if(query.get("mode")==="blitz") startDuel();
  else if(query.get("mode")==="mix")startMix();
})();
