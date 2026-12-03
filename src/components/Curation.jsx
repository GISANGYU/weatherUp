import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { round } from '../lib/weather.js';

const img = (path) => import.meta.env.BASE_URL + path;
const mapSearch = (query) => `https://map.naver.com/p/search/${encodeURIComponent(query)}`;

function BlockHead({ id, title, note }) {
  return (
    <header className="block-head">
      <h3 id={id}>{title}</h3>
      {note && <p>{note}</p>}
    </header>
  );
}

export function Outfit({ ctx, data }) {
  const { band, extras, looks } = data;
  const period = ctx.period && (ctx.period[0] === ctx.period[1] ? `${ctx.period[0]}시` : `${ctx.period[0]}~${ctx.period[1]}시 평균`);
  return (
    <section className="block" id="outfit" aria-labelledby="h-outfit">
      <BlockHead id="h-outfit" title="옷차림" note={`${period || '현재'} 체감온도 ${round(ctx.feels)}° 기준`} />

      <div className="outfit">
        <div>
          <h4>{band.title}</h4>
          <dl className="outfit-table">
            <div><dt>겉옷</dt><dd>{band.outer}</dd></div>
            <div><dt>상의</dt><dd>{band.top}</dd></div>
            <div><dt>하의</dt><dd>{band.bottom}</dd></div>
            <div><dt>신발</dt><dd>{band.shoes}</dd></div>
          </dl>
        </div>
        <div className="outfit-extra">
          <h4>외출 준비</h4>
          {extras.length ? (
            <ul>
              {extras.map((e) => <li key={e.k}><b>{e.k}</b><span>{e.why}</span></li>)}
            </ul>
          ) : (
            <p className="muted">날씨에 따라 추가로 챙길 물건이 없습니다.</p>
          )}
        </div>
      </div>

      <div className="looks">
        {looks.map((l) => (
          <a className="look" key={l.id} href={l.url} target="_blank" rel="noreferrer">
            <div className="ph"><img src={img(l.img)} alt="" loading="lazy" /></div>
            <p className="look-items">{l.items.join(' · ')}</p>
            <p className="look-brand">{l.brand} <span aria-hidden="true">↗</span></p>
          </a>
        ))}
      </div>
    </section>
  );
}

export function Food({ data, placeName }) {
  return (
    <section className="block" id="food" aria-labelledby="h-food">
      <BlockHead id="h-food" title="메뉴" note={data.why} />
      <ul className="food">
        {data.list.map((f) => (
          <li key={f.id}>
            <a href={mapSearch(`${placeName} ${f.title}`)} target="_blank" rel="noreferrer" aria-label={`${f.title}, ${placeName} 주변 지도에서 검색`}>
              <div className="ph"><img src={img(f.img)} alt="" loading="lazy" /></div>
              <h4>{f.title} <span aria-hidden="true">↗</span></h4>
              <p>{f.items.join(' · ')}</p>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

const ACTIVITY_NAMES = {
  sa1: '자전거 타기', sa3: '공원에서 달리기', sa7: '카약 체험',
  pca1: '한옥 골목 산책', pca2: '카페 방문', pca3: '공원 피크닉',
  pca4: '전통시장 구경', pca5: '자전거 타기', pca6: '골목 맛집 방문',
  pca7: '한옥마을 산책', pca8: '전통시장 구경', pca9: '독립서점 방문',
  pca10: '둘레길 걷기', pca11: '공원 산책', pca12: '전시 관람',
  dua1: '미술관 관람', dua2: '대형 서점', dua11: '복합 쇼핑몰', dua12: '전시 관람',
};
const HOME_ACTIVITIES = new Set(['ca3', 'ca10', 'rai3', 'rai4', 'rai5', 'rai6', 'rai7', 'rai8', 'rai9', 'rai10', 'rai11', 'snoa4']);

export function Activity({ data, placeName }) {
  return (
    <section className="block" id="activity" aria-labelledby="h-act">
      <BlockHead id="h-act" title="활동" note={data.why} />
      <ul className="acts">
        {data.list.map((a) => {
          const title = ACTIVITY_NAMES[a.id] || a.title;
          const atHome = HOME_ACTIVITIES.has(a.id);
          const card = (
            <>
              <div className="ph"><img src={img(a.img)} alt="" loading="lazy" /></div>
              <p className="activity-type">{atHome ? '집에서' : a.place.startsWith('O') ? '야외' : '실내'}</p>
              <h4>{title}{!atHome && <span aria-hidden="true"> ↗</span>}</h4>
            </>
          );
          return (
            <li key={a.id}>
              {atHome ? card : <a href={mapSearch(`${placeName} ${title}`)} target="_blank" rel="noreferrer">{card}</a>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Music({ list }) {
  return (
    <section className="block" id="music" aria-labelledby="h-music">
      <BlockHead id="h-music" title="음악" note="YouTube에서 듣기" />
      <ul className="tracks">
        {list.map((m) => (
          <li key={m.title + m.artist}>
            <a href={m.link} target="_blank" rel="noreferrer">
              <Cover key={m.title + m.artist} title={m.title} artist={m.artist} />
              <span className="tr-txt"><b>{m.title}</b><span>{m.artist}</span></span>
              <span className="tr-play"><Icon name="play" size={15} /></span>
            </a>
          </li>
        ))}
      </ul>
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
