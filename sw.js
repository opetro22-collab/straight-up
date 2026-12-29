// Робота без інтернету й нагадування про пропуск. VERSION оновлює tools/version.mjs.
import { keyOf, missedReminder } from "./logic.js";

const VERSION = "d2173f4a32";
const FILES = ["app.js","badge-96.png","charts.js","data.js","figures.js","icon-192.png","icon-512.png","icon-maskable-512.png","index.html","logic.js","manifest.webmanifest","player.js","store.js","style.css"];
const CACHE = `su-${VERSION}`;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["./", ...FILES].map((f) => new Request(f, { cache: "reload" })))));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("su-") && k !== CACHE && k !== "su-state").map((k) => caches.delete(k)))));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const wanted = e.request.mode === "navigate" ? "./" : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(wanted, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});

async function remind() {
  const cache = await caches.open("su-state");
  const saved = await cache.match("state.json");
  if (!saved) return;
  const st = await saved.json(), now = new Date(), today = keyOf(now), hour = now.getHours();
  if (!st.settings.missed || hour < 9 || hour >= 21) return;
  if ((await (await cache.match("reminded"))?.text()) === today) return; // не частіше ніж раз на день
  const body = missedReminder(st, today);
  if (!body) return;
  await self.registration.showNotification("Straight Up", { body, icon: "icon-192.png", badge: "badge-96.png", tag: "missed", lang: "uk" });
  await cache.put("reminded", new Response(today));
}
self.addEventListener("periodicsync", (e) => { if (e.tag === "missed") e.waitUntil(remind()); });
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window" }).then((all) => (all[0] ? all[0].focus() : clients.openWindow("./"))));
});
