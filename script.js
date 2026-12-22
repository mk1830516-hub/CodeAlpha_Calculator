const $ = id => document.getElementById(id);
const store = {
  get(k,d){ try{ const v = localStorage.getItem("calcpro_"+k); return v===null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k,v){ try{ localStorage.setItem("calcpro_"+k, JSON.stringify(v)); }catch(e){} }
};

// ==ENGINE START== (own expression parser, no eval)
let deg = true, ans = 0;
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
  const toks = [], re = /\s*(\d+\.?\d*(?:E[+-]?\d+)?|\.\d+(?:E[+-]?\d+)?|[a-z]+|[\u03c0+\-\u00d7\u00f7^()!%])/y;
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
    if (FN[t]){ if (next() !== "(") bad(); const v = expr(); close(); return apply(t, v); }
    bad();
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

// ---- Render ----
function render(msg){
  $("expr").textContent = expr ? disp(expr) : "0";
  $("expr").scrollLeft = $("expr").scrollWidth;
  const v = $("value"); v.className = "value";
  if (msg){ v.textContent = msg; v.classList.add("err"); }
  else if (!expr.trim()) v.innerHTML = "&nbsp;";
  else { try{ v.textContent = pretty(fmt(evaluate(expr))); if (justEval) v.classList.add("final"); }catch(e){ v.innerHTML = "&nbsp;"; } }
  $("angle").textContent = deg ? "DEG" : "RAD";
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
    history.unshift({expr: disp(expr), result: pretty(fmt(r)), num: r}); history = history.slice(0, 40);
    store.set("history", history.map(h => ({...h, num: h.num}))); renderHistory();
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
    li.addEventListener("click", () => { expr = numExpr(h.num); justEval = false; render(); });
    li.querySelector(".del").addEventListener("click", e => {
      e.stopPropagation(); history.splice(i, 1); store.set("history", history); renderHistory(); toast("Calculation deleted");
    });
    ul.appendChild(li);
  });
  $("hempty").hidden = history.length > 0;
  const n = $("histCount"); n.textContent = history.length > 99 ? "99+" : history.length; n.hidden = history.length === 0;
}
let sideOpen = store.get("sideOpen", false), mode = store.get("mode", "simple");
function setSide(open){
  sideOpen = open;
  $("side").classList.toggle("open", open); $("main").classList.toggle("with-side", open);
  $("histBtn").setAttribute("aria-pressed", open); store.set("sideOpen", open);
}
function setMode(m){
  mode = m; const sci = m === "scientific";
  $("main").classList.toggle("scientific", sci); $("main").classList.toggle("simple", !sci);
  $("modeSci").setAttribute("aria-pressed", sci); $("modeSimple").setAttribute("aria-pressed", !sci);
  store.set("mode", m);
}

// ---- Events ----
document.addEventListener("click", e => { const b = e.target.closest(".keys button, .memrow button"); if (b) press(b.dataset.v); });
$("angle").addEventListener("click", e => { e.stopPropagation(); deg = !deg; store.set("deg", deg); render(); toast(deg ? "Degrees" : "Radians"); });
$("modeSimple").addEventListener("click", () => setMode("simple"));
$("modeSci").addEventListener("click", () => setMode("scientific"));
$("histBtn").addEventListener("click", () => setSide(!sideOpen));
$("closeSide").addEventListener("click", () => setSide(false));
$("clearHist").addEventListener("click", () => { if (!history.length) return; history = []; store.set("history", history); renderHistory(); toast("History cleared"); });
$("screen").addEventListener("click", () => {
  const c = current(); if (c !== null && navigator.clipboard) navigator.clipboard.writeText(fmt(c)).then(() => toast("Result copied"), () => {});
});
const KEYS = {"*":"\u00d7","/":"\u00f7","=":"@eq","Enter":"@eq","Backspace":"@bs","Escape":"@C","E":"@exp",
  s:"sin(",c:"cos(",t:"tan(",l:"log(",n:"ln(",r:"sqrt(",p:"\u03c0",e:"e"};
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  let v = KEYS[e.key]; if (!v && /^[\d.+\-^()!%]$/.test(e.key)) v = e.key;
  if (!v) return;
  e.preventDefault();
  const btn = document.querySelector(`[data-v="${CSS.escape(v)}"]`);
  if (btn){ btn.classList.add("press"); setTimeout(() => btn.classList.remove("press"), 120); }
  press(v);
});

// ---- Init ----
const wide = matchMedia("(min-width:900px)");
function placeSide(){ wide.matches ? $("main").appendChild($("side")) : $("calc").insertBefore($("side"), document.querySelector(".pad")); }
wide.addEventListener("change", placeSide); placeSide();
renderHistory(); setSide(sideOpen); setMode(mode); render();
