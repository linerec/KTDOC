/**
 * 홈 '춤은 움직임이 아니라 이야기입니다' — 사진을 담는 붓 자국의 순서와 시각.
 *
 * 붓 자국 그림(mission-ink-1..3.webp)은 `scripts/mission/brush.py`가 만들고, 여기 적힌
 * 시작·끝은 그 스크립트의 STROKES와 같아야 한다(`missionBrush.test.ts`가 견준다).
 * 좌표는 모두 화폭(정사각)에 대한 비율이다.
 */
export interface Stroke {
  from: [number, number];
  to: [number, number];
  half: number;
  /** 긋기 시작하는 시각과 걸리는 시간(초) */
  at: number;
  took: number;
}

export const STROKES: Stroke[] = [
  { from: [0.1, 0.245], to: [0.945, 0.16], half: 0.15, at: 0, took: 0.8 },
  { from: [0.97, 0.475], to: [0.055, 0.52], half: 0.18, at: 0.62, took: 0.85 },
  { from: [0.05, 0.795], to: [0.955, 0.765], half: 0.162, at: 1.28, took: 0.9 },
];

/** 붓이 멈추고 색까지 다 번지는 시각 */
export const END = 4.6;
/** 먹빛 사진이 떠오르고, 색이 스미는 데 걸리는 시간 */
export const DEVELOP = 0.9;
export const BLOOM = 0.8;

/** 붓끝이 획의 어디쯤 있나(0=시작, 1=끝). 힘차게 나가 천천히 멎는다. 튄 방울까지 닿게 1을 조금 넘긴다. */
export function reach(s: Stroke, t: number): number {
  const x = Math.min(1, Math.max(0, (t - s.at) / s.took));
  return -0.1 + 1.36 * (1 - Math.pow(1 - x, 2.1));
}

/** 붓끝이 획의 u 지점을 지나는 시각 — `reach`를 거꾸로 푼 것 */
export function passes(s: Stroke, u: number): number {
  const q = Math.min(1, Math.max(0, (u + 0.1) / 1.36));
  return s.at + s.took * (1 - Math.pow(1 - q, 1 / 2.1));
}

function grain(n: number, cells: number, seed: number): Float32Array {
  let a = seed;
  const rand = () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
  const g = Float32Array.from({ length: (cells + 1) ** 2 }, rand);
  const out = new Float32Array(n * n);
  const ease = (x: number) => x * x * (3 - 2 * x);
  for (let y = 0; y < n; y++) {
    const fy = (y / n) * cells, iy = Math.floor(fy), v = ease(fy - iy);
    for (let x = 0; x < n; x++) {
      const fx = (x / n) * cells, ix = Math.floor(fx), u = ease(fx - ix);
      const p = iy * (cells + 1) + ix, q = p + cells + 1;
      out[y * n + x] = (g[p] * (1 - u) + g[p + 1] * u) * (1 - v) + (g[q] * (1 - u) + g[q + 1] * u) * v - 0.5;
    }
  }
  return out;
}

/**
 * 자리마다 먹빛 사진이 떠오르는 시각(develop)과 색이 닿는 시각(bloom).
 * 사진은 붓이 지나간 뒤에 떠오르고, 색은 가운데에서 바깥으로 번진다.
 */
export function arrivals(n: number): { develop: Float32Array; bloom: Float32Array } {
  const develop = new Float32Array(n * n), bloom = new Float32Array(n * n);
  const wide = grain(n, 5, 11), mid = grain(n, 13, 29), fine = grain(n, 37, 53);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = (x + 0.5) / n, py = (y + 0.5) / n, i = y * n + x;
      let first = Infinity;
      for (const s of STROKES) {
        const dx = s.to[0] - s.from[0], dy = s.to[1] - s.from[1], len = Math.hypot(dx, dy);
        const u = ((px - s.from[0]) * dx + (py - s.from[1]) * dy) / (len * len);
        const off = Math.abs((py - s.from[1]) * dx - (px - s.from[0]) * dy) / len;
        // 획의 폭을 벗어나면 이웃 획이 올 때까지 기다린다
        first = Math.min(first, passes(s, u) + Math.max(0, off - s.half) * 9);
      }
      const rough = wide[i] * 0.9 + mid[i] * 0.5 + fine[i] * 0.22;
      develop[i] = first + 0.22 + rough * 0.25;
      bloom[i] = 1.75 + Math.hypot((px - 0.54) / 0.62, (py - 0.58) / 0.66) * 1.55 + rough * 0.85;
    }
  }
  return { develop, bloom };
}
