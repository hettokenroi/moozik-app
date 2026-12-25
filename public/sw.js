// Saves the app and the songs already played, so they open again without a connection.
const CACHE = 'music143-v3';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add('./')).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('music143-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function fromCacheFirst(url) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(url);
  if (hit) return hit;
  const res = await fetch(url);
  if (res.status === 200) await cache.put(url, res.clone());
  return res;
}

async function audio(req) {
  const res = await fromCacheFirst(req.url);
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!range || res.status !== 200) return res;
  const body = await res.blob();
  const from = Number(range[1]);
  const to = range[2] ? Math.min(Number(range[2]), body.size - 1) : body.size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${body.size}` } });
  return new Response(body.slice(from, to + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${from}-${to}/${body.size}`,
      'Content-Length': String(to - from + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

async function page(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) await cache.put('./', res.clone());
    return res;
  } catch {
    return (await cache.match('./')) || Response.error();
  }
}

// On the very first visit the JS, CSS and fonts finish loading before this file runs, so the page sends the list over to be saved.
self.addEventListener('message', (e) => {
  if (Array.isArray(e.data)) e.waitUntil(Promise.all(e.data.map((url) => fromCacheFirst(url).catch(() => {}))));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/__/')) return;
  if (e.request.mode === 'navigate') e.respondWith(page(e.request));
  else if (url.pathname.endsWith('.mp3')) e.respondWith(audio(e.request));
  else if (/\/(assets|icons)\/|\/theme\.js$/.test(url.pathname)) e.respondWith(fromCacheFirst(e.request.url));
});
