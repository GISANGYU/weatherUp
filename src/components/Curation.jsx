import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { round } from '../lib/weather.js';

const img = (path) => import.meta.env.BASE_URL + path;
const mapSearch = (query) => `https://map.naver.com/p/search/${encodeURIComponent(query)}`;

function BlockHead({ id, title, note }) {
  return (
    <header className="block-head">
      <h2 id={id} className="block-title">{title}</h2>
      {note && <p>{note}</p>}
    </header>
  );
}

/* 사진 카드: 사진 위 왼쪽에 이유 배지, 오른쪽에 저장 하트 */
function Card({ item, kind, href, title, sub, badge, ratio = 'square', saved, onSave }) {
  const isSaved = saved.some((x) => x.id === item.id);
  return (
    <li className={'card card-' + ratio}>
      <a href={href} target="_blank" rel="noreferrer">
        <div className="ph">
          <img src={img(item.img)} alt="" loading="lazy" />
          {badge && <span className="badge">{badge}</span>}
        </div>
        <h3 className="card-title">{title}</h3>
        {sub && <p className="card-sub">{sub}</p>}
      </a>
      <button
        className={'heart' + (isSaved ? ' on' : '')}
        aria-pressed={isSaved}
        aria-label={isSaved ? `${title} 저장 취소` : `${title} 저장`}
        onClick={() => onSave({ id: item.id, title, kind, img: item.img, url: href })}
      >
        <Icon name="heart" size={18} />
      </button>
    </li>
  );
}

export function Outfit({ ctx, data, saved, onSave }) {
  const { band, looks } = data;
  const period = ctx.period && (ctx.period[0] === ctx.period[1] ? `${ctx.period[0]}시` : `${ctx.period[0]}~${ctx.period[1]}시`);
  const rows = [['겉옷', band.outer], ['상의', band.top], ['하의', band.bottom], ['신발', band.shoes]];
  return (
    <section className="block" id="outfit" aria-labelledby="h-outfit">
      <BlockHead id="h-outfit" title="옷차림" note={`${period ? period + ' ' : ''}체감온도 평균 ${round(ctx.feels)}° 기준`} />
      <div className="outfit">
        <p className="outfit-title">{band.title}</p>
        <dl className="outfit-rows">
          {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      </div>
      <p className="list-note">이런 조합이 비슷해요</p>
      <ul className="grid grid-3">
        {looks.map((l) => (
          <Card key={l.id} item={l} kind="옷차림" href={l.url} title={l.items.slice(0, 2).join(' + ')} sub={l.brand}
            ratio="tall" saved={saved} onSave={onSave} />
        ))}
      </ul>
    </section>
  );
}

const FOOD_BADGE = (f, ctx) => (f.rain ? '비 오는 날' : f.temp === 'W' ? '따뜻한 메뉴' : f.temp === 'C' ? '시원한 메뉴' : null);

export function Food({ data, placeName, saved, onSave }) {
  return (
    <section className="block" id="food" aria-labelledby="h-food">
      <BlockHead id="h-food" title="먹을 것" note={data.why} />
      <ul className="grid grid-4">
        {data.list.slice(0, 4).map((f) => (
          <Card key={f.id} item={f} kind="먹을 것" href={mapSearch(`${placeName} ${f.title}`)}
            title={f.title} sub={f.items.join(' · ')} badge={FOOD_BADGE(f)} saved={saved} onSave={onSave} />
        ))}
      </ul>
      <p className="list-note">사진을 누르면 {placeName} 근처에서 찾아봐요.</p>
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

export function Activity({ data, placeName, saved, onSave }) {
  return (
    <section className="block" id="activity" aria-labelledby="h-act">
      <BlockHead id="h-act" title="할 것" note={data.why} />
      <ul className="grid grid-4">
        {data.list.map((a) => {
          const title = ACTIVITY_NAMES[a.id] || a.title;
          const atHome = HOME_ACTIVITIES.has(a.id);
          const where = atHome ? '집에서' : a.place.startsWith('O') ? '야외' : '실내';
          const meta = a.meta ? [a.meta.duration, a.meta.cost].filter((x) => x && x !== '자유').join(' · ') : '';
          return (
            <Card key={a.id} item={a} kind="할 것" ratio="tall"
              href={atHome ? `https://www.google.com/search?q=${encodeURIComponent(title)}` : mapSearch(`${placeName} ${title}`)}
              title={title} sub={meta || a.items.join(' · ')} badge={where} saved={saved} onSave={onSave} />
          );
        })}
      </ul>
    </section>
  );
}

export function Music({ list }) {
  return (
    <section className="block" id="music" aria-labelledby="h-music">
      <BlockHead id="h-music" title="음악" note="누르면 YouTube에서 열려요" />
      <ul className="tracks">
        {list.map((m) => (
          <li key={m.title + m.artist}>
            <a href={m.link} target="_blank" rel="noreferrer">
              <Cover key={m.title + m.artist} title={m.title} artist={m.artist} />
              <span className="tr-txt"><b>{m.title}</b><span>{m.artist}</span></span>
              <span className="tr-play" aria-hidden="true"><Icon name="play" size={14} /></span>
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
