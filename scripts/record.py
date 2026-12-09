# WeatherUp v2 시연 녹화 — 포트폴리오용
# 사용: (vite preview 를 5192 포트로 띄운 뒤) python scripts/record.py [클립이름 ...]
# 결과: docs/media/*.mp4 (CDP 스크린캐스트 프레임 → ffmpeg) · docs/media/*.png
import asyncio, base64, json, os, subprocess, sys, time
from playwright.async_api import async_playwright
import imageio_ffmpeg

BASE = 'http://localhost:5192/weatherUp/'
OUT = os.path.join(os.path.dirname(__file__), '..', 'docs', 'media')
os.makedirs(OUT, exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

PLACES = [
    {'name': '서울', 'sub': '중구', 'lat': 37.5636, 'lon': 126.9976, 'source': 'search', 'id': '37.56,127.00'},
    {'name': '부산', 'sub': '', 'lat': 35.1796, 'lon': 129.0756, 'source': 'search', 'id': '35.18,129.08'},
    {'name': '제주', 'sub': '제주특별자치도', 'lat': 33.4996, 'lon': 126.5312, 'source': 'search', 'id': '33.50,126.53'},
]
SEED = f"""
localStorage.setItem('wu.places.v1', {json.dumps(json.dumps(PLACES))});
localStorage.setItem('wu.active.v1', '"37.56,127.00"');
localStorage.setItem('wu.onboarded.v1', 'true');
localStorage.setItem('wu.device.v1', '00000000-0000-4000-8000-000000000ec1');
"""

MOBILE = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ko-KR')
DESKTOP = dict(viewport={'width': 1440, 'height': 900}, device_scale_factor=1, locale='ko-KR')


class Rec:
    """CDP 스크린캐스트로 프레임을 받아 실제 시간 간격대로 30fps mp4 로 굽는다"""
    def __init__(self, page, name):
        self.page, self.name, self.frames = page, name, []

    async def __aenter__(self):
        self.cdp = await self.page.context.new_cdp_session(self.page)
        self.cdp.on('Page.screencastFrame', self._frame)
        vp = self.page.viewport_size
        dpr = await self.page.evaluate('devicePixelRatio')
        await self.cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 92, 'everyNthFrame': 1,
                                                     'maxWidth': int(vp['width'] * dpr), 'maxHeight': int(vp['height'] * dpr)})
        return self

    async def _frame(self, p):
        self.frames.append((time.time(), base64.b64decode(p['data'])))
        try:
            await self.cdp.send('Page.screencastFrameAck', {'sessionId': p['sessionId']})
        except Exception:
            pass

    async def __aexit__(self, *a):
        await asyncio.sleep(0.6)
        await self.cdp.send('Page.stopScreencast')
        self.write()

    def write(self):
        if not self.frames:
            print(self.name, 'no frames'); return
        tmp = os.path.join(OUT, f'_{self.name}')
        os.makedirs(tmp, exist_ok=True)
        t0, fps, n = self.frames[0][0], 30, 0
        end = self.frames[-1][0]
        i = 0
        t = t0
        while t <= end:
            while i + 1 < len(self.frames) and self.frames[i + 1][0] <= t:
                i += 1
            with open(os.path.join(tmp, f'{n:05d}.jpg'), 'wb') as f:
                f.write(self.frames[i][1])
            n += 1
            t += 1 / fps
        out = os.path.join(OUT, f'{self.name}.mp4')
        subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', os.path.join(tmp, '%05d.jpg'),
                        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', out], check=True)
        for f in os.listdir(tmp):
            os.remove(os.path.join(tmp, f))
        os.rmdir(tmp)
        print(f'{self.name}.mp4  {n / fps:.1f}s  ({len(self.frames)} frames)')


async def smooth_scroll(page, to, ms=1800):
    await page.evaluate("""([to, ms]) => new Promise(r => {
        const from = scrollY, t0 = performance.now();
        const ease = t => t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2) / 2;
        const step = now => { const k = Math.min(1, (now - t0) / ms); scrollTo(0, from + (to - from) * ease(k)); k < 1 ? requestAnimationFrame(step) : r(); };
        requestAnimationFrame(step);
    })""", [to, ms])


