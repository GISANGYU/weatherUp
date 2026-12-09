import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import Sheet from './Sheet.jsx';
import { dayName, round } from '../lib/weather.js';
import { useMusic } from '../lib/music.jsx';
import { useCover, prefetchCovers } from '../lib/covers.js';
import { fetchNearby, KIND_LABEL, distLabel, walkLabel } from '../lib/nearby.js';
import { bestWindow } from '../lib/timing.js';
import { foods as foodWhy, activities as actWhy } from '../lib/recommend.js';

const img = (path) => import.meta.env.BASE_URL + path;
const PLACE = { I: '실내', IC: '실내', O: '야외', OW: '야외', OS: '야외 · 눈', OC: '야외' };

/* 추천 탭: 날짜 → 코디 · 먹을 것 · 할 것 · 들을 것. 콘텐츠는 DB(recommend RPC)에서 온다 */
export default function Picks({ w, date, onDate, ctx, picks, loading, open, onOpen, place }) {
  const food = foodWhy(ctx);
  const act = actWhy(ctx);
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [date]);
  useEffect(() => { if (picks?.tracks) prefetchCovers(picks.tracks); }, [picks]);

  return (
    <div className="picks">
      <div className="chips" role="tablist" aria-label="추천 날짜">
        {w.days.map((d) => (
          <button key={d.date} role="tab" aria-selected={d.date === date} className="chip" onClick={() => onDate(d.date)}>
            {dayName(d.date, w.today)}
          </button>
        ))}
      </div>
      <p className="picks-lead">
        {ctx.label} · 체감 {round(ctx.feels)}°{ctx.wet ? ' · 비 소식' : ''} 기준으로 골랐어요
      </p>

      {!picks ? <PicksSkeleton /> : (
        <div className={loading ? 'dim' : ''}>
          <Row title="코디" icon="shirt">
            {picks.looks.map((l) => (
              <Photo key={l.id} src={l.image} tall title={l.title} sub={[l.brand, l.items.slice(0, 2).join(' · ')].filter(Boolean).join(' — ')}
                badge={l.rain ? '비 오는 날' : null} onClick={() => onOpen({ kind: 'look', id: l.id })} />
            ))}
          </Row>

          <Row title="먹을 것" icon="bowl" note={food.why}>
            {picks.foods.map((f) => (
              <Photo key={f.id} src={f.image} title={f.title} sub={f.items.slice(0, 3).join(' · ')}
                badge={f.rain ? '비 오는 날' : f.temp_tag === 'W' ? '따뜻한' : f.temp_tag === 'C' ? '시원한' : null}
                onClick={() => onOpen({ kind: 'food', id: f.id })} />
            ))}
          </Row>

          <Row title="할 것" icon="walk" note={act.why}>
            {picks.activities.map((a) => (
              <Photo key={a.id} src={a.image} title={a.title}
                sub={[a.duration, a.cost].filter((x) => x && x !== '자유').join(' · ') || a.items.join(' · ')}
                badge={a.at_home ? '집에서' : PLACE[a.place]} onClick={() => onOpen({ kind: 'activity', id: a.id })} />
            ))}
          </Row>

          <section className="card" aria-labelledby="h-music">
            <header className="card-head">
              <h2 id="h-music"><Icon name="note" size={16} />들을 것</h2>
              <span>누르면 이어서 재생</span>
            </header>
            <ul className="tracks">
              {(more ? picks.tracks : picks.tracks.slice(0, 6)).map((t) => <Track key={t.id} t={t} queue={picks.tracks} />)}
            </ul>
            {picks.tracks.length > 6 && (
              <button className="card-more" onClick={() => setMore((v) => !v)}>
                {more ? '접기' : `${picks.tracks.length - 6}곡 더 보기`}<Icon name="chevron" size={14} />
              </button>
            )}
          </section>

          <p className="source muted small">
            {picks.source === 'db' ? '날씨 조건으로 WeatherUp DB에서 골랐어요.' : '서버에 연결하지 못해 기기에 저장된 목록에서 골랐어요.'}
          </p>
        </div>
      )}

      {open && picks && <Detail open={open} picks={picks} ctx={ctx} w={w} date={date} place={place} onClose={() => onOpen(null)} />}
    </div>
  );
}

function Row({ title, icon, note, children }) {
  return (
    <section className="row" aria-label={title}>
      <header className="row-head">
        <h2><Icon name={icon} size={16} />{title}</h2>
        {note && <span>{note}</span>}
      </header>
      <ul className="row-list">{children}</ul>
    </section>
  );
}

