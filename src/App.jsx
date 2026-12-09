import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, matchPath, useLocation, useNavigate } from 'react-router-dom';
import Icon from './components/Icon.jsx';
import Sky from './components/Sky.jsx';
import Sheet from './components/Sheet.jsx';
import Places from './components/Places.jsx';
import Picks from './components/Picks.jsx';
import Settings from './components/Settings.jsx';
import Onboarding from './components/Onboarding.jsx';
import { Hourly } from './components/Forecast.jsx';
import { Hero, OutfitCard, HourlyCard, WeekCard, Details } from './components/Today.jsx';
import { describe, dayName, WEEK, round } from './lib/weather.js';
import { getPosition, reverseName } from './lib/geo.js';
import { dayContext, outfit } from './lib/recommend.js';
import { recommendRemote, recommendLocal, loadOffset } from './lib/supabase.js';
import { briefing } from './lib/briefing.js';
import {
  loadPlaces, savePlaces, loadActive, saveActive, isOnboarded, setOnboarded,
  loadPreview, savePreview, placeId, dropWeather,
} from './lib/store.js';
import { MiniPlayer } from './lib/music.jsx';
import { useForecasts, useClock, useOnline, usePullRefresh, useMedia, ago } from './lib/hooks.js';

const TABS = [
  { id: 'today', path: '/', label: '오늘', icon: 'partly' },
  { id: 'week', path: '/week', label: '주간', icon: 'calendar' },
  { id: 'picks', path: '/picks', label: '추천', icon: 'sparkle' },
  { id: 'places', path: '/places', label: '장소', icon: 'list' },
];
const PATH = Object.fromEntries(TABS.map((t) => [t.id, t.path]));

/* 주소 → 화면 · 시트.
   시트(날짜 · 설정 · 추천 상세)는 열기 전 화면을 location.state.bg 로 들고 있다가 그 위에 뜬다.
   주소로 바로 들어오면(bg 없음) 시트가 속한 화면을 뒤에 깐다 */
function parseRoute(pathname) {
  let m;
  if ((m = matchPath('/day/:date', pathname))) return { view: 'week', sheet: { type: 'day', date: m.params.date } };
  if (matchPath('/settings', pathname)) return { view: 'today', sheet: { type: 'settings' } };
  if ((m = matchPath('/picks/:kind/:id', pathname))) return { view: 'picks', sheet: { type: 'item', kind: m.params.kind, id: m.params.id } };
  if (matchPath('/week', pathname)) return { view: 'week' };
  if (matchPath('/picks', pathname)) return { view: 'picks' };
  if (matchPath('/places', pathname)) return { view: 'places' };
  return { view: 'today' };
}

