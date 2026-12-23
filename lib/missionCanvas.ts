import { arrivals, BLOOM, DEVELOP, END, FORM, reach, STAGE, stageArrivals, STROKES } from './missionBrush';

/**
 * 소개 사진의 등장 장면을 캔버스에 그린다(언제 시작하고 끝낼지는 components/MissionInk.tsx).
 *  · flatScene  — 사진 한 장: 붓이 지나간 자리에 먹빛으로 떠오르고 색이 번진다
 *  · stageScene — 겹으로 나눈 사진: 한지 막이 족자처럼 펼쳐지고 사람과 국화가 차례로 온다
 * 두 장면 모두 마지막 모습이 globals.css가 그리는 그림과 같아야 한다. 자리(INSET)와 가장자리
 * 번짐(FADE_*)은 `.mission-photo`·`.mission-panel`·`.mission-figure`와 같은 값이다.
 */
const INSET = 0.065;
const FADE_X = [[0.06, 0], [0.16, 1], [0.88, 1], [0.98, 0]] as const;
const FADE_Y = [[0, 0], [0.15, 1], [0.89, 1], [0.99, 0]] as const;
const FADE_FOOT = [[0.86, 1], [0.98, 0]] as const;
const MAP = 144;
const HAIRS = 260;
/** 한지 막의 좌우 끝(사진 폭에 대한 비율) */
const PANEL = [0.402, 0.788] as const;

type Pen = CanvasRenderingContext2D;
type Stops = readonly (readonly [number, number])[];
export interface Scene {
  end: number;
  draw: (t: number) => void;
}

const soft = (x: number) => {
  const v = Math.min(1, Math.max(0, x));
  return v * v * (3 - 2 * v);
};

function sheet(size: number): Pen {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c.getContext('2d')!;
}

function fade(g: Pen, size: number, stops: Stops, across: boolean) {
  const a = size * INSET, b = size - a;
  const line = across ? g.createLinearGradient(a, 0, b, 0) : g.createLinearGradient(0, a, 0, b);
  stops.forEach(([at, v]) => line.addColorStop(at, `rgba(0,0,0,${v})`));
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = line;
  g.fillRect(0, 0, size, size);
}

/** 사진 자리에 cover로 앉힌다 */
function place(g: Pen, img: HTMLImageElement, size: number) {
  const pad = size * INSET, side = size - pad * 2;
  const k = Math.max(side / img.naturalWidth, side / img.naturalHeight);
  const w = img.naturalWidth * k, h = img.naturalHeight * k;
  g.save();
  g.beginPath();
  g.rect(pad, pad, side, side);
  g.clip();
  g.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  g.restore();
}

function drain(g: Pen, size: number) {
  g.globalCompositeOperation = 'saturation';
  g.fillStyle = '#808080';
  g.fillRect(0, 0, size, size);
}

/** 먹 바탕에 그림이 스며든 한 장. 바탕까지 칠해 불투명하게 둔다 — 비치는 채로 두 벌을 겹치면
 *  번진 가장자리만 짙어진다. */
function paint(img: HTMLImageElement, size: number, ink: string, mono = false) {
  const g = sheet(size);
  place(g, img, size);
  if (mono) drain(g, size);
  fade(g, size, FADE_X, true);
  fade(g, size, FADE_Y, false);
  g.globalCompositeOperation = 'destination-over';
  g.fillStyle = ink;
  g.fillRect(0, 0, size, size);
  return g.canvas;
}

/** 사람만 오린 한 장. 발치는 먹으로 스며든다. */
function cut(img: HTMLImageElement, size: number, mono: boolean) {
  const g = sheet(size);
  place(g, img, size);
  if (mono) {
    drain(g, size);
    // 빈 곳까지 회색이 된다 — 원래 모양으로 다시 오린다
    const shape = sheet(size);
    place(shape, img, size);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(shape.canvas, 0, 0);
  }
  fade(g, size, FADE_FOOT, false);
  return g.canvas;
}

/** 지금까지 그은 붓 자국 한 장을 돌려준다. 다 그은 획은 굳히고, 긋는 중인 획만 새로 오린다. */
function brushwork(masks: HTMLImageElement[], size: number) {
  const dry = sheet(size), one = sheet(size), all = sheet(size);
  // 털 한 올마다 조금씩 늦는다 — 붓끝이 자로 그은 선이 되지 않게. 가장자리 털일수록 더 처진다
  const lag = Array.from({ length: HAIRS }, (_, j) => {
    const v = (j / (HAIRS - 1)) * 2 - 1, r = Math.abs(Math.sin(j * 127.1 + 3.7) * 43758.5) % 1;
    return 0.014 * r ** 3 + 0.012 * (1 + Math.sin(j * 0.11 + 1) * Math.sin(j * 0.047)) + 0.035 * v * v;
  });
  let settled = 0;
  return (t: number) => {
    while (settled < STROKES.length && t >= STROKES[settled].at + STROKES[settled].took) {
      dry.drawImage(masks[settled++], 0, 0, size, size);
    }
    if (settled === STROKES.length) return dry.canvas;
    all.globalCompositeOperation = 'copy';
    all.drawImage(dry.canvas, 0, 0);
    all.globalCompositeOperation = 'source-over';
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
      all.drawImage(one.canvas, 0, 0);
    }
    return all.canvas;
  };
}

