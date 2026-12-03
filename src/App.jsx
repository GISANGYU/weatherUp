import { useCallback, useEffect, useMemo, useState } from 'react';
import Sky from './components/Sky.jsx';
import Icon from './components/Icon.jsx';
import Place from './components/Place.jsx';
import { Hourly, Weekly } from './components/Forecast.jsx';
import { Outfit, Food, Activity, Music } from './components/Curation.jsx';
import { fetchWeather, describe, dayName, PREVIEWS, WEEK, round } from './lib/weather.js';
import { SEOUL, loadSaved, save, getPosition, reverseName } from './lib/geo.js';
import { dayContext, outfit, foods, activities, tracks, summary } from './lib/recommend.js';

// 밝은 하늘(어두운 글자) 테마
const LIGHT = new Set(['snowy', 'dusty']);

export default function App() {
  const [loc, setLoc] = useState(() => loadSaved() || SEOUL);
  const [w, setW] = useState(null);
  const [err, setErr] = useState(null);
  const [date, setDate] = useState(null);
  const [preview, setPreview] = useState(null); // 수동 전환한 날씨 코드
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async (l) => {
    setErr(null);
    try {
      const data = await fetchWeather(l);
      setW(data);
      setDate((d) => (d && data.days.some((x) => x.date === d) ? d : data.today));
    } catch (e) {
      setErr('날씨를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    }
  }, []);

  useEffect(() => { load(loc); }, [loc, load]);

  // 10분마다 새로 받기 (탭이 보일 때만)
  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) load(loc); }, 10 * 60 * 1000);
    return () => clearInterval(id);
  }, [loc, load]);

  const pickPlace = (p) => { setLoc(p); save(p); setPreview(null); };

  const locate = async () => {
    setLocating(true);
    try {
      const pos = await getPosition();
      const name = await reverseName(pos);
      pickPlace({ ...pos, ...name, source: 'gps' });
    } catch (e) {
      setNotice(e?.code === 1 ? '위치 권한이 꺼져 있어요. 지역을 검색해서 골라 주세요.' : '현재 위치를 찾지 못했어요.');
      setTimeout(() => setNotice(''), 4000);
    } finally {
      setLocating(false);
    }
  };

  const view = useMemo(() => {
    if (!w || !date) return null;
    const ctx = dayContext(w, date, preview);
    const isDay = preview != null ? true : date === w.today ? w.now.day : true;
    return {
      ctx,
      isDay,
      outfit: outfit(ctx),
      foods: foods(ctx),
      acts: activities(ctx),
      music: tracks(ctx, isDay),
      lines: summary(w, ctx),
    };
  }, [w, date, preview]);

  // 하늘 테마: 미리보기 > 지금 날씨
  const skyCode = preview ?? w?.now.code;
  const sky = skyCode != null ? describe(skyCode) : { theme: 'sunny', label: '' };
  const skyDay = preview != null ? true : w ? w.now.day : true;
  const tone = LIGHT.has(sky.theme) && skyDay ? 'light' : 'dark';

  useEffect(() => {
    document.documentElement.dataset.theme = sky.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.querySelector('.sky') || document.body).backgroundColor;
  }, [sky.theme, skyDay]);

  return (
    <div className="app" data-theme={sky.theme} data-time={skyDay ? 'day' : 'night'} data-tone={tone}>
      <section className="sky">
        <Sky theme={sky.theme} day={skyDay} />
        <div className="wrap">
          <header className="bar">
            <a className="logo" href={import.meta.env.BASE_URL} aria-label="WeatherUp 처음으로">WeatherUp</a>
            <Place loc={loc} onPick={pickPlace} onLocate={locate} locating={locating} />
          </header>

          {notice && <p className="toast" role="status">{notice}</p>}

          {err && (
            <div className="state">
              <p>{err}</p>
              <button onClick={() => load(loc)}>다시 불러오기</button>
            </div>
          )}

          {!w && !err && <Skeleton />}

          {w && view && (
            <div className="now-grid">
              <div className="now">
                <p className="now-meta">
                  {stamp(w.now.time)} 기준
                  {loc.source === 'default' && <button className="link" onClick={locate}>내 위치로 보기</button>}
                </p>
                <div className="now-temp">
                  <span className="deg">{round(w.now.temp)}</span><span className="unit">°</span>
                </div>
                <p className="now-cond">
                  {preview != null ? <><span className="pv">미리보기</span>{sky.label}</> : describe(w.now.code).label}
                </p>
                <p className="now-sub">
                  체감 {round(w.now.feels)}° <i /> 최고 {round(w.days[0].max)}° <i /> 최저 {round(w.days[0].min)}° <i /> 습도 {w.now.humidity}% <i /> 바람 {round(w.now.wind)}m/s
                </p>
                <div className="now-lines">
                  {(date === w.today && preview == null ? view.lines : summary(w, dayContext(w, w.today))).map((l) => <p key={l}>{l}</p>)}
                </div>

                <div className="switch">
                  <span className="switch-label">다른 날씨로 바꿔 보기</span>
                  <div className="chips" role="group" aria-label="날씨 바꿔 보기">
                    {PREVIEWS.map((p) => (
                      <button key={p.theme} className={'chip' + (preview === p.code ? ' on' : '')} aria-pressed={preview === p.code}
                        onClick={() => setPreview(preview === p.code ? null : p.code)}>
                        <Icon name={describe(p.code).icon} size={16} />{p.label}
                      </button>
                    ))}
                    {preview != null && (
                      <button className="chip back" onClick={() => setPreview(null)}><Icon name="undo" size={16} />실제 날씨</button>
                    )}
                  </div>
                </div>
              </div>

              <aside className="week">
                <h2 className="mini-h">7일 예보</h2>
                <Weekly w={w} selected={date} onSelect={setDate} />
              </aside>

              <div className="hours">
                <h2 className="mini-h">{date === w.today ? '앞으로 24시간' : `${dayName(date, w.today)} 시간별`}</h2>
                <Hourly w={w} date={date} />
              </div>
            </div>
          )}
        </div>
      </section>

      {w && view && (
        <main className="paper">
          <nav className="tabs" aria-label="추천 바로가기">
            <div className="wrap tabs-in">
              <p className="tabs-day">
                <b>{dayName(date, w.today)}</b>
                <span>{dateLabel(date)} · {preview != null ? `${describe(preview).label}(미리보기)` : view.ctx.label} · {round(view.ctx.min)}°/{round(view.ctx.max)}°</span>
              </p>
              <div className="tabs-links">
                <a href="#outfit">옷차림</a><a href="#food">먹을 것</a><a href="#activity">할 것</a><a href="#music">들을 것</a>
              </div>
            </div>
          </nav>
          <div className="wrap">
            <Outfit ctx={view.ctx} data={view.outfit} />
            <Food data={view.foods} />
            <Activity data={view.acts} />
            <Music list={view.music} label={preview != null ? describe(preview).label : view.ctx.label} />
          </div>
        </main>
      )}

      <footer className="foot">
        <div className="wrap foot-in">
          <p className="logo">WeatherUp</p>
          <p>날씨 Open-Meteo · 위치 BigDataCloud · 지역 검색 Open-Meteo Geocoding · 앨범 커버 iTunes · 사진 Unsplash</p>
          <p>예보는 참고용이에요. 기상특보는 기상청 날씨누리에서 확인하세요.</p>
          <p className="muted">© 2026 유기상</p>
        </div>
      </footer>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="now-grid skel" aria-busy="true" aria-label="불러오는 중">
      <div className="now"><span className="sk w40" /><span className="sk big" /><span className="sk w60" /><span className="sk w80" /></div>
      <aside className="week">{Array.from({ length: 7 }, (_, i) => <span key={i} className="sk row" />)}</aside>
    </div>
  );
}

function stamp(t) {
  const d = new Date(t);
  const h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]}) ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${m}`;
}
function dateLabel(date) {
  const d = new Date(date + 'T00:00');
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}
