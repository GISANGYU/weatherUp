# PWA 아이콘: 맑은 하늘 그라데이션 + 해와 구름. public/icons/ 에 192 · 512 · maskable 512 · apple 180
from PIL import Image, ImageDraw, ImageFilter
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')
os.makedirs(OUT, exist_ok=True)

def draw(size, pad_ratio, rounded):
    S = size * 4  # 크게 그려서 줄이면 가장자리가 부드럽다
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    top, bottom = (42, 115, 204), (115, 180, 236)
    grad = Image.new('RGBA', (S, S))
    gd = ImageDraw.Draw(grad)
    for y in range(S):
        t = y / (S - 1)
        gd.line([(0, y), (S, y)], fill=tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,))
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22) if rounded else 0, fill=255)
    img.paste(grad, (0, 0), mask)

    d = ImageDraw.Draw(img)
    p = S * pad_ratio          # 안전 영역 여백
    u = (S - 2 * p) / 100      # 안쪽 100칸 좌표계
    X = lambda v: p + v * u
    # 해
    d.ellipse([X(48), X(18), X(84), X(54)], fill=(255, 209, 102, 255))
    # 구름 (원 여러 개 + 바닥)
    white = (255, 255, 255, 255)
    for cx, cy, r in [(36, 62, 18), (56, 52, 22), (74, 64, 15)]:
        d.ellipse([X(cx - r), X(cy - r), X(cx + r), X(cy + r)], fill=white)
    d.rounded_rectangle([X(18), X(60), X(89), X(80)], radius=int(10 * u), fill=white)
    return img.resize((size, size), Image.LANCZOS)

draw(192, 0.10, True).save(os.path.join(OUT, 'icon-192.png'))
draw(512, 0.10, True).save(os.path.join(OUT, 'icon-512.png'))
draw(512, 0.20, False).save(os.path.join(OUT, 'maskable-512.png'))   # 기기가 원·둥근 사각으로 자른다
draw(180, 0.12, False).save(os.path.join(OUT, 'apple-touch-icon.png'))
print('ok')