function Photo({ src, title, sub, badge, tall, onClick }) {
  return (
    <li className={'photo' + (tall ? ' tall' : '')}>
      <button onClick={onClick}>
        <span className="photo-img">
          <img src={img(src)} alt="" loading="lazy" />
          {badge && <em>{badge}</em>}
        </span>
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </button>
    </li>
  );
}

function PicksSkeleton() {
  return (
    <div aria-busy="true" aria-label="추천 불러오는 중">
      {[0, 1, 2].map((i) => (
        <div key={i} className="row">
          <span className="sk" style={{ width: 90, height: 20, marginBottom: 12 }} />
          <div style={{ display: 'flex', gap: 10, overflow: 'hidden' }}>
            {[0, 1, 2].map((j) => <span key={j} className="sk" style={{ width: 152, height: 152, borderRadius: 14, flex: 'none' }} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

function Track({ t, queue }) {
  const { track, paused, play } = useMusic();
  const cover = useCover(t.title, t.artist);
  const on = track?.id === t.id;
  return (
    <li className={on ? 'on' : ''}>
      <button onClick={() => play({ ...t, cover }, queue)} aria-pressed={on && !paused}>
        <span className="tr-cover">{cover ? <img src={cover} alt="" loading="lazy" /> : <em>{t.title[0]}</em>}</span>
        <span className="tr-txt">
          <b>{t.title}</b>
          <span>{t.artist}{t.mood ? ` · ${t.mood}` : t.genre ? ` · ${t.genre}` : ''}</span>
        </span>
        {on && !paused ? <span className="eq" aria-hidden="true"><i /><i /><i /></span> : <Icon name="play" size={14} className="tr-play" />}
        <span className="sr-only">{on && !paused ? '일시정지' : '재생'}</span>
      </button>
    </li>
  );
}

/* ───────── 상세 시트 ───────── */
function Detail({ open, picks, ctx, w, date, place, onClose }) {
  const list = { look: picks.looks, food: picks.foods, activity: picks.activities }[open.kind] || [];
  const item = list.find((x) => x.id === open.id);
  if (!item) return null;
  return (
    <Sheet title={item.title} onClose={onClose}>
      <div className={'dt-hero' + (open.kind === 'look' ? ' tall' : '')}>
        <img src={img(item.image)} alt="" />
      </div>
      {open.kind === 'look' && <LookBody l={item} ctx={ctx} guide={picks.guide} />}
      {open.kind === 'food' && <FoodBody f={item} ctx={ctx} />}
      {open.kind === 'activity' && <ActBody a={item} ctx={ctx} win={bestWindow(w, date, item.place)} />}
      {item.nearby && place && <Nearby kind={item.nearby} place={place} query={item.title} />}
    </Sheet>
  );
}

function Why({ children }) {
  return <p className="dt-why"><Icon name="sparkle" size={16} /><span>{children}</span></p>;
}

function Chips({ list }) {
  if (!list?.length) return null;
  return <ul className="dt-chips">{list.map((x) => <li key={x}>{x}</li>)}</ul>;
}

function LookBody({ l, ctx, guide }) {
  const fit = ctx.feels >= l.temp_min && ctx.feels <= l.temp_max;
  return (
    <>
      {l.brand && <p className="dt-sub">{l.brand}</p>}
      {l.description && <p className="dt-desc">{l.description}</p>}
      <Why>
        체감 {round(ctx.feels)}° 기준.
        {fit ? ` 이 코디가 맞는 ${l.temp_min}~${l.temp_max}° 범위 안이에요.` : ` 가장 가까운 범위(${l.temp_min}~${l.temp_max}°)의 코디예요.`}
        {ctx.wet && l.rain ? ' 비 오는 날 입기 좋은 구성이에요.' : ''}
      </Why>
      <div className="dt-block"><h3>구성</h3><Chips list={l.items} /></div>
      {guide?.tips?.length > 0 && (
        <div className="dt-block">
          <h3>{ctx.label}인 날 팁</h3>
          <ul className="dt-list">{guide.tips.map((t) => <li key={t}>{t}</li>)}</ul>
          {guide.avoids?.length > 0 && <ul className="dt-list avoid">{guide.avoids.map((t) => <li key={t}>{t}</li>)}</ul>}
        </div>
      )}
      {l.shop_url && <a className="btn-line" href={l.shop_url} target="_blank" rel="noreferrer">브랜드 사이트에서 보기</a>}
    </>
  );
}

function FoodBody({ f, ctx }) {
  const why = f.rain && ctx.wet ? '비 오는 날 찾게 되는 메뉴예요.'
    : f.temp_tag === 'W' && ctx.feels <= 13 ? `체감 ${round(ctx.feels)}°, 따뜻하게 먹기 좋은 날이에요.`
    : f.temp_tag === 'C' && ctx.feels >= 22 ? `체감 ${round(ctx.feels)}°, 시원하게 먹기 좋은 날이에요.`
    : `${ctx.label}인 날과 어울리는 메뉴예요.`;
  return (
    <>
      {f.description && <p className="dt-desc">{f.description}</p>}
      <Why>{why}</Why>
      <div className="dt-block"><h3>키워드</h3><Chips list={[...f.items, ...(f.badges || [])]} /></div>
    </>
  );
}

function ActBody({ a, ctx, win }) {
  const facts = [['소요', a.duration], ['비용', a.cost], ['강도', a.intensity]].filter(([, v]) => v);
  return (
    <>
      {a.description && <p className="dt-desc">{a.description}</p>}
      <Why>
        {a.at_home ? '집에서 할 수 있어요.'
          : a.place.startsWith('O') ? `${ctx.label}, 밖에 나가기 괜찮은 날이에요.`
          : '날씨와 상관없이 실내에서 즐길 수 있어요.'}
      </Why>
      {win && (
        <div className={'dt-time' + (win.ok ? '' : ' no')}>
          <Icon name="clear" size={18} />
          <div><b>{win.ok ? `하기 좋은 시간 ${win.text}` : win.text}</b>{win.detail && <small>{win.detail}</small>}</div>
        </div>
      )}
      {facts.length > 0 && <dl className="dt-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      <div className="dt-block"><h3>키워드</h3><Chips list={a.items} /></div>
    </>
  );
}

/* 근처 장소: 서버(Edge Function)가 OpenStreetMap에서 찾아 캐시한 결과. 실패하면 칸 전체를 숨긴다 */
function Nearby({ kind, place, query }) {
  const [state, setState] = useState({ status: 'loading', data: null });
  useEffect(() => {
    let alive = true;
    setState({ status: 'loading', data: null });
    fetchNearby(kind, place.lat, place.lon)
      .then((data) => alive && setState({ status: data.places.length ? 'ok' : 'empty', data }))
      .catch(() => alive && setState({ status: 'error', data: null }));
    return () => { alive = false; };
  }, [kind, place.lat, place.lon]);

  if (state.status === 'error') return null;
  const label = KIND_LABEL[kind] || '장소';
  return (
    <div className="dt-block near">
      <h3>{place.name} 근처 {label}</h3>
      {state.status === 'loading' && (
        <ul className="near-list" aria-busy="true">{[0, 1, 2].map((i) => <li key={i}><span className="sk" style={{ height: 40, width: '100%' }} /></li>)}</ul>
      )}
      {state.status === 'empty' && <p className="muted small">반경 안에 등록된 {label}이(가) 없어요.</p>}
      {state.status === 'ok' && (
        <>
          <ul className="near-list">
            {state.data.places.slice(0, 6).map((p) => (
              <li key={p.id}>
                <a href={`https://map.naver.com/p/search/${encodeURIComponent(p.name)}?c=${p.lon},${p.lat},17,0,0,0,dh`} target="_blank" rel="noreferrer">
                  <span className="near-name"><b>{p.name}</b>{(p.cuisine || p.hours) && <small>{[cuisineKo(p.cuisine), p.hours].filter(Boolean).join(' · ')}</small>}</span>
                  <span className="near-dist"><b>{distLabel(p.dist)}</b><small>{walkLabel(p.dist)}</small></span>
                </a>
              </li>
            ))}
          </ul>
          <p className="muted small">지도 데이터 © OpenStreetMap 기여자 · {state.data.cached ? '저장된 결과' : '방금 찾은 결과'}</p>
        </>
      )}
    </div>
  );
}

const CUISINE = {
  korean: '한식', chinese: '중식', japanese: '일식', italian: '이탈리안', pizza: '피자', burger: '버거',
  chicken: '치킨', noodle: '면', ramen: '라멘', coffee_shop: '커피', cafe: '카페', dessert: '디저트',
  bakery: '빵', sushi: '초밥', barbecue: '고기', korean_barbecue: '고기', seafood: '해산물', vietnamese: '베트남',
  thai: '태국', indian: '인도', mexican: '멕시칸', western: '양식', fast_food: '패스트푸드',
};
const cuisineKo = (c) => (c ? CUISINE[c] || null : null);
