// Рухомі схеми вправ. Поза = точки тіла; лікті й коліна рахуються самі, щоб довжина рук і ніг не змінювалась.
const C = { skin: "#EEF3F1", far: "#7F959F", kit: "#FF7A1A", kitFar: "#B9540C", shorts: "#2F6F8A", prop: "#33505D", line: "#4B6875", green: "#9BB04F" };
const LOOP = { "бежева": "#D9C2B4", "бузкова": "#E6A6DC", "рожева": "#EE6F97" };
const FLOOR = 144;

const lerp = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : typeof a === "number" && typeof b === "number" ? a + (b - a) * t : a);
const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] == null ? a[k] : lerp(a[k], b[k] ?? a[k], t)]));
const r1 = (n) => Math.round(n * 10) / 10;
const pt = (p) => `${r1(p[0])} ${r1(p[1])}`;

function joint(a, b, l1, l2, s) {
  if (Array.isArray(s)) return s;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.1), l1 + l2 - 0.1);
  const ang = Math.atan2(dy, dx) + s * Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  return [a[0] + l1 * Math.cos(ang), a[1] + l1 * Math.sin(ang)];
}
const seg = (points, color, w) => `<path d="M${points.map(pt).join("L")}" stroke="${color}" stroke-width="${w}"/>`;
const arm = (sho, [hand, s], skin, kit) => {
  const el = joint(sho, hand, 20, 19, s), cuff = lerp(sho, el, 0.55);
  return seg([sho, el, hand], skin, 7.5) + seg([sho, cuff], kit, 9);
};
const leg = (hip, [foot, s], skin, toe) => {
  const kn = joint(hip, foot, 27, 27, s), cuff = lerp(hip, kn, 0.6);
  return seg([hip, kn, foot], skin, 9) + seg([foot, [foot[0] + toe[0], foot[1] + toe[1]]], skin, 7) + seg([hip, cuff], C.shorts, 11.5);
};
const head = ([x, y], nose) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="9.2" fill="${C.skin}" stroke="none"/>` +
  (nose == null ? "" : `<circle cx="${r1(x + 9.4 * Math.cos((nose * Math.PI) / 180))}" cy="${r1(y + 9.4 * Math.sin((nose * Math.PI) / 180))}" r="2.3" fill="${C.skin}" stroke="none"/>`);

function side(p, toe = [8, 0]) {
  const mid = lerp(p.sho, p.hip, 0.5), dx = p.hip[0] - p.sho[0], dy = p.hip[1] - p.sho[1], n = Math.hypot(dx, dy);
  const ctrl = [mid[0] - (dy / n) * (p.c || 0), mid[1] + (dx / n) * (p.c || 0)];
  const torso = `<path d="M${pt(p.sho)}Q${pt(ctrl)} ${pt(p.hip)}" stroke="${C.kit}" stroke-width="15"/>`;
  return (p.lF ? leg(p.hip, p.lF, C.far, p.toeF || toe) : "") + (p.aF ? arm(p.sho, p.aF, C.far, C.kitFar) : "") +
    seg([p.sho, p.head], C.skin, 6.5) + torso + (p.lN ? leg(p.hip, p.lN, C.skin, p.toeN || toe) : "") +
    head(p.head, p.nose) + (p.aN ? arm(p.sho, p.aN, C.skin, C.kit) : "");
}
function front(p) {
  const x = 120, L = [x - 14, p.sho], R = [x + 14, p.sho], hl = [x - 7, p.hip], hr = [x + 7, p.hip];
  return seg([hl, [x - 9, 138]], C.skin, 9) + seg([hr, [x + 9, 138]], C.skin, 9) + seg([hl, [x - 8, p.hip + 20]], C.shorts, 12) + seg([hr, [x + 8, p.hip + 20]], C.shorts, 12) +
    seg([[x, p.sho], [x, p.sho - 14]], C.skin, 7) + `<path d="M${pt(L)}L${pt(R)}L${pt(hr)}L${pt(hl)}Z" fill="${C.kit}" stroke="${C.kit}" stroke-width="9"/>` +
    head([x, p.sho - 22], null) + arm(L, p.aL, C.skin, C.kit) + arm(R, p.aR, C.skin, C.kit);
}

// ---- предмети
const floor = `<path d="M8 ${FLOOR}H232" stroke="${C.line}" stroke-width="2"/>`;
const mat = `<path d="M22 ${FLOOR}H218" stroke="${C.prop}" stroke-width="5"/>`;
const door = `<path d="M218 8V${FLOOR}" stroke="${C.prop}" stroke-width="7" stroke-linecap="butt"/>`;
const band = (a, b) => `<path d="M${pt(a)}L${pt(b)}" stroke="${C.green}" stroke-width="${r1(5 - Math.min(Math.hypot(a[0] - b[0], a[1] - b[1]) / 60, 2.4))}"/><circle cx="${a[0]}" cy="${a[1]}" r="3.5" fill="${C.green}" stroke="none"/>`;
const arrow = (x1, y1, x2, y2) => {
  const a = Math.atan2(y2 - y1, x2 - x1), w = (d) => [x2 - 5 * Math.cos(a + d), y2 - 5 * Math.sin(a + d)];
  return `<path d="M${x1} ${y1}L${x2} ${y2}M${pt(w(0.6))}L${x2} ${y2}L${pt(w(-0.6))}" stroke="${C.kit}" stroke-width="2.4"/>`;
};
const table = (x, y) => `<path d="M${x} ${y}H232M${x + 14} ${y}V${FLOOR}M222 ${y}V${FLOOR}" stroke="${C.prop}" stroke-width="6"/>`;
const chair = `<path d="M54 74V${FLOOR}M54 119H88V${FLOOR}" stroke="${C.prop}" stroke-width="5"/>`;
const bell = ([x, y]) => `<path d="M${r1(x - 7)} ${r1(y + 3)}H${r1(x + 7)}" stroke="${C.line}" stroke-width="4"/><path d="M${r1(x - 8)} ${r1(y - 1)}v8M${r1(x + 8)} ${r1(y - 1)}v8" stroke="${C.green}" stroke-width="5"/>`;
const loopOf = (note = "") => Object.entries(LOOP).find(([k]) => note.includes(k))?.[1];
/** Коротка гумка трохи вище коліна */
const mini = (p, note) => {
  const color = loopOf(note);
  if (!color) return "";
  const kn = joint(p.hip, p.lN[0], 27, 27, p.lN[1]), a = lerp(p.hip, kn, 0.72), n = [(kn[1] - p.hip[1]) / 27, -(kn[0] - p.hip[0]) / 27];
  return `<path d="M${pt([a[0] - n[0] * 6, a[1] - n[1] * 6])}L${pt([a[0] + n[0] * 6, a[1] + n[1] * 6])}" stroke="${color}" stroke-width="6"/>`;
};

// ---- планка: пряме тіло від носків A під кутом th
const plank = (A, th) => { const c = Math.cos((th * Math.PI) / 180), s = Math.sin((th * Math.PI) / 180), at = (d) => [A[0] + d * c, A[1] - d * s]; return { hip: at(54), sho: at(98), head: [A[0] + 113 * c, A[1] - 113 * s - 2], nose: 60 - th, lN: [A, -1], toeN: [5, 3], toeF: [5, 3] }; };
const pushup = (A, up, down, hand, prop) => {
  const mk = (th) => ({ ...plank(A, th), aN: [hand, 1], aF: [[hand[0] + 3, hand[1]], 1] });
  return { a: mk(up), b: mk(down), back: prop };
};

const doorStand = { hip: [92, 86], head: [95, 25], nose: 0, lN: [[101, 138], -1], lF: [[84, 138], -1] };
const quad = { hip: [90, 110], sho: [134, 102], head: [152, 97], nose: 45, c: 0, lN: [[63, 138], -1], lF: [[63, 138], -1], aN: [[135, 139], 1], aF: [[138, 139], 1], toeN: [-7, 1], toeF: [-7, 1] };

// time: [затримка на початку, туди, затримка в кінці, назад] у секундах
const LOW = "18 64 204 86"; // вправи на підлозі показуємо ближче
const FIG = {
  1: { box: LOW, time: [0, 4, 0, 6], back: mat, a: { sho: [66, 134], hip: [110, 134], head: [49, 131], nose: 270, lN: [[146, 138], -1], lF: [[151, 138], -1], aN: [[98, 124], -1], b: 7 }, b: { aN: [[98, 118], -1], b: 13 },
    mid: (p) => `<ellipse cx="88" cy="131" rx="21" ry="${r1(p.b)}" fill="${C.kit}" stroke="none"/>` },
  2: { time: [0.6, 1, 3, 1], box: "64 2 96 64", a: { sho: [110, 46], hip: [108, 90], head: [124, 28], nose: 4, c: 3, aN: [[112, 84], 1] }, b: { head: [112, 27], nose: 0, c: 0 }, front: () => arrow(130, 11, 113, 11) },
  3: { box: LOW, time: [0.4, 2, 0.4, 2], back: mat, a: { ...quad, sho: [133, 101], head: [150, 94], nose: 15, c: 3 }, b: { hip: [91, 111], sho: [131, 101], head: [146, 112], nose: 85, c: -17 } },
  4: { box: LOW, time: [1, 3, 2, 3], back: mat, a: { sho: [74, 124], hip: [117, 134], head: [59, 116], nose: 285, lN: [[154, 138], -1], lF: [[159, 138], -1], aN: [[56, 122], [70, 105]] }, b: { sho: [74, 126], head: [58, 127], nose: 262, aN: [[52, 131], [58, 112]] },
    front: () => `<circle cx="83" cy="137.5" r="6" fill="${C.green}" stroke="none"/>` },
  5: { time: [0.5, 2, 0.5, 2], view: "front", back: `<path d="M8 40H232M8 84H232M60 4V40M140 4V40M100 40V84M180 40V84M60 84V${FLOOR}M140 84V${FLOOR}" stroke="#20343F" stroke-width="2"/>` + floor, a: { sho: 48, hip: 88, aL: [[83, 28], -1], aR: [[157, 28], 1] }, b: { aL: [[104, 12], -1], aR: [[136, 12], 1] } },
  6: { time: [0.5, 2, 4, 2], back: floor + `<path d="M124 6V${FLOOR}" stroke="${C.prop}" stroke-width="7" stroke-linecap="butt"/>`, a: { sho: [106, 47], hip: [104, 90], head: [109, 30], nose: 0, lN: [[130, 138], -1], lF: [[92, 138], -1], aN: [[119, 28], [118, 48]] }, b: { sho: [130, 48], hip: [122, 90], head: [134, 31], lF: [[95, 138], -1] } },
  7: { time: [0.5, 2, 4, 2], back: mat, a: { sho: [105, 69], hip: [106, 113], head: [107, 52], nose: 0, lN: [[66, 138], -1], lF: [[142, 138], -1], aN: [[127, 98], 1], toeN: [-7, 1] }, b: { sho: [116, 70], hip: [117, 114], head: [119, 53], lN: [[71, 138], -1], aN: [[133, 100], 1] } },
  8: { time: [0.4, 1.2, 1, 1.8], back: floor + door, a: { ...doorStand, sho: [93, 42], aN: [[129, 55], 1], aF: [[131, 55], 1] }, b: { sho: [91, 42], head: [93, 25], aN: [[101, 67], 1], aF: [[104, 67], 1] }, front: (p) => band([214, 60], p.aN[0]) },
  9: { time: [0.4, 1.4, 1, 1.8], view: "front", back: floor, a: { sho: 48, hip: 88, aL: [[102, 60], [104, 54]], aR: [[138, 60], [136, 54]] }, b: { aL: [[68, 52], [87, 50]], aR: [[172, 52], [153, 50]] },
    front: (p) => { const l = p.aL[0], r = p.aR[0], w = r[0] - l[0]; return `<path d="M${pt(l)}Q120 ${r1(l[1] + 62 - w * 0.4)} ${pt(r)}" stroke="${C.green}" stroke-width="2.5" opacity=".55"/><path d="M${pt(l)}L${pt(r)}" stroke="${C.green}" stroke-width="4"/>`; } },
  10: { time: [0.4, 1.2, 1, 1.8], back: floor + door, a: { ...doorStand, sho: [92, 42], aF: [[132, 38], [112, 42]], aN: [[130, 38], [111, 41]] }, b: { aF: [[108, 21], [92, 32]], aN: [[106, 22], [84, 34]] }, front: (p) => band([214, 30], p.aN[0]) },
  11: { box: LOW, time: [0.4, 1.4, 1.4, 1.8], back: mat, a: { sho: [66, 135], hip: [110, 135], head: [49, 132], nose: 270, lN: [[140, 138], -1], lF: [[144, 138], -1], aN: [[104, 139], [85, 138]] }, b: { sho: [67, 134], hip: [103, 111] }, front: (p, note) => mini(p, note) },
  12: { box: LOW, time: [0.6, 1.6, 3, 1.6], back: mat, a: quad, b: { aN: [[172, 96], 1], lF: [[37, 108], -1], head: [152, 98] } },
  13: { box: LOW, time: [0.5, 1.8, 0.6, 1.8], back: mat, a: { sho: [82, 134], hip: [126, 134], head: [65, 131], nose: 270, lN: [[153, 108], -1], lF: [[151, 106], -1], aN: [[84, 96], 1], aF: [[87, 96], 1], toeN: [2, -8], toeF: [2, -8] }, b: { aF: [[47, 122], 1], lN: [[178, 131], -1] } },
  "14t": { time: [0.4, 1.6, 0.2, 1.2], ...pushup([58, 138], 56, 40, [141, 85], floor + table(134, 92)) },
  "14b": { time: [0.4, 1.6, 0.2, 1.2], ...pushup([52, 138], 36, 20, [148, 116], floor + table(141, 123)) },
  "14f": { box: LOW, time: [0.4, 1.6, 0.2, 1.2], ...pushup([50, 137], 23, 6, [149, 139], mat) },
  "15k": { box: LOW, time: [0.8, 1.4, 4, 1.4], back: mat, a: { sho: [84, 115], hip: [124, 136], head: [69, 106], nose: null, aF: [[104, 140], [85, 138]], lN: [[180, 139], [152, 138]], aN: [[120, 130], [110, 112]], toeN: [6, 0] }, b: { sho: [85, 113], hip: [126, 126], head: [70, 104], aN: [[122, 119], [109, 101]], lN: [[180, 139], [153, 138]] } },
  "15s": { box: LOW, time: [0.8, 1.4, 4, 1.4], back: mat, a: { sho: [84, 115], hip: [124, 136], head: [69, 106], nose: null, aF: [[104, 140], [85, 138]], lN: [[179, 138], [151, 138]], aN: [[120, 130], [110, 112]], toeN: [3, -7] }, b: { sho: [85, 113], hip: [126, 124], head: [70, 104], aN: [[122, 117], [109, 100]], lN: [[179, 137], [152, 131]] } },
  16: { time: [0.4, 1.8, 0.4, 1.4], back: floor + chair, a: { sho: [106, 40], hip: [104, 84], head: [109, 23], nose: 0, lN: [[108, 138], -1], lF: [[111, 138], -1], aN: [[114, 77], 1], aF: [[116, 77], 1] }, b: { sho: [106, 71], hip: [84, 109], head: [114, 56], nose: 10, aN: [[143, 65], 1], aF: [[145, 65], 1] }, front: (p, note) => mini(p, note) },
  17: { box: LOW, time: [0.6, 1.2, 2, 1.4], back: mat, a: { sho: [140, 134], hip: [96, 135], head: [158, 130], nose: 90, c: 0, lN: [[42, 138], 1], lF: [[42, 138], 1], aN: [[152, 139], [133, 139]], aF: [[155, 139], [136, 139]], toeN: [-7, 1], toeF: [-7, 1] }, b: { sho: [140, 132], aN: [[148, 116], [127, 120]], aF: [[152, 118], [131, 121]] } },
  18: { time: [0.4, 1.4, 1, 1.8], back: mat + door, a: { sho: [102, 67], hip: [100, 111], head: [106, 50], nose: -10, lN: [[73, 138], -1], lF: [[73, 138], -1], aN: [[130, 40], 1], aF: [[132, 41], 1], toeN: [-7, 1], toeF: [-7, 1] }, b: { sho: [100, 67], head: [103, 50], aN: [[116, 76], 1], aF: [[119, 76], 1] }, front: (p) => band([214, 12], p.aN[0]) },
  19: { time: [0.5, 2, 0.4, 1.6], back: floor, a: { sho: [111, 40], hip: [110, 84], head: [114, 23], nose: 0, lN: [[110, 138], -1], lF: [[113, 138], -1], aN: [[114, 78], 1], aF: [[117, 78], 1] }, b: { sho: [130, 64], hip: [93, 87], head: [146, 56], nose: 40, aN: [[129, 102], 1], aF: [[132, 102], 1] }, front: (p) => bell(p.aN[0]) },
  20: { time: [0.5, 1.8, 0.4, 1.6], back: floor, a: { sho: [112, 46], hip: [112, 90], head: [115, 29], nose: 0, lN: [[137, 138], -1], lF: [[88, 137], -1], aN: [[118, 82], 1], toeF: [6, 3] }, b: { sho: [113, 69], hip: [112, 113], head: [116, 52], aN: [[118, 105], 1] } },
  21: { box: LOW, time: [0.2, 2, 0.2, 2], back: mat, a: { ...plank([54, 137], 12.5), sho: [150, 117], head: [166, 111], nose: 45, hip: [106, 126], aN: [[170, 140], [150, 139]], aF: [[173, 140], [153, 139]] }, b: { hip: [106, 124], sho: [150, 116] } },
  walk: { time: [0, 0.7, 0, 0.7], back: floor, a: { sho: [120, 42], hip: [118, 86], head: [123, 25], nose: 0, lN: [[136, 137], -1], lF: [[98, 136], -1], aN: [[106, 74], 1], aF: [[138, 72], 1] }, b: { lN: [[98, 136], -1], lF: [[136, 137], -1], aN: [[138, 72], 1], aF: [[106, 74], 1] } },
  run: { time: [0, 0.38, 0, 0.38], back: floor, a: { sho: [126, 44], hip: [117, 87], head: [132, 28], nose: 0, lN: [[134, 132], -1], lF: [[84, 118], -1], aN: [[110, 66], 1], aF: [[146, 58], 1] }, b: { lN: [[84, 118], -1], lF: [[134, 132], -1], aN: [[146, 58], 1], aF: [[110, 66], 1] } },
  cheer: { time: [0.5, 0.3, 0.12, 0.3], box: "50 -14 140 162", back: floor, a: { sho: [109, 54], hip: [102, 95], head: [115, 38], nose: 0, c: 0, lN: [[116, 138], -1], lF: [[106, 138], -1], aN: [[106, 90], 1], aF: [[112, 90], 1] }, b: { sho: [109, 34], hip: [109, 77], head: [111, 17], lN: [[115, 128], -1], lF: [[103, 129], -1], aN: [[131, 5], -1], aF: [[90, 4], 1] } },
};

function pick(ex, note = "") {
  if (ex === 14) return FIG[note.includes("підлоги") ? "14f" : note.includes("опори") ? "14b" : "14t"];
  if (ex === 15) return FIG[note.includes("прямі") ? "15s" : "15k"];
  return FIG[ex];
}
function draw(f, t, note) {
  const p = mix(f.a, { ...f.a, ...f.b }, t);
  const body = f.view === "front" ? front(p) : side(p);
  // черевне дихання малюємо поверх тулуба, але під рукою
  const layered = f.mid ? body.replace(/(<circle[^>]*r="9.2")/, f.mid(p) + "$1") : body;
  return (f.back || floor) + layered + (f.front ? f.front(p, note) : "");
}
const open = (f, cls, label) => `<svg class="${cls}" viewBox="${f.box || "0 0 240 160"}"${cls === "badge" ? ' preserveAspectRatio="xMidYMid slice"' : ""} fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${label}">`;

