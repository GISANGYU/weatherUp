// WeatherUp — 근처 장소 (Edge Function)
// 브라우저 대신 서버가 OpenStreetMap(Overpass)에 묻고, 결과를 api_cache 에 7일 보관한다.
// 같은 동네(좌표 소수 2자리 ≈ 1km 격자) · 같은 종류는 두 번째 요청부터 DB에서 바로 나간다.
// 공개 Overpass 서버가 자주 막히거나 느려서 미러를 차례로 시도한다.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// 12.09 확인: mail.ru 미러만 정상 응답(느림), kumi · private.coffee 는 서버 DB 오류, overpass-api.de 는 빈 응답
const MIRRORS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter', // 504(바쁨)가 잦아 한 번 더
];

// 종류 → Overpass 조건, 반경(m)
const KINDS: Record<string, { q: string[]; r: number }> = {
  restaurant: { q: ['["amenity"="restaurant"]'], r: 1200 },
  cafe: { q: ['["amenity"="cafe"]'], r: 1000 },
  bakery: { q: ['["shop"="bakery"]', '["shop"="pastry"]'], r: 1500 },
  ice_cream: { q: ['["amenity"="ice_cream"]', '["shop"="ice_cream"]'], r: 2000 },
  museum: { q: ['["tourism"="museum"]', '["tourism"="gallery"]', '["amenity"="arts_centre"]'], r: 4000 },
  park: { q: ['["leisure"="park"]["name"]'], r: 3000 },
  cinema: { q: ['["amenity"="cinema"]'], r: 4000 },
  books: { q: ['["shop"="books"]'], r: 3000 },
  library: { q: ['["amenity"="library"]'], r: 3000 },
  karaoke: { q: ['["amenity"="karaoke_box"]', '["leisure"="karaoke"]'], r: 2000 },
  boardgame: { q: ['["name"~"보드게임"]'], r: 3000 },
  marketplace: { q: ['["amenity"="marketplace"]'], r: 4000 },
  mall: { q: ['["shop"="mall"]', '["shop"="department_store"]'], r: 5000 },
  sauna: { q: ['["amenity"="public_bath"]', '["leisure"="sauna"]'], r: 4000 },
  sports: { q: ['["leisure"="sports_centre"]', '["leisure"="fitness_centre"]', '["leisure"="bowling_alley"]'], r: 3000 },
};

const TTL = 7 * 24 * 3600 * 1000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

function distance(a: number, b: number, c: number, d: number) {
  const R = 6371000, rad = Math.PI / 180;
  const x = (d - b) * rad * Math.cos(((a + c) / 2) * rad);
  const y = (c - a) * rad;
  return Math.round(Math.sqrt(x * x + y * y) * R);
}

// 실패한 미러와 이유를 모아 둔다 (응답의 tried 로 확인)
async function overpass(query: string) {
  const tried: string[] = [];
  for (const [i, url] of MIRRORS.entries()) {
    const host = new URL(url).host;
    if (i === MIRRORS.length - 1) await new Promise((r) => setTimeout(r, 1500));
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
          'User-Agent': 'WeatherUp/2 (student portfolio; open-meteo weather app)',
        },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(25000),
      });
      const text = await res.text();
      if (!res.ok) { tried.push(`${host} ${res.status}`); continue; }
      try {
        const j = JSON.parse(text);
        if (Array.isArray(j.elements)) return { elements: j.elements, mirror: host, tried };
        tried.push(`${host} no-elements:${(j.remark || '').slice(0, 80)}`);
      } catch {
        tried.push(`${host} not-json:${text.slice(0, 60).replace(/\s+/g, ' ')}`);
      }
    } catch (e) {
      tried.push(`${host} ${(e as Error).name}`);
    }
  }
  return { elements: null, mirror: null, tried };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  let body: { kind?: string; lat?: number; lon?: number };
  try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const { kind, lat, lon } = body;
  const k = kind && KINDS[kind];
  if (!k || typeof lat !== 'number' || typeof lon !== 'number' || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return json({ error: 'bad request' }, 400);
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY')!);
  const key = `nearby:${kind}:${lat.toFixed(2)},${lon.toFixed(2)}`;

  const { data: hit } = await db.from('api_cache').select('payload, fetched_at').eq('key', key).maybeSingle();
  if (hit && Date.now() - new Date(hit.fetched_at).getTime() < TTL) {
    return json({ ...hit.payload, cached: true });
  }

  // 격자 중심 기준으로 묻는다 (같은 격자는 같은 결과)
  const cLat = +lat.toFixed(2), cLon = +lon.toFixed(2);
  const parts = k.q.map((f) => `nwr${f}(around:${k.r},${cLat},${cLon});`).join('');
  const result = await overpass(`[out:json][timeout:20];(${parts});out center tags 80;`);
  if (!result.elements) {
    // 서버가 모두 실패하면 오래된 캐시라도 돌려준다
    if (hit) return json({ ...hit.payload, cached: true, stale: true });
    return json({ error: 'upstream', tried: result.tried }, 502);
  }

  const places = result.elements
    .map((e: any) => {
      const t = e.tags || {};
      const pLat = e.lat ?? e.center?.lat, pLon = e.lon ?? e.center?.lon;
      const name = t['name:ko'] || t.name;
      if (!name || pLat == null) return null;
      return {
        id: `${e.type}/${e.id}`,
        name,
        lat: pLat,
        lon: pLon,
        dist: distance(cLat, cLon, pLat, pLon),
        cuisine: t.cuisine?.split(';')[0] || null,
        hours: t.opening_hours || null,
        addr: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ') || null,
      };
    })
    .filter(Boolean)
    .sort((a: any, b: any) => a.dist - b.dist)
    .slice(0, 12);

  const payload = { kind, center: [cLat, cLon], radius: k.r, places, source: result.mirror };
  await db.from('api_cache').upsert({ key, payload, fetched_at: new Date().toISOString() });
  return json({ ...payload, cached: false });
});
