import { useEffect, useState } from 'react';
import Icon from './components/Icon.jsx';
import Place from './components/Place.jsx';
import { Hourly, Weekly } from './components/Forecast.jsx';
import { Outfit, Food, Activity, Music } from './components/Curation.jsx';
import { fetchWeather, describe, dayName, PREVIEWS, WEEK, round } from './lib/weather.js';
import { SEOUL, loadSaved, save, getPosition, reverseName } from './lib/geo.js';
import { dayContext, outfit, foods, activities, tracks, summary } from './lib/recommend.js';

export default function App() {
  const [loc, setLoc] = useState(() => loadSaved() || SEOUL);
  const [forecast, setForecast] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(null);
  const [preview, setPreview] = useState(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState('');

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
      setNotice(error?.code === 1 ? '위치 권한을 허용하거나 지역을 검색해 주세요.' : '현재 위치를 찾을 수 없습니다. 지역을 검색해 주세요.');
    } finally {
      setLocating(false);
    }
  }

  const w = forecast?.loc === loc ? forecast.data : null;
  const date = w?.days.some((d) => d.date === selected) ? selected : w?.today;
  const current = w && describe(w.now.code);
  const liveContext = w && dayContext(w, date);
  const ctx = w && dayContext(w, date, preview);
  const outfitData = ctx && outfit(ctx);
  const placeName = [loc.name, loc.sub].filter(Boolean).join(' ');
  const dateTitle = w && dayName(date, w.today);

  return (
    <>
      <header className="site-header">
        <div className="wrap bar">
          <a className="logo" href={import.meta.env.BASE_URL} aria-label="WeatherUp 처음으로">Weather<span>Up</span></a>
          <nav className="site-nav" aria-label="주 메뉴">
            <a href="#forecast">일기예보</a>
            <a href="#recommendations">생활 추천</a>
          </nav>
          <Place loc={loc} onPick={pickPlace} onLocate={locate} locating={locating} />
        </div>
      </header>

      <main className="wrap main">
        <section id="forecast" aria-labelledby="place-heading">
          <div className="page-head">
            <div>
              <p className="date-line">{w && dateLabel(w.today, true)}</p>
              <h1 id="place-heading">{placeName} 날씨</h1>
            </div>
            {loc.source === 'default' && (
              <button className="locate-link" onClick={locate} disabled={locating}>
                <Icon name="locate" size={17} />{locating ? '위치 확인 중' : '내 위치로 보기'}
              </button>
            )}
          </div>

          {notice && <p className="notice" role="status">{notice}</p>}
          {failed && (
            <div className="state" role="status">
              <p>{w ? '최신 예보를 가져오지 못했습니다.' : '날씨 정보를 불러오지 못했습니다.'}</p>
              <button onClick={() => setAttempt((n) => n + 1)}>다시 불러오기</button>
            </div>
          )}
          {!w && !failed && <div className="state" role="status">날씨 정보를 불러오는 중입니다.</div>}

          {w && (
            <div className="forecast-grid">
              <section className="current" aria-labelledby="current-heading" data-condition={current.theme} data-night={!w.now.day}>
                <div className="current-head">
                  <h2 id="current-heading">현재 날씨</h2>
                  <span>{w.now.time.slice(11, 16)} 기준</span>
                </div>
                <div className="current-body">
                  <div>
                    <p className="temperature">{round(w.now.temp)}<span>°</span><small>C</small></p>
                    <p className="condition">{current.label} <span>체감 {round(w.now.feels)}°</span></p>
                  </div>
                  <Icon name={current.icon} day={w.now.day} size={128} className="current-icon" />
                </div>
                <dl className="weather-facts">
                  <div><dt>최저 / 최고</dt><dd>{round(w.days[0].min)}° / {round(w.days[0].max)}°</dd></div>
                  <div><dt>습도</dt><dd>{w.now.humidity}%</dd></div>
                  <div><dt>바람</dt><dd>{round(w.now.wind)} m/s</dd></div>
                </dl>
              </section>

              <section className="hours forecast-panel" aria-label={dateTitle + ' 시간별 예보'}>
                <Hourly key={date} w={w} date={date} />
              </section>

              <section className="week forecast-panel" aria-labelledby="weekly-heading">
                <div className="panel-title">
                  <h2 id="weekly-heading">7일 예보</h2>
                  <span>최저 · 최고</span>
                </div>
                <Weekly w={w} selected={date} onSelect={(d) => { setSelected(d); setPreview(null); }} />
              </section>
            </div>
          )}
        </section>

        {w && ctx && (
          <section className="paper" id="recommendations" aria-labelledby="rec-heading">
            <div className="rec-head">
              <div>
                <p className="date-line">{dateLabel(date)} {dateTitle} · {liveContext.label}</p>
                <h2 id="rec-heading">생활 추천</h2>
              </div>
              <details className="preview">
                <summary>추천 미리보기</summary>
                <div className="preview-panel">
                  <p>날씨를 바꿔 추천을 미리 볼 수 있습니다.</p>
                  <div className="chips" role="group" aria-label="추천에 적용할 날씨">
                    <button className={preview == null ? 'on' : ''} aria-pressed={preview == null} onClick={() => setPreview(null)}>실제 날씨</button>
                    {PREVIEWS.map((p) => (
                      <button key={p.code} className={preview === p.code ? 'on' : ''} aria-pressed={preview === p.code} onClick={() => setPreview(p.code)}>{p.label}</button>
                    ))}
                  </div>
                </div>
              </details>
            </div>

            <div className="brief" aria-live="polite">
              <div>
                <Icon name={preview == null ? 'arrow' : ctx.icon} size={21} />
                <p>{preview == null ? summary(w, liveContext) : `${ctx.label} 조건으로 추천 미리보기 중`}</p>
              </div>
              {preview != null && <button onClick={() => setPreview(null)}>실제 날씨로 돌아가기</button>}
            </div>

            <nav className="section-nav" aria-label="생활 추천 바로가기">
              <a href="#outfit">옷차림</a><a href="#food">메뉴</a><a href="#activity">활동</a><a href="#music">음악</a>
            </nav>
            <Outfit ctx={ctx} data={outfitData} />
            <Food data={foods(ctx)} placeName={placeName} />
            <Activity data={activities(ctx)} placeName={placeName} />
            <Music list={tracks(ctx, date === w.today ? w.now.day : true)} />
          </section>
        )}
      </main>

      <footer className="foot">
        <div className="wrap foot-in">
          <p className="logo">Weather<span>Up</span></p>
          <div>
            <p>예보 <a href="https://open-meteo.com/">Open-Meteo</a> · 위치 BigDataCloud · 사진 Unsplash · 앨범 커버 iTunes</p>
            <p><a href="https://www.weather.go.kr/">기상청 날씨누리</a>에서 기상특보를 확인할 수 있습니다.</p>
          </div>
          <p>© 2026 유기상</p>
        </div>
      </footer>
    </>
  );
}

function dateLabel(date, weekday = false) {
  const [year, month, day] = date.split('-').map(Number);
  const week = WEEK[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${month}월 ${day}일${weekday ? ` ${week}요일` : ''}`;
}
