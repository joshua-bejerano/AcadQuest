self.addEventListener("push", (event) =>
  event.waitUntil(
    (async () => {
      const { web, title, body, eventId, userId } = event.data.json();
      if (
        !web ||
        new URL(web, self.location.origin).origin !== self.location.origin
      )
        return;
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      if (
        windows.some(
          (w) =>
            w.visibilityState === "visible" &&
            w.focused &&
            w.url !== self.location.origin + "/",
        )
      )
        return;
      await self.registration.showNotification(title, {
        body,
        icon: "/brand/icon.png",
        tag: eventId,
        data: { web, userId, eventId },
      });
    })(),
  ),
);
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { web, eventId } = event.notification.data;
  const url = new URL(web, self.location.origin);
  if (url.origin !== self.location.origin) return;
  url.searchParams.set("notice", eventId);
  event.waitUntil(self.clients.openWindow(url.href));
});
