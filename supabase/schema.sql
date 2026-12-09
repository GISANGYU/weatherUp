-- WeatherUp v2 스키마
-- 콘텐츠(읽기 전용) · 피드백(RPC로만 쓰기) · 외부 API 캐시(Edge Function 전용)
-- SQL Editor에서 한 번에 실행. 다시 실행해도 되도록 drop/create or replace 사용

-- ───────── 콘텐츠 ─────────
create table if not exists weather_themes (
  id text primary key,                      -- sunny, partly-cloudy, cloudy, rainy, stormy, snowy, dusty
  label text not null,
  ootd_tips text[] not null default '{}',
  ootd_avoids text[] not null default '{}'
);

create table if not exists looks (
  id text primary key,
  theme text not null references weather_themes(id),
  title text not null,
  description text,
  brand text,
  items text[] not null default '{}',
  badges text[] not null default '{}',
  shop_url text,
  image text not null,
  temp_min numeric not null,               -- 이 코디가 맞는 체감온도 범위
  temp_max numeric not null,
  rain boolean not null default false
);

create table if not exists foods (
  id text primary key,
  theme text not null references weather_themes(id),
  title text not null,
  description text,
  items text[] not null default '{}',
  badges text[] not null default '{}',
  image text not null,
  temp_tag char(1) not null check (temp_tag in ('W', 'C', 'N')), -- 따뜻한 / 시원한 / 상관없음
  rain boolean not null default false,       -- 비 오는 날 특화
  nearby text                                -- 근처 검색 종류: restaurant, cafe, bakery, ice_cream ...
);

create table if not exists activities (
  id text primary key,
  theme text not null references weather_themes(id),
  title text not null,
  description text,
  items text[] not null default '{}',
  badges text[] not null default '{}',
  image text not null,
  place text not null check (place in ('I', 'IC', 'O', 'OW', 'OS', 'OC')),
  -- I 실내 · IC 추울 때 실내 · O 야외 · OW 따뜻할 때 야외 · OS 눈 와야 함 · OC 추울 때 야외
  at_home boolean not null default false,
  cost text,
  duration text,
  intensity text,
  nearby text                                -- museum, park, cafe, cinema, library, books ...
);

create table if not exists tracks (
  id text primary key,
  theme text not null references weather_themes(id),
  title text not null,
  artist text not null,
  genre text,
  mood text,
  description text,
  youtube_url text not null
);

create index if not exists looks_theme on looks(theme);
create index if not exists foods_theme on foods(theme);
create index if not exists activities_theme on activities(theme);
create index if not exists tracks_theme on tracks(theme);

-- ───────── 피드백 ─────────
create table if not exists outfit_feedback (
  id bigint generated always as identity primary key,
  device_id uuid not null,                   -- 로그인 없이 기기마다 만든 익명 ID
  day date not null,
  region text not null,                      -- 시·도 단위 이름 (서울, 부산 ...)
  feels numeric not null,                    -- 그날 추천 기준 체감온도
  band int not null,                         -- 옷차림 구간 0~7
  verdict text not null check (verdict in ('cold', 'ok', 'hot')),
  created_at timestamptz not null default now(),
  unique (device_id, day)
);
create index if not exists feedback_region_day on outfit_feedback(region, day);
create index if not exists feedback_band on outfit_feedback(band, day);

-- ───────── 외부 API 캐시 (Edge Function 전용) ─────────
create table if not exists api_cache (
  key text primary key,                      -- nearby:<종류>:<좌표 소수 2자리> · cover:<검색어>
  payload jsonb not null,
  fetched_at timestamptz not null default now()
);

-- ───────── 권한 ─────────
-- 콘텐츠는 누구나 읽기만. 피드백과 캐시 테이블은 직접 접근 불가(RPC · Edge Function으로만)
alter table weather_themes enable row level security;
alter table looks enable row level security;
alter table foods enable row level security;
alter table activities enable row level security;
alter table tracks enable row level security;
alter table outfit_feedback enable row level security;
alter table api_cache enable row level security;

