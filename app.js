// Екрани програми. Кнопки мають data-act="дія", усі дії зібрані в об'єкті actions.
import { PLAN } from "./data.js";
import * as L from "./logic.js";
import { still, play, hero } from "./figures.js";
import { openPlayer, signal, technique, itemName, figureOf } from "./player.js";
import { lineChart, weekBars, num } from "./charts.js";
import { load, save, withDefaults } from "./store.js";

const $ = (s, root = document) => root.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const now = () => L.keyOf(new Date());
const main = $("#main"), nav = $("#nav"), sheet = $("#sheet"), pain = $("#pain"), player = $("#player"), toastBox = $("#toast");

let st = load();
const view = { tab: "today", day: now(), week: null, measure: "wall" };
const daysWord = (n) => L.plural(n, "день", "дні", "днів");
const minWord = (n) => `${n} ${L.plural(n, "хвилина", "хвилини", "хвилин")}`;
const tickIcon = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';

// ---------------------------------------------------------------- збереження
function commit(next, { say, undo } = {}) {
  const prev = st, awarded = L.award(next, now());
  st = awarded.st;
  const ok = save(st);
  render();
  if (!ok) toast("Не вдалося зберегти. Звільни місце на телефоні й спробуй ще раз.");
  else if (say) toast(say, undo && (() => { st = prev; save(st); render(); }));
  else if (awarded.fresh.length && !sheet.open && !player.open) toast(`Новий значок: ${awarded.fresh.map((b) => b.name).join(", ")}`);
}
const patchDay = (key, patch) => ({ ...st, days: { ...st.days, [key]: { ...L.dayRecord(st, key), ...patch } } });
const patchSettings = (patch) => ({ ...st, settings: { ...st.settings, ...patch } });

let toastTimer;
function toast(text, undo) {
  toastBox.innerHTML = `<span>${esc(text)}</span>${undo ? "<button>Скасувати</button>" : ""}`;
  const btn = $("button", toastBox);
  if (btn) btn.onclick = () => { hideToast(); undo(); };
  // поверх відкритого <dialog> видно лише те, що теж у верхньому шарі
  toastBox.hidePopover?.();
  toastBox.showPopover?.();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, undo ? 7000 : 4000);
}
const hideToast = () => toastBox.hidePopover?.();

