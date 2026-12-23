"""소개 사진(sogo-stage.jpg)을 세 겹으로 나눈다 — 빈 한지 막 · 국화 그린 한지 막 · 춤추는 사람.

    uv run --with numpy --with scipy --with pillow python scripts/mission/layers.py   # macOS

사람은 **원본 화소 그대로** 오려 낸다. 다시 그리거나 고치지 않는다. 새로 만드는 것은 사람에게
가려진 한지뿐이고, 재료는 같은 사진의 보이는 한지다. 가려진 국화는 윤곽에서 16px까지만
이어 그렸다 — 겹이 어긋나 보일 수 있는 폭(MissionInk의 DEPTH)보다 넓고, 그 안쪽은 비어 있으므로
**국화는 언제나 사람이 나타난 뒤에 보여야 한다.**
"""
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import binary_dilation, binary_opening, distance_transform_edt, gaussian_filter, label

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[1] / 'public/assets/images/site'
N = 640
im = np.asarray(Image.open(SITE / 'sogo-stage.jpg').convert('RGB').resize((N, N)), float) / 255
yy, xx = np.mgrid[0:N, 0:N].astype(float)
r, g, b = im[..., 0], im[..., 1], im[..., 2]


def blur(a, s):
    return gaussian_filter(a, s) if a.ndim == 2 else np.stack([gaussian_filter(a[..., c], s) for c in range(3)], -1)


def cutout():
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['swift', HERE / 'cut.swift', SITE / 'sogo-stage.jpg', f'{d}/cut.png'], check=True)
        raw = np.asarray(Image.open(f'{d}/cut.png').convert('L').resize((N, N)), float) / 255
    # 머리 뒤에 묻어 나온 국화 잎(자주색이고 머리카락보다 밝다)을 걷어 낸다
    box = (xx > 383) & (xx < 422) & (yy > 240) & (yy < 322)
    leaf = box & (r - g > .10) & (b - g > .10) & (np.maximum(r, b) > .26)
    leaf = binary_dilation(binary_opening(leaf), iterations=2) & box
    a = raw * (1 - blur(leaf.astype(float), .7).clip(0, 1))
    a[a < .06] = 0
    parts, _ = label(a > .3)
    keep = np.isin(parts, np.flatnonzero(np.bincount(parts.ravel()) > 300)[1:])
    return raw, a * blur(binary_dilation(keep, iterations=2).astype(float), .5)


raw, person = cutout()
# 막의 좌우 모서리 — 줄마다 밝기가 바뀌는 자리를 재서 곧은 선으로 맞춘 값이다
left, right = 258.5 - .0011 * yy, 502.0 + .0048 * yy
inside = (xx > left + 1.5) & (xx < right - 1.5)
edge = np.clip(xx - left + .5, 0, 1) * np.clip(right - xx + .5, 0, 1)
hidden = binary_dilation(raw > .01, iterations=5)
flower = (r - g > .055) & (r > b * .62) & (r - g > .35 * (b - g))
drawn = (yy > 200) & (xx < 345)  # 왼쪽의 국화와 바위. 옅은 꽃잎 끝과 흰 여백까지 통째로 종이에서 뺀다
paper = inside & ~binary_dilation(hidden, iterations=5) & ~binary_dilation(flower, iterations=6) & ~drawn


def fill(mask, src, sizes):
    """보이는 자리의 색을 가까운 데서부터 점점 넓게 번지게 해 빈자리를 메운다."""
    out, rest = np.zeros_like(src), np.ones((N, N))
    for s in sizes:
        w = blur(mask.astype(float), s)
        v = blur(src * mask[..., None], s) / np.maximum(w, 1e-6)[..., None]
        k = np.clip(w / .12, 0, 1) * rest
        out, rest = out + v * k[..., None], rest - k
    return out + rest[..., None] * v


grain = (im - blur(im, 5))[22:182, 272:492]  # 깨끗한 윗부분의 한지 결
tile = grain[np.abs((yy.astype(int) - 22) % 318 - 159), np.abs((xx.astype(int) - 272) % 438 - 219)]
near = np.clip(distance_transform_edt(~paper) / 6, 0, 1)[..., None]
plain = im * (1 - near) + np.clip(fill(paper, im, [3, 8, 18, 40, 90, 200]) + tile, 0, 1) * near

seen = inside & ~hidden
away, (iy, ix) = distance_transform_edt(~seen, return_indices=True)
reach = np.clip((16 - away) / 10, 0, 1)[..., None]
painted = np.where(seen[..., None], im, blur(im[iy, ix], 1.2) * reach + plain * (1 - reach))


def save(name, rgb, alpha):
    a = Image.fromarray((np.dstack([rgb, alpha]) * 255).clip(0, 255).astype('uint8'), 'RGBA')
    big = a.resize((N * 2, N * 2), Image.LANCZOS)
    big = Image.merge('RGBA', (*big.convert('RGB').filter(ImageFilter.UnsharpMask(2.2, 55, 2)).split(), big.getchannel('A')))
    big.save(SITE / name, quality=80, alpha_quality=85, method=6)
    print(name, (SITE / name).stat().st_size // 1024, 'KB')


save('mission-panel.webp', painted, edge)
save('mission-panel-plain.webp', plain, edge)
save('mission-figure.webp', im, person)