drop policy if exists "read" on weather_themes;
drop policy if exists "read" on looks;
drop policy if exists "read" on foods;
drop policy if exists "read" on activities;
drop policy if exists "read" on tracks;
create policy "read" on weather_themes for select using (true);
create policy "read" on looks for select using (true);
create policy "read" on foods for select using (true);
create policy "read" on activities for select using (true);
create policy "read" on tracks for select using (true);

grant usage on schema public to anon, authenticated;
grant select on weather_themes, looks, foods, activities, tracks to anon, authenticated;
revoke all on outfit_feedback, api_cache from anon, authenticated;

-- ───────── 추천 함수 ─────────
-- 날짜로 고정되는 0~1 난수: 같은 날엔 새로고침해도 같은 추천, 날짜가 바뀌면 순서가 바뀐다
create or replace function seed_rand(seed text) returns numeric
language sql immutable as $$
  select (('x' || substr(md5(seed), 1, 8))::bit(32)::bigint % 1000) / 1000.0
$$;

-- 비슷한 날씨끼리 점수: 같으면 3, 이웃이면 1
create or replace function theme_near(a text, b text) returns int
language sql immutable as $$
  select case
    when a = b then 3
    when (a, b) in (
      ('sunny','partly-cloudy'), ('partly-cloudy','sunny'), ('partly-cloudy','cloudy'),
      ('cloudy','partly-cloudy'), ('cloudy','dusty'), ('rainy','stormy'), ('rainy','cloudy'),
      ('stormy','rainy'), ('snowy','cloudy'), ('dusty','cloudy')
    ) then 1
    else 0
  end
$$;

-- 하루 조건(ctx)을 받아 코디 3 · 음식 5 · 활동 4 · 음악 전체(재생 순서)를 한 번에 돌려준다
-- ctx: { day, theme, feels, wet, snow, wind }
create or replace function recommend(ctx jsonb) returns jsonb
language plpgsql stable security invoker as $$
declare
  d text := coalesce(ctx->>'day', current_date::text);
  t text := coalesce(ctx->>'theme', 'cloudy');
  f numeric := coalesce((ctx->>'feels')::numeric, 15);
  wet boolean := coalesce((ctx->>'wet')::boolean, false);
  snow boolean := coalesce((ctx->>'snow')::boolean, false);
  wind numeric := coalesce((ctx->>'wind')::numeric, 0);
  cold boolean := f <= 13;
  hot boolean := f >= 22;
  outdoor_ok boolean;
  result jsonb;
begin
  outdoor_ok := not wet and t not in ('stormy', 'dusty') and wind < 10 and f between 2 and 31;

  select jsonb_build_object(
    'looks', (
      select coalesce(jsonb_agg(to_jsonb(x) - 'score' order by x.score desc), '[]') from (
        select l.*, (
          case when f between l.temp_min and l.temp_max then 6
               else -least(abs(f - l.temp_min), abs(f - l.temp_max)) end
          + case when wet and l.rain then 3 else 0 end
          + case when l.theme = t then 1 else 0 end
          + seed_rand(d || 'look' || l.id) * 0.9
        ) as score
        from looks l order by score desc limit 3
      ) x
    ),
    'foods', (
      select coalesce(jsonb_agg(to_jsonb(x) - 'score' order by x.score desc), '[]') from (
        select fo.*, (
          theme_near(t, fo.theme)
          + case fo.temp_tag
              when 'W' then case when cold then 3 when hot then -6 else 0 end
              when 'C' then case when hot then 3 when cold then -6 else 0 end
              else 1 end
          + case when wet and fo.rain then 3 else 0 end
          + seed_rand(d || t || 'food' || fo.id) * 0.9
        ) as score
        from foods fo order by score desc limit 5
      ) x
    ),
    'activities', (
      select coalesce(jsonb_agg(to_jsonb(x) - 'score' order by x.score desc), '[]') from (
        select a.*, (
          theme_near(t, a.theme)
          + case when outdoor_ok and left(a.place, 1) = 'O' then 3 else 0 end
          + case when snow and a.place = 'OS' then 4 else 0 end
          + seed_rand(d || t || 'act' || a.id) * 0.9
        ) as score
        from activities a
        where case a.place
          when 'I' then true
          when 'IC' then f <= 8
          when 'O' then outdoor_ok
          when 'OW' then outdoor_ok and f >= 15
          when 'OS' then snow
          when 'OC' then f <= 5 and not wet
          else true end
        order by score desc limit 4
      ) x
    ),
    'tracks', (
      select coalesce(jsonb_agg(to_jsonb(tr) order by seed_rand(d || t || 'track' || tr.id)), '[]')
      from tracks tr where tr.theme = t
    ),
    'guide', (
      select jsonb_build_object('tips', wt.ootd_tips, 'avoids', wt.ootd_avoids) from weather_themes wt where wt.id = t
    )
  ) into result;
  return result;
