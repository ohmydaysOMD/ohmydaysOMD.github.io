// Opens with no internet once it has been opened with some. The small page is fetched fresh each time, so an update
// always arrives. The sealed files have a new name whenever they change, so each is downloaded once.
const CACHE = 'brush-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const slow = ms => new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), base = new URL('./', self.location).pathname;
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!font && (u.origin !== self.location.origin || !u.pathname.startsWith(base))) return;
  if (font || u.pathname.endsWith('.bin')) return e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(r.url); if (hit) return hit;
    const stem = u.pathname.split('/').pop().split('-')[0] + '-', older = font ? [] : (await c.keys()).filter(k => new URL(k.url).pathname.startsWith(base + stem));
    try {
      const res = await fetch(r);
      if (res.ok) { await c.put(r.url, res.clone()); for (const k of older) await c.delete(k); return res; }
      throw new Error('missing');
    } catch (err) { if (stem === 'app-' && older.length) return c.match(older[0]); throw err; }   // no signal: the last good one still opens
  }));
  e.respondWith(caches.open(CACHE).then(async c => {
    const old = await c.match(u.pathname), net = fetch(r, { cache: 'no-store' }).then(async res => { if (res.ok) await c.put(u.pathname, res.clone()); return res; });
    if (!old) return net;
    net.catch(() => {});
    try { return await Promise.race([net, slow(4000)]); } catch (err) { return old; }
  }));
});
