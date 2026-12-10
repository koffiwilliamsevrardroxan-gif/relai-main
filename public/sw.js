/* Service worker de Relai Santé
   - Met en cache les pages et icônes pour que l'app s'ouvre même sans internet.
   - Ne touche JAMAIS à /api/* (connexion, alerte SMS, assistante IA : toujours en direct).
   - server.js calcule automatiquement VERSION a partir du contenu publie. */
// server.js remplace cette valeur par l'empreinte actuelle des fichiers de l'application.
const VERSION = 'relai-server-injected';
const HAD_PREVIOUS_WORKER = Boolean(self.registration.active);

const SHELL = [
  '/', '/index.html', '/centres.html', '/services.html', '/rendezvous.html',
  '/suivi.html', '/suiviMedical.html', '/assistant.html', '/alerte.html',
  '/alertes.html', '/contacts.html', '/profil.html', '/feature-page.html',
  '/formConn.html', '/formInscri.html', '/offline.html',
  '/pwa.js', '/loading.js', '/manifest.webmanifest',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png', '/icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) =>
      // Chaque fichier est ajouté séparément : un fichier manquant ne bloque pas l'installation.
      Promise.all(SHELL.map(async (url) => {
        try {
          const response = await fetch(url, { cache: 'reload' });
          if (response.ok) await cache.put(url, response);
        } catch (_) {}
      }))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const previousVersions = keys.filter((key) => key.startsWith('relai-') && key !== VERSION);
      await Promise.all(previousVersions.map((key) => caches.delete(key)));
      await self.clients.claim();
      if (previousVersions.length || HAD_PREVIOUS_WORKER) {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        await Promise.all(windows
          .filter((client) => client.frameType === 'top-level' && new URL(client.url).origin === self.location.origin)
          .map((client) => typeof client.navigate === 'function' ? client.navigate(client.url).catch(() => null) : Promise.resolve()));
      }
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;                       // POST/PUT : réseau uniquement
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;        // ressources externes : on ne touche pas
  if (url.pathname.startsWith('/api/')) return;           // API : jamais de cache

  // Pages : réseau d'abord (toujours la dernière version), cache si hors ligne.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(async (res) => {
        if (res.ok) { await (await caches.open(VERSION)).put(req, res.clone()); }
        return res;
      }).catch(async () =>
        (await caches.match(req, { ignoreSearch: true })) || (await caches.match('/offline.html'))
      )
    );
    return;
  }

  // Icônes, manifest, scripts : cache tout de suite, mise à jour en arrière-plan.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
