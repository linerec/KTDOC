'use client';

import { useEffect, useRef } from 'react';
import { useBuilder } from '@/contexts/BuilderContext';
import { arrivals, BLOOM, DEVELOP, END, reach, STROKES } from '@/lib/missionBrush';

/**
 * 사진을 붓으로 그어 드러낸다 — 넓은 붓이 세 번 지나가고, 지나간 자리에 사진이 먹빛으로
 * 떠오른 뒤 가운데부터 색이 번진다. 한 번뿐이고, 끝나면 이 캔버스는 비워진다.
 *
 * **다 그은 모습은 캔버스가 아니라 CSS다**(.mission-brush의 mask). 그래서 긋기가 실패해도,
 * 동작 최소화에서도, 관리 콘솔에서 사진을 바꿔도 붓 자국 안의 사진은 그대로 보인다.
 * 여기서는 같은 그림을 같은 자리에 시간만 얹어 그리고, 끝나면 CSS로 천천히 넘긴다. 자리(6.5%)와 가장자리 번짐(FADE_*)은 globals.css와 같은 값이다.
 */
const INSET = 0.065;
const FADE_X: [number, number][] = [[0.06, 0], [0.16, 1], [0.88, 1], [0.98, 0]];
const FADE_Y: [number, number][] = [[0, 0], [0.15, 1], [0.89, 1], [0.99, 0]];
const MASKS = [1, 2, 3].map((i) => `/assets/images/site/mission-ink-${i}.webp`);
const MAP = 144;
const HAIRS = 260;
const SETTLE = 950; // globals.css의 [data-ink='settle'] 전환이 끝나는 시각(ms)

let shown = false; // 이번 방문에서 이미 그었으면 다시 돌아왔을 때 기다리게 하지 않는다

function sheet(size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c.getContext('2d')!;
}

/** 먹 바탕에 사진이 스며든 한 장(CSS가 그리는 것과 같은 그림). 색 있는 것과 먹빛 두 벌.
 *  바탕까지 칠해 불투명하게 둔다 — 비치는 채로 두 벌을 겹치면 번진 가장자리만 짙어진다. */
function paint(img: HTMLImageElement, size: number, ink: string, mono: boolean) {
  const g = sheet(size), pad = size * INSET, side = size - pad * 2;
  const k = Math.max(side / img.naturalWidth, side / img.naturalHeight);
  const w = img.naturalWidth * k, h = img.naturalHeight * k;
  g.save();
  g.beginPath();
  g.rect(pad, pad, side, side);
  g.clip();
  g.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  if (mono) {
    g.globalCompositeOperation = 'saturation';
    g.fillStyle = '#808080';
    g.fillRect(0, 0, size, size);
  }
  g.globalCompositeOperation = 'destination-in';
  for (const [stops, x, y] of [[FADE_X, 1, 0], [FADE_Y, 0, 1]] as const) {
    const line = g.createLinearGradient(pad, pad, pad + side * x, pad + side * y);
    stops.forEach(([at, a]) => line.addColorStop(at, `rgba(0,0,0,${a})`));
    g.fillStyle = line;
    g.fillRect(0, 0, size, size);
  }
  g.restore();
  g.globalCompositeOperation = 'destination-over';
  g.fillStyle = ink;
  g.fillRect(0, 0, size, size);
  return g.canvas;
}