/** Нерухома картинка: t = 0 початок руху, 1 – кінець */
export function still(ex, note, t = 1, cls = "fig") { const f = pick(ex, note); return `${open(f, cls, "Схема вправи")}${draw(f, t, note)}</svg>`; }

/** Рухома картинка. Повертає функцію, яка її зупиняє. */
export function play(host, ex, note) {
  const f = pick(ex, note), [h0, go, h1, back] = f.time, total = h0 + go + h1 + back;
  host.innerHTML = `${open(f, "fig", "Рухома схема вправи")}<g></g></svg>`;
  const g = host.querySelector("g"), ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
  const at = (s) => (s < h0 ? 0 : s < h0 + go ? ease((s - h0) / go) : s < h0 + go + h1 ? 1 : 1 - ease((s - h0 - go - h1) / back));
  let raf, start;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { // без плавного руху: дві пози по черзі
    let on = 0; const flip = () => { g.innerHTML = draw(f, on, note); on = 1 - on; }; flip();
    const id = setInterval(flip, 2500); return () => clearInterval(id);
  }
  const frame = (now) => { start ??= now; g.innerHTML = draw(f, at(((now - start) / 1000) % total), note); raf = requestAnimationFrame(frame); };
  g.innerHTML = draw(f, 0, note);
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}

