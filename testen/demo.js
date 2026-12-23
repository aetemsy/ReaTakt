// Vereinfachte Vorführung. Regeln für Erwachsene wie in der App: Analyse alle 2 min, Adrenalin alle 4 min.
const CYCLE = 120, REPEAT = 240, BPM = 110;
const stage = document.getElementById("stage");
let skipped = 0, begin = 0, s = null, sound = true, audio, said = new Set();

const now = () => (Date.now() - begin) / 1000 + skipped;
const clock = (t) => { const v = Math.max(0, Math.floor(t)); return String(v / 60 | 0).padStart(2, "0") + ":" + String(v % 60).padStart(2, "0"); };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const button = (text, cls, action) => { const b = el("button", cls, text); b.onclick = action; return b; };
const log = (text) => s.log.unshift([now(), text]);

function say(text) {
  if (!sound || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "de-DE";
  speechSynthesis.speak(u);
}
function once(key, text) { if (!said.has(key)) { said.add(key); say(text); } }
function tone(at, high) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = high ? 1100 : 880;
  g.gain.setValueAtTime(.35, at); g.gain.exponentialRampToValueAtTime(.001, at + .06);
  o.connect(g).connect(audio.destination); o.start(at); o.stop(at + .07);
}

function start() {
  audio ??= new AudioContext(); audio.resume();
  begin = Date.now(); skipped = 0; said = new Set();
  s = { phase: "cpr", cycleStart: 0, shocks: 0, adrenaline: [], amio: 0, rhythm: null, log: [], next: audio.currentTime + .1, beats: 0 };
  log("Beginn der Reanimation"); say("Reanimation gestartet. Dreißig zu zwei."); render();
}
function resumeCpr() { s.phase = "cpr"; s.cycleStart = now(); s.beats = 0; s.next = audio.currentTime + .1; render(); }
function analyse() { s.phase = "rhythm"; log("Rhythmusanalyse, Kompressionen pausiert"); render(); }
function rhythm(name, shockable) {
  s.rhythm = shockable; log("Rhythmus: " + name);
  if (shockable) { s.phase = "shock"; say("Schock empfohlen."); render(); } else { say("Kein Schock. Weiter drücken."); resumeCpr(); }
}
function shock() { s.shocks++; log("Schock 200 J"); say("Schock abgegeben. Weiter drücken."); resumeCpr(); }
function adrenaline() { s.adrenaline.push(now()); log("Adrenalin 1 mg"); say("Adrenalin dokumentiert."); render(); }
function amiodarone() { log("Amiodaron " + (s.amio++ ? 150 : 300) + " mg"); say("Amiodaron dokumentiert."); render(); }
function rosc() { s.phase = "rosc"; s.roscAt = now(); log("ROSC"); say("ROSC. Kreislauf wieder da."); render(); }
function rearrest() { log("Erneuter Kreislaufstillstand"); say("Erneuter Stillstand. Weiter drücken."); resumeCpr(); }
function end() { s.phase = "end"; log("Ende"); s.endAt = now(); window.speechSynthesis?.cancel(); render(); }

function adviceAdrenaline() {
  if (s.rhythm === null) return ["nach Analyse"];
  if (s.adrenaline.length) { const left = s.adrenaline.at(-1) + REPEAT - now(); return left > 0 ? ["in " + clock(left + .99)] : ["JETZT GEBEN", true]; }
  return !s.rhythm || s.shocks >= 3 ? ["JETZT GEBEN", true] : ["nach 3. Schock"];
}
function adviceAmiodarone() {
  if (s.amio >= 2) return ["vollständig"];
  if (s.rhythm === null) return ["nach Analyse"];
  if (!s.rhythm) return ["nur bei VF / pVT"];
  return s.shocks >= (s.amio ? 5 : 3) ? ["JETZT GEBEN", true] : ["nach " + (s.amio ? 5 : 3) + ". Schock"];
}

