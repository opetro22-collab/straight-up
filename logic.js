// Логіка плану без екрана: дати, що робити сьогодні, серія, значки, кроки таймера, звіт.
import { PLAN } from "./data.js";

export const DAY_NAMES = ["Понеділок", "Вівторок", "Середа", "Четвер", "П'ятниця", "Субота", "Неділя"];
export const DAY_SHORT = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];
const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
export const DONE_SHARE = 0.7; // день зараховано, якщо зроблено 70% і більше

export const MEASURES = [
  { k: "wall", name: "Від потилиці до стіни", unit: "см", hint: "Менше – краще" },
  { k: "height", name: "Зріст", unit: "см", hint: "Міряй раз на місяць" },
  { k: "pushups", name: "Віджимання від підлоги", unit: "разів", hint: "Тільки рівні" },
  { k: "plankR", name: "Бокова планка, правий бік", unit: "секунд", hint: "З колін" },
  { k: "plankL", name: "Бокова планка, лівий бік", unit: "секунд", hint: "З колін" },
  { k: "walk6", name: "Швидка ходьба за 6 хвилин", unit: "метрів", hint: "Так, щоб міг говорити" },
  { k: "breath", name: "Дихання заспокоїлось через", unit: "хвилин", hint: "Після ходьби. Менше – краще" },
  { k: "pain", name: "Біль у спині", unit: "з 10", hint: "0 – не болить" },
  { k: "feel", name: "Самопочуття", unit: "з 10", hint: "10 – чудово" },
];

export function newState(start) {
  return { v: 1, start, seq: Array.from({ length: 12 }, (_, i) => i + 1), slots: {}, checks: {}, days: {}, measures: [], settings: { sound: true, vibe: true, time: "18:00" } };
}

// ---- дати: рядки "2026-12-29"
const toUTC = (key) => { const [y, m, d] = key.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const fromUTC = (ms) => new Date(ms).toISOString().slice(0, 10);
export const keyOf = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const addDays = (key, n) => fromUTC(toUTC(key) + n * 864e5);
export const diffDays = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 864e5);
export const weekday = (key) => (new Date(toUTC(key)).getUTCDay() + 6) % 7;
export const mondayOf = (key) => addDays(key, -weekday(key));
export const niceDate = (key) => { const [, m, d] = key.split("-").map(Number); return `${d} ${MONTHS[m - 1]}`; };

export function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}

// ---- розклад
export const weekIndex = (st, key) => Math.floor(diffDays(mondayOf(st.start), key) / 7);
export const lastDay = (st) => addDays(mondayOf(st.start), st.seq.length * 7 - 1);
export const strengthSlots = (st, idx) => st.slots[idx] || [0, 2, 4];
export const dayRecord = (st, key) => st.days[key] || {};

/** Перенести силове на завтра. Наступні силові зсуваються теж, щоб не було двох поспіль. */
export function postpone(st, key) {
  const idx = weekIndex(st, key), d = weekday(key), slots = strengthSlots(st, idx);
  if (!slots.includes(d)) return st;
  const moved = slots.map((s) => (s >= d ? s + 1 : s)).filter((s) => s <= 5);
  return { ...st, slots: { ...st.slots, [idx]: moved }, undo: { idx, slots, key } };
}
export function undoPostpone(st) {
  if (!st.undo) return st;
  const { undo, ...rest } = st;
  return { ...rest, slots: { ...st.slots, [undo.idx]: undo.slots } };
}

/** Повторити тиждень: "again" – цей самий ще раз після нього, "previous" – замість цього попередній. */
export function repeatWeek(st, idx, mode) {
  const seq = [...st.seq];
  if (mode === "previous") seq.splice(idx, 0, seq[idx - 1]);
  else seq.splice(idx + 1, 0, seq[idx]);
  return { ...st, seq };
}
/** Скасувати повтор: прибрати однаковий тиждень одразу після цього. */
export function unrepeat(st, idx) {
  if (st.seq[idx] !== st.seq[idx + 1]) return st;
  return { ...st, seq: st.seq.filter((_, i) => i !== idx + 1) };
}

export function dayPlan(st, key) {
  const idx = weekIndex(st, key);
  if (key < st.start) return { kind: "before", idx, sections: [], items: [] };
  if (idx >= st.seq.length) return { kind: "after", idx, sections: [], items: [] };
  const weekNo = st.seq[idx], week = PLAN.weeks[weekNo], d = weekday(key), rec = dayRecord(st, key);
  const tag = (prefix, rest) => (x) => ({ ...x, id: prefix + x.ex, rest });
  const strength = strengthSlots(st, idx).includes(d);
  const sections = [];
  let cardio = null, minutes;
  if (strength) {
    sections.push({ title: "Розминка", items: week.warmup.map(tag("w", 5)) });
    sections.push({ title: "Основна частина", items: week.main.map(tag("m", 45)) });
    sections.push({ title: "Розтяжка", items: week.cooldown.map(tag("c", 5)) });
    minutes = week.minutes;
  } else {
    sections.push({ title: "База", items: week.base.map(tag("b", 10)) });
    minutes = 12;
    if (d !== 6 && !rec.volley) {
      cardio = { ...week.cardio, id: "cardio" };
      minutes += cardio.min;
      sections.push({ title: cardio.kind === "run" ? "Біг" : "Ходьба", items: [cardio] });
    }
  }
  const measure = d === 6 && week.measure;
  const title = strength ? "Силове" : cardio ? (cardio.kind === "run" ? "База і біг" : "База і ходьба") : rec.volley ? "База і волейбол" : "База";
  return { kind: strength ? "strength" : "base", idx, weekNo, week, title, minutes, sections, cardio, measure, items: sections.flatMap((s) => s.items) };
}

