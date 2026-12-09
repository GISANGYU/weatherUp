// WeatherUp — 앨범 커버 (Edge Function)
// 브라우저 JSONP 대신 서버가 iTunes Search API 를 부르고 결과를 api_cache 에 30일 보관한다.
// 여러 곡을 한 번에 받아(최대 30곡) 추천 탭을 열 때 요청 한 번으로 커버를 채운다.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const TTL = 30 * 24 * 3600 * 1000;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function itunes(term: string) {
  try {
    const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=1`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const j = await res.json();
    const r = j.results?.[0];
    return r ? { cover: r.artworkUrl100?.replace('100x100', '300x300') ?? null, preview: r.previewUrl ?? null } : null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  let terms: string[];
  try { terms = (await req.json()).terms; } catch { return json({ error: 'bad json' }, 400); }
  if (!Array.isArray(terms) || !terms.length) return json({ error: 'bad request' }, 400);
  terms = [...new Set(terms.filter((t) => typeof t === 'string' && t.length < 120))].slice(0, 30);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY')!);
  const keys = terms.map((t) => `cover:${t.toLowerCase()}`);
  const { data: rows } = await db.from('api_cache').select('key, payload, fetched_at').in('key', keys);
  const fresh = new Map((rows || []).filter((r) => Date.now() - new Date(r.fetched_at).getTime() < TTL).map((r) => [r.key, r.payload]));

  const out: Record<string, unknown> = {};
  const misses = terms.filter((t) => {
    const hit = fresh.get(`cover:${t.toLowerCase()}`);
    if (hit) out[t] = hit;
    return !hit;
  });

  const found = await Promise.all(misses.map(async (t) => [t, await itunes(t)] as const));
  const save = [];
  for (const [t, v] of found) {
    out[t] = v;
    if (v) save.push({ key: `cover:${t.toLowerCase()}`, payload: v, fetched_at: new Date().toISOString() });
  }
  if (save.length) await db.from('api_cache').upsert(save);
  return json({ covers: out, cached: terms.length - misses.length, fetched: misses.length });
});
