import { useEffect, useRef, useState } from 'react';
import Icon from './components/Icon.jsx';
import SearchBar from './components/SearchBar.jsx';
import { Hourly, Weekly } from './components/Forecast.jsx';
import { Outfit, Food, Activity, Music } from './components/Curation.jsx';
import { fetchWeather, describe, dayName, WEEK, round } from './lib/weather.js';
import { SEOUL, loadSaved, save, getPosition, reverseName } from './lib/geo.js';
import { dayContext, outfit, foods, activities, tracks, summary } from './lib/recommend.js';

const SECTIONS = [
  { id: 'weather', label: '날씨', icon: 'partly' },
  { id: 'outfit', label: '옷차림', icon: 'shirt' },
  { id: 'food', label: '먹을 것', icon: 'bowl' },
  { id: 'activity', label: '할 것', icon: 'walk' },
  { id: 'music', label: '음악', icon: 'note' },
];

export default function App() {
  const [loc, setLoc] = useState(() => loadSaved() || SEOUL);
  const [forecast, setForecast] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(null);
  const [preview, setPreview] = useState(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState('');
  const [saved, toggleSave] = useSaved();
  const active = useActiveSection(!!forecast);

  useEffect(() => {
    let request;
    const load = async () => {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      setFailed(false);
      try {
        const data = await fetchWeather(loc, controller.signal);
        if (!controller.signal.aborted) setForecast({ loc, data });
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    };
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 10 * 60 * 1000);
    return () => { request?.abort(); clearInterval(timer); };
  }, [loc, attempt]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  function pickPlace(place) {
    setLoc(place);
    save(place);
    setSelected(null);
    setPreview(null);
    setFailed(false);
    setNotice('');
  }

  async function locate() {
    setLocating(true);
    try {
      const pos = await getPosition();
      const name = await reverseName(pos);
      pickPlace({ ...pos, ...name, source: 'gps' });
    } catch (error) {
      setNotice(error?.code === 1 ? '위치 권한이 꺼져 있어요. 지역을 검색해서 골라 주세요.' : '현재 위치를 찾지 못했어요. 지역을 검색해 주세요.');
    } finally {
      setLocating(false);
    }
  }

  const w = forecast?.loc === loc ? forecast.data : null;
  const date = w?.days.some((d) => d.date === selected) ? selected : w?.today;
  const ctx = w && dayContext(w, date, preview);
  const live = w && dayContext(w, date);
  const placeName = [loc.name, loc.sub].filter(Boolean).join(' ');
  const isToday = w && date === w.today;
  const outfitData = ctx && outfit(ctx);

  return (
    <>
      <header className="top">
        <div className="wrap top-in">
          <a className="logo" href={import.meta.env.BASE_URL} aria-label="WeatherUp 처음으로">
            <span className="logo-mark" aria-hidden="true"><Icon name="partly" size={22} /></span>WeatherUp
          </a>
          <SearchBar
            loc={loc} w={w} date={date} preview={preview}
            onPlace={pickPlace} onDate={(d) => setSelected(d)} onPreview={setPreview}
            onLocate={locate} locating={locating}
          />
          <SavedMenu saved={saved} onRemove={toggleSave} />
        </div>
      </header>

      <nav className="cats" aria-label="섹션 바로가기">
        <div className="wrap cats-in">
          {SECTIONS.map((s) => (
            <a key={s.id} href={'#' + s.id} className={'cat' + (active === s.id ? ' on' : '')}>
              <Icon name={s.icon} size={24} />
              <span>{s.label}</span>
            </a>
          ))}
        </div>
      </nav>

      <main className="wrap">
        {notice && <p className="notice" role="status">{notice}</p>}
        {failed && (
          <div className="state" role="status">
            <p>{w ? '최신 예보를 가져오지 못했어요.' : '날씨 정보를 불러오지 못했어요.'}</p>
            <button className="btn-secondary" onClick={() => setAttempt((n) => n + 1)}>다시 불러오기</button>
          </div>
        )}
        {!w && !failed && <Loading />}

        {w && ctx && (
          <>
            <div className="title-row">
              <h1>{placeName}, {isToday ? '오늘' : dayName(date, w.today)}은 이렇게 준비하세요</h1>
              <p>{dateLabel(date)} · {live.label} · 최저 {round(live.min)}° 최고 {round(live.max)}°</p>
            </div>

            {preview != null && (
              <div className="preview-band" role="status">
                <Icon name={ctx.icon} size={20} />
                <p><b>{ctx.label}</b>일 때의 추천을 보고 있어요. 기온과 예보는 실제 값이에요.</p>
                <button className="btn-text" onClick={() => setPreview(null)}>실제 날씨로</button>
              </div>
            )}

            <div className="layout">
              <div className="content">
                <section className="block block-first" id="weather" aria-label="예보">
                  <Hourly key={date} w={w} date={date} />
                  <div className="week">
                    <h3 className="sub-title">7일 예보 <span>날짜를 누르면 그날 추천으로 바뀌어요</span></h3>
                    <Weekly w={w} selected={date} onSelect={(d) => setSelected(d)} />
                  </div>
                </section>

                <Outfit ctx={ctx} data={outfitData} saved={saved} onSave={toggleSave} />
                <Food data={foods(ctx)} placeName={placeName} saved={saved} onSave={toggleSave} />
                <Activity data={activities(ctx)} placeName={placeName} saved={saved} onSave={toggleSave} />
                <Music list={tracks(ctx, isToday ? w.now.day : true)} />
              </div>

              <aside className="rail">
                <NowCard w={w} ctx={ctx} live={live} isToday={isToday} date={date}
                  extras={outfitData.extras} onToday={() => setSelected(w.today)}
                  showLocate={loc.source === 'default'} onLocate={locate} locating={locating}
                  line={summary(w, live)} />
              </aside>
            </div>
          </>
        )}
      </main>

      <footer className="foot">
        <div className="wrap">
          <div className="foot-cols">
            <div>
              <h4>WeatherUp</h4>
              <p>지금 있는 곳의 날씨를 보고<br />입을 옷, 먹을 것, 할 것을 골라 드려요.</p>
            </div>
            <div>
              <h4>데이터</h4>
              <ul>
                <li><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">예보 · Open-Meteo</a></li>
                <li>위치 · BigDataCloud</li>
                <li>앨범 커버 · iTunes · 사진 · Unsplash</li>
              </ul>
            </div>
            <div>
              <h4>안내</h4>
              <ul>
                <li>예보는 1시간 단위로 바뀌어요.</li>
                <li><a href="https://www.weather.go.kr/" target="_blank" rel="noreferrer">기상특보는 기상청 날씨누리에서</a></li>
              </ul>
            </div>
          </div>
          <p className="legal">© 2026 유기상 · WeatherUp</p>
        </div>
      </footer>
    </>
  );
}

/* 오른쪽 고정 카드: 지금 날씨 + 오늘 챙길 것 */
function NowCard({ w, ctx, live, isToday, date, extras, onToday, showLocate, onLocate, locating, line }) {
  const now = describe(w.now.code);
  return (
    <div className="now-card">
      <div className="now-top">
        <div>
          <p className="now-label">지금 · {w.now.time.slice(11, 16)} 기준</p>
          <p className="now-temp">{round(w.now.temp)}°</p>
          <p className="now-cond">{now.label}</p>
        </div>
        <Icon name={now.icon} day={w.now.day} size={64} className="now-icon" />
      </div>
      <dl className="now-facts">
        <div><dt>체감</dt><dd>{round(w.now.feels)}°</dd></div>
        <div><dt>습도</dt><dd>{w.now.humidity}%</dd></div>
        <div><dt>바람</dt><dd>{round(w.now.wind)}m/s</dd></div>
      </dl>
      {w.yesterday && (
        <p className="now-line">
          어제 이 시간보다 {Math.abs(round(w.now.temp - w.yesterday.temp))}° {w.now.temp >= w.yesterday.temp ? '높아요' : '낮아요'}.
        </p>
      )}

      <div className="now-day">
        <p className="now-day-h">{isToday ? '오늘' : `${dayName(date, w.today)} (${+date.slice(5, 7)}/${+date.slice(8, 10)})`}</p>
        <p className="now-day-v">{live.label} · {round(live.min)}° / {round(live.max)}°</p>
        <p className="now-day-s">{line}</p>
      </div>

      <div className="now-bring">
        <p className="now-day-h">챙길 것</p>
        {extras.length ? (
          <ul>{extras.map((e) => <li key={e.k}><b>{e.k}</b><span>{e.why}</span></li>)}</ul>
        ) : <p className="muted">따로 챙길 건 없어요.</p>}
      </div>

      {!isToday && <button className="btn-primary" onClick={onToday}>오늘 추천 보기</button>}
      {isToday && showLocate && (
        <button className="btn-primary" onClick={onLocate} disabled={locating}>{locating ? '위치 찾는 중' : '내 위치 날씨로 보기'}</button>
      )}
      {ctx.preview && <p className="now-note">추천은 {ctx.label} 기준으로 보는 중이에요.</p>}
    </div>
  );
}

/* 저장한 추천 */
function SavedMenu({ saved, onRemove }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [open]);
  return (
    <div className="saved" ref={box}>
      <button className="saved-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Icon name="heart" size={18} /><span className="saved-txt">저장</span>{saved.length > 0 && <em>{saved.length}</em>}
      </button>
      {open && (
        <div className="panel panel-saved" role="dialog" aria-label="저장한 추천">
          <p className="panel-title">저장한 추천</p>
          {saved.length === 0 ? (
            <p className="panel-note">사진 오른쪽 위 하트를 누르면 여기에 모여요.</p>
          ) : (
            <ul>
              {saved.map((s) => (
                <li key={s.id}>
                  <a href={s.url} target="_blank" rel="noreferrer">
                    <img src={import.meta.env.BASE_URL + s.img} alt="" />
                    <span><b>{s.title}</b><small>{s.kind}</small></span>
                  </a>
                  <button className="x" onClick={() => onRemove(s)} aria-label={`${s.title} 저장 취소`}><Icon name="close" size={16} /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function useSaved() {
  const KEY = 'wu.saved.v1';
  const [list, setList] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  });
  const toggle = (item) => {
    setList((prev) => {
      const next = prev.some((x) => x.id === item.id) ? prev.filter((x) => x.id !== item.id) : [item, ...prev].slice(0, 30);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 무시 */ }
      return next;
    });
  };
  return [list, toggle];
}

/* 스크롤 위치에 맞춰 위쪽 카테고리 밑줄 이동 */
function useActiveSection(ready) {
  const [active, setActive] = useState('weather');
  useEffect(() => {
    if (!ready) return;
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (vis[0]) setActive(vis[0].target.id);
    }, { rootMargin: '-160px 0px -55% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ready]);
  return active;
}

function Loading() {
  return (
    <div className="loading" aria-busy="true">
      <span className="sk sk-title" />
      <div className="layout">
        <div className="content"><span className="sk sk-block" /><span className="sk sk-block" /></div>
        <aside className="rail"><span className="sk sk-card" /></aside>
      </div>
    </div>
  );
}

function dateLabel(date) {
  const [y, m, d] = date.split('-').map(Number);
  const week = WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}월 ${d}일 ${week}요일`;
}
