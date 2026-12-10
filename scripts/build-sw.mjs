import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
async function files(dir) { const entries = await readdir(dir, { withFileTypes: true }); return (await Promise.all(entries.map(e => e.isDirectory() ? files(`${dir}/${e.name}`) : `${dir}/${e.name}`))).flat(); }
const paths = (await files('dist')).filter(p => !p.endsWith('sw.js'));
const hash = createHash('sha256'); for (const path of paths) hash.update(await readFile(path));
const cache = `folio-${hash.digest('hex').slice(0, 12)}`;
const assets = paths.map(path => path.slice('dist/'.length));
await writeFile('dist/sw.js', `const SCOPE = self.registration.scope;
const PREFIX = 'balance:' + SCOPE + ':';
const CACHE = PREFIX + ${JSON.stringify(cache)};
const ASSETS = ${JSON.stringify(assets)}.map(path => new URL(path, SCOPE).href);
const INDEX = new URL('index.html', SCOPE).href;
self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS))); });
self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', event => { if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return; event.respondWith(caches.open(CACHE).then(async cache => { if (event.request.mode === 'navigate') return (await cache.match(INDEX)) || fetch(event.request); return (await cache.match(event.request)) || fetch(event.request); })); });
`);
console.log(`Offline shell ready: ${assets.length} assets, ${cache}`);
