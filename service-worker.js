const CACHE_NAME = 'yc-ai-v21-cache';
const ASSETS = ['./index.html','./styles.css','./app.js','./manifest.webmanifest'];
self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).catch(()=>{})); });
self.addEventListener('fetch', event => { event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)).catch(()=>fetch(event.request))); });