export default function MissionInk() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { isEditMode } = useBuilder();

  useEffect(() => {
    const canvas = ref.current, art = canvas?.closest<HTMLElement>('.mission-art');
    if (!canvas || !art) return;
    const finish = () => {
      art.dataset.ink = 'done';
      canvas.width = canvas.height = 0;
    };
    // 편집 중이거나, 동작 최소화거나, 이미 보고 있는 사진이면 그대로 둔다
    const box = art.getBoundingClientRect();
    const watching = box.top < window.innerHeight * 0.8 && box.bottom > 0 && performance.now() > 1500;
    if (isEditMode || shown || watching || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }
    art.dataset.ink = 'wait';
    let gone = false, frame = 0, timer = 0;

    const ready = (async () => {
      const load = (src: string) =>
        new Promise<HTMLImageElement>((ok, no) => {
          const i = new Image();
          i.onload = () => ok(i);
          i.onerror = no;
          i.src = src;
        });
      return Promise.all(MASKS.map(load));
    })();
    ready.catch(() => {});

    const photo = async () => {
      const until = performance.now() + 2500;
      while (!gone && performance.now() < until) {
        const img = art.querySelector<HTMLImageElement>('.mission-image');
        if (img?.complete && img.naturalWidth) return img;
        await new Promise((r) => setTimeout(r, 60));
      }
      throw new Error('사진이 늦다');
    };

    const play = async () => {
      const [masks, img] = await Promise.all([ready, photo()]);
      if (gone) return;
      const size = Math.min(1200, Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2.5)));
      const out = canvas.getContext('2d');
      if (!out || !size) throw new Error('캔버스를 못 쓴다');
      canvas.width = canvas.height = size;
      const ink = getComputedStyle(art).getPropertyValue('--mission-ink').trim() || '#0d0a0a';
      const color = paint(img, size, ink, false), mono = paint(img, size, ink, true);
      const brush = sheet(size), one = sheet(size), pressed = sheet(size), layer = sheet(size), map = sheet(MAP);
      const { develop, bloom } = arrivals(MAP);
      const veil = map.createImageData(MAP, MAP);
      // 털 한 올마다 조금씩 늦는다 — 붓끝이 자로 그은 선이 되지 않게. 가장자리 털일수록 더 처진다
      const lag = Array.from({ length: HAIRS }, (_, j) => {
        const v = j / (HAIRS - 1) * 2 - 1, r = Math.abs(Math.sin(j * 127.1 + 3.7) * 43758.5) % 1;
        return 0.014 * r ** 3 + 0.012 * (1 + Math.sin(j * 0.11 + 1) * Math.sin(j * 0.047)) + 0.035 * v * v;
      });
      let settled = 0;

      /** 지금까지 그은 자국 한 장. 다 그은 획은 brush에 굳히고, 긋는 중인 획만 매번 새로 오린다. */
      const strokes = (t: number) => {
        while (settled < STROKES.length && t >= STROKES[settled].at + STROKES[settled].took) {
          brush.drawImage(masks[settled++], 0, 0, size, size);
        }
        if (settled === STROKES.length) return brush.canvas;
        pressed.globalCompositeOperation = 'copy';
        pressed.drawImage(brush.canvas, 0, 0);
        pressed.globalCompositeOperation = 'source-over';
        for (let i = settled; i < STROKES.length && t > STROKES[i].at; i++) {
          const s = STROKES[i];
          const dx = (s.to[0] - s.from[0]) * size, dy = (s.to[1] - s.from[1]) * size, len = Math.hypot(dx, dy);
          const x = reach(s, t) * len, span = (s.half + 0.16) * size;
          one.globalCompositeOperation = 'source-over';
          one.clearRect(0, 0, size, size);
          one.save();
          one.translate(s.from[0] * size, s.from[1] * size);
          one.rotate(Math.atan2(dy, dx));
          one.beginPath();
          one.moveTo(-len * 0.3, -span);
          lag.forEach((l, j) => {
            one.lineTo(x - l * len, -span + (j / HAIRS) * span * 2);
            one.lineTo(x - l * len, -span + ((j + 1) / HAIRS) * span * 2);
          });
          one.lineTo(-len * 0.3, span);
          one.fill();
          one.restore();
          one.globalCompositeOperation = 'source-in';
          one.drawImage(masks[i], 0, 0, size, size);
          pressed.drawImage(one.canvas, 0, 0);
        }
        return pressed.canvas;
      };

      const seep = (from: HTMLCanvasElement, when: Float32Array, took: number, t: number) => {
        for (let i = 0; i < when.length; i++) {
          const x = Math.min(1, Math.max(0, (t - when[i]) / took));
          veil.data[i * 4 + 3] = x * x * (3 - 2 * x) * 255;
        }
        map.putImageData(veil, 0, 0);
        layer.globalCompositeOperation = 'copy';
        layer.drawImage(map.canvas, 0, 0, size, size);
        layer.globalCompositeOperation = 'source-in';
        layer.drawImage(from, 0, 0);
        out.drawImage(layer.canvas, 0, 0);
      };

      let start = 0;
      const draw = (now: number) => {
        if (gone) return;
        start ||= now;
        const t = (now - start) / 1000;
        if (t >= END) {
          // CSS 그림이 밑에서 떠오른 뒤 캔버스가 걷힌다. 브라우저가 사진을 놓는 자리는 반 픽셀까지
          // 맞출 수 없어, 한 번에 바꾸면 사진이 움찔한다
          art.dataset.ink = 'settle';
          timer = window.setTimeout(finish, SETTLE);
          return;
        }
        out.globalCompositeOperation = 'source-over';
        out.fillStyle = ink;
        out.fillRect(0, 0, size, size);
        if (t < STROKES[2].at + STROKES[2].took + 2) seep(mono, develop, DEVELOP, t);
        else out.drawImage(mono, 0, 0);
        if (t > 1) seep(color, bloom, BLOOM, t);
        // 붓이 닿은 자리만 남긴다
        out.globalCompositeOperation = 'destination-in';
        out.drawImage(strokes(t), 0, 0);
        frame = requestAnimationFrame(draw);
      };
      shown = true;
      art.dataset.ink = 'writing';
      frame = requestAnimationFrame(draw);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        play().catch(() => !gone && finish());
      },
      { threshold: 0.35 },
    );
    io.observe(art);
    return () => {
      gone = true;
      io.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [isEditMode]);

  return <canvas ref={ref} className="mission-ink-canvas" />;
}
