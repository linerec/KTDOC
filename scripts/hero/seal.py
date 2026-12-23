"""히어로 낙관 — '춤누리'를 훈민정음 판본체 획으로 새긴다.

    uv run --with numpy --with scipy --with pillow scripts/hero/seal.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates

OUT = Path(__file__).resolve().parents[2] / 'public/assets/images/hero-seal.webp'
W, H, K = 240, 316, 4
STROKES = [
    # 춤
    [(102, 25), (138, 25)], [(58, 43), (182, 43)], [(120, 43), (64, 70)], [(120, 43), (176, 70)],
    [(28, 87), (212, 87)], [(120, 87), (120, 104)], [(68, 106), (172, 106), (172, 134), (68, 134), (68, 106)],
    # 누
    [(56, 159), (56, 182), (186, 182)], [(28, 201), (212, 201)], [(120, 201), (120, 220)],
    # 리
    [(38, 247), (140, 247), (140, 268), (38, 268), (38, 290), (146, 290)], [(192, 240), (192, 296)],
]
rng = np.random.default_rng(7)
noise = lambda s: (lambda n: (n - n.mean()) / n.std())(gaussian_filter(rng.normal(size=(H * K, W * K)), s * K))

def layer(draw):
    im = Image.new('L', (W * K, H * K), 0)
    draw(ImageDraw.Draw(im))
    return np.asarray(im, np.float32) / 255

def letters(d):
    r = 5.2 * K
    for path in STROKES:
        p = [(x * K, y * K) for x, y in path]
        d.line(p, fill=255, width=round(2 * r), joint='curve')
        for x, y in p:
            d.rectangle([x - r, y - r, x + r, y + r], fill=255)

face = layer(lambda d: d.rounded_rectangle([7 * K, 7 * K, (W - 7) * K, (H - 7) * K], radius=9 * K, fill=255))
text = layer(letters)
yy, xx = np.mgrid[0:H * K, 0:W * K].astype(np.float32)
# 칼이 지나간 자리는 곧지 않다: 크게 한 번 휘고, 가장자리가 잘게 깨진다
dy, dx = noise(16) * 1.3 * K + noise(3.4) * .5 * K, noise(16) * 1.3 * K + noise(3.4) * .5 * K
warp = lambda a: map_coordinates(a, [yy + dy, xx + dx], order=1)
crisp = lambda a: np.clip((gaussian_filter(a, 1.1 * K) - .5) * 7 + .5, 0, 1)
face, text = crisp(warp(face)), crisp(warp(text))
# 이가 빠진 모서리와 인주가 덜 묻은 자리
chips = np.clip((noise(3) - 2.45) * 4, 0, 1) + np.clip((noise(1.1) - 2.5) * 4, 0, 1)
face *= 1 - np.clip(chips, 0, 1) * .85
ink = np.clip(.93 + noise(9) * .06 + noise(1.3) * .035, .7, 1.06)[..., None]
red, ivory = np.array([176, 38, 28]), np.array([244, 232, 214])
rgb = red * ink * (1 - text[..., None]) + ivory * (.965 + noise(1.6) * .02)[..., None] * text[..., None]
a = np.maximum(face, text * (face > .1)) * 255
im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a]).astype(np.uint8), 'RGBA').resize((W, H), Image.LANCZOS)
im.save(OUT, quality=90, method=6)
print(OUT.name, OUT.stat().st_size)
