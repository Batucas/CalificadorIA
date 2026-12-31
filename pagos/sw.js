/* Avisos de pagos de AmelIA. Muestra el aviso y, al tocarlo, abre el panel en ese pago. No guarda datos. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil((async () => {
    await self.registration.showNotification(d.titulo || "AmelIA", { body: d.texto || "", tag: d.etiqueta || "amelia", renotify: true, icon: "icono-192.png", vibrate: [120, 60, 120], data: { id: d.id || 0 } });
    (await self.clients.matchAll({ type: "window" })).forEach((c) => c.postMessage("actualizar"));
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const id = e.notification.data && e.notification.data.id, v = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).find((c) => c.url.startsWith(self.registration.scope));
    if (v) { await v.focus(); v.postMessage({ ver: id }); } else await self.clients.openWindow(`./${id ? `?p=${id}` : ""}`);
  })());
});
