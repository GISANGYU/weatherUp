// WeatherUp 서비스 워커
// 앱 껍데기(HTML · JS · CSS · 아이콘 · 사진)는 기기에 저장해 두고, 날씨와 추천은 항상 네트워크에서 받는다.
// 예보 자체의 오프라인 대비는 앱이 localStorage 에 장소별 마지막 예보를 저장하는 쪽이 맡는다.
const VERSION = 'wu-v2-1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // 날씨 · Supabase · iTunes 는 건드리지 않는다

  // 화면 이동: 네트워크 먼저, 끊겼으면 저장된 index.html (주소가 /week 이어도 같은 앱)
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => { caches.open(VERSION).then((c) => c.put('./index.html', res.clone())); return res; })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  // 빌드 파일(이름에 해시) · 사진 · 아이콘: 저장본 먼저, 없으면 받아서 저장
  if (/\/(assets|img|icons)\//.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
  }
});
