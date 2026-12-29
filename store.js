// Записи живуть лише в пам'яті цього телефона. Копія для service worker потрібна тільки для нагадувань.
import { newState, validBackup } from "./logic.js";

const KEY = "straight-up";

export function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const st = JSON.parse(raw);
    if (validBackup(st)) return withDefaults(st);
  } catch { /* нижче відкладаємо зіпсований запис, щоб не затерти його */ }
  localStorage.setItem(KEY + "-broken", raw);
  return null;
}

export const withDefaults = (st) => ({ ...st, settings: { ...newState(st.start).settings, ...st.settings } });

export function save(st) {
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { return false; }
  if ("caches" in window) caches.open("su-state").then((c) => c.put("state.json", new Response(JSON.stringify(st)))).catch(() => {});
  return true;
}