export default function App() {
  const [places, setPlaces] = useState(loadPlaces);
  const [activeId, setActiveId] = useState(() => {
    const saved = loadActive();
    const list = loadPlaces();
    return list.some((p) => p.id === saved) ? saved : list[0]?.id ?? null;
  });
  const [started, setStarted] = useState(() => isOnboarded() || loadPlaces().length > 0);
  const location = useLocation();
  const navigate = useNavigate();
  const bg = location.state?.bg || null;
  const route = parseRoute(location.pathname);
  const tab = bg ? parseRoute(bg.pathname).view : route.view;
  const sheet = route.sheet || null;
  const picksDate = new URLSearchParams((bg || location).search).get('date');
  const [preview, setPreviewState] = useState(loadPreview);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState('');
  const [onboardError, setOnboardError] = useState('');
  const [forecasts, load] = useForecasts();
  const desktop = useMedia('(min-width: 1024px)');
  const online = useOnline();
  const clock = useClock();

  const place = places.find((p) => p.id === activeId) || places[0] || null;
  const entry = place ? forecasts[place.id] : null;
  const w = entry?.data || null;

  useEffect(() => { savePlaces(places); }, [places]);
  useEffect(() => { if (place) saveActive(place.id); }, [place]);

  /* 지금 보는 장소: 열 때 · 10분마다 · 탭으로 돌아올 때 · 다시 연결될 때 */
  useEffect(() => {
    if (!place) return;
    load(place);
    const tick = () => { if (!document.hidden) load(place); };
    const t = setInterval(tick, 10 * 60 * 1000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('online', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('online', tick);
    };
  }, [place, load]);

  /* 장소 목록이 보일 때는 나머지 장소도 받아서 기온 미리보기를 채운다 */
  useEffect(() => {
    if (tab === 'places' || desktop) places.forEach((p) => load(p));
  }, [tab, desktop, places, load]);

  /* 저장된 현재 위치가 있고 권한이 이미 있으면, 조용히 위치를 다시 잡는다 */
  useEffect(() => {
    if (!places.some((p) => p.source === 'gps') || !navigator.permissions) return;
    navigator.permissions.query({ name: 'geolocation' }).then((s) => {
      if (s.state === 'granted') locate({ quiet: true });
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  /* 배경 테마: 미리보기 > 실제 날씨. 문서 전체에 걸어서 스크롤 끝까지 같은 하늘 */
  const theme = preview != null ? describe(preview).theme : w ? describe(w.now.code).theme : 'partly-cloudy';
  const isDay = w ? w.now.day : true;
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.night = isDay ? 'false' : 'true';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--sky-top').trim() || '#3d6fa8';
  }, [theme, isDay]);

  function start() {
    setOnboarded();
    setStarted(true);
  }

  async function locate({ quiet = false } = {}) {
    if (!quiet) setLocating(true);
    setOnboardError('');
    try {
      const pos = await getPosition();
      const name = await reverseName(pos);
      const here = { ...pos, ...name, source: 'gps', id: 'here' };
      setPlaces((list) => [here, ...list.filter((p) => p.id !== 'here')]);
      if (!quiet) { setActiveId('here'); navigate('/'); }
      start();
      load(here, { force: true });
    } catch (error) {
      if (quiet) return;
      const msg = error?.code === 1
        ? '위치 권한이 꺼져 있어요. 도시를 검색해서 추가해 주세요.'
        : '현재 위치를 찾지 못했어요. 도시를 검색해 주세요.';
      if (!started) setOnboardError(msg); else setNotice(msg);
    } finally {
      if (!quiet) setLocating(false);
    }
  }

  function addPlace(r) {
    const same = places.find((p) => Math.abs(p.lat - r.lat) < 0.01 && Math.abs(p.lon - r.lon) < 0.01);
    if (same) {
      setActiveId(same.id);
    } else {
      const p = { name: r.name, sub: r.sub, lat: r.lat, lon: r.lon, source: 'search' };
      p.id = placeId(p);
      setPlaces((list) => [...list, p]);
      setActiveId(p.id);
    }
    start();
    navigate('/');
    window.scrollTo(0, 0);
  }

  function removePlace(id) {
    setPlaces((list) => {
      const next = list.filter((p) => p.id !== id);
      if (id === activeId) setActiveId(next[0]?.id ?? null);
      return next;
    });
    dropWeather(id);
  }

  function pick(id) {
    setActiveId(id);
    navigate('/');
    window.scrollTo(0, 0);
  }

  function go(next) {
    navigate(PATH[next] || next);
    window.scrollTo(0, 0);
  }

  /* 시트 열기: 지금 화면을 bg 로 넘겨 그 위에 띄운다. 닫기: 앱 안에서 열었으면 뒤로, 주소로 들어왔으면 부모 화면으로 */
  function openSheet(path) {
    navigate(path, { state: { bg: bg || location } });
  }
  function closeSheet() {
    if (bg) navigate(-1);
    else navigate(PATH[route.view] + (picksDate && route.view === 'picks' ? `?date=${picksDate}` : ''), { replace: true });
  }
  const setPicksDate = (d) => navigate(`/picks?date=${d}`, { replace: true });

  function setPreview(code) {
    setPreviewState(code);
    savePreview(code);
  }

  const refresh = useCallback(() => (place ? load(place, { force: true }) : Promise.resolve()), [place, load]);
  const { pull, busy: pulling } = usePullRefresh(refresh, started && !desktop && !sheet);

  /* 오늘 화면에서 좌우로 밀어 장소 바꾸기 */
  const swipe = useRef(null);
  const onTouchStart = (e) => {
    if (e.target.closest('.hourly, .chips, .row-list')) return;
    swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e) => {
    if (!swipe.current || places.length < 2) return;
    const dx = e.changedTouches[0].clientX - swipe.current.x;
    const dy = e.changedTouches[0].clientY - swipe.current.y;
    swipe.current = null;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const i = places.findIndex((p) => p.id === place.id);
    const j = (i + (dx < 0 ? 1 : -1) + places.length) % places.length;
    setActiveId(places[j].id);
  };

  const view = desktop && tab === 'places' ? 'today' : tab;

  /* 개인 보정: 피드백으로 쌓인 값만큼 체감온도를 옮겨 옷차림 · 추천을 고른다 */
  const [offset, setOffset] = useState(loadOffset);
  const adjust = useCallback((c) => (offset ? { ...c, feels: c.feels + offset, offset } : c), [offset]);

  const data = useMemo(() => {
    if (!w) return null;
    const ctx = adjust(dayContext(w, w.today, preview));
    const pDate = w.days.some((d) => d.date === picksDate) ? picksDate : w.today;
    const pctx = pDate === w.today ? ctx : adjust(dayContext(w, pDate, preview));
    return { ctx, look: outfit(ctx), brief: briefing(w), pDate, pctx };
  }, [w, preview, picksDate, adjust]);

  const { picks, picksLoading } = usePicks(view === 'picks' ? data?.pctx : null);

  if (!started) {
    return (
      <>
        <Sky theme={theme} day={isDay} />
        {route.view === 'places' ? (
          <div className="solo">
            <header className="bar"><div className="bar-in">
              <button className="icon-btn" onClick={() => navigate('/')} aria-label="뒤로"><Icon name="arrow" size={20} className="flip" /></button>
              <h1 className="bar-title">장소 추가</h1>
            </div></header>
            <Places places={places} active={activeId} forecasts={forecasts} onPick={pick} onAdd={addPlace}
              onRemove={removePlace} onLocate={() => locate()} locating={locating} autoFocus />
          </div>
        ) : (
          <Onboarding onLocate={() => locate()} onSearch={() => navigate('/places')} locating={locating} error={onboardError} />
        )}
      </>
    );
  }

  const updated = entry?.at ? ago(entry.at, clock) : '';
  const stale = entry?.error || !online;

  let body;
  if (!place) {
    body = (
      <div className="state">
        <Icon name="pin" size={32} />
        <p>볼 장소가 없어요.</p>
        <button className="btn-primary" onClick={() => go('places')}>장소 추가</button>
      </div>
    );
  } else if (!w) {
    body = entry?.error ? (
      <div className="state" role="alert">
        <Icon name="cloud-off" size={32} />
        <p>{online ? '날씨를 불러오지 못했어요.' : '인터넷에 연결되어 있지 않아요.'}</p>
        <button className="btn-primary" onClick={refresh}>다시 시도</button>
      </div>
    ) : <Skeleton />;
  } else if (view === 'today') {
    body = (
      <div className="today" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <Hero place={place} w={w} label={describe(preview ?? w.now.code).label} preview={preview != null}
          brief={preview == null ? data.brief : null} updated={stale ? null : updated} />
        {places.length > 1 && (
          <div className="dots" aria-hidden="true">
            {places.map((p) => <i key={p.id} className={p.id === place.id ? 'on' : ''} />)}
          </div>
        )}
        <div className="stack">
          <OutfitCard ctx={data.ctx} data={data.look} onMore={() => go(`/picks?date=${w.today}`)}
            feedback={preview == null && { day: w.today, region: place.name, onOffset: setOffset }} />
          <HourlyCard w={w} brief={preview == null ? data.brief : null} />
          <WeekCard w={w} onSelect={(d) => openSheet(`/day/${d}`)} onAll={() => go('week')} />
          <Details w={w} />
        </div>
      </div>
    );
  } else if (view === 'week') {
    body = (
      <div className="stack page">
        <h1 className="page-title">{place.name} 7일 예보</h1>
        <WeekCard w={w} onSelect={(d) => openSheet(`/day/${d}`)} />
        <p className="muted small center">날짜를 누르면 그날 시간별 예보와 옷차림을 볼 수 있어요.</p>
      </div>
    );
  } else if (view === 'picks') {
    body = (
      <div className="page">
        <h1 className="page-title">{place.name}, {data.pDate === w.today ? '오늘' : dayName(data.pDate, w.today)} 뭐 할까</h1>
        <Picks w={w} date={data.pDate} onDate={setPicksDate} ctx={data.pctx} picks={picks} loading={picksLoading}
          open={sheet?.type === 'item' ? sheet : null}
          onOpen={(it) => (it ? openSheet(`/picks/${it.kind}/${it.id}?date=${data.pDate}`) : closeSheet())}
          place={place} />
      </div>
    );
  } else {
    body = (
      <div className="page">
        <h1 className="page-title">장소</h1>
        <Places places={places} active={place?.id} forecasts={forecasts} onPick={pick} onAdd={addPlace}
          onRemove={removePlace} onLocate={() => locate()} locating={locating} />
      </div>
    );
  }

  return (
    <div className="app">
      <Sky theme={theme} day={isDay} />

      {desktop && (
        <aside className="side">
          <p className="logo"><Icon name="partly" size={20} />WeatherUp</p>
          <Places places={places} active={place?.id} forecasts={forecasts} onPick={pick} onAdd={addPlace}
            onRemove={removePlace} onLocate={() => locate()} locating={locating} />
        </aside>
      )}

      <div className="main">
        <header className="bar">
          <div className="bar-in">
            {desktop ? (
              <nav className="seg" aria-label="화면">
                {TABS.filter((t) => t.id !== 'places').map((t) => (
                  <NavLink key={t.id} to={t.path} end aria-current={view === t.id ? 'page' : undefined}>{t.label}</NavLink>
                ))}
              </nav>
            ) : (
              <p className="bar-title" />
            )}
            <div className="bar-tools">
              {stale && w && (
                <button className="stale" onClick={refresh} title="다시 받기">
                  <Icon name="cloud-off" size={14} />{online ? '업데이트 실패' : '오프라인'} · {updated.replace(' 업데이트', '')}
                </button>
              )}
              {desktop && w && !stale && (
                <button className="icon-btn" onClick={refresh} aria-label="새로고침" disabled={entry?.loading}>
                  <Icon name="refresh" size={18} className={entry?.loading ? 'spin' : ''} />
                </button>
              )}
              <button className="icon-btn" onClick={() => openSheet('/settings')} aria-label="설정">
                <Icon name="gear" size={20} />
              </button>
            </div>
          </div>
        </header>

        {preview != null && w && (
          <div className="preview-band" role="status">
            <span><b>{describe(preview).label}</b> 미리보기 중</span>
            <button onClick={() => setPreview(null)}>실제 날씨로</button>
          </div>
        )}

        {(pull > 0 || pulling) && (
          <div className="pull" style={{ height: pulling ? 48 : pull }} aria-hidden="true">
            <Icon name="refresh" size={20} className={pulling ? 'spin' : ''} style={{ transform: `rotate(${pull * 3}deg)` }} />
          </div>
        )}

        <main className="content" key={view + (place?.id || '')}>{body}</main>
      </div>

      {!desktop && (
        <nav className="tabbar" aria-label="화면">
          {TABS.map((t) => (
            <NavLink key={t.id} to={t.path} end aria-current={tab === t.id ? 'page' : undefined} onClick={() => window.scrollTo(0, 0)}>
              <Icon name={t.icon} size={22} />
              <span>{t.label}</span>
            </NavLink>
          ))}
        </nav>
      )}

      <MiniPlayer />
      {notice && <p className="toast" role="status">{notice}</p>}

      {sheet?.type === 'day' && w && w.days.some((x) => x.date === sheet.date) && (
        <DaySheet w={w} date={sheet.date} preview={preview} onClose={closeSheet}
          onPicks={(d) => navigate(`/picks?date=${d}`, { replace: true })} />
      )}
      {sheet?.type === 'settings' && (
        <Sheet title="설정" onClose={closeSheet}>
          <Settings preview={preview} onPreview={setPreview} />
        </Sheet>
      )}
    </div>
  );
}

/* 날짜를 누르면 올라오는 시트: 그날 요약 · 시간별 · 옷차림 */
function DaySheet({ w, date, preview, onClose, onPicks }) {
  const d = w.days.find((x) => x.date === date);
  const ctx = dayContext(w, date, preview);
  const look = outfit(ctx);
  const desc = describe(d.code);
  const [y, m, dd] = date.split('-').map(Number);
  const week = WEEK[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()];
  return (
    <Sheet title={`${dayName(date, w.today)} · ${m}월 ${dd}일 ${week}요일`} onClose={onClose}>
      <div className="day-sum">
        <Icon name={desc.icon} size={40} />
        <div>
          <p className="day-sum-t">{desc.label}</p>
          <p className="muted">최고 {round(d.max)}° · 최저 {round(d.min)}° · 강수확률 {d.pop ?? 0}%{d.rain > 0 ? ` · ${d.rain.toFixed(1)}mm` : ''}</p>
        </div>
      </div>
      <div className="sheet-block">
        <h3>시간별</h3>
        <Hourly w={w} date={date} />
      </div>
      <OutfitCard ctx={ctx} data={look} />
      <button className="btn-primary" onClick={() => onPicks(date)}>{dayName(date, w.today)} 추천 보기</button>
    </Sheet>
  );
}

function Skeleton() {
  return (
    <div className="skeleton" aria-busy="true" aria-label="날씨 불러오는 중">
      <span className="sk sk-place" />
      <span className="sk sk-temp" />
      <span className="sk sk-line" />
      <span className="sk sk-card" />
      <span className="sk sk-card short" />
    </div>
  );
}

/* 추천 콘텐츠: DB(recommend RPC) 먼저, 실패하면 로컬 엔진. 새 조건을 받는 동안은 이전 결과를 흐리게 유지 */
function usePicks(ctx) {
  const [state, setState] = useState({ picks: null, loading: false });
  const k = ctx && [ctx.date, ctx.theme, Math.round(ctx.feels), ctx.wet, ctx.snow, Math.round(ctx.wind)].join('|');
  useEffect(() => {
    if (!ctx) return undefined;
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    recommendRemote(ctx)
      .catch(() => recommendLocal(ctx))
      .then((picks) => { if (alive) setState({ picks, loading: false }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  return { picks: state.picks, picksLoading: state.loading };
}