end
$$;

-- ───────── 피드백 함수 ─────────
-- 개인 보정: 최근 응답 20개에서 추웠어요 -2 · 더웠어요 +2 평균, ±4° 안에서.
-- 추천 쪽에서 체감온도에 더해 옷차림 구간을 옮긴다 (추위를 타면 한 구간 더 따뜻하게)
create or replace function my_offset(p_device uuid) returns numeric
language sql stable security definer set search_path = public as $$
  -- 응답이 없으면 avg가 NULL. least/greatest는 NULL을 무시하므로 먼저 0으로 바꿔야 한다
  select round(greatest(-4, least(4, coalesce(avg(
    case verdict when 'cold' then -2 when 'hot' then 2 else 0 end
  ), 0)))::numeric, 1)
  from (
    select verdict from outfit_feedback
    where device_id = p_device and p_device is not null
    order by day desc limit 20
  ) r
$$;

-- 집계: 오늘 이 지역 / 최근 30일 같은 옷차림 구간(전국) / 내 응답 / 내 보정값
create or replace function feedback_stats(p_region text, p_day date, p_band int, p_device uuid default null)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'region', (
      select jsonb_build_object(
        'total', count(*),
        'cold', count(*) filter (where verdict = 'cold'),
        'ok', count(*) filter (where verdict = 'ok'),
        'hot', count(*) filter (where verdict = 'hot'))
      from outfit_feedback where region = p_region and day = p_day
    ),
    'band', (
      select jsonb_build_object(
        'total', count(*),
        'cold', count(*) filter (where verdict = 'cold'),
        'ok', count(*) filter (where verdict = 'ok'),
        'hot', count(*) filter (where verdict = 'hot'))
      from outfit_feedback where band = p_band and day > p_day - 30
    ),
    'mine', (
      select verdict from outfit_feedback where device_id = p_device and day = p_day
    ),
    'offset', my_offset(p_device)
  )
$$;

-- 같은 기기 · 같은 날은 덮어쓰기. 저장 후 그날 그 지역 집계를 돌려준다
create or replace function submit_feedback(
  p_device uuid, p_day date, p_region text, p_feels numeric, p_band int, p_verdict text
) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if p_verdict not in ('cold', 'ok', 'hot') then raise exception 'bad verdict'; end if;
  if p_day not between current_date - 2 and current_date + 1 then raise exception 'bad day'; end if;
  if p_band not between 0 and 7 then raise exception 'bad band'; end if;
  insert into outfit_feedback (device_id, day, region, feels, band, verdict)
  values (p_device, p_day, left(p_region, 40), p_feels, p_band, p_verdict)
  on conflict (device_id, day) do update
    set verdict = excluded.verdict, feels = excluded.feels, band = excluded.band,
        region = excluded.region, created_at = now();
  return feedback_stats(p_region, p_day, p_band, p_device);
end
$$;

revoke all on function submit_feedback(uuid, date, text, numeric, int, text) from public;
revoke all on function feedback_stats(text, date, int, uuid) from public;
revoke all on function my_offset(uuid) from public;
grant execute on function recommend(jsonb) to anon, authenticated;
grant execute on function submit_feedback(uuid, date, text, numeric, int, text) to anon, authenticated;
grant execute on function feedback_stats(text, date, int, uuid) to anon, authenticated;
grant execute on function my_offset(uuid) to anon, authenticated;
