'use strict';
const SCOPE = new URL('./', self.location).pathname, ROOT = SCOPE + 'v/', kept = new Map(); let now = null;
const box = m => new Promise((ok, no) => { const r = indexedDB.open('look-' + SCOPE, 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('k', m ? 'readwrite' : 'readonly'), s = t.objectStore('k'), q = m ? s.put(m, 'now') : s.get('now'); t.oncomplete = () => { r.result.close(); ok(q.result); }; t.onerror = () => no(t.error); }; });
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(self.clients.claim())); self.addEventListener('message', e => { if (e.data === 'new') { now = null; kept.clear(); } });
const open = async name => {
  const have = kept.get(name); if (have) { kept.delete(name); kept.set(name, have); return have; }
  const f = now.files[name], get = async k => { const r = await fetch(SCOPE + 'e/' + f[0]).catch(() => null); if (r && r.ok) return r; if (!k) throw new Error('net'); await new Promise(w => setTimeout(w, 500)); return get(k - 1); }, r = await get(2); const d = await r.arrayBuffer(), b = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, now.key, d.slice(12));
  kept.set(name, b); let sum = 0; for (const x of kept.values()) sum += x.byteLength; for (const [k, x] of kept) { if (sum < 5e7 || k === name) break; kept.delete(k); sum -= x.byteLength; } return b;
};
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin || !u.pathname.startsWith(ROOT)) return;
  e.respondWith((async () => {
    now ||= await box(); if (now && e.request.mode === 'navigate') { const v = await fetch(SCOPE + 'n.txt', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').catch(() => ''); if (v && v.trim() !== now.ver) return Response.redirect(SCOPE + '?new', 302); } if (!now) return e.request.mode === 'navigate' ? Response.redirect(SCOPE, 302) : new Response('', { status: 403 });
    let n = decodeURIComponent(u.pathname.slice(ROOT.length)); if (!n || n.endsWith('/')) n += 'index.html'; const f = now.files[n]; if (!f) return new Response('', { status: 404 });
    try {
      const b = await open(n), size = b.byteLength, h = { 'content-type': f[1], 'accept-ranges': 'bytes', 'cache-control': 'no-store' }, g = /^bytes=(\d*)-(\d*)$/.exec(e.request.headers.get('range') || '');
      if (!g || (!g[1] && !g[2])) return new Response(b, { headers: { ...h, 'content-length': size } });
      const a = g[1] ? +g[1] : Math.max(0, size - g[2]), z = g[1] && g[2] ? Math.min(+g[2], size - 1) : size - 1; if (a > z) return new Response('', { status: 416, headers: { 'content-range': 'bytes */' + size } });
      return new Response(b.slice(a, z + 1), { status: 206, headers: { ...h, 'content-range': 'bytes ' + a + '-' + z + '/' + size, 'content-length': z - a + 1 } });
    } catch (x) { return new Response('', { status: 503 }); }
  })());
});
