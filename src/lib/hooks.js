import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchWeather } from './weather.js';
import { loadWeather, saveWeather } from './store.js';

const FRESH = 10 * 60 * 1000; // 10분 안에 받은 예보는 다시 받지 않음

/* 장소별 예보. 저장해 둔 마지막 예보를 먼저 보여 주고, 오래됐으면 새로 받는다.
   state[id] = { data, at, loading, error } */
export function useForecasts() {
  const [state, setState] = useState({});
  const inflight = useRef({});
  const known = useRef({}); // 화면에 올린 예보의 받은 시각

  const patch = (id, v) => setState((s) => ({ ...s, [id]: { ...s[id], ...v } }));

  const load = useCallback(async (place, { force = false } = {}) => {
    const id = place.id;
    if (known.current[id] == null) {
      const cached = loadWeather(id);
      known.current[id] = cached?.at ?? 0;
      if (cached) patch(id, cached);
    }
    if (!force && Date.now() - known.current[id] < FRESH) return;
    if (inflight.current[id]) return inflight.current[id];

    patch(id, { loading: true, error: false });
    const job = fetchWeather(place)
      .then((data) => {
        const entry = { data, at: Date.now() };
        saveWeather(id, entry);
        known.current[id] = entry.at;
        patch(id, { ...entry, loading: false, error: false });
      })
      .catch(() => patch(id, { loading: false, error: true }))
      .finally(() => { delete inflight.current[id]; });
    inflight.current[id] = job;
    return job;
  }, []);

  return [state, load];
}

/* 1분마다 다시 그려서 "n분 전 업데이트"가 흐르게 */
export function useClock(ms = 60 * 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return online;
}

export function ago(at, now) {
  if (!at) return '';
  const m = Math.floor((now - at) / 60000);
  if (m < 1) return '방금 업데이트';
  if (m < 60) return `${m}분 전 업데이트`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전 업데이트`;
  return `${Math.floor(h / 24)}일 전 업데이트`;
}

/* 당겨서 새로고침 (터치 기기, 스크롤 맨 위에서만) */
export function usePullRefresh(onRefresh, enabled = true) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const start = useRef(null);
  const dist = useRef(0);
  const cb = useRef(onRefresh);
  cb.current = onRefresh;

  useEffect(() => {
    if (!enabled) return;
    const down = (e) => {
      if (window.scrollY > 0 || e.touches.length !== 1) return;
      if (e.target.closest('.sheet, .hourly, .chips')) return;
      start.current = e.touches[0].clientY;
    };
    const move = (e) => {
      if (start.current == null) return;
      const dy = e.touches[0].clientY - start.current;
      if (dy <= 0 || window.scrollY > 0) { dist.current = 0; setPull(0); return; }
      dist.current = Math.min(110, dy * 0.5);
      setPull(dist.current);
    };
    const up = async () => {
      if (start.current == null) return;
      start.current = null;
      const fire = dist.current >= 64;
      dist.current = 0;
      setPull(0);
      if (fire) {
        setBusy(true);
        try { await cb.current(); } finally { setBusy(false); }
      }
    };
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', up);
    window.addEventListener('touchcancel', up);
    return () => {
      window.removeEventListener('touchstart', down);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', up);
      window.removeEventListener('touchcancel', up);
    };
  }, [enabled]);

  return { pull, busy };
}

export function useMedia(query) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const fn = () => setMatch(m.matches);
    m.addEventListener('change', fn);
    return () => m.removeEventListener('change', fn);
  }, [query]);
  return match;
}

/* 홈 화면에 설치: 브라우저가 beforeinstallprompt 를 주면 설정에 설치 버튼을 띄운다 */
let deferred = null;
const listeners = new Set();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; listeners.forEach((f) => f()); });
  window.addEventListener('appinstalled', () => { deferred = null; listeners.forEach((f) => f()); });
}
export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    listeners.add(f);
    return () => listeners.delete(f);
  }, []);
  const standalone = typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches;
  return {
    canInstall: !!deferred && !standalone,
    standalone,
    install: async () => {
      if (!deferred) return;
      deferred.prompt();
      await deferred.userChoice.catch(() => {});
      deferred = null;
      listeners.forEach((f) => f());
    },
  };
}
