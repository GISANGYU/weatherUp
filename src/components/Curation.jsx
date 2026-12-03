import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { BAND_SCALE } from '../lib/recommend.js';
import { round } from '../lib/weather.js';

const BASE = import.meta.env.BASE_URL;
const img = (p) => BASE + p;

/* ───────── 옷차림 ───────── */
export function Outfit({ ctx, data }) {
  const { band, extras, looks } = data;
  const lo = BAND_SCALE[0], hi = BAND_SCALE[BAND_SCALE.length - 1];
  const pos = Math.min(100, Math.max(0, ((ctx.feels - lo) / (hi - lo)) * 100));
  return (
    <section className="block" id="outfit" aria-labelledby="h-outfit">
      <header className="block-head">
        <h2 id="h-outfit">옷차림</h2>
        <p>외출 시간대(오전 9시~오후 9시) 체감온도 평균 <b>{round(ctx.feels)}°</b> 기준</p>
      </header>

      <div className="outfit">
        <div className="outfit-main">
          <p className="outfit-title">{band.title}</p>
          <dl className="outfit-table">
            <div><dt>겉옷</dt><dd>{band.outer}</dd></div>
            <div><dt>상의</dt><dd>{band.top}</dd></div>
            <div><dt>하의</dt><dd>{band.bottom}</dd></div>
            <div><dt>신발</dt><dd>{band.shoes}</dd></div>
          </dl>
          <div className="scale" aria-hidden="true">
            <div className="scale-bar">
              {BAND_SCALE.slice(1, -1).map((t) => <i key={t} style={{ left: ((t - lo) / (hi - lo)) * 100 + '%' }}><span>{t}°</span></i>)}
              <b style={{ left: pos + '%' }} />
            </div>
          </div>
        </div>
        <div className="outfit-extra">
          <h3>챙기면 좋은 것</h3>
          {extras.length ? (
            <ul>
              {extras.map((e) => <li key={e.k}><b>{e.k}</b><span>{e.why}</span></li>)}
            </ul>
          ) : (
            <p className="muted">따로 챙길 건 없어요.</p>
          )}
        </div>
      </div>

      <div className="looks">
        {looks.map((l) => (
          <a className="look" key={l.id} href={l.url} target="_blank" rel="noreferrer">
            <div className="ph"><img src={img(l.img)} alt="" loading="lazy" /></div>
            <p className="look-brand">{l.brand}</p>
            <p className="look-items">{l.items.join(', ')}</p>
          </a>
        ))}
      </div>
    </section>
  );
}

/* ───────── 먹을 것 ───────── */
export function Food({ data }) {
  const [first, ...rest] = data.list;
  const mapLink = (f) => f.url || `https://map.naver.com/p/search/${encodeURIComponent((f.area ? f.area + ' ' : '') + f.title)}`;
  return (
    <section className="block" id="food" aria-labelledby="h-food">
      <header className="block-head">
        <h2 id="h-food">먹을 것</h2>
        <p>{data.why} 골랐어요</p>
      </header>
      <div className="food">
        <a className="food-lead" href={mapLink(first)} target="_blank" rel="noreferrer">
          <div className="ph"><img src={img(first.img)} alt="" loading="lazy" /></div>
          <div className="food-cap">
            <h3>{first.title}</h3>
            <p>{first.area ? `${first.area} · ` : ''}{first.items.join(', ')}</p>
          </div>
        </a>
        <ul className="food-list">
          {rest.map((f) => (
            <li key={f.id}>
              <a href={mapLink(f)} target="_blank" rel="noreferrer">
                <div className="ph"><img src={img(f.img)} alt="" loading="lazy" /></div>
                <div>
                  <h3>{f.title}</h3>
                  <p>{f.area ? `${f.area} · ` : ''}{f.items.join(', ')}</p>
                </div>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────── 할 것 ───────── */
export function Activity({ data }) {
  return (
    <section className="block" id="activity" aria-labelledby="h-act">
      <header className="block-head">
        <h2 id="h-act">할 것</h2>
        <p>{data.why} 골랐어요</p>
      </header>
      <ul className="acts">
        {data.list.map((a) => (
          <li key={a.id}>
            <a href={a.url || `https://map.naver.com/p/search/${encodeURIComponent(a.title)}`} target="_blank" rel="noreferrer">
              <div className="ph"><img src={img(a.img)} alt="" loading="lazy" /></div>
              <span className={'tag ' + (a.place[0] === 'O' ? 'out' : 'in')}>{a.place[0] === 'O' ? '야외' : '실내'}</span>
              <h3>{a.title}</h3>
              <p>
                {a.meta ? [a.meta.duration, a.meta.cost].filter(Boolean).join(' · ') : a.items.join(', ')}
              </p>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────── 들을 것 ───────── */
export function Music({ list, label }) {
  return (
    <section className="block" id="music" aria-labelledby="h-music">
      <header className="block-head">
        <h2 id="h-music">들을 것</h2>
        <p>{label} 날 자주 듣게 되는 곡들</p>
      </header>
      <ol className="tracks">
        {list.map((m, i) => (
          <li key={m.title + m.artist}>
            <a href={m.link} target="_blank" rel="noreferrer">
              <span className="tr-no">{String(i + 1).padStart(2, '0')}</span>
              <Cover title={m.title} artist={m.artist} />
              <span className="tr-txt"><b>{m.title}</b><span>{m.artist}</span></span>
              <span className="tr-play" aria-label="유튜브에서 듣기"><Icon name="play" size={16} /></span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* 앨범 커버: iTunes 검색 API(JSONP). 실패하면 첫 글자 타일 */
const COVER_KEY = 'wu.covers.v1';
let coverCache = {};
try { coverCache = JSON.parse(localStorage.getItem(COVER_KEY)) || {}; } catch { /* 무시 */ }
let seq = 0;
function fetchCover(term) {
  if (coverCache[term] !== undefined) return Promise.resolve(coverCache[term]);
  return new Promise((resolve) => {
    const cb = `__wu_cover_${++seq}`;
    const s = document.createElement('script');
    const done = (url) => {
      delete window[cb]; s.remove(); clearTimeout(timer);
      coverCache[term] = url;
      try { localStorage.setItem(COVER_KEY, JSON.stringify(coverCache)); } catch { /* 무시 */ }
      resolve(url);
    };
    const timer = setTimeout(() => done(null), 6000);
    window[cb] = (j) => done(j.results?.[0]?.artworkUrl100?.replace('100x100', '200x200') || null);
    s.onerror = () => done(null);
    s.src = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=1&country=KR&callback=${cb}`;
    document.head.appendChild(s);
  });
}

function Cover({ title, artist }) {
  const term = `${artist.split(/ ft\.| &|\(/)[0]} ${title.split('(')[0]}`.trim();
  const [url, setUrl] = useState(coverCache[term] || null);
  useEffect(() => {
    let alive = true;
    fetchCover(term).then((u) => alive && setUrl(u));
    return () => { alive = false; };
  }, [term]);
  return (
    <span className="tr-cover">
      {url ? <img src={url} alt="" loading="lazy" /> : <em>{title[0]}</em>}
    </span>
  );
}
