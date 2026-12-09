/* Service worker de Relai Santé
   - Met en cache les pages et icônes pour que l'app s'ouvre même sans internet.
   - Ne touche JAMAIS à /api/* (connexion, alerte SMS, assistante IA : toujours en direct).
   - Pour publier une nouvelle version de l'app : changer VERSION ci-dessous. */
const VERSION = 'relai-v2';

const SHELL = [
  '/', '/index.html', '/centres.html', '/services.html', '/rendezvous.html',
  '/suivi.html', '/suiviMedical.html', '/assistant.html', '/alerte.html',
  '/feature-page.html', '/formConn.html', '/formInscri.html', '/offline.html',
  '/pwa.js', '/manifest.webmanifest',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png', '/icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) =>
      // Chaque fichier est ajouté séparément : un fichier manquant ne bloque pas l'installation.
      Promise.all(SHELL.map((url) => cache.add(url).catch(() => {})))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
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
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(async () =>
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
