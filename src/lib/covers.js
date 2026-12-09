import { useEffect, useState } from 'react';

/* 앨범 커버: iTunes Search API (JSONP, 키 없음). 1학기 useMusicCovers 와 같은 방식.
   성공한 것만 기기에 저장하고, 실패는 이번 세션에만 기억한다 */
const KEY = 'wu.covers.v2';
let cache = {};
try { cache = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* 무시 */ }
const inflight = {};
let seq = 0;

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(cache).filter(([, v]) => v)))); } catch { /* 무시 */ }
}

export function fetchCover(term) {
  if (cache[term] !== undefined) return Promise.resolve(cache[term]);
  if (inflight[term]) return inflight[term];
  inflight[term] = new Promise((resolve) => {
    const cb = `__wu_cover_${++seq}`;
    const s = document.createElement('script');
    const done = (url) => {
      delete window[cb]; s.remove(); clearTimeout(timer); delete inflight[term];
      cache[term] = url;
      if (url) persist();
      resolve(url);
    };
    const timer = setTimeout(() => done(null), 6000);
    window[cb] = (j) => done(j.results?.[0]?.artworkUrl100?.replace('100x100', '200x200') || null);
    s.onerror = () => done(null);
    s.src = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=1&callback=${cb}`;
    document.head.appendChild(s);
  });
  return inflight[term];
}

export function useCover(title, artist) {
  const term = `${artist.split(/ ft\.| &|\(/)[0]} ${title.split('(')[0]}`.trim();
  const [url, setUrl] = useState(cache[term] || null);
  useEffect(() => {
    if (!term) { setUrl(null); return undefined; }
    setUrl(cache[term] || null);
    let alive = true;
    fetchCover(term).then((u) => alive && setUrl(u));
    return () => { alive = false; };
  }, [term]);
  return url;
}
