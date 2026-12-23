// Service worker : garde l'appli dans le téléphone pour qu'elle s'ouvre sans réseau (au magasin).
// Pages : réseau d'abord (toujours la dernière version), copie en cache si pas de réseau.
const CACHE = 'recettes-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    // Page : on redemande toujours au serveur (GitHub garde sinon l'ancienne 10 min). Fichiers : noms uniques, le cache suffit.
    (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache' }) : fetch(req))
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req.mode === 'navigate' ? './' : req, copy));
        return res;
      })
      .catch(() => caches.match(req.mode === 'navigate' ? './' : req).then((r) => r || Response.error())),
  );
});

// Notification envoyée par supabase/functions/prevenir (sans texte dedans : il est écrit ici).
self.addEventListener('push', (e) => e.waitUntil(self.registration.showNotification('Popote a changé', {
  body: 'Il y a des nouveautés à essayer. Touche pour les voir.',
  icon: './icone-192.png',
  badge: './badge-96.png',
  tag: 'nouveautes',
})));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [page] = await self.clients.matchAll({ type: 'window' });
    if (!page) return self.clients.openWindow('./');
    await page.focus();
    return page.navigate('./').catch(() => {}); // Popote déjà ouverte : on recharge pour avoir la nouvelle version
  })());
});
