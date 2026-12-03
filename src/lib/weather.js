// Open-Meteo 예보 API (키 없음). 현재 + 시간별 + 7일, 어제 같은 시각 비교용으로 past_days=1
const FORECAST = 'https://api.open-meteo.com/v1/forecast';

export async function fetchWeather({ lat, lon }, signal) {
  const q = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    timezone: 'auto',
    past_days: '1',
    forecast_days: '7',
    wind_speed_unit: 'ms',
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,is_day',
    hourly: 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_speed_10m_max',
  });
  const res = await fetch(`${FORECAST}?${q}`, { signal });
  if (!res.ok) throw new Error(`weather ${res.status}`);
  return normalize(await res.json());
}

// API 응답을 화면에서 쓰기 좋은 모양으로. 시간 문자열은 현지 시각(timezone=auto) 그대로 다룸
function normalize(j) {
  const h = j.hourly;
  const hours = h.time.map((t, i) => ({
    time: t,
    date: t.slice(0, 10),
    hour: +t.slice(11, 13),
    temp: h.temperature_2m[i],
    feels: h.apparent_temperature[i],
    pop: h.precipitation_probability[i] ?? null,
    rain: h.precipitation[i],
    code: h.weather_code[i],
    wind: h.wind_speed_10m[i],
    day: !!h.is_day[i],
  }));
  const d = j.daily;
  const days = d.time.map((t, i) => ({
    date: t,
    code: d.weather_code[i],
    max: d.temperature_2m_max[i],
    min: d.temperature_2m_min[i],
    pop: d.precipitation_probability_max[i] ?? null,
    rain: d.precipitation_sum[i],
    sunrise: d.sunrise[i],
    sunset: d.sunset[i],
    uv: d.uv_index_max[i],
    wind: d.wind_speed_10m_max[i],
  }));
  const c = j.current;
  const now = {
    time: c.time,
    temp: c.temperature_2m,
    feels: c.apparent_temperature,
    humidity: c.relative_humidity_2m,
    rain: c.precipitation,
    code: c.weather_code,
    wind: c.wind_speed_10m,
    day: !!c.is_day,
  };
  // 어제 같은 시각
  const nowHourKey = c.time.slice(0, 13);
  const idx = hours.findIndex((x) => x.time.slice(0, 13) === nowHourKey);
  const yesterday = idx >= 24 ? hours[idx - 24] : null;
  const today = c.time.slice(0, 10);
  return {
    now,
    yesterday,
    hours,
    nowIndex: idx >= 0 ? idx : hours.findIndex((h) => h.date === today),
    days: days.filter((x) => x.date >= today), // past_days 로 딸려온 어제 제외
    today,
    tz: j.timezone,
  };
}

// WMO 날씨 코드 → 기상청식 표현 + 화면 테마 7종
export function describe(code) {
  if (code === 0) return { label: '맑음', theme: 'sunny', icon: 'clear' };
  if (code === 1) return { label: '대체로 맑음', theme: 'sunny', icon: 'clear' };
  if (code === 2) return { label: '구름 조금', theme: 'partly-cloudy', icon: 'partly' };
  if (code === 3) return { label: '흐림', theme: 'cloudy', icon: 'cloud' };
  if (code === 45) return { label: '안개', theme: 'dusty', icon: 'fog' };
  if (code === 48) return { label: '짙은 안개', theme: 'dusty', icon: 'fog' };
  if (code >= 51 && code <= 55) return { label: '이슬비', theme: 'rainy', icon: 'drizzle' };
  if (code === 56 || code === 57) return { label: '어는 이슬비', theme: 'rainy', icon: 'drizzle' };
  if (code === 61) return { label: '약한 비', theme: 'rainy', icon: 'rain' };
  if (code === 63) return { label: '비', theme: 'rainy', icon: 'rain' };
  if (code === 65) return { label: '강한 비', theme: 'rainy', icon: 'rain' };
  if (code === 66 || code === 67) return { label: '어는 비', theme: 'rainy', icon: 'rain' };
  if (code === 71) return { label: '약한 눈', theme: 'snowy', icon: 'snow' };
  if (code === 73) return { label: '눈', theme: 'snowy', icon: 'snow' };
  if (code === 75) return { label: '많은 눈', theme: 'snowy', icon: 'snow' };
  if (code === 77) return { label: '싸락눈', theme: 'snowy', icon: 'snow' };
  if (code >= 80 && code <= 82) return { label: code === 82 ? '강한 소나기' : '소나기', theme: 'rainy', icon: 'rain' };
  if (code === 85 || code === 86) return { label: '눈 소나기', theme: 'snowy', icon: 'snow' };
  if (code === 95) return { label: '뇌우', theme: 'stormy', icon: 'storm' };
  if (code >= 96) return { label: '우박 동반 뇌우', theme: 'stormy', icon: 'storm' };
  return { label: '흐림', theme: 'cloudy', icon: 'cloud' };
}

// 수동 전환용. 실제 날씨 코드 대신 이 코드를 넣어 화면 전체를 바꿔 본다
export const PREVIEWS = [
  { theme: 'sunny', label: '맑음', code: 0 },
  { theme: 'partly-cloudy', label: '구름 조금', code: 2 },
  { theme: 'cloudy', label: '흐림', code: 3 },
  { theme: 'rainy', label: '비', code: 63 },
  { theme: 'snowy', label: '눈', code: 73 },
  { theme: 'stormy', label: '뇌우', code: 95 },
  { theme: 'dusty', label: '안개', code: 45 },
];

export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

export function dayName(date, today) {
  if (date === today) return '오늘';
  const t = new Date(today + 'T00:00');
  const d = new Date(date + 'T00:00');
  const diff = Math.round((d - t) / 86400000);
  if (diff === 1) return '내일';
  return WEEK[d.getDay()] + '요일';
}

export function hourLabel(h) {
  if (h === 0) return '오전 12시';
  if (h < 12) return `오전 ${h}시`;
  if (h === 12) return '오후 12시';
  return `오후 ${h - 12}시`;
}

export const round = (n) => Math.round(n);