/** 자리마다 다른 시각에 스며 나오는 그림 한 장 */
function seeper(size: number) {
  const layer = sheet(size), map = sheet(MAP), veil = map.createImageData(MAP, MAP);
  return (from: HTMLCanvasElement, when: Float32Array, took: number, t: number) => {
    for (let i = 0; i < when.length; i++) veil.data[i * 4 + 3] = soft((t - when[i]) / took) * 255;
    map.putImageData(veil, 0, 0);
    layer.globalCompositeOperation = 'copy';
    layer.drawImage(map.canvas, 0, 0, size, size);
    layer.globalCompositeOperation = 'source-in';
    layer.drawImage(from, 0, 0);
    return layer.canvas;
  };
}

function ground(out: Pen, size: number, ink: string) {
  out.globalCompositeOperation = 'source-over';
  out.fillStyle = ink;
  out.fillRect(0, 0, size, size);
}

export function flatScene(out: Pen, size: number, ink: string, masks: HTMLImageElement[], img: HTMLImageElement): Scene {
  const color = paint(img, size, ink), mono = paint(img, size, ink, true);
  const strokes = brushwork(masks, size), seep = seeper(size), { develop, bloom } = arrivals(MAP);
  const dried = STROKES[2].at + STROKES[2].took + 2;
  return {
    end: END,
    draw(t) {
      ground(out, size, ink);
      out.drawImage(t < dried ? seep(mono, develop, DEVELOP, t) : mono, 0, 0);
      if (t > 1) out.drawImage(seep(color, bloom, BLOOM, t), 0, 0);
      out.globalCompositeOperation = 'destination-in';
      out.drawImage(strokes(t), 0, 0);
    },
  };
}

export interface Layers {
  plain: HTMLImageElement;
  panel: HTMLImageElement;
  figure: HTMLImageElement;
}

export function stageScene(out: Pen, size: number, ink: string, masks: HTMLImageElement[], layers: Layers): Scene {
  const plain = paint(layers.plain, size, ink), panel = paint(layers.panel, size, ink);
  const color = cut(layers.figure, size, false), mono = cut(layers.figure, size, true);
  const strokes = brushwork(masks, size), seep = seeper(size), when = stageArrivals(MAP);
  const body = sheet(size), pad = size * INSET, side = size - pad * 2;

  /** 풀려 내려오는 족자의 말린 끝 — 한지 한 겹이 둥글게 말려 있고 그 아래로 그늘이 진다 */
  const roll = (at: number) => {
    const y = (at - pad) / side, show = soft(y / 0.12) * (1 - soft((y - 0.84) / 0.12));
    if (show <= 0) return;
    const x = pad + side * PANEL[0], w = side * (PANEL[1] - PANEL[0]), h = side * 0.026;
    const paper = out.createLinearGradient(0, at - h, 0, at);
    // theme-exempt: 사진 속 푸른 한지의 색
    [[0, '#3f3f6b'], [0.28, '#8d8fc4'], [0.5, '#a9abd8'], [0.78, '#5c5d92'], [1, '#26264a']].forEach(([p, c]) =>
      paper.addColorStop(p as number, c as string),
    );
    const shade = out.createLinearGradient(0, at, 0, at + h * 1.5);
    shade.addColorStop(0, 'rgba(0,0,0,.55)');
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    out.globalAlpha = show;
    out.fillStyle = shade;
    out.fillRect(x, at, w, h * 1.5);
    out.fillStyle = paper;
    out.fillRect(x - side * 0.004, at - h, w + side * 0.008, h);
    out.globalAlpha = 1;
  };

  return {
    end: STAGE.end,
    draw(t) {
      ground(out, size, ink);
      const run = Math.min(1, Math.max(0, (t - STAGE.unroll) / (STAGE.unrolled - STAGE.unroll)));
      if (run > 0) {
        // 처음엔 손이 놓는 만큼 천천히, 가운데서 스르륵, 끝에서 멎는다
        const front = pad + side * (run < 0.5 ? 2 * run * run : 1 - 2 * (1 - run) ** 2);
        out.save();
        out.beginPath();
        out.rect(0, 0, size, run < 1 ? front : size);
        out.clip();
        out.drawImage(plain, 0, 0);
        out.restore();
        if (run < 1) roll(front);
      }
      if (t > STAGE.flower - 0.6) out.drawImage(seep(panel, when.flower, FORM, t), 0, 0);
      out.globalCompositeOperation = 'destination-in';
      out.drawImage(strokes(t), 0, 0);
      out.globalCompositeOperation = 'source-over';
      if (t <= STAGE.figure - 0.3) return;

      // 사람: 먹 그림자 → 먹빛 → 색. 겹치는 가장자리가 짙어지지 않게 한 장 안에서 섞는다
      body.globalCompositeOperation = 'copy';
      body.drawImage(mono, 0, 0);
      body.globalCompositeOperation = 'source-atop';
      const dark = 1 - soft((t - STAGE.wake) / 0.9);
      if (dark > 0) {
        body.globalAlpha = dark * 0.94;
        body.fillStyle = ink;
        body.fillRect(0, 0, size, size);
        body.globalAlpha = 1;
      }
      if (t > 2.3) body.drawImage(seep(color, when.color, FORM, t), 0, 0);
      const near = 1 - (1 - Math.min(1, Math.max(0, (t - STAGE.figure + 0.3) / STAGE.step))) ** 3;
      const k = 1.03 - 0.03 * near, foot = size - pad, mid = size * 0.6;
      const shown = t < STAGE.wake + 1.6 ? seep(body.canvas, when.figure, FORM, t) : body.canvas;
      out.drawImage(shown, mid - mid * k, foot - foot * k + size * 0.01 * (1 - near), size * k, size * k);
    },
  };
}