// ---------------------------------------------------------------- вікно знизу
let sheetView = null, stopSheetFig = () => {};
function openSheet(fn) {
  sheetView = fn;
  drawSheet();
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function drawSheet() {
  if (!sheetView) return;
  stopSheetFig();
  sheet.innerHTML = `<div class="sheet-in">${sheetView()}</div>`;
  const host = $("[data-fig]", sheet);
  stopSheetFig = host ? play(host, isNaN(host.dataset.fig) ? host.dataset.fig : +host.dataset.fig, host.dataset.note) : () => {};
}
sheet.addEventListener("close", () => { if (sheet.open) return; stopSheetFig(); sheetView = null; sheet.innerHTML = ""; });
for (const d of [sheet, pain]) d.addEventListener("click", (e) => { if (e.target === d) d.close(); });

// ---------------------------------------------------------------- екран «Сьогодні»
const tickBtn = (on, act, label, off = false) => `<button class="tick" role="checkbox" aria-checked="${!!on}" data-act="${act}" aria-label="${esc(label)}" ${off ? "disabled" : ""}>${tickIcon}</button>`;
const toggle = (on, act, label, hint = "") => `<button class="switch" role="switch" aria-checked="${!!on}" data-act="${act}"><span>${label}${hint ? `<small>${hint}</small>` : ""}</span><i></i></button>`;

const STATUS = { done: "зроблено", part: "зроблено частково", missed: "пропуск", today: "сьогодні", future: "ще попереду", before: "до старту", after: "після плану" };
const dayCell = (key, cls, act) => {
  const s = L.status(st, key, now());
  return `<button class="${cls} s-${s}${key === now() ? " is-now" : ""}" data-act="${act}" data-key="${key}" ${s === "before" ? "disabled" : ""} aria-label="${L.niceDate(key)}: ${STATUS[s]}">`;
};
const weekStrip = (key) => `<div class="strip">${L.weekDays(st, L.weekIndex(st, key)).map((k) => `${dayCell(k, `day${k === view.day ? " is-open" : ""}`, "day")}<small>${L.DAY_SHORT[L.weekday(k)]}</small><b>${+k.slice(8)}</b></button>`).join("")}</div>`;

function itemRow(item, done, locked) {
  const [fig, note] = figureOf(item);
  return `<li class="row${done ? " is-done" : ""}"><button class="row-main" data-act="open" data-id="${item.id}">${still(fig, note, 1, "thumb")}<span><b>${itemName(item)}</b><small>${item.id === "cardio" ? minWord(item.min) : item.text}</small></span></button>${tickBtn(done, `tick:${item.id}`, `${itemName(item)}: зроблено`, locked)}</li>`;
}
function logForm(key) {
  const rec = L.dayRecord(st, key);
  return `<div class="seg" role="group" aria-label="Наскільки важко було">${[["easy", "Легко"], ["ok", "Нормально"], ["hard", "Важко"]].map(([v, t]) => `<button data-act="rate:${v}" aria-pressed="${rec.rate === v}">${t}</button>`).join("")}</div>
    <label class="field"><span>Нотатка</span><textarea rows="2" maxlength="400" data-note placeholder="Що було важко, яка гумка, як почувався">${esc(rec.note)}</textarea></label>`;
}
const habitRow = (key, week, locked) => `<div class="habit"><p>${week.habit}</p><div class="habit-do"><span>${key === now() ? "Сьогодні вийшло?" : "Того дня вийшло?"}</span>${tickBtn(L.dayRecord(st, key).habit, "habit", "Звичка тижня вийшла", locked)}</div></div>`;

function todayScreen() {
  const key = view.day, plan = L.dayPlan(st, key), rec = L.dayRecord(st, key), isNow = key === now(), locked = key > now();
  if (plan.kind === "before") return beforeScreen();
  if (plan.kind === "after") return afterScreen();
  const done = rec.done || {}, count = plan.items.filter((i) => done[i.id]).length, all = count === plan.items.length;
  const counted = count / plan.items.length >= L.DONE_SHARE, d = L.weekday(key), n = L.streak(st, now());
  const button = locked ? "" : all ? `<button class="btn main" data-act="finish">Записати, як пройшло</button>` : `<button class="btn main" data-act="start">${count ? "Продовжити" : "Почати"}</button>`;
  return `<section class="hero">
      <div class="hero-text">
        <p class="hero-date">${L.DAY_NAMES[d]}, ${L.niceDate(key)}</p>
        <h1>${plan.title}</h1>
        <p class="hero-sub">${counted ? "День зараховано." : `${minWord(plan.minutes)}.`} Тиждень плану ${plan.weekNo}${n ? `, серія ${n} ${daysWord(n)}` : ""}.</p>
        ${button}
      </div>
      <div class="hero-fig" data-hero="${count / plan.items.length}" data-label="${count} з ${plan.items.length}"></div>
    </section>
    ${weekStrip(key)}
    ${isNow ? "" : `<p class="note-line">${locked ? "Цей день ще попереду, можна лише подивитися." : "Можна позначити те, що забув."} <button class="link" data-act="now">До сьогодні</button></p>`}
    ${isNow ? cards(plan, count) : ""}
    ${locked ? "" : `<div class="options">${toggle(rec.volley, "volley", isNow ? "Сьогодні волейбол" : "Був волейбол", plan.kind === "strength" ? "Силове краще зробити до гри" : "Замінює ходьбу або біг")}
      ${isNow && plan.kind === "strength" && !all ? `<button class="btn quiet" data-act="postpone">${d < 5 ? "Перенести силове на завтра" : "Пропустити силове цього тижня"}</button>` : ""}
      ${st.undo?.key === key && plan.kind !== "strength" ? `<button class="btn quiet" data-act="unpostpone">Повернути силове на ${isNow ? "сьогодні" : "цей день"}</button>` : ""}</div>`}
    ${plan.sections.map((s) => `<h2>${s.title}</h2><ul class="rows">${s.items.map((i) => itemRow(i, done[i.id], locked)).join("")}</ul>`).join("")}
    ${plan.measure ? `<h2>Заміри</h2><p class="muted">Сьогодні день замірів. Це займе приблизно 15 хвилин.</p><button class="btn quiet" data-act="measure-form">Записати заміри</button>` : ""}
    <h2>Звичка тижня</h2>${habitRow(key, plan.week, locked)}
    ${count && !locked ? `<h2>Як пройшло</h2>${logForm(key)}` : ""}
    <button class="btn stop" data-act="pain">Щось болить або погано</button>`;
}

function cards(plan, count) {
  const out = [], today = now(), y = L.addDays(today, -1), yStatus = y >= st.start ? L.status(st, y, today) : "done";
  if (plan.weekNo === 3 && !st.ok3) {
    out.push(`<div class="card"><h2>Перевір себе перед тижнем 3</h2><p>Звідси починаються справжні силові. Йди далі, якщо все так:</p><ul class="dots"><li>нічого не болить;</li><li>вправи виходять рівно, без ривків;</li><li>задишка минає за 3 хвилини відпочинку;</li><li>лікарі нічого з цього не забороняли.</li></ul><div class="two"><button class="btn main" data-act="ok3">Усе так</button><button class="btn quiet" data-act="repeat2">Повторити тиждень 2</button></div></div>`);
  }
  if (yStatus === "missed" && !count) {
    const yPlan = L.dayPlan(st, y), move = yPlan.kind === "strength" && L.weekday(y) < 5;
    out.push(`<div class="card"><h2>Учора був пропуск</h2><p>${L.streak(st, today) ? "Серія ціла: один пропуск на тиждень пробачається. " : ""}Подвійного сьогодні не роби, вистачить плану на день.</p>${move ? `<button class="btn quiet" data-act="move-yesterday">Зробити вчорашнє силове сьогодні</button>` : ""}</div>`);
  }
  if (!st.measures.length) out.push(`<div class="card"><h2>Запиши, з чого починаєш</h2><p>Через 4 тижні побачиш, що змінилося. Це займе приблизно 15 хвилин, можна й завтра.</p><button class="btn quiet" data-act="measure-form">Записати заміри</button></div>`);
  if (plan.week.easy) out.push(`<p class="note-line">Цей тиждень легший навмисно: м'язи відновлюються. Додавати не треба.</p>`);
  return out.join("");
}

function beforeScreen() {
  const left = L.diffDays(now(), st.start), first = L.dayPlan(st, st.start);
  return `<section class="hero"><div class="hero-text"><p class="hero-date">Старт ${L.niceDate(st.start)}</p><h1>${left === 1 ? "Починаємо завтра" : `Ще ${left} ${daysWord(left)}`}</h1><p class="hero-sub">Перший день: ${first.title.toLowerCase()}, ${minWord(first.minutes)}.</p><button class="btn main" data-act="start-now">Почати сьогодні</button></div><div class="hero-fig" data-hero="0" data-label="старт"></div></section>
    <h2>Що підготувати</h2><ul class="dots"><li>килимок або складену ковдру;</li><li>рушник, скручений у валик 8–10 см завтовшки;</li><li>зелену довгу гумку й короткі гумки;</li><li>стілець біля стіни.</li></ul>
    <h2>Вправи першого дня</h2><ul class="rows">${first.items.map((i) => itemRow(i, false, true)).join("")}</ul>`;
}
function afterScreen() {
  const s = L.stats(st, now());
  return `<section class="hero"><div class="hero-text"><p class="hero-date">План пройдено</p><h1>12 тижнів позаду</h1><p class="hero-sub">Зроблено ${s.done} ${daysWord(s.done)}, силових ${s.strength}.</p><button class="btn main" data-act="report">Скопіювати звіт</button></div><div class="hero-fig" data-hero="1" data-label="усе"></div></section>
    <p>Запиши заміри, скопіюй звіт і встав його в чат із Claude: так можна скласти наступний план.</p><button class="btn quiet" data-act="measure-form">Записати заміри</button>`;
}

// ---------------------------------------------------------------- екран «План»
function planScreen() {
  const s = L.stats(st, now()), cur = L.weekIndex(st, now());
  return `<h1>План</h1><p class="muted">${L.niceDate(st.start)} – ${L.niceDate(L.lastDay(st))}. Натисни номер тижня, щоб побачити вправи.</p>
    <div class="cal"><div class="cal-row head"><span></span>${L.DAY_SHORT.map((d) => `<span>${d}</span>`).join("")}</div>
    ${s.weeks.map((w) => `<div class="cal-row${w.idx === cur ? " cur" : ""}"><button class="wk" data-act="week:${w.idx}" aria-expanded="${view.week === w.idx}" aria-label="Тиждень ${w.no}, подробиці">${w.no}</button>${w.days.map((d) => `${dayCell(d.key, "cell", "day")}${+d.key.slice(8)}</button>`).join("")}</div>${view.week === w.idx ? weekInfo(w, cur) : ""}`).join("")}</div>
    <ul class="legend"><li><i class="s-done"></i>зроблено</li><li><i class="s-part"></i>частково</li><li><i class="s-missed"></i>пропуск</li><li><i class="is-now"></i>сьогодні</li></ul>`;
}
function weekInfo(w, cur) {
  const week = PLAN.weeks[w.no], twin = st.seq[w.idx + 1] === w.no;
  const act = w.idx < cur ? "" : twin ? `<button class="btn quiet" data-act="unrepeat:${w.idx}">Не повторювати цей тиждень</button>` : w.idx === cur ? `<button class="btn quiet" data-act="repeat:${w.idx}">Повторити цей тиждень ще раз</button>` : "";
  return `<div class="week-info"><h2>${week.title}</h2><p class="muted">Силове тричі на тиждень, приблизно ${minWord(week.minutes)}. ${week.cardio.name}, ${minWord(week.cardio.min)}.</p><ul class="plain">${week.main.map((m) => `<li><b>${PLAN.exercises[m.ex].name}</b><small>${m.text}</small></li>`).join("")}</ul><p><b>Звичка:</b> ${week.habit}</p>${act}</div>`;
}

// ---------------------------------------------------------------- екран «Прогрес»
const BADGE_FIG = { first: ["walk", 1], week: ["run", 0], streak7: [5, 1], ten: [8, 1], habit: [7, 1], volley: ["cheer", 1], compare: [2, 1], half: [16, 1], full: ["cheer", 1] };
function progressScreen() {
  const s = L.stats(st, now()), list = L.badges(st, now()), got = list.filter((b) => b.got).length;
  return `<h1>Прогрес</h1>
    <dl class="tiles"><div><dt>Серія</dt><dd>${s.streak}<small>${daysWord(s.streak)}</small></dd></div><div><dt>Зроблено</dt><dd>${s.done}<small>${daysWord(s.done)}</small></dd></div><div><dt>Силових</dt><dd>${s.strength}</dd></div><div><dt>Звичка вийшла</dt><dd>${s.habits}<small>${L.plural(s.habits, "раз", "рази", "разів")}</small></dd></div></dl>
    <p class="muted small">День зараховується, якщо зроблено 70% вправ. Один пропуск на тиждень серію не обриває.</p>
    <h2>Заміри</h2>${measuresBlock()}
    <h2>Дні за тижнями</h2><figure><figcaption class="readout" aria-live="polite">Зроблених днів за кожен тиждень, з 7</figcaption>${weekBars(s.weeks.map((w) => ({ name: `Тиждень ${w.no}`, short: String(w.no), done: w.done })))}</figure>
    <h2>Значки, ${got} з ${list.length}</h2><ul class="badges">${list.map((b) => `<li class="${b.got ? "got" : ""}">${still(BADGE_FIG[b.id][0], "", BADGE_FIG[b.id][1], "badge")}<b>${b.name}</b><small>${b.got ? L.niceDate(b.date || now()) : b.how}</small></li>`).join("")}</ul>`;
}
function measuresBlock() {
  const all = [...st.measures].sort((a, b) => (a.date < b.date ? -1 : 1));
  const button = '<button class="btn quiet" data-act="measure-form">Записати заміри</button>';
  if (!all.length) return `<p>Тут з'явиться графік. Перший запис покаже, з чого ти починаєш, другий – що змінилося.</p>${button}`;
  const m = L.MEASURES.find((x) => x.k === view.measure), points = all.filter((x) => x[m.k] != null).map((x) => ({ t: L.diffDays(all[0].date, x.date), v: Number(x[m.k]), label: L.niceDate(x.date) }));
  return `<div class="chips" role="group" aria-label="Який замір показати">${L.MEASURES.map((x) => `<button data-act="pick:${x.k}" aria-pressed="${x.k === m.k}">${x.name}</button>`).join("")}</div>
    <figure><figcaption class="readout" aria-live="polite">${m.name}, ${m.unit}. ${m.hint}</figcaption>${points.length ? lineChart(points, m.name, m.unit) : '<p class="muted">Цього заміру ще немає.</p>'}</figure>
    ${points.length === 1 ? '<p class="muted small">Потрібен ще один замір, щоб побачити зміну. Наступний – у неділю тижня 4, 8 або 12.</p>' : ""}
    <details><summary>Усі записи таблицею</summary><div class="scroll"><table><thead><tr><th>Замір</th>${all.map((x) => `<th><button class="link" data-act="measure-form:${esc(x.date)}">${L.niceDate(x.date)}</button></th>`).join("")}</tr></thead><tbody>${L.MEASURES.map((r) => `<tr><th>${r.name}, ${r.unit}</th>${all.map((x) => `<td>${x[r.k] == null ? "–" : num(x[r.k])}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="muted small">Натисни дату, щоб виправити запис.</p></details>${button}`;
}
function measureForm(date) {
  const old = st.measures.find((m) => m.date === date) || {};
  return () => `<h2>Заміри, ${L.niceDate(date)}</h2><p class="muted">Заповни те, що поміряв. Решту лиши порожньою.</p><form data-measure="${esc(date)}">${L.MEASURES.map((m) => `<label class="field inline"><span>${m.name}<small>${m.hint}</small></span><input name="${m.k}" inputmode="decimal" autocomplete="off" maxlength="6" value="${old[m.k] == null ? "" : num(old[m.k])}"><em>${m.unit}</em></label>`).join("")}<p class="error" role="alert" hidden></p><div class="two"><button class="btn main">Зберегти</button><button type="button" class="btn quiet" data-act="close-sheet">Закрити</button></div>${old.date ? `<button type="button" class="btn quiet" data-act="measure-del:${esc(date)}">Видалити цей запис</button>` : ""}</form>`;
}

// ---------------------------------------------------------------- екран «Ще»
function moreScreen() {
  const s = st.settings, from = now() > st.start ? now() : st.start, count = Math.max(1, L.diffDays(from, L.lastDay(st)) + 1);
  const cal = L.calendarLink("Straight Up: вправи на сьогодні", "Відкрий Straight Up на телефоні й зроби план на день.", from, s.time, 30, count);
  return `<h1>Ще</h1>
    <h2>Нагадування</h2>
    <label class="field inline"><span>Час щоденного нагадування</span><input type="time" data-set="time" value="${esc(s.time)}"></label>
    <a class="btn main" href="${esc(cal)}" target="_blank" rel="noopener">Додати в Google Календар</a>
    <p class="muted small">Відкриється календар із готовою подією. Перевір, що повтор стоїть «Щодня», і натисни «Зберегти». Силове не став за годину до сну.</p>
    ${toggle(s.missed, "missed", "Нагадати, якщо пропустив день", "Працює лише у встановленій програмі. Коли показати, вирішує Chrome, тому інколи не приходить")}
    <h2>Сигнали таймера</h2>${toggle(s.sound, "set:sound", "Звук")}${toggle(s.vibe, "set:vibe", "Вібрація")}<button class="btn quiet" data-act="test-signal">Перевірити сигнал</button>
    <h2>Звіт для Claude</h2><p class="muted">Встав його в чат, щоб підправити план: що зроблено, наскільки було важко, нотатки й заміри.</p><button class="btn quiet" data-act="report">Скопіювати звіт</button>
    <h2>Копія записів</h2><p class="muted">Записи є лише на цьому телефоні. Раз на місяць зберігай копію: якщо очистити дані Chrome, вони зникнуть.</p><div class="two"><button class="btn quiet" data-act="backup">Зберегти у файл</button><label class="btn quiet">Відновити з файлу<input type="file" accept="application/json,.json" data-restore hidden></label></div>
    <h2>Дата старту</h2><label class="field inline"><span>План рахується від тижня з цією датою</span><input type="date" data-set="start" value="${st.start}"></label>
    <h2>Безпека</h2><p class="muted">Програма не замінює лікаря.</p><button class="btn quiet" data-act="pain">Коли треба зупинитися</button>`;
}
const PAIN = `<div class="sheet-in"><h2>Зупинись</h2><p><b>Поклич швидку, 103, якщо:</b></p><ul class="dots"><li>ти знепритомнів;</li><li>болить у грудях під час навантаження;</li><li>раптово з'явився гострий біль у грудях і важко дихати;</li><li>задихаєшся, коли просто сидиш.</li></ul><p><b>Закінчи на сьогодні й скажи дорослим, якщо:</b></p><ul class="dots"><li>з'явився гострий біль;</li><li>крутиться голова або темніє в очах;</li><li>серце б'ється з перебоями;</li><li>задишка не минає за 3 хвилини;</li><li>німіють руки або ноги.</li></ul><p>Якщо це повторилося, спершу до лікаря, потім до вправ.</p><div class="two"><a class="btn main" href="tel:103">Подзвонити 103</a><button class="btn quiet" data-act="pain-close">Закрити</button></div></div>`;

// ---------------------------------------------------------------- перший запуск
const monday = () => L.addDays(L.mondayOf(now()), 7);
function welcome() {
  view.start ??= L.weekday(now()) <= 2 ? now() : monday();
  const opts = L.weekday(now()) === 0 ? [[now(), "Сьогодні"], [monday(), "Наступний понеділок"]] : [[now(), "Сьогодні"], [monday(), "Понеділок"]];
  return `<section class="hero tall"><div class="hero-text"><h1>Straight Up</h1><p class="hero-sub">12 тижнів вправ для рівної постави, від 12 хвилин на день. Фігура випрямляється разом із тим, що ти зробив.</p></div><div class="hero-fig" data-hero="1" data-label="ти"></div></section>
    <h2>Коли починаємо?</h2><div class="seg big">${opts.map(([k, t]) => `<button data-act="choose:${k}" aria-pressed="${view.start === k}">${t}<small>${L.niceDate(k)}</small></button>`).join("")}</div>
    <label class="field inline"><span>Або інша дата</span><input type="date" data-choose min="${now()}" value="${view.start}"></label>
    <h2>Домовмося</h2><ul class="dots"><li>Силове роби, коли поруч є дорослий, який дивиться на техніку.</li><li>Якщо болить, крутиться голова або не можеш віддихатися, зупинись і скажи дорослим.</li><li>Записи лишаються на цьому телефоні.</li></ul>
    <button class="btn main wide" data-act="begin">Почати з ${L.niceDate(view.start)}</button>`;
}

// ---------------------------------------------------------------- малювання
let lastHero = { key: "", t: 0 }, stopHero = () => {};
function render() {
  const y = scrollY, screens = { today: todayScreen, plan: planScreen, progress: progressScreen, more: moreScreen };
  nav.hidden = !st;
  main.innerHTML = st ? screens[view.tab]() : welcome();
  for (const b of nav.querySelectorAll("button")) b.setAttribute("aria-current", b.dataset.act === `tab:${view.tab}` ? "page" : "false");
  stopHero();
  const host = $("[data-hero]");
  if (host) {
    const t = +host.dataset.hero, key = st ? view.day : "welcome";
    stopHero = hero(host, lastHero.key === key ? lastHero.t : 0, t, host.dataset.label);
    lastHero = { key, t };
  } else stopHero = () => {};
  scrollTo(0, y);
  if (sheet.open) drawSheet();
}
function goTab(tab) {
  view.tab = tab;
  render();
  scrollTo(0, 0);
  main.classList.remove("enter");
  void main.offsetWidth; // без цього анімація не почнеться спочатку
  main.classList.add("enter");
}

// ---------------------------------------------------------------- дії
function finishView(key) {
  const earned = L.badges(st, now()).filter((b) => b.date === now());
  return () => {
    const n = L.streak(st, now()), plan = L.dayPlan(st, key);
    return `<div class="cheer" data-fig="cheer" data-note=""></div><h2>${key === now() ? "На сьогодні все" : "День зроблено"}</h2><p class="muted">Серія: ${n} ${daysWord(n)}.${earned.length ? ` Новий значок: ${earned.map((b) => b.name).join(", ")}.` : ""}</p><p><b>Наскільки важко було?</b></p>${logForm(key)}<p><b>Звичка тижня</b></p>${habitRow(key, plan.week, false)}<button class="btn main wide" data-act="close-sheet">Готово</button>`;
  };
}
function exerciseSheet(item, key) {
  return () => {
    const done = L.dayRecord(st, key).done?.[item.id], [fig, note] = figureOf(item), cardio = item.id === "cardio", locked = key > now() || key < st.start;
    return `<div class="sheet-fig" data-fig="${fig}" data-note="${esc(note)}"></div><h2>${itemName(item)}</h2><p class="muted">${item.text}</p>${cardio ? "<p>Під час руху ти маєш могти сказати ціле речення. Якщо не можеш, сповільнись.</p>" : `<p>${PLAN.exercises[item.ex].why}</p>${technique(item.ex)}`}<div class="two">${locked ? "" : `<button class="btn main" data-act="tick:${item.id}" data-close="1">${done ? "Зняти позначку" : "Вправу зроблено"}</button>`}<button class="btn quiet" data-act="close-sheet">Закрити</button></div>`;
  };
}
async function askMissed() {
  if (st.settings.missed) {
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.periodicSync?.unregister("missed").catch(() => {});
    commit(patchSettings({ missed: false }));
    return;
  }
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!("Notification" in window) || !reg?.periodicSync) { toast("Цей браузер так не вміє. Встанови програму на телефон через Chrome або користуйся календарем."); return; }
  if ((await Notification.requestPermission()) !== "granted") { toast("Сповіщення заборонені. Дозволь їх у налаштуваннях Chrome для цієї програми."); return; }
  try { await reg.periodicSync.register("missed", { minInterval: 12 * 36e5 }); } catch { toast("Chrome поки не дозволив. Встанови програму, покористуйся кілька днів і ввімкни ще раз."); return; }
  commit(patchSettings({ missed: true }), { say: "Нагадування про пропуск увімкнено" });
}

const actions = {
  tab: (t) => { if (t === "today") view.day = now(); goTab(t); },
  day: (_, b) => { view.day = b.dataset.key; if (view.tab === "today") render(); else goTab("today"); },
  now: () => { view.day = now(); render(); scrollTo(0, 0); },
  open: (id) => { const item = (st.start > view.day ? L.dayPlan(st, st.start) : L.dayPlan(st, view.day)).items.find((x) => x.id === id); openSheet(exerciseSheet(item, view.day)); },
  tick: (id, b) => {
    const done = { ...L.dayRecord(st, view.day).done }, on = !done[id];
    if (on) done[id] = true; else delete done[id];
    if (on && st.settings.vibe) navigator.vibrate?.(25);
    if (b.dataset.close) sheet.close();
    commit(patchDay(view.day, { done }));
    if (on && L.share(st, view.day) === 1) openSheet(finishView(view.day));
  },
  start: () => {
    const key = view.day;
    openPlayer(player, {
      plan: L.dayPlan(st, key), done: L.dayRecord(st, key).done || {}, settings: st.settings,
      onItem: (id) => commit(patchDay(key, { done: { ...L.dayRecord(st, key).done, [id]: true } })),
      onPain: (after) => { pain.innerHTML = PAIN; pain.addEventListener("close", after, { once: true }); pain.showModal(); },
      onFinish: (ended) => {
        if (ended && L.share(st, key) >= L.DONE_SHARE) openSheet(finishView(key));
        else if (L.share(st, key) > 0) toast("Зроблене збережено. Продовжиш, коли захочеш.");
      },
    });
  },
  finish: () => openSheet(finishView(view.day)),
  rate: (v) => commit(patchDay(view.day, { rate: v })),
  habit: () => commit(patchDay(view.day, { habit: !L.dayRecord(st, view.day).habit })),
  volley: () => commit(patchDay(view.day, { volley: !L.dayRecord(st, view.day).volley })),
  postpone: () => { const last = L.weekday(view.day) >= 5; commit(L.postpone(st, view.day), { say: last ? "Силове цього тижня пропускаємо. Сьогодні база" : "Силове тепер завтра. Сьогодні база", undo: true }); },
  unpostpone: () => commit(L.undoPostpone(st), { say: "Силове повернулося" }),
  "move-yesterday": () => commit(L.postpone(st, L.addDays(now(), -1)), { say: "Сьогодні силове", undo: true }),
  ok3: () => commit({ ...st, ok3: true }),
  repeat2: () => commit(L.repeatWeek(st, L.weekIndex(st, now()), "previous"), { say: "Повторюємо тиждень 2, план посунувся на тиждень", undo: true }),
  week: (i) => { view.week = view.week === +i ? null : +i; render(); },
  repeat: (i) => commit(L.repeatWeek(st, +i, "again"), { say: "Наступний тиждень буде таким самим", undo: true }),
  unrepeat: (i) => commit(L.unrepeat(st, +i), { say: "Повтор прибрано", undo: true }),
  pick: (k) => { view.measure = k; const left = $(".chips").scrollLeft; render(); $(".chips").scrollLeft = left; },
  "measure-form": (date) => openSheet(measureForm(date || now())),
  "measure-del": (date) => { sheet.close(); commit({ ...st, measures: st.measures.filter((m) => m.date !== date) }, { say: "Запис видалено", undo: true }); },
  "close-sheet": () => sheet.close(),
  set: (k) => commit(patchSettings({ [k]: !st.settings[k] })),
  missed: askMissed,
  "test-signal": () => signal("end", st.settings),
  report: async () => {
    const text = L.report(st, now());
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch { ok = false; }
    openSheet(() => `<h2>${ok ? "Звіт скопійовано" : "Скопіюй звіт"}</h2><p class="muted">${ok ? "Відкрий чат із Claude і встав його. Ось що там написано:" : "Затисни текст, вибери «Вибрати все» і «Копіювати»."}</p><pre class="report">${esc(text)}</pre><button class="btn main wide" data-act="close-sheet">Закрити</button>`);
  },
  backup: () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], { type: "application/json" }));
    a.download = `straight-up-${now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast("Копію збережено в «Завантаження»");
  },
  pain: () => { pain.innerHTML = PAIN; pain.showModal(); },
  "pain-close": () => pain.close(),
  choose: (k) => { view.start = k; render(); },
  begin: () => { view.day = now(); st = L.newState(view.start); navigator.storage?.persist?.(); commit(st); scrollTo(0, 0); },
  "start-now": () => { view.day = now(); commit({ ...st, start: now() }); },
};

document.addEventListener("click", (e) => {
  const mark = e.target.closest(".mark");
  if (mark) showTip(mark);
  const b = e.target.closest("[data-act]");
  if (!b || b.disabled) return;
  const [name, ...arg] = b.dataset.act.split(":");
  actions[name](arg.join(":") || b.dataset.id, b);
});
function showTip(mark) {
  const fig = mark.closest("figure");
  fig.querySelectorAll(".mark.on").forEach((m) => m.classList.remove("on"));
  mark.classList.add("on");
  $(".readout", fig).textContent = mark.dataset.tip;
}
document.addEventListener("pointerover", (e) => { const m = e.target.closest?.(".mark"); if (m && e.pointerType === "mouse") showTip(m); });
document.addEventListener("focusin", (e) => { const m = e.target.closest?.(".mark"); if (m) showTip(m); });

document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.matches("[data-note]")) { st = patchDay(view.day, { note: t.value.trim() }); if (!save(st)) toast("Не вдалося зберегти нотатку."); } // без перемальовування, щоб не збити дотик
  else if (t.matches("[data-choose]") && t.value) { view.start = t.value < now() ? now() : t.value; render(); }
  else if (t.matches('[data-set="time"]') && t.value) commit(patchSettings({ time: t.value }));
  else if (t.matches('[data-set="start"]')) { if (t.value) { view.day = now(); commit({ ...st, start: t.value }, { say: `Старт: ${L.niceDate(t.value)}`, undo: true }); } }
  else if (t.matches("[data-restore]") && t.files[0]) {
    let copy = null;
    try { copy = JSON.parse(await t.files[0].text()); } catch { /* покажемо повідомлення нижче */ }
    if (!L.validBackup(copy)) { toast("Це не копія Straight Up. Вибери файл straight-up-….json."); t.value = ""; return; }
    view.day = now();
    commit(withDefaults(copy), { say: "Записи відновлено з копії", undo: true });
  }
});
document.addEventListener("submit", (e) => {
  const f = e.target.closest("[data-measure]");
  if (!f) return;
  e.preventDefault();
  const rec = { date: f.dataset.measure }, bad = [];
  for (const m of L.MEASURES) {
    const raw = f.elements[m.k].value.trim().replace(",", ".");
    if (!raw) continue;
    const v = Number(raw);
    if (Number.isFinite(v) && v >= 0 && (m.unit !== "з 10" || v <= 10)) rec[m.k] = v; else bad.push(m.name);
  }
  const err = $(".error", f);
  if (bad.length || Object.keys(rec).length === 1) {
    err.hidden = false;
    err.textContent = bad.length ? `Перевір: ${bad.join(", ")}. Потрібне число${bad.some((n) => /Біль|Самопочуття/.test(n)) ? ", для болю й самопочуття від 0 до 10" : ""}.` : "Впиши хоча б один замір.";
    return;
  }
  sheet.close();
  commit({ ...st, measures: [...st.measures.filter((m) => m.date !== rec.date), rec] }, { say: "Заміри збережено" });
});

// новий день настав, поки програма була відкрита у фоні
let seenDay = now();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || now() === seenDay) return;
  if (view.day === seenDay && !player.open) view.day = now();
  seenDay = now();
  if (!player.open) render();
});

render();
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
if ("serviceWorker" in navigator && (!local || location.search.includes("sw"))) navigator.serviceWorker.register("sw.js", { type: "module" }).catch(() => {}); // без нього програма працює, лише не офлайн
