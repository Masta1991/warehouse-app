const CACHE_NAME = 'magazynier-v1'

// Cachuj tylko statyczne assety — nie cachuj tras dynamicznych ani API Supabase
const STATIC_ASSETS = [
  '/',
  '/login',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)

  // Przepuść wszystko co idzie do Supabase lub API — nie cachuj
  if (url.hostname.includes('supabase.co')) return
  if (event.request.method !== 'GET') return
  if (url.pathname.startsWith('/_next/')) return

  // Network-first dla tras aplikacji (zawsze świeże dane)
  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match(event.request).then((cached) => cached || caches.match('/'))
    )
  )
})
