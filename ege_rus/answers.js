(() => {
  const clean = s => String(s).normalize("NFC").toLowerCase().trim().replace(/ё/g,"е").replace(/\s+/g,"");
  const numeric = s => {
    const n = String(s).trim().replace("−","-").replace(",",".");
    if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(n)) return null;
    const value = n.replace(/^[+-]/,"").split(".");
    const a = value[0].replace(/^0+/,"") || "0", b = (value[1] || "").replace(/0+$/,"");
    return (n[0]==="-" && (a!=="0" || b) ? "-" : "") + a + (b ? "."+b : "");
  };
  function answer(q) {
    if (q.kind==="pair") return q.answers.map(a=>a[0]).join(", ");
    if (q.answers) return q.answers[0];
    if (q.key) return q.key;
    return q.multi ? q.correct.map(i=>i+1).join("") : q.options[q.correct[0]];
  }
  function evaluate(q, values) {
    if (q.kind==="pair") return q.answers.every((a,i)=>a.some(t=>clean(t)===clean(values[i])));
    if (q.kind==="number") return numeric(values[0])!==null && numeric(values[0])===numeric(answer(q));
    if (q.kind==="text") return q.answers.some(t=>clean(t)===clean(values[0]));
    if (q.key) return values.join("")===q.key;
    return values.length===q.correct.length && values.every(v=>q.correct.includes(v));
  }
  function fields(q, container, check, submit) {
    const input = (label, node) => {
      const row=document.createElement("label");
      row.className="answer-field";
      row.textContent=label;
      row.appendChild(node);
      container.appendChild(row);
      return node;
    };
    let controls;
    if (q.kind==="match") {
      const legend=document.createElement("p");
      legend.textContent=q.labels.map((x,i)=>(i+1)+") "+x).join("   ·   ");
      container.appendChild(legend);
      controls=q.rows.map((r,i)=>{
        const select = input("АБВГДЕЖЗ"[i]+". "+r,document.createElement("select"));
        select.add(new Option("Выбрать", ""));
        q.labels.forEach((l,j)=>select.add(new Option((j+1)+". "+l,String(j+1))));
        return select;
      });
    } else {
      if(q.rows) q.rows.forEach((r,i)=>{
        const p=document.createElement("p");
        p.textContent=(i+1)+". "+r;
        container.appendChild(p);
      });
      const names = q.fields || [q.kind==="order" ? "Порядок цифр без повторов" : q.kind==="number" ? "Введите число" : "Введите ответ"];
      controls=names.map((label,i)=>{
        const box=input(label,document.createElement("input"));
        box.autocomplete="off"; box.maxLength=85; box.spellcheck=false;
        if(q.kind==="order"){ box.inputMode="numeric"; box.maxLength=q.rows.length; }
        box.onkeydown=e=>{
          if(e.key!=="Enter" || e.isComposing)return;
          e.preventDefault();
          if(controls[i+1]) controls[i+1].focus();
          else if(!check.disabled) submit();
        };
        return box;
      });
    }
    const read=()=>controls.map(c=>c.value.trim());
    const update=()=>{
      const values=read();
      check.disabled=values.some(v=>!v);
      if(q.kind==="number") check.disabled=numeric(values[0])===null;
      if(q.kind==="order") check.disabled=[...values[0]].sort().join("")!==q.rows.map((_,i)=>i+1).join("");
    };
    controls.forEach(c=>{c.oninput=update;c.onchange=update});
    update();
    return read;
  }
  window.EgeAnswers={answer,evaluate,fields};
})();
