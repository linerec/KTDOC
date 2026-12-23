"""히어로의 명주 수건 — 소개 페이지의 mission-hansam을 다시 편집한다.

    uv run --with numpy --with pillow scripts/hero/silk.py

원본은 앞 1.5초가 이음매(디졸브)라 수건이 겹쳐 보인다. 깨끗한 구간만 써서
  [풀림]  빠르게 풀려 내려와 서서히 멎고 (INTRO초)
  [흔들림] 멎은 자세에서 사인 곡선으로 아주 천천히 되감겼다 풀린다 (SWAY초, 반복)
두 토막을 한 파일에 잇는다. 이음매는 속도가 0인 같은 자세라 되감아도 티가 나지 않는다.
INTRO를 바꾸면 components/HeroInk.tsx의 SWAY_AT도 함께 바꾼다.
끝에 찍히는 윤곽은 lib/heroBrush.ts의 SILK에 옮겨 적는다(글을 피해 앉히는 근거).
"""
import subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2] / 'public/assets/video'
SRC = ROOT / 'mission-hansam.mp4'
FIRST, LAST, UP = 36, 206, 4          # 깨끗한 구간(24fps 프레임)과 사이 프레임 배율
W, H, FPS = 768, 720, 30
INTRO, SWAY, BACK = 5.5, 8.0, 30      # 풀림 초, 흔들림 한 바퀴 초, 되감는 원본 프레임 수

def positions():
    n = round(INTRO * FPS)
    u = np.arange(n) / (n - 1)
    fall = FIRST + (LAST - FIRST) * (1 - (1 - u) ** 1.75)
    m = round(SWAY * FPS)
    sway = LAST - BACK * (1 - np.cos(2 * np.pi * np.arange(m) / m)) / 2
    return np.concatenate([fall, sway])

def chunk(a, b, need):
    """a~b 프레임을 UP배로 채워 필요한 것만 남긴다"""
    vf = (f"trim=start_frame={a}:end_frame={b + 4},setpts=PTS-STARTPTS,crop={W}:{H}:0:0,"
          f"minterpolate=fps={24 * UP}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1")
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', str(SRC), '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                         stdout=subprocess.PIPE)
    out, i = {}, 0
    while len(buf := p.stdout.read(W * H * 3)) == W * H * 3:
        k = a * UP + i
        if k in need and k < b * UP + (UP if b >= LAST else 0):
            out[k] = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
        i += 1
    p.wait()
    return out

def grade(f, mask):
    f = f.astype(np.float32) / 255
    luma = f @ np.array([.2126, .7152, .0722], np.float32)
    key = np.clip((luma - .055) / .07, 0, 1)                      # 바탕의 푸른 얼룩을 검정으로
    tone = np.clip((luma - .03) / 1.0, 0, 1) ** 1.1
    ivory = np.array([1.0, .962, .895], np.float32)               # 노란 끼를 누르고 상아빛으로
    shade = np.array([.93, .80, .62], np.float32)
    col = tone[..., None] * (shade + (ivory - shade) * np.clip(tone * 1.5, 0, 1)[..., None])
    return col * (key * mask)[..., None] * .96

def main():
    pos = positions()
    idx = np.minimum(np.round(pos * UP).astype(int), LAST * UP)
    need = set(idx.tolist())
    cuts = np.linspace(FIRST, LAST, 9).round().astype(int)
    with ThreadPoolExecutor(8) as ex:
        parts = list(ex.map(lambda ab: chunk(*ab, need), zip(cuts[:-1], cuts[1:])))
    frames = {k: v for p in parts for k, v in p.items()}
    missing = sorted(need - frames.keys())
    print('프레임', len(need), '없어서 이웃으로 채움', len(missing))
    have = np.array(sorted(frames))
    y = np.linspace(0, 1, H)[:, None]
    x = np.linspace(0, 1, W)[None]
    s = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1))
    still = s(y / .2) * s((1 - y) / .05) * s(x / .1) * s((1 - x) / .02)
    env = np.zeros((H, W), bool)
    enc = {}
    for ext, args in {'mp4': ['-c:v', 'libx264', '-crf', '23', '-preset', 'slow', '-movflags', '+faststart'],
                      'webm': ['-c:v', 'libvpx-vp9', '-crf', '33', '-b:v', '0', '-row-mt', '1', '-cpu-used', '2', '-g', '60']}.items():
        enc[ext] = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                                     '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                                     *args, '-pix_fmt', 'yuv420p', str(ROOT / f'hero-hansam.{ext}')], stdin=subprocess.PIPE)
    for i, k in enumerate(idx):
        f = frames[int(have[np.abs(have - k).argmin()])]
        # 처음에는 어둠 속에서 위부터 빛이 든다
        lit = s((i / FPS / .9) * 1.9 - y * .9) if i < FPS * 1.2 else 1
        g = grade(f, (still * lit).astype(np.float32))
        env |= g.max(2) > .16
        raw = (np.clip(g, 0, 1) * 255 + .5).astype(np.uint8)
        for p in enc.values():
            p.stdin.write(raw.tobytes())
        if i == round(INTRO * FPS):
            Image.fromarray(raw).save(ROOT / 'hero-hansam.jpg', quality=86, optimize=True)
    for p in enc.values():
        p.stdin.close(); p.wait()
    rows = []
    for band in np.array_split(np.arange(H), 24):
        on = np.flatnonzero(env[band].any(0))
        rows.append([round(float(on[0]) / H, 3), round(float(on[-1] + 1) / H, 3)] if len(on) else None)
    print('윤곽(높이 1 기준):', rows)

main()