export function share(st, key) {
  const plan = dayPlan(st, key);
  if (!plan.items.length) return 0;
  const done = dayRecord(st, key).done || {};
  return plan.items.filter((i) => done[i.id]).length / plan.items.length;
}

export function status(st, key, today) {
  const kind = dayPlan(st, key).kind;
  if (kind === "before" || kind === "after") return kind;
  const s = share(st, key);
  if (s >= DONE_SHARE) return "done";
  if (key > today) return "future";
  if (s > 0) return "part";
  return key === today ? "today" : "missed";
}

/** Дні поспіль. Один пропуск на тиждень не обриває серію, але й не рахується. */
export function streak(st, today) {
  let n = 0, key = status(st, today, today) === "done" ? today : addDays(today, -1);
  const missed = {};
  while (key >= st.start) {
    const s = status(st, key, today);
    if (s === "done") n++;
    else if (s !== "after") {
      const w = mondayOf(key);
      if (missed[w]) break;
      missed[w] = true;
    }
    key = addDays(key, -1);
  }
  return n;
}

export function weekDays(st, idx) {
  const monday = addDays(mondayOf(st.start), idx * 7);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function stats(st, today) {
  const weeks = st.seq.map((no, idx) => ({ no, idx, days: weekDays(st, idx).map((key) => ({ key, status: status(st, key, today) })) }));
  weeks.forEach((w) => { w.done = w.days.filter((d) => d.status === "done").length; });
  const all = weeks.flatMap((w) => w.days);
  const doneDays = all.filter((d) => d.status === "done");
  return {
    weeks,
    done: doneDays.length,
    strength: doneDays.filter((d) => dayPlan(st, d.key).kind === "strength").length,
    habits: Object.values(st.days).filter((d) => d.habit).length,
    streak: streak(st, today),
  };
}

export function badges(st, today) {
  const s = stats(st, today);
  const habitWeek = s.weeks.some((w) => w.days.filter((d) => dayRecord(st, d.key).habit).length >= 5);
  const volley = Object.entries(st.days).filter(([k, d]) => d.volley && status(st, k, today) === "done").length;
  // тиждень пройдено, якщо він минув і зроблено щонайменше 4 дні
  const passed = (no) => s.weeks.some((w) => w.no === no && w.days[6].key < today && w.done >= 4);
  return [
    { id: "first", name: "Перший крок", how: "Зроби перше заняття", got: s.done >= 1 },
    { id: "week", name: "Тиждень у ритмі", how: "5 днів за один тиждень", got: s.weeks.some((w) => w.done >= 5) },
    { id: "streak7", name: "Сім поспіль", how: "Серія з 7 днів", got: s.streak >= 7 },
    { id: "ten", name: "Десять силових", how: "10 силових тренувань", got: s.strength >= 10 },
    { id: "habit", name: "Звичка тримається", how: "Звичка тижня вийшла 5 днів", got: habitWeek },
    { id: "volley", name: "І на майданчику", how: "База в 5 днів волейболу", got: volley >= 5 },
    { id: "compare", name: "Є з чим порівняти", how: "Запиши заміри двічі", got: st.measures.length >= 2 },
    { id: "half", name: "Половина шляху", how: "Пройди тиждень 6", got: passed(6) },
    { id: "full", name: "Straight Up", how: "Пройди тиждень 12", got: passed(12) },
  ].map((b) => ({ ...b, got: b.got || !!st.earned?.[b.id], date: st.earned?.[b.id] }));
}

/** Записати дату нових значків. Отриманий значок уже не зникає. */
export function award(st, today) {
  const fresh = badges(st, today).filter((b) => b.got && !b.date);
  if (!fresh.length) return { st, fresh };
  return { st: { ...st, earned: { ...st.earned, ...Object.fromEntries(fresh.map((b) => [b.id, today])) } }, fresh };
}

/** Текст нагадування, якщо вчора був пропуск, а сьогодні ще нічого не зроблено. Інакше null. */
export function missedReminder(st, today) {
  const y = addDays(today, -1);
  if (y < st.start || status(st, y, today) === "done" || share(st, today) > 0) return null;
  const plan = dayPlan(st, today);
  if (!plan.items.length) return null;
  return `Вчора був пропуск, наздоганяти не треба. На сьогодні: ${plan.title.toLowerCase()}, ${plan.minutes} ${plural(plan.minutes, "хвилина", "хвилини", "хвилин")}.`;
}

// ---- кроки таймера
export function workoutSteps(plan, done = {}) {
  const steps = [];
  for (const item of plan.items) {
    if (done[item.id]) continue;
    if (item.id === "cardio") { steps.push(...cardioSteps(item)); continue; }
    const bySide = item.sides && (item.unit === "s" || item.ex === 20); // 12 і 13 чергують боки в одному підході
    const sides = bySide ? ["правий бік", "лівий бік"] : [null];
    for (let set = 1; set <= item.sets; set++) {
      sides.forEach((side, si) => {
        steps.push({ type: "work", item, set, side, unit: item.unit, amount: item.amount });
        if (si < sides.length - 1) steps.push({ type: "rest", secs: 5, label: "Зміни бік" });
      });
      steps.push({ type: "rest", secs: item.rest, label: set === item.sets ? "Далі інша вправа" : item.ex === 4 ? "Пересунь валик трохи вище" : "Відпочинок" });
    }
  }
  while (steps.length && steps[steps.length - 1].type === "rest") steps.pop();
  // останній крок кожної вправи позначає її зробленою
  const seen = new Set();
  for (let i = steps.length - 1; i >= 0; i--) {
    const s = steps[i];
    if (s.type === "rest" || seen.has(s.item.id)) continue;
    seen.add(s.item.id);
    s.last = true;
  }
  return steps;
}

function cardioSteps(item) {
  const step = (label, secs, run = false) => ({ type: "work", item, unit: "s", amount: secs, label, run, set: 1 });
  if (item.kind === "walk") return [step(item.name, item.min * 60)];
  const out = [step("Розминка ходьбою", item.warm)];
  for (let i = 1; i <= item.reps; i++) out.push(step(`Легкий біг, ${i} з ${item.reps}`, item.run, true), step("Ходьба", item.walk));
  out.push(step("Заспокойся ходьбою", item.cool));
  return out;
}

export const clock = (secs) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

// ---- нагадування через Google Календар
export function calendarLink(title, details, key, time, minutes, count) {
  const [h, m] = time.split(":").map(Number);
  const end = h * 60 + m + minutes;
  const stamp = (k, mins) => `${addDays(k, Math.floor(mins / 1440)).replaceAll("-", "")}T${String(Math.floor((mins % 1440) / 60)).padStart(2, "0")}${String(mins % 60).padStart(2, "0")}00`;
  const q = new URLSearchParams({ action: "TEMPLATE", text: title, details, dates: `${stamp(key, h * 60 + m)}/${stamp(key, end)}`, recur: `RRULE:FREQ=DAILY;COUNT=${count}` });
  return `https://calendar.google.com/calendar/render?${q}`;
}

// ---- звіт, який можна вставити в чат
export function report(st, today) {
  const s = stats(st, today), idx = weekIndex(st, today), mark = { done: "зроблено", part: "частково", missed: "пропуск", today: "ще ні", future: "–", before: "–", after: "–" };
  const rate = { easy: "легко", ok: "нормально", hard: "важко" };
  const out = [`Звіт Straight Up, ${niceDate(today)}`, `Старт: ${niceDate(st.start)}. Зараз тиждень плану ${st.seq[Math.min(Math.max(idx, 0), st.seq.length - 1)]}.`, `Днів зроблено: ${s.done}, силових: ${s.strength}, серія: ${s.streak}, звичка вийшла днів: ${s.habits}.`];
  for (const w of s.weeks) {
    if (w.days[0].key > today) break;
    out.push("", `Тиждень плану ${w.no}:`);
    for (const d of w.days) {
      if (d.key > today || d.status === "before") continue;
      const r = dayRecord(st, d.key);
      const extra = [r.volley && "волейбол", r.rate && rate[r.rate], r.note && `нотатка: ${r.note}`].filter(Boolean);
      out.push(`${DAY_SHORT[weekday(d.key)]} ${dayPlan(st, d.key).title}: ${mark[d.status]}${extra.length ? ` (${extra.join("; ")})` : ""}`);
    }
  }
  if (st.measures.length) {
    out.push("", "Заміри:");
    for (const m of st.measures) out.push(`${niceDate(m.date)}: ` + MEASURES.filter((x) => m[x.k] != null).map((x) => `${x.name.toLowerCase()} ${m[x.k]} ${x.unit}`).join(", "));
  }
  return out.join("\n");
}

/** Перевірка збереженої копії перед відновленням. */
export function validBackup(x) {
  return !!x && x.v === 1 && /^\d{4}-\d{2}-\d{2}$/.test(x.start) && Array.isArray(x.seq) && x.seq.every((n) => PLAN.weeks[n]) && typeof x.days === "object" && Array.isArray(x.measures) && typeof x.settings === "object";
}