// ---- фігура на головному екрані: сутула на початку дня, рівна, коли все зроблено
const SLOUCH = { hip: [106, 86], sho: [117, 48], head: [137, 41], nose: 28, c: 9, lN: [[111, 138], -1], lF: [[103, 138], -1], aN: [[127, 84], 1], aF: [[131, 82], 1] };
const TALL = { ...SLOUCH, hip: [108, 85], sho: [107, 41], head: [109, 23], nose: 0, c: -1, aN: [[111, 79], 1], aF: [[114, 79], 1] };
const RULE = Array.from({ length: 13 }, (_, i) => `M62 ${i * 11 + 10}h${i % 3 ? 5 : 10}`).join("");

export function hero(host, from, to, label) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  host.innerHTML = `<svg viewBox="58 2 112 142" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Фігура випрямляється: зроблено ${label}"><path d="${RULE}" stroke="${C.line}" stroke-width="1.6"/><g></g></svg>`;
  const g = host.querySelector("g");
  const paint = (t, breath) => {
    const p = mix(SLOUCH, TALL, t);
    p.sho = [p.sho[0], p.sho[1] - breath];
    p.head = [p.head[0], p.head[1] - breath * 1.4];
    const y = r1(p.head[1] - 9.5);
    g.innerHTML = `<path d="M62 ${y}H${r1(p.head[0] + 2)}" stroke="${C.kit}" stroke-width="1.8"/><text x="77" y="${r1(y - 4)}" fill="${C.skin}" font-size="9.5" font-weight="600">${label}</text>${side(p)}`;
  };
  if (calm) { paint(to, 0); return () => {}; }
  let raf, start;
  const spring = (x) => (x >= 1 ? 1 : 1 - Math.exp(-5 * x) * Math.cos(7 * x));
  const frame = (now) => {
    start ??= now;
    const s = (now - start) / 1000;
    paint(from + (to - from) * spring(s / 1.1), 0.45 - 0.45 * Math.cos((s * 2 * Math.PI) / 5));
    raf = requestAnimationFrame(frame);
  };
  paint(from, 0);
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
