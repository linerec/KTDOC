"""홈 '춤은 움직임이 아니라 이야기입니다'의 사진을 담는 붓 자국을 만든다.

    uv run --with numpy --with scipy --with pillow python scripts/mission/brush.py

귀얄(넓은 붓)로 세 번 그은 자국을 획마다 한 장씩(mission-ink-1..3.webp), 뒤에 까는 옅은
먹 번짐을 한 장(mission-wash.webp) 낸다. 넷 다 **알파만** 쓴다 — 색은 CSS가 테마대로 준다.
획을 나눈 이유: 화면에서 한 획씩 긋는다(MissionInk). 다 그은 모습은 셋을 겹친 CSS mask다.

진짜 붓처럼 보이게 하는 것은 셋이다.
 · 결은 가다가 갈라지면 끝까지 갈라진 채 간다(먹이 닳는 것이므로 도로 붙지 않는다)
 · 갈라진 자리의 가장자리는 한지의 요철이 정한다(PAPER)
 · 가운데(core)는 언제나 온전하다 — 결이 사람 얼굴을 지나가면 안 된다. 어떤 사진이 와도
STROKES의 시작·끝을 고치면 components/MissionInk.tsx의 STROKES도 같이 고친다.
"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d

S = 1200
OUT = Path(__file__).resolve().parents[2] / 'public/assets/images/site'
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S

# 씨앗, 시작, 끝, 반폭, 휨, 마르는 정도
STROKES = [
    (3, (.10, .245), (.945, .160), .150, -.016, .95),
    (9, (.970, .475), (.055, .520), .180, .016, .88),
    (15, (.050, .795), (.955, .765), .162, .018, .96),
]


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def line(r, n, s):
    a = gaussian_filter1d(r.standard_normal(n), s, mode='wrap')
    return a / a.std()


def field(r, s):
    a = gaussian_filter(r.standard_normal((S, S)).astype(np.float32), s, mode='wrap')
    return a / a.std()


_r = np.random.default_rng(77)
PAPER = .6 * field(_r, 1.0) + .5 * field(_r, (1.1, 5)) + .35 * field(_r, 3.2)
CORE = 1 - smooth(.72, 1.08, np.sqrt(((xx - .50) / .36) ** 2 + ((yy - .52) / .40) ** 2))
FRAME = smooth(0, .012, np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy)))  # 화폭 끝에서 잘리지 않게


def stroke(seed, p0, p1, half, bow, dry, fan=.12):
    r = np.random.default_rng(seed)
    d = np.subtract(p1, p0)
    length = np.hypot(*d)
    e = d / length
    x, y = xx - p0[0], yy - p0[1]
    u = (x * e[0] + y * e[1]) / length
    uc = np.clip(u, -.1, 1.2)
    w = -x * e[1] + y * e[0] - bow * np.sin(np.pi * np.clip(u, 0, 1))
    w = w - np.interp(uc, np.linspace(-.1, 1.2, 300), line(r, 300, 38)) * .004
    v = w / (half * (1 + fan * (uc - .4)) * (1 - .10 * np.exp(-(u / .05) ** 2)))
    n = 1000
    k = (v * .44 + .5) * n
    at = lambda a: np.interp(k, np.arange(n), a)
    f, m, c = line(r, n, 1.6), line(r, n, 6), line(r, n, 26)
    load = at(.35 * f + .65 * m + .65 * c)
    start = at(.010 * c + .006 * m + .003 * f) + .030 * np.abs(v) ** 3
    end = at(.050 * c + .030 * m + .012 * f) - .05 * np.abs(v) ** 2
    need = (-2.6 + dry * 4.3 * np.clip(u, 0, 1.2) ** 1.9 + 1.1 * smooth(.72, 1.02, np.abs(v))
            + 4.5 * smooth(.90, 1.06, u - end) - 3.4 * CORE)
    ink = smooth(-.55, .55, load + .42 * PAPER - need)
    head = smooth(-.010, .010, u - start + .006 * PAPER)
    side = 1 - smooth(-.030, .030, np.abs(v) - 1 - at(.018 * m + .010 * f) + .018 * PAPER)
    return ink * head * side


def specks(a, seed, count, side):
    """획이 끝나는 쪽으로 튄 먹 방울."""
    r = np.random.default_rng(seed)
    for _ in range(count):
        x = .5 + side * (.41 + abs(r.normal(0, .035)))
        y = r.uniform(.12, .62)
        q = r.normal(0, 1) ** 2 * .0016 + .0007
        dist = np.hypot((xx - x) / r.uniform(1, 1.7), yy - y) + .0006 * PAPER
        a = np.maximum(a, (1 - smooth(q * .75, q * 1.1, dist)) * .9)
    return a


def wash(seed):
    r = np.random.default_rng(seed)
    q = .045 * field(r, 60) + .022 * field(r, 18) + .006 * field(r, 5)
    d = (np.maximum(np.abs(xx - .5) / .455, np.abs(yy - .5) / .425) * .55
         + np.hypot((xx - .5) / .47, (yy - .5) / .45) * .45 + q)
    body = 1 - smooth(.90, 1.02, d)
    rim = np.exp(-((d - .945) / .022) ** 2)  # 물이 마르며 가장자리로 먹이 몰린 자국
    return np.clip(body * (.62 + .10 * field(r, 45)) + .35 * rim * body + .03 * PAPER * body, 0, 1)


def save(name, a, size, quality):
    a = (a * FRAME * 255).clip(0, 255).astype('uint8')
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    im.putalpha(Image.fromarray(a))
    if size != S:
        im = im.resize((size, size), Image.LANCZOS)
    im.save(OUT / name, quality=1, alpha_quality=quality, method=6)
    print(name, (OUT / name).stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    layers = [stroke(*s) for s in STROKES]
    layers[0] = specks(layers[0], 5, 12, 1)
    layers[1] = specks(layers[1], 6, 16, -1)
    for i, a in enumerate(layers, 1):
        save(f'mission-ink-{i}.webp', a, S, 60)
    save('mission-wash.webp', wash(4), 600, 70)
