(() => {
  const subjects = ["rus", "math_prof", "obshestvo", "history", "informatics", "biology", "english"];
  const app = "https://t.me/ege2027bot174_bot?startapp=";
  const seconds = ms => (ms / 1000).toFixed(1).replace(".", ",") + " с";
  function parse(raw) {
    if (typeof raw !== "string" || raw.length > 39) return null;
    const m = /^duel_1_([0-6])_([a-z0-9]{1,7})_(10|[0-9])_([0-9]{1,3})$/.exec(raw);
    if (!m) return null;
    const seed = parseInt(m[2], 36);
    const elapsed = Number(m[4]) * 100;
    if (seed > 0xffffffff || elapsed < 100 || elapsed > 60000) return null;
    return { subject: subjects[Number(m[1])], seed, score: Number(m[3]), elapsed };
  }
  function link({subject, seed, score, elapsed}) {
    return app + ["duel", 1, subjects.indexOf(subject), seed.toString(36), score,
      Math.max(1, Math.min(600, Math.ceil(elapsed / 100)))].join("_");
  }

  // A fixed bank version, deterministic sampling and the same option positions for both players.
  function round(subject, seed) {
    let n = seed >>> 0;
    function shuffled(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
        const j = Math.floor(n / 4294967296 * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    }
    return shuffled(window.EGE_RAPID[subject]).slice(0, 10).map(card => {
      const options = shuffled(card.options);
      return {...card, options, correct: [options.indexOf(card.options[0])], kind: "single",
        statKey: subject + ":Блиц"};
    });
  }

  function outcome(score, elapsed, rival) {
    if (!rival) return "";
    const delta = score - rival.score || rival.elapsed - elapsed;
    return (delta > 0 ? "Победа" : delta < 0 ? "Победа друга" : "Ничья") +
      " · у друга " + rival.score + "/10 за " + seconds(rival.elapsed);
  }

  function draw(canvas, title, score, elapsed, marks, seed, light) {
    canvas.width = 1080;
    canvas.height = 1350;
    const c = canvas.getContext("2d");
    if (!c) return false;
    const base = light ? "#f8f6f1" : "#10141c";
    const ink = light ? "#171923" : "#f4f4f0";
    const accent = light ? "#ba2a2a" : "#8ab9ff";
    const mid = light ? "#626670" : "#a8b2c4";
    c.fillStyle = base;
    c.fillRect(0, 0, canvas.width, canvas.height);
    function label(str, x, y, size, weight, color = ink) {
      c.font = weight + " " + size + "px Arial, sans-serif";
      c.fillStyle = color;
      c.fillText(str, x, y, 940);
    }
    function rule(y) {
      c.fillStyle = mid;
      c.fillRect(70, y, 940, 2);
    }
    label("ЕГЭ 2027", 70, 111, 48, 700);
    label("БЛИЦ   /   60 СЕКУНД", 628, 111, 34, 700, mid);
    rule(158);
    label(title, 70, 295, 73, 700);
    label("Мой результат", 72, 367, 40, 400, mid);
    c.save();
    c.translate(765, 650);
    c.rotate(-0.3);
    for(let i=0; i<10; i++) {
      c.strokeStyle = i < score ? accent : mid;
      c.lineWidth = i < score ? 8 : 2;
      c.beginPath();
      c.ellipse(0, 0, 145 + i * 11, 130 + i * 5, i * 0.13, 0, 2 * Math.PI);
      c.stroke();
    }
    c.restore();
    label(String(score), 56, 739, 345, 700, accent);
    label("из 10", 74, 838, 76, 400);
    label(seconds(elapsed), 696, 665, 49, 700);
    for (let i = 0; i < 10; i++) {
      const x = 70 + 95 * i;
      c.fillStyle = marks[i] === true ? accent : mid;
      c.fillRect(x, 950, 85, marks[i] == null ? 3 : 16);
      label(marks[i] === true ? "+" : marks[i] === false ? "×" : "·", x + 24, 1026, 48, 600, marks[i] ? accent : mid);
    }
    rule(1084);
    label("Сможешь быстрее?", 70, 1182, 65, 700);
    label("ЕГЭ 2027   /   Блиц-дуэль", 70, 1270, 36, 400, mid);
    label("#" + seed.toString(36).toUpperCase(), 754, 1270, 35, 700, mid);
    return true;
  }
  window.EgeDuel = { parse, link, round, outcome, draw, seconds };
})();