function render() {
  stage.replaceChildren(); stage.className = "";
  if (!s) {
    stage.className = "pick";
    stage.append(button("Reanimation starten", "b-red w6", start));
    return;
  }
  if (s.phase === "rhythm") {
    stage.className = "pick";
    stage.append(button("VF / pVT", "b-red w3", () => rhythm("VF / pVT", true)), button("ROSC", "b-green w3", rosc),
      button("Asystolie", "b-blue w3", () => rhythm("Asystolie", false)), button("PEA", "b-blue w3", () => rhythm("PEA", false)));
    return;
  }
  if (s.phase === "shock") {
    stage.className = "pick";
    stage.append(button("Schock abgegeben (200 J)", "b-red w6", shock),
      button("Kein Schock, weiter drücken", "b-dark w6 low", () => { log("Kein Schock abgegeben"); resumeCpr(); }));
    return;
  }
  stage.className = "run";
  const list = el("ul", "log");
  (s.phase === "end" ? [...s.log].reverse() : s.log).forEach(([t, text]) => { const li = el("li", "", text); li.prepend(el("b", "", clock(t))); list.append(li); });
  if (s.phase === "end") {
    const p = el("div", "panel"), first = s.adrenaline[0];
    p.append(el("div", "mid", "Zusammenfassung"), el("div", "", "Dauer " + clock(s.endAt)), el("div", "", "Schocks: " + s.shocks),
      el("div", "", "Adrenalin: " + s.adrenaline.length + " mg" + (first ? ", erste Gabe nach " + clock(first) : "")),
      el("p", "small", "Die App speichert diese Zusammenfassung als PDF und druckt sie."));
    const again = button("Noch einmal", "b-blue", () => { s = null; render(); });
    const access = el("a", "button", "Zugang beantragen"); access.href = "https://github.com/aetemsy/ReaTakt/issues/new?title=Zugang%20beantragen";
    p.append(again, access);
    const l = el("div", "panel"); l.append(el("div", "mid", "Verlauf"), list);
    stage.append(p, l);
    return;
  }
  const main = el("div", "panel"), grow = el("div", "grow");
  if (s.phase === "rosc") {
    main.classList.add("ok");
    grow.append(el("div", "", "ROSC seit"), Object.assign(el("div", "big"), { id: "count" }));
    main.append(grow, button("Erneuter Stillstand", "b-red", rearrest));
  } else {
    main.id = "main";
    grow.append(Object.assign(el("div"), { id: "label" }), Object.assign(el("div", "big"), { id: "count" }), Object.assign(el("div", "beat", "♥"), { id: "beat" }));
    main.append(grow, button("Rhythmusanalyse", "b-blue", analyse));
  }
  const drugs = el("div", "panel");
  const drug = (name, id, cls, action) => {
    const d = el("div", "panel grow left " + cls); d.id = id;
    d.append(el("div", "", name), el("div", "mid"), button("Gegeben", cls === "violet" ? "b-violet" : "b-orange", action));
    return d;
  };
  if (s.phase === "cpr") drugs.append(drug("Adrenalin 1 mg", "adr", "violet", adrenaline), drug("Amiodaron " + (s.amio ? 150 : 300) + " mg", "ami", "orange", amiodarone));
  else drugs.append(el("p", "", "Medikamente sind bei ROSC pausiert."));
  const side = el("div", "panel"), row = el("div", "row");
  if (s.phase === "cpr") row.append(button("ROSC", "b-green", rosc));
  row.append(button("Ende", "b-dark", end));
  side.append(button("i.v.-Zugang", "b-blue", () => { log("i.v.-Zugang"); render(); }), button("Intubation", "b-blue", () => { log("Intubation"); render(); }), list, row);
  stage.append(main, drugs, side);
  tick();
}

function tick() {
  document.getElementById("total").textContent = s ? clock(s.phase === "end" ? s.endAt : now()) : "00:00";
  if (!s) return;
  const count = document.getElementById("count");
  if (s.phase === "rosc") { count.textContent = clock(now() - s.roscAt); return; }
  if (s.phase !== "cpr") return;
  const left = s.cycleStart + CYCLE - now();
  document.getElementById("main").classList.toggle("due", left <= 0);
  document.getElementById("label").textContent = left > 0 ? "Analyse in" : "JETZT ANALYSE";
  count.textContent = left > 0 ? clock(left + .99) : "+" + clock(-left);
  if (left <= 15 && left > 0) once("pre" + s.cycleStart, "In fünfzehn Sekunden Rhythmusanalyse.");
  if (left <= 0) once("due" + s.cycleStart, "Rhythmusanalyse. Helfer wechseln.");
  for (const [id, advice, name] of [["adr", adviceAdrenaline(), "Adrenalin"], ["ami", adviceAmiodarone(), "Amiodaron"]]) {
    const box = document.getElementById(id);
    box.classList.toggle("now", !!advice[1]);
    box.querySelector(".mid").textContent = advice[0];
    if (advice[1]) once(id + s.adrenaline.length + s.amio, name + " fällig.");
  }
  // Takt 30:2: nach 30 Kompressionen zwei Beatmungen zu je einer Sekunde.
  while (s.next < audio.currentTime + .25) {
    if (s.next < audio.currentTime - 1) s.next = audio.currentTime + .05; // Tab war im Hintergrund
    const breath = s.beats % 32 >= 30;
    if (sound) tone(s.next, breath);
    if (!breath) { const b = document.getElementById("beat"); b.classList.add("on"); setTimeout(() => b.classList.remove("on"), 120); }
    s.next += breath ? 1 : 60 / BPM; s.beats++;
  }
}
document.getElementById("skip").onclick = () => { if (s && s.phase !== "end") { skipped += 30; tick(); } };
document.getElementById("sound").onclick = (e) => {
  sound = !sound; e.target.textContent = sound ? "Ton an" : "Ton aus"; e.target.setAttribute("aria-pressed", sound);
  if (!sound) window.speechSynthesis?.cancel();
};
setInterval(tick, 100);
render();
