const CACHE_NAME = 'cityrover-pwa-v3';
const APP_SHELL = [
    './index.html',
    './manifest.webmanifest',
    './css/styles.css',
    './js/i18n.js',
    './js/data.js',
    './js/traffic.js',
    './js/streetview3d.js',
    './js/real3dView.js',
    './js/commuteCalculator.js',
    './js/weather.js',
    './js/discovery.js',
    './js/map.js',
    './js/app.js',
    './icons/cityrover-192.svg',
    './icons/cityrover-512.svg'
];
const CACHEABLE_URLS = new Set(
    APP_SHELL.map(path => new URL(path, self.registration.scope).href)
);

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(APP_SHELL))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key => key.startsWith('cityrover-pwa-') && key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET' || !CACHEABLE_URLS.has(request.url)) return;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
            const response = await fetch(request);
            if (response.ok && response.type === 'basic') {
                await cache.put(request, response.clone());
            }
            return response;
        } catch (error) {
            const cached = await cache.match(request);
            if (cached) return cached;
            if (request.mode === 'navigate') {
                const appShell = await cache.match('./index.html');
                if (appShell) return appShell;
            }
            throw error;
        }
    })());
});