async def tap(page, selector, nth=0, pause=0.9):
    el = page.locator(selector).nth(nth)
    await el.scroll_into_view_if_needed()
    await el.tap() if (await page.evaluate('navigator.maxTouchPoints')) else await el.click()
    await asyncio.sleep(pause)


async def ready(page, path=''):
    await page.goto(BASE + path)
    await page.wait_for_selector('.hero, .page-title', timeout=30000)
    await page.evaluate('document.fonts.ready')
    await asyncio.sleep(1.2)


# ───────── 클립 ─────────
async def onboarding(b):
    ctx = await b.new_context(**MOBILE)
    page = await ctx.new_page()
    await page.goto(BASE)
    await page.wait_for_selector('.onboard')
    await asyncio.sleep(1)
    async with Rec(page, '01_onboarding'):
        await asyncio.sleep(1.5)
        await tap(page, '.btn-ghost')
        await page.locator('.search input').type('부산', delay=180)
        await page.wait_for_selector('.results button', timeout=15000)
        await asyncio.sleep(0.8)
        await tap(page, '.results button', pause=0.2)
        await page.wait_for_selector('.hero', timeout=30000)
        await asyncio.sleep(2.5)
    await ctx.close()


async def today(b):
    ctx = await b.new_context(**MOBILE)
    await ctx.add_init_script(SEED)
    page = await ctx.new_page()
    await ready(page)
    await page.screenshot(path=os.path.join(OUT, 'm_today.png'))
    async with Rec(page, '02_today'):
        await asyncio.sleep(1.5)
        h = await page.evaluate('document.documentElement.scrollHeight - innerHeight')
        await smooth_scroll(page, 420, 1600); await asyncio.sleep(1.2)
        # 시간별 가로 스크롤
        await page.evaluate("document.querySelector('.hourly').scrollTo({left: 700, behavior: 'smooth'})"); await asyncio.sleep(1.6)
        await page.evaluate("document.querySelector('.hourly').scrollTo({left: 0, behavior: 'smooth'})"); await asyncio.sleep(1)
        await smooth_scroll(page, h, 2600); await asyncio.sleep(1.5)
        await smooth_scroll(page, 0, 1800); await asyncio.sleep(1)
    await ctx.close()


async def week(b):
    ctx = await b.new_context(**MOBILE)
    await ctx.add_init_script(SEED)
    page = await ctx.new_page()
    await ready(page, 'week')
    async with Rec(page, '03_week_day_sheet'):
        await asyncio.sleep(1.2)
        await tap(page, '.day', 1, pause=1.8)
        await page.screenshot(path=os.path.join(OUT, 'm_day_sheet.png'))
        await page.evaluate("document.querySelector('.sheet-body').scrollTo({top: 400, behavior: 'smooth'})"); await asyncio.sleep(1.6)
        await page.go_back(); await asyncio.sleep(1)
        await tap(page, '.day', 3, pause=1.6)
        await page.go_back(); await asyncio.sleep(0.8)
    await ctx.close()


async def picks(b):
    ctx = await b.new_context(**MOBILE)
    await ctx.add_init_script(SEED)
    page = await ctx.new_page()
    await ready(page, 'picks')
    await page.wait_for_selector('.source', timeout=30000)
    await asyncio.sleep(1.5)
    await page.screenshot(path=os.path.join(OUT, 'm_picks.png'))
    async with Rec(page, '04_picks_detail'):
        await asyncio.sleep(1.2)
        await page.evaluate("document.querySelectorAll('.row-list')[0].scrollTo({left: 300, behavior: 'smooth'})"); await asyncio.sleep(1.2)
        await tap(page, '.row-list >> nth=1 >> .photo button', 0, pause=1.2)
        await page.wait_for_selector('.near-list a', timeout=60000)
        await asyncio.sleep(1)
        await page.evaluate("document.querySelector('.sheet-body').scrollTo({top: 9999, behavior: 'smooth'})"); await asyncio.sleep(2)
        await page.screenshot(path=os.path.join(OUT, 'm_food_nearby.png'))
        await page.go_back(); await asyncio.sleep(1)
        await tap(page, '.chip', 1, pause=1.8)
        await smooth_scroll(page, 900, 1800); await asyncio.sleep(1)
        await tap(page, '.tracks button', 0, pause=2.5)
        await page.screenshot(path=os.path.join(OUT, 'm_music.png'))
    await ctx.close()


