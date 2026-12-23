const $ = id => document.getElementById(id);
const store = {
  get(k,d){ try{ const v = localStorage.getItem("calcpro_"+k); return v===null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k,v){ try{ localStorage.setItem("calcpro_"+k, JSON.stringify(v)); }catch(e){} }
};

// ==ENGINE START== (own expression parser, no eval)
let deg = true, ans = 0, vars = {};
const FN = {sin:1,cos:1,tan:1,asin:1,acos:1,atan:1,sinh:1,cosh:1,tanh:1,log:1,ln:1,sqrt:1,cbrt:1,abs:1};
const bad = m => { throw new Error(m || "Syntax error"); };
function fact(n){
  if (n < 0 || !Number.isInteger(n) || n > 170) bad("Math error");
  let r = 1; for (let i = 2; i <= n; i++) r *= i; return r;
}
function apply(f, v){
  const toR = x => deg ? x*Math.PI/180 : x, fromR = x => deg ? x*180/Math.PI : x;
  switch (f){
    case "sin": return Math.sin(toR(v));
    case "cos": return Math.cos(toR(v));
    case "tan": if (deg && (v-90) % 180 === 0) bad("Math error"); return Math.tan(toR(v));
    case "asin": if (Math.abs(v) > 1) bad("Math error"); return fromR(Math.asin(v));
    case "acos": if (Math.abs(v) > 1) bad("Math error"); return fromR(Math.acos(v));
    case "atan": return fromR(Math.atan(v));
    case "sinh": return Math.sinh(v); case "cosh": return Math.cosh(v); case "tanh": return Math.tanh(v);
    case "log": if (v <= 0) bad("Math error"); return Math.log10(v);
    case "ln": if (v <= 0) bad("Math error"); return Math.log(v);
    case "sqrt": if (v < 0) bad("Math error"); return Math.sqrt(v);
    case "cbrt": return Math.cbrt(v);
    case "abs": return Math.abs(v);
  }
}
function evaluate(src){
  src = src.replace(/([\d.])E([+-]?\d)/g, "$1\u0001$2").toLowerCase().replace(/\u0001/g, "E");   // names are not case sensitive (PE = pe), but 2E3 stays scientific notation
  src = src.replace(/\*\*/g, "^").replace(/\*/g, "\u00d7").replace(/\//g, "\u00f7").replace(/[\u2212\u2013]/g, "-")
    .replace(/\u00b2/g, "^2").replace(/\u00b3/g, "^3").replace(/\u221a(\d+\.?\d*|\u03c0)/g, "sqrt($1)").replace(/\u221a/g, "sqrt").replace(/\bpi\b/g, "\u03c0").replace(/\bmod(?=\d)/g, "mod ");
  const toks = [], re = /\s*(\d+\.?\d*(?:E[+-]?\d+)?|\.\d+(?:E[+-]?\d+)?|[a-z][a-z0-9_]*|[\u03c0+\-\u00d7\u00f7^()!%])/y;
  for (let pos = 0; pos < src.length;){
    re.lastIndex = pos; const m = re.exec(src);
    if (!m){ if (/^\s*$/.test(src.slice(pos))) break; bad(); }
    toks.push(m[1]); pos = re.lastIndex;
  }
  let i = 0; const peek = () => toks[i], next = () => toks[i++];
  const isStart = t => t !== undefined && (t === "(" || t === "\u03c0" || (/^[a-z]/.test(t) && t !== "mod"));
  function expr(){
    let v = term();
    while (peek() === "+" || peek() === "-"){ const o = next(), r = term(); v = o === "+" ? v + r : v - r; }
    return v;
  }
  function term(){
    let v = unary();
    for (;;){
      const t = peek();
      if (t === "\u00d7"){ next(); v *= unary(); }
      else if (t === "\u00f7"){ next(); const r = unary(); if (r === 0) bad("Cannot divide by zero"); v /= r; }
      else if (t === "mod"){ next(); const r = unary(); if (r === 0) bad("Cannot divide by zero"); v %= r; }
      else if (isStart(t)) v *= unary();
      else return v;
    }
  }
  function unary(){
    if (peek() === "-"){ next(); return -unary(); }
    if (peek() === "+"){ next(); return unary(); }
    return power();
  }
  function power(){
    const b = postfix();
    if (peek() === "^"){ next(); return Math.pow(b, unary()); }
    return b;
  }
  function postfix(){
    let v = primary();
    for (;;){
      if (peek() === "!"){ next(); v = fact(v); }
      else if (peek() === "%"){ next(); v /= 100; }
      else return v;
    }
  }
  function close(){ if (peek() === ")") next(); else if (peek() !== undefined) bad(); }
  function primary(){
    const t = next();
    if (t === undefined) bad();
    if (/^[\d.]/.test(t)) return parseFloat(t);
    if (t === "(" ){ const v = expr(); close(); return v; }
    if (t === "\u03c0") return Math.PI;
    if (t === "e") return Math.E;
    if (t === "ans") return ans;
    if (Object.prototype.hasOwnProperty.call(vars, t)) return vars[t];
    if (FN[t]){ if (next() !== "(") bad(); const v = expr(); close(); return apply(t, v); }
    bad("Unknown name: " + t);
  }
  const r = expr();
  if (i < toks.length) bad();
  if (!isFinite(r)) bad("Math error");
  return r;
}
function fmt(x){
  if (Math.abs(x) < 1e-12) x = 0;
  const s = +x.toPrecision(12), a = Math.abs(s);
  if (a >= 1e15 || (a > 0 && a < 1e-7)) return s.toExponential().replace("e+","E+").replace("e-","E-");
  return String(s);
}
// Solve many lines at once. "x = 5" defines a variable, "ans" is the previous line's result.
function solveLines(text){
  const saved = ans, out = []; vars = {}; ans = 0;
  text.split("\n").forEach(raw => {
    const line = raw.trim(); if (!line || /^(#|\/\/)/.test(line)) return;
    const m = /^([A-Za-z][A-Za-z0-9_]*)\s*=\s*(.+)$/.exec(line);
    try{
      if (m){
        if (FN[m[1].toLowerCase()] || ["e","pi","ans","mod"].includes(m[1].toLowerCase())) bad("Reserved name: " + m[1]);
        const r = evaluate(m[2]); vars[m[1].toLowerCase()] = r; ans = r; out.push({ex: line, name: m[1], res: fmt(r), ok: true, val: r});
      } else { const r = evaluate(line); ans = r; out.push({ex: line, res: fmt(r), ok: true, val: r}); }
    }catch(e){ out.push({ex: line, res: e.message, ok: false}); }
  });
  ans = saved; vars = {}; return out;
}
// ==ENGINE END==

// ---- State ----
let expr = "", justEval = false, second = false, mem = store.get("mem", 0), history = store.get("history", []);
deg = store.get("deg", true);

const SCI = [
  ["2nd","@2nd","","","fn"], ["sin","sin(","sin\u207b\u00b9","asin(","fn"], ["cos","cos(","cos\u207b\u00b9","acos(","fn"], ["tan","tan(","tan\u207b\u00b9","atan(","fn"], ["\u03c0","\u03c0"],
  ["ln","ln(","e\u02e3","e^(","fn"], ["log","log(","10\u02e3","10^(","fn"], ["\u221ax","sqrt(","\u221bx","cbrt(","fn"], ["x\u00b2","^2","x\u00b3","^3","fn"], ["e","e"],
  ["x\u02b8","^","","","fn"], ["1/x","@inv","","","fn"], ["|x|","abs(","","","fn"], ["n!","!","","","fn"], ["EXP","@exp","","","fn"],
  ["(","("], [")",")"], ["%","%","","","fn"], ["Ans","ans"], ["mod"," mod ","","","fn"]
];
const BASIC = [
  ["C","@C","fn"], ["\u00b1","@neg","fn"], ["\u232b","@bs","fn"], ["\u00f7","\u00f7","op"],
  ["7","7","num"], ["8","8","num"], ["9","9","num"], ["\u00d7","\u00d7","op"],
  ["4","4","num"], ["5","5","num"], ["6","6","num"], ["\u2212","-","op"],
  ["1","1","num"], ["2","2","num"], ["3","3","num"], ["+","+","op"],
  ["0","0","num zero"], [".",".","num"], ["=","@eq","eq"]
];
function build(box, list, basic){
  list.forEach(k => {
    const b = document.createElement("button");
    b.textContent = k[0]; b.dataset.v = k[1];
    if (basic) b.className = k[2] || ""; else { b.className = k[4] || ""; if (k[3]){ b.dataset.l1 = k[0]; b.dataset.v1 = k[1]; b.dataset.l2 = k[2]; b.dataset.v2 = k[3]; } }
    if (k[1] === "@2nd") b.setAttribute("aria-pressed","false");
    box.appendChild(b);
  });
}
build($("sci"), SCI, false); build($("basic"), BASIC, true);
[["MC","@mc"],["MR","@mr"],["M+","@m+"],["M\u2212","@m-"],["MS","@ms"]].forEach(([l,v]) => {
  const b = document.createElement("button"); b.textContent = l; b.dataset.v = v; $("memrow").appendChild(b);
});

// ---- Helpers ----
const toast = m => { const t = $("toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove("show"), 1500); };
const pretty = s => s.includes("E") ? s : s.replace(/^(-?)(\d+)/, (m, n, d) => n + Number(d).toLocaleString("en-US"));
const disp = s => s.replace(/asin\(/g,"sin\u207b\u00b9(").replace(/acos\(/g,"cos\u207b\u00b9(").replace(/atan\(/g,"tan\u207b\u00b9(")
  .replace(/sqrt\(/g,"\u221a(").replace(/cbrt\(/g,"\u221b(").replace(/\bans\b/g,"Ans").replace(/-/g,"\u2212");
const numExpr = n => { const s = fmt(n); return n < 0 ? "(" + s + ")" : s; };
function current(){ if (justEval) return ans; try{ return evaluate(expr); }catch(e){ return null; } }

// ---- History rules: save only correct, non-trivial calculations, and only once ----
const balanced = t => { let d = 0; for (const ch of t){ if (ch === "(") d++; else if (ch === ")" && --d < 0) return false; } return d === 0; };
const closeParens = t => { let d = 0; for (const ch of t){ if (ch === "(") d++; else if (ch === ")") d = Math.max(0, d - 1); } return t + ")".repeat(d); };
const trivial = t => /^[-+]?(\d+\.?\d*(E[+-]?\d+)?|\.\d+|\u03c0|e|ans)$/.test(t.replace(/\s/g, ""));
const keyOf = (ex, res) => ex.replace(/\s+/g, "") + "=" + res;
let autoKeys = new Set(store.get("autoKeys", []));   // remembers what was auto-saved, so deleted items never come back

// ---- Render ----
function render(msg){
  $("expr").textContent = expr ? disp(expr) : "0";
  $("expr").scrollLeft = $("expr").scrollWidth;
  const v = $("value"); v.className = "value";
  if (msg){ v.textContent = msg; v.classList.add("err"); }
  else if (!expr.trim()) v.innerHTML = "&nbsp;";
  else { try{ v.textContent = pretty(fmt(evaluate(expr))); if (justEval) v.classList.add("final"); }catch(e){ v.innerHTML = "&nbsp;"; } }
  $("angle").textContent = $("angle2").textContent = deg ? "DEG" : "RAD";
  $("mem").hidden = mem === 0;
}
function put(tok){
  const isOp = /^(\s*mod\s*|[+\-\u00d7\u00f7^!%])/.test(tok);
  if (justEval){ expr = isOp ? numExpr(ans) : ""; justEval = false; }
  const startsVal = /^[a-z\u03c0(]/.test(tok), startsNum = /^[\d.]/.test(tok);
  if (startsVal && /([\d\u03c0)!%e]|ans)$/.test(expr)) expr += "\u00d7";
  else if (startsNum && /([\u03c0)!%e]|ans)$/.test(expr)) expr += "\u00d7";
  expr += tok;
}

// ---- Actions ----
function equals(){
  if (!expr.trim()) return;
  try{
    const r = evaluate(expr);
    expr = closeParens(expr);
    const text = disp(expr), result = pretty(fmt(r));
    if (!trivial(expr) && !history.some(h => h.expr === text && h.result === result)){
      history.unshift({expr: text, result, num: r}); history = history.slice(0, 100); store.set("history", history); renderHistory();
    }
    ans = r; justEval = true; render();
  }catch(e){ render(e.message); }
}
function action(a){
  if (a === "@eq") return equals();
  if (a === "@C"){ expr = ""; justEval = false; }
  else if (a === "@bs"){ justEval = false; expr = expr.replace(/(asin\(|acos\(|atan\(|sinh\(|cosh\(|tanh\(|sin\(|cos\(|tan\(|log\(|ln\(|sqrt\(|cbrt\(|abs\(|ans| mod |.)$/, ""); }
  else if (a === "@neg"){ if (justEval){ expr = numExpr(ans); justEval = false; } const m = /^-\((.*)\)$/.exec(expr); expr = m ? m[1] : (expr ? "-(" + expr + ")" : ""); }
  else if (a === "@inv"){ if (justEval){ expr = numExpr(ans); justEval = false; } expr = "1\u00f7(" + expr + ")"; }
  else if (a === "@exp"){ if (/\d$/.test(expr) && !/E/.test(expr.split(/[^\dE.+-]/).pop())) expr += "E"; }
  else if (a === "@2nd"){
    second = !second;
    document.querySelectorAll("[data-v2]").forEach(b => { b.textContent = second ? b.dataset.l2 : b.dataset.l1; b.dataset.v = second ? b.dataset.v2 : b.dataset.v1; });
    document.querySelector('[data-v="@2nd"]').setAttribute("aria-pressed", second);
  }
  else if (a === "@mc"){ mem = 0; store.set("mem", mem); toast("Memory cleared"); }
  else if (a === "@mr"){ put(numExpr(mem)); }
  else { // M+, M-, MS
    const c = current(); if (c === null){ toast("Enter a valid value first"); return render(); }
    mem = a === "@m+" ? mem + c : a === "@m-" ? mem - c : c; store.set("mem", mem); toast("Memory: " + fmt(mem));
  }
  render();
}
function press(v){ v.startsWith("@") ? action(v) : (put(v), render()); }

// ---- History ----
function renderHistory(){
  const ul = $("hlist"); ul.innerHTML = "";
  history.forEach((h, i) => {
    const li = document.createElement("li");
    li.innerHTML = `<button class="del" aria-label="Delete this calculation" title="Delete this one"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/></svg></button><div class="ht"><small></small><b></b></div>`;
    li.querySelector("small").textContent = h.expr + " ="; li.querySelector("b").textContent = h.result;
    li.addEventListener("click", () => { if (mode === "expression") insertAtCursor(numExpr(h.num)); else { expr = numExpr(h.num); justEval = false; render(); } });
    li.querySelector(".del").addEventListener("click", e => {
      e.stopPropagation(); history.splice(i, 1); store.set("history", history); renderHistory(); toast("Calculation deleted");
    });
    ul.appendChild(li);
  });
  $("hempty").hidden = history.length > 0;
  const n = $("histCount"); n.textContent = history.length > 99 ? "99+" : history.length; n.hidden = history.length === 0;
  $("hcount").textContent = history.length ? "(" + history.length + ")" : "";
  if (mode === "expression") renderResults();
}
let sideOpen = store.get("histOpen", matchMedia("(min-width:900px)").matches), mode = store.get("mode", "simple");
function setSide(open){
  sideOpen = open;
  $("side").classList.toggle("open", open); $("main").classList.toggle("with-side", open);
  $("histBtn").setAttribute("aria-pressed", open); store.set("histOpen", open);
}
function setMode(m){
  mode = m;
  [["simple","modeSimple"],["scientific","modeSci"],["expression","modeExpr"]].forEach(([k, id]) => {
    $("main").classList.toggle(k, k === m); $(id).setAttribute("aria-pressed", k === m);
  });
  store.set("mode", m); if (m === "expression") renderResults();
}

// ---- Events ----
document.addEventListener("click", e => { const b = e.target.closest(".keys button, .memrow button"); if (b) press(b.dataset.v); });
function toggleAngle(e){ e.stopPropagation(); deg = !deg; store.set("deg", deg); render(); renderResults(); toast(deg ? "Degrees" : "Radians"); }
$("angle").addEventListener("click", toggleAngle); $("angle2").addEventListener("click", toggleAngle);
$("modeSimple").addEventListener("click", () => setMode("simple"));
$("modeSci").addEventListener("click", () => setMode("scientific"));
$("modeExpr").addEventListener("click", () => setMode("expression"));
$("histBtn").addEventListener("click", () => setSide(!sideOpen));
$("closeSide").addEventListener("click", () => setSide(false));
$("clearHist").addEventListener("click", () => {
  const b = $("clearHist");
  if (!history.length) return;
  if (!b.dataset.armed){   // first tap asks for confirmation, second tap clears everything
    b.dataset.armed = "1"; b.textContent = "Tap again to confirm";
    setTimeout(() => { delete b.dataset.armed; b.textContent = "Clear all"; }, 3000); return;
  }
  delete b.dataset.armed; b.textContent = "Clear all";
  history = []; store.set("history", history); renderHistory(); toast("History cleared");
});
$("screen").addEventListener("click", () => {
  const c = current(); if (c !== null && navigator.clipboard) navigator.clipboard.writeText(fmt(c)).then(() => toast("Result copied"), () => {});
});
const KEYS = {"*":"\u00d7","/":"\u00f7","=":"@eq","Enter":"@eq","Backspace":"@bs","Escape":"@C","E":"@exp",
  s:"sin(",c:"cos(",t:"tan(",l:"log(",n:"ln(",r:"sqrt(",p:"\u03c0",e:"e"};
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || mode === "expression" || e.target.tagName === "TEXTAREA") return;
  let v = KEYS[e.key]; if (!v && /^[\d.+\-^()!%]$/.test(e.key)) v = e.key;
  if (!v) return;
  e.preventDefault();
  const btn = document.querySelector(`[data-v="${CSS.escape(v)}"]`);
  if (btn){ btn.classList.add("press"); setTimeout(() => btn.classList.remove("press"), 120); }
  press(v);
});

// ---- Expression mode ----
const ta = $("exprIn");
ta.value = store.get("exprText", "");
function insertAtCursor(t){
  const a = ta.selectionStart, b = ta.selectionEnd;
  ta.value = ta.value.slice(0, a) + t + ta.value.slice(b); ta.selectionStart = ta.selectionEnd = a + t.length;
  ta.focus(); store.set("exprText", ta.value); renderResults();
}
function isSaved(o){
  const result = pretty(o.res), key = keyOf(o.ex, result);
  return history.some(h => h.key === key || (h.expr === o.ex && h.result === result));
}
function renderResults(){
  const box = $("results"); box.innerHTML = ""; const out = solveLines(ta.value);
  if (!out.length){ box.innerHTML = '<p class="empty">Results appear here as you type.</p>'; return; }
  out.forEach(o => {
    const d = document.createElement("div"); d.className = "res" + (o.ok ? "" : " err"); d.innerHTML = '<span class="ex"></span><span class="rv"></span>';
    d.querySelector(".ex").textContent = o.ex;
    const rv = d.querySelector(".rv");
    rv.textContent = !o.ok ? o.res : o.name ? o.name + " = " + pretty(o.res) : "= " + pretty(o.res);
    if (o.ok && balanced(o.ex) && isSaved(o)){ const t = document.createElement("small"); t.className = "tag"; t.textContent = "\u2713 saved"; rv.appendChild(t); }
    if (o.ok){ d.title = "Click to copy"; d.addEventListener("click", () => { if (navigator.clipboard) navigator.clipboard.writeText(o.res).then(() => toast("Copied " + o.res), () => {}); }); }
    box.appendChild(d);
  });
}
// Saves correct, finished lines once. mode "manual" = Enter / Save button, "blur" = silent auto-save.
function addHistory(items, mode){
  const st = {added: 0, dup: 0, skipped: 0};
  items.slice().reverse().forEach(o => {
    if (!o.ok || !balanced(o.ex) || (!o.name && trivial(o.ex))){ st.skipped++; return; }   // errors, unfinished brackets, plain numbers
    const result = pretty(o.res), key = keyOf(o.ex, result);
    if (history.some(h => h.key === key || (h.expr === o.ex && h.result === result))){ st.dup++; return; }   // already saved
    if (mode === "blur" && autoKeys.has(key)) return;   // never bring back something the user deleted
    history.unshift({expr: o.ex, result, num: o.val, key}); autoKeys.add(key); st.added++;
  });
  if (st.added){
    history = history.slice(0, 100); store.set("history", history); store.set("autoKeys", [...autoKeys].slice(-300)); renderHistory();
  }
  return st;
}
function report(st){
  toast(st.added ? (st.added > 1 ? "Saved " + st.added + " items to history" : "Saved to history")
    : st.dup ? "Already saved in history"
    : st.skipped ? "Not saved: needs a correct, finished expression" : "Nothing to save");
}
function saveExprHistory(manual){
  const st = addHistory(solveLines(ta.value), manual ? "manual" : "blur");
  if (!manual) return;
  report(st); if (st.added && !sideOpen) setSide(true);
}
ta.addEventListener("input", () => { store.set("exprText", ta.value); renderResults(); });
ta.addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  if (e.ctrlKey || e.metaKey){ e.preventDefault(); saveExprHistory(true); return; }
  // Enter finishes a line: save that line's result to history
  const before = ta.value.slice(0, ta.selectionStart), line = before.slice(before.lastIndexOf("\n") + 1).trim();
  if (!line) return;
  const out = solveLines(before), last = out[out.length - 1];
  if (last && last.ex === line) report(addHistory([last], "manual"));
});
ta.addEventListener("blur", () => saveExprHistory(false));
$("exprSave").addEventListener("click", () => saveExprHistory(true));
$("exprClear").addEventListener("click", () => { ta.value = ""; store.set("exprText", ""); renderResults(); ta.focus(); });
$("exprCopy").addEventListener("click", () => {
  const t = solveLines(ta.value).map(o => o.ex + "  =>  " + (o.name ? o.name + " = " : "") + o.res).join("\n");
  if (t && navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast("Results copied"), () => {}); else toast("Nothing to copy");
});
["\u03c0","e","^","(",")","sin(","cos(","tan(","log(","ln(","sqrt(","abs(","ans"," mod ","!","%"].forEach(t => {
  const b = document.createElement("button"); b.className = "chip"; b.textContent = t.trim(); b.addEventListener("click", () => insertAtCursor(t)); $("quick").appendChild(b);
});

// ---- Init ----
const wide = matchMedia("(min-width:900px)");
function placeSide(){ wide.matches ? $("main").appendChild($("side")) : $("calc").insertBefore($("side"), document.querySelector(".pad")); }
wide.addEventListener("change", placeSide); placeSide();
(() => {   // remove old broken or repeated entries that earlier versions may have saved
  const seen = new Set(), before = history.length;
  history = history.filter(h => {
    if (!h || typeof h.expr !== "string" || typeof h.result !== "string" || typeof h.num !== "number" || !isFinite(h.num)) return false;
    if (/nan|infinity|error|undefined/i.test(h.result) || !balanced(h.expr)) return false;
    const k = h.expr.replace(/\s+/g, "") + "=" + h.result;
    if (seen.has(k)) return false; seen.add(k); return true;
  });
  if (history.length !== before) store.set("history", history);
})();
renderHistory(); setSide(sideOpen); setMode(mode); render();
