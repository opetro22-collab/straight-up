// Тренування по одній вправі: таймер, відпочинок, сигнали.
import { PLAN } from "./data.js";
import { workoutSteps, clock, plural } from "./logic.js";
import { play } from "./figures.js";

// ---- сигнали
let audio;
export function signal(kind, settings) {
  if (settings.vibe) navigator.vibrate?.(kind === "end" ? [180, 80, 260] : 60);
  if (!settings.sound) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume();
  const notes = kind === "end" ? [[880, 0, 0.16], [1320, 0.17, 0.3]] : [[660, 0, 0.1]];
  for (const [freq, at, len] of notes) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + len + 0.02);
  }
}

export function technique(ex) {
  const e = PLAN.exercises[ex];
  return `<ol class="steps">${e.steps.map((s) => `<li>${s}</li>`).join("")}</ol><p class="mistakes"><b>Помилки:</b> ${e.mistakes}</p>`;
}
export const itemName = (item) => (item.id === "cardio" ? item.name : PLAN.exercises[item.ex].name);
export const figureOf = (item) => (item.id === "cardio" ? [item.kind, ""] : [item.ex, item.note || ""]);

/** Відкрити тренування в <dialog>. onItem – вправу зроблено, onFinish – кроки скінчилися, onPain – кнопка «Щось болить». */
export function openPlayer(dialog, { plan, done, settings, onItem, onFinish, onPain }) {
  const steps = workoutSteps(plan, done), finished = { ...done };
  let i = -1, phase = "", endAt = 0, left = 0, total = 0, paused = false, shown = null, stopFig = () => {}, lock = null, figKey = "";

  dialog.innerHTML = `<header class="p-top">
      <button class="icon-btn" data-p="close" aria-label="Закрити тренування"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="segs">${plan.items.map((x) => `<i data-seg="${x.id}"></i>`).join("")}</div>
      <button class="pain-btn" data-p="pain">Щось болить</button>
    </header>
    <div class="p-body"><div class="stage"></div><div class="p-info"></div></div>
    <footer class="p-foot"></footer>`;
  const el = (s) => dialog.querySelector(s);

  const isNew = (n) => !steps.slice(0, n).some((s) => s.type === "work" && s.item.id === steps[n].item.id);
  const nextWork = (n) => steps.slice(n).find((s) => s.type === "work");

  function go(n, carry = false) {
    if (phase === "over") return;
    i = n;
    const s = steps[i];
    if (!s) { finish(); return; }
    paused = false;
    if (s.type === "rest") run("rest", s.secs);
    else if (s.unit === "r") { phase = "reps"; draw(); }
    else if (isNew(i)) { phase = "ready"; draw(); }
    else run("work", s.amount, carry);
  }
  function run(name, secs, carry = false) {
    phase = name;
    total = secs;
    endAt = (carry && endAt ? endAt : Date.now()) + secs * 1000;
    left = secs;
    shown = null;
    draw();
    tick();
  }
  function complete(s) {
    if (!s.last) return;
    finished[s.item.id] = true;
    onItem(s.item.id);
  }
  function tick() {
    if (paused || !["rest", "work", "prep"].includes(phase)) return;
    const ms = endAt - Date.now();
    left = Math.max(0, Math.ceil(ms / 1000));
    const bar = el(".p-bar i");
    if (bar) bar.style.transform = `scaleX(${Math.min(1, Math.max(0, ms / 1000 / total))})`;
    if (left !== shown) {
      const num = el(".p-num");
      if (num) num.textContent = clock(left);
      if (left > 0 && left <= 3 && shown !== null) signal("tick", settings);
      shown = left;
    }
    if (ms > 0) return;
    if (ms > -1500) signal("end", settings);
    const s = steps[i];
    if (phase === "prep") { run("work", s.amount); return; }
    if (phase === "work") complete(s);
    go(i + 1, s.item?.id === "cardio");
  }
  function skipItem(mark) {
    const id = steps[i].item.id;
    if (mark) { finished[id] = true; onItem(id); }
    let n = i;
    while (steps[n] && !(steps[n].type === "work" && steps[n].item.id !== id)) n++;
    go(n);
  }

  function draw() {
    const s = steps[i], work = s.type === "work" ? s : nextWork(i), item = work.item, cardio = item.id === "cardio";
    dialog.dataset.phase = phase;
    for (const seg of dialog.querySelectorAll("[data-seg]")) seg.className = finished[seg.dataset.seg] ? "on" : seg.dataset.seg === item.id ? "now" : "";
    const [fig, note] = cardio ? [work.run ? "run" : "walk", ""] : figureOf(item);
    if (figKey !== fig + note) { figKey = fig + note; stopFig(); stopFig = play(el(".stage"), fig, note); }

    const setLine = [!cardio && item.sets > 1 && `Підхід ${work.set} з ${item.sets}`, work.side].filter(Boolean).join(", ");
    const title = phase === "rest" ? s.label : phase === "prep" ? "Приготуйся" : cardio ? work.label : itemName(item);
    const sub = phase === "rest" ? `Далі: ${cardio ? work.label.toLowerCase() : itemName(item)}${setLine ? `. ${setLine}` : ""}`
      : phase === "prep" ? `${itemName(item)}${work.side ? `, ${work.side}` : ""}` : cardio ? item.text : item.text;
    const number = phase === "reps" ? `${item.amount} ${plural(item.amount, "раз", "рази", "разів")}` : clock(phase === "ready" ? s.amount : left);
    const tech = phase === "ready" || phase === "reps" ? (cardio
      ? `<p class="hint">Не вимикай екран: із погашеним екраном сигнал може не пролунати. Під час руху ти маєш могти сказати ціле речення. Якщо не можеш, сповільнись.</p>`
      : `<details ${work.set === 1 ? "open" : ""}><summary>Як робити</summary>${technique(item.ex)}</details>`) : "";
    el(".p-info").innerHTML = `<h2>${title}</h2><p class="p-sub">${sub}</p>
      <div class="p-count"><span class="p-num" ${phase === "reps" ? "" : 'role="timer"'}>${number}</span>${setLine && phase !== "rest" ? `<span class="p-set">${setLine}</span>` : ""}</div>
      ${["rest", "work", "prep"].includes(phase) ? '<div class="p-bar"><i></i></div>' : ""}${tech}`;
    const main = phase === "ready" ? ["start", "Старт"] : phase === "reps" ? ["done", work.last ? "Вправу зроблено" : "Підхід зроблено"] : phase === "rest" ? ["skip-rest", "Далі"] : ["pause", paused ? "Продовжити" : "Пауза"];
    const extra = phase === "rest" ? (s.secs >= 45 ? ["more", "Ще 15 секунд"] : null) : cardio ? ["already", "Уже зроблено"] : ["skip", "Пропустити вправу"];
    el(".p-foot").innerHTML = `<button class="btn main" data-p="${main[0]}">${main[1]}</button>${extra ? `<button class="btn quiet" data-p="${extra[0]}">${extra[1]}</button>` : ""}`;
    el(".p-body").scrollTop = 0;
  }

  function pause(on) {
    if (on === paused || !["rest", "work", "prep"].includes(phase)) return;
    if (on) left = Math.max(0, (endAt - Date.now()) / 1000);
    else endAt = Date.now() + left * 1000;
    paused = on;
    const b = el('[data-p="pause"]');
    if (b) b.textContent = on ? "Продовжити" : "Пауза";
    dialog.classList.toggle("paused", on);
  }
  const act = {
    close: () => cleanup(false),
    pain: () => { pause(true); onPain(() => pause(false)); },
    start: () => { signal("tick", settings); if (steps[i].item.id === "cardio") run("work", steps[i].amount); else run("prep", 5); },
    done: () => { complete(steps[i]); go(i + 1); },
    pause: () => pause(!paused),
    "skip-rest": () => go(i + 1),
    more: () => { endAt += 15000; total += 15; },
    skip: () => skipItem(false),
    already: () => skipItem(true),
  };
  const onClick = (e) => { const b = e.target.closest("[data-p]"); if (b) act[b.dataset.p](); };
  const wake = async () => { if (document.visibilityState === "visible" && dialog.open) { try { lock = await navigator.wakeLock?.request("screen"); } catch { lock = null; } if (phase === "over") lock?.release?.(); } };
  // Подія close приходить із затримкою (на погашеному екрані – аж після ввімкнення), тож прибираємо за собою одразу
  function finish() { cleanup(true); }
  function cleanup(ended) {
    if (phase === "over") return;
    phase = "over";
    clearInterval(timer);
    stopFig();
    lock?.release?.();
    dialog.removeEventListener("click", onClick);
    dialog.removeEventListener("close", onClose);
    document.removeEventListener("visibilitychange", wake);
    dialog.classList.remove("paused");
    if (dialog.open) dialog.close();
    dialog.innerHTML = "";
    onFinish(ended);
  }
  const onClose = () => cleanup(false);

  dialog.addEventListener("click", onClick);
  document.addEventListener("visibilitychange", wake);
  const timer = setInterval(tick, 200);
  dialog.addEventListener("close", onClose);

  dialog.showModal();
  wake();
  go(0);
}
