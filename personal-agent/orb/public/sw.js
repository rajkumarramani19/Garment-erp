// Shows Jia's alerts while she is closed. It keeps no copy of any page or number.
const ICON = "https://raw.githubusercontent.com/rajkumarramani19/Garment-erp/772b6727f553f37943005d991c2ec04006562318/personal-agent/orb/icon.png";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(m.title || "Jia", { body: m.body || "Open Jia to see what is new.", icon: ICON, tag: m.tag || "jia", data: ["jira", "risk", "tna"].includes(m.show) ? m.show : "approve" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (open) { open.postMessage(e.notification.data); return open.focus(); }
    return self.clients.openWindow(`/?show=${e.notification.data}`);
  })());
});