async def themes(b):
    ctx = await b.new_context(**MOBILE)
    await ctx.add_init_script(SEED)
    page = await ctx.new_page()
    await ready(page)
    async with Rec(page, '05_weather_preview'):
        await asyncio.sleep(1)
        await tap(page, 'button[aria-label="설정"]', pause=1)
        for i, name in [(1, 'sunny'), (4, 'rainy'), (5, 'snowy'), (6, 'stormy')]:
            await tap(page, '.pv', i, pause=0.5)
            await tap(page, '.sheet-head .icon-btn', pause=2.2)
            await page.screenshot(path=os.path.join(OUT, f'm_theme_{name}.png'))
            await tap(page, 'button[aria-label="설정"]', pause=0.8)
        await tap(page, '.pv', 0, pause=0.5)
        await tap(page, '.sheet-head .icon-btn', pause=1.5)
    await ctx.close()


async def places(b):
    ctx = await b.new_context(**MOBILE)
    await ctx.add_init_script(SEED)
    page = await ctx.new_page()
    await ready(page, 'places')
    await page.wait_for_selector('.pc-right b:not(:empty)')
    await asyncio.sleep(2)
    async with Rec(page, '06_places'):
        await asyncio.sleep(1.5)
        await tap(page, '.place-card', 2, pause=2.2)
        await tap(page, '.tabbar a[href$="/places"]', pause=1.2)
        await tap(page, '.place-card', 1, pause=2.2)
    await ctx.close()


async def desktop(b):
    ctx = await b.new_context(**DESKTOP)
    await ctx.add_init_script(SEED)
    page = await ctx.new_page()
    await ready(page)
    await asyncio.sleep(1.5)
    await page.screenshot(path=os.path.join(OUT, 'd_today.png'))
    async with Rec(page, '07_desktop'):
        await asyncio.sleep(1.5)
        await smooth_scroll(page, 500, 2000); await asyncio.sleep(1)
        await smooth_scroll(page, 0, 1500); await asyncio.sleep(0.6)
        await page.locator('.side .place-card').nth(1).click(); await asyncio.sleep(2)
        await page.locator('.seg a').nth(2).click()
        await page.wait_for_selector('.source', timeout=30000); await asyncio.sleep(1.5)
        await page.screenshot(path=os.path.join(OUT, 'd_picks.png'))
        await page.locator('.row-list').nth(0).locator('.photo button').first.click(); await asyncio.sleep(2)
        await page.screenshot(path=os.path.join(OUT, 'd_look_detail.png'))
        await page.keyboard.press('Escape'); await asyncio.sleep(1)
    await ctx.close()


async def feedback(b):
    # 실제 RPC 로 저장된다. 녹화 후 device_id ...0ec1 응답은 SQL 로 지운다
    ctx = await b.new_context(**MOBILE)
    await ctx.add_init_script(SEED)
    page = await ctx.new_page()
    await ready(page)
    await page.evaluate("document.querySelector('.fb').scrollIntoView({block: 'center'})")
    await asyncio.sleep(1.5)
    async with Rec(page, '08_feedback'):
        await asyncio.sleep(1.5)
        await tap(page, '.fb-btn', 0, pause=2.5)
        await page.screenshot(path=os.path.join(OUT, 'm_feedback.png'))
        await smooth_scroll(page, 0, 1200); await asyncio.sleep(1.5)
    await ctx.close()


CLIPS = {'onboarding': onboarding, 'today': today, 'week': week, 'picks': picks, 'themes': themes, 'places': places, 'desktop': desktop, 'feedback': feedback}


async def main(names):
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
        for n in names or CLIPS:
            try:
                await CLIPS[n](b)
            except Exception as e:
                print(n, 'FAILED', type(e).__name__, str(e)[:200])
        await b.close()

asyncio.run(main(sys.argv[1:]))
