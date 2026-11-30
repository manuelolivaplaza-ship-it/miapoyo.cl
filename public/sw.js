// Service worker de MiApoyo. Solo notificaciones push; no cachea ni intercepta nada.
// No se registra mientras NEXT_PUBLIC_PUSH_ENABLED no sea "true".

self.addEventListener("push", (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = {}
  }
  const title = data.title || "MiApoyo"
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      tag: data.tag || "miapoyo-alerta",
      data: { url: data.url || "/panel" },
    }),
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const target = new URL((event.notification.data && event.notification.data.url) || "/panel", self.location.origin)
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (client.url === target.href && "focus" in client) return client.focus()
      }
      return self.clients.openWindow(target.href)
    }),
  )
})
