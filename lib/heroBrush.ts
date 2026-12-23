/**
 * 히어로 제목의 붓글씨 — 그리는 손(components/HeroInk.tsx)이 쓰는 순수한 계산.
 *
 * 글자 모양은 폰트가 갖고, 여기는 **붓이 지나가는 길**만 갖는다. 글자의 먹 픽셀마다
 * 가장 가까운 획을 찾아 "붓이 이 자리에 닿는 때"를 매기므로, 획의 길은 대강만 맞아도
 * 글자는 빈틈없이 채워지고 다 쓰인 모양은 폰트 그대로다.
 *
 * 제목은 콘솔에서 고칠 수 있는 글이다. 아래 표에 없는 글자는 왼쪽에서 오른쪽으로
 * 쓸어 쓴다 — 글을 바꿨다고 화면이 비는 일은 없다.
 */

export type Pt = readonly [number, number];
export type Stroke = readonly Pt[];

/** 좌표는 글자 크기의 1/100, x는 글자 왼쪽에서, y는 기준선에서 위로. 'o cx cy rx ry'는 동그라미 */
const PATHS: Record<string, string> = {
  춤: '33,82 40,80 60,79/18,69 27,67 62,69 73,71 52,56 12,43/50,55 72,50 84,48/4,35 12,32 80,35 93,35/49,33 49,20/23,19 29,15 30,-10/30,17 65,18 71,18 70,-3/32,-6 72,-5',
  으: 'o 48 52.5 22 19.5/4,11 12,8 80,11 93,11',
  로: '19,73 27,71 70,73 74,73 72,54/18,53 28,51 73,53/25,51 25,33 31,30 80,31/50,30 50,10/4,9 12,6 80,9 92,9',
  잇: 'o 32 54 18 17/67,83 76,80 78,60 77,21/48,27 55,23 48,10 22,-8/54,16 70,3 82,-5',
  다: '7,66 14,64 45,66 52,66/16,64 16,24 22,19 45,22 70,28/62,84 71,80 72,50 71,-10/74,42 95,42',
  전: '10,71 18,68 45,70 52,72 42,50 28,36 7,24/41,47 52,36 59,29/53,52 60,50 75,51/67,84 76,80 78,60 77,14/28,20 37,18 38,0 42,-5 86,-4',
  통: '30,75 65,76 77,77/30,61 75,62/18,77 26,74 26,52 32,46 78,47/49,45 49,32/4,32 12,29 80,32 93,32/o 48 5.5 19 14',
  피: '8,66 16,63 50,65 61,65/18,53 26,50 27,22/42,56 49,54 49,24/7,22 16,18 45,21 75,27/67,84 76,80 78,50 76,-10',
  어: 'o 31 44.5 19 18.5/54,46 58,44 75,46/67,84 76,80 78,50 77,-10',
  나: '8,65 17,63 17,24 22,20 45,24 70,30/62,84 71,80 72,50 71,-10/74,42 95,43',
  ',': '16,5 20,3 20,-6 8,-16',
  '.': '13,6 19,4',
  C: '62,55 60,68 45,73 25,68 11,50 10,30 18,10 35,1 50,2 60,6 62,18',
  D: '20,70 20,2/6,71 35,71 55,65 66,45 65,25 52,7 35,2 6,1',
  B: '20,71 20,2/6,71 40,71 54,62 53,48 42,39 25,38/42,39 57,30 58,14 47,3 30,1 6,1',
  T: '4,55 6,71 61,71 62,55/33,70 33,3/17,1 49,1',
  a: '10,40 14,49 27,51 39,46 41,35 41,8 46,0 53,3/38,30 15,22 9,12 15,1 25,1 38,8',
  b: '5,77 17,78 17,40 17,2/21,43 35,51 50,45 55,28 50,8 36,0 21,5 5,1',
  c: '46,39 42,49 30,51 14,44 9,25 14,8 28,1 40,2 49,10',
  d: '43,47 30,51 14,44 9,25 14,7 28,1 42,8/35,77 47,78 47,40 47,2 59,1',
  e: '14,28 48,28 46,42 38,51 26,51 12,40 9,25 14,8 28,0 40,2 49,10',
  g: 'o 26.5 35 16 17/44,49 53,49/18,19 11,10 13,4 22,2 40,2 50,-4 50,-14 40,-22 25,-25 10,-20 8,-10 16,0',
  h: '5,77 17,78 17,3/5,1 28,1/21,41 32,50 45,50 51,42 51,3/38,1 62,1',
  i: '5,49 17,50 17,3/5,1 28,1/13,71 19,71',
  l: '5,77 17,78 17,40 17,2/4,1 29,1',
  m: '4,49 16,50 17,30 17,3/5,1 28,1/21,41 32,50 44,50 50,42 50,3/37,1 61,1/54,41 65,50 77,50 82,42 82,3/70,1 94,1',
  n: '4,49 16,50 17,30 17,3/5,1 28,1/21,41 32,50 45,50 51,42 51,3/38,1 62,1',
  o: 'o 30 26 20.5 25',
  r: '4,49 16,50 17,3/4,1 30,1/20,34 28,46 36,51 43,47',
  t: '17,66 16,40 16,8 22,1 34,5/2,50 33,50',
  u: '4,50 15,50 16,15 20,3 30,1 46,10/38,50 50,50 50,2 60,1',
  y: '1,50 23,50/10,49 28,2/36,50 54,50/47,48 30,2 18,-23 8,-25 2,-21',
};

function parse(path: string): Stroke[] {
  return path.split('/').map((s) => {
    if (!s.startsWith('o ')) return s.split(' ').map((p) => p.split(',').map(Number) as unknown as Pt);
    // 동그라미는 위에서 시작해 왼쪽으로 돈다(한글 ㅇ의 획순)
    const [cx, cy, rx, ry] = s.slice(2).split(' ').map(Number);
    return Array.from({ length: 21 }, (_, i): Pt => {
      const a = (i / 20) * Math.PI * 2;
      return [cx - Math.sin(a) * rx, cy + Math.cos(a) * ry];
    });
  });
}

/** advance는 글자 너비(글자 크기의 1/100) */
export function strokesFor(char: string, advance: number): Stroke[] {
  const path = PATHS[char];
  if (path) return parse(path);
  const w = Math.max(advance, 10);
  // 처음 보는 한글은 위에서 아래로 세 번, 나머지는 한 번에 쓸어 쓴다
  if (/[\uac00-\ud7a3]/.test(char)) return [72, 35, -2].map((y): Stroke => [[w * 0.05, y], [w * 0.95, y]]);
  return [[[0, 30], [w, 30]]];
}

export const hasStrokes = (char: string) => char in PATHS;

const lengthOf = (s: Stroke) => {
  let n = 0;
  for (let i = 1; i < s.length; i++) n += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
  return n;
};

export interface Segment {
  x0: number; y0: number; x1: number; y1: number;
  /** 붓이 이 토막의 처음과 끝에 닿는 때(초) */
  t0: number; t1: number;
  stroke: number;
}

/** 글자들을 start부터 duration 동안 차례로 쓴다. 짧은 획도 최소한의 시간을 갖고, 획 사이에 붓을 든다 */
export function schedule(chars: { char: string; advance: number }[], start: number, duration: number): Segment[][] {
  const glyphs = chars.map((c) => strokesFor(c.char, c.advance));
  const cost = (s: Stroke) => 26 + lengthOf(s);
  const LIFT = 16;
  let total = 0;
  for (const g of glyphs) for (const s of g) total += cost(s) + LIFT;
  const unit = duration / Math.max(total - LIFT, 1);
  let now = start;
  let id = 0;
  return glyphs.map((g) =>
    g.flatMap((s) => {
      const len = Math.max(lengthOf(s), 1e-6);
      const span = cost(s) * unit;
      const out: Segment[] = [];
      let run = 0;
      for (let i = 1; i < s.length; i++) {
        const d = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
        out.push({
          x0: s[i - 1][0], y0: s[i - 1][1], x1: s[i][0], y1: s[i][1],
          t0: now + (span * run) / len, t1: now + (span * (run + d)) / len, stroke: id,
        });
        run += d;
      }
      now += span + LIFT * unit;
      id++;
      return out;
    })
  );
}

/** 이 자리에 붓이 닿는 때와, 획의 가운데에서 옆으로 벗어난 거리 */
export function arrival(segments: readonly Segment[], x: number, y: number): { t: number; side: number; stroke: number } {
  let best = Infinity;
  let t = 0;
  let side = 0;
  let stroke = 0;
  for (const s of segments) {
    const dx = s.x1 - s.x0;
    const dy = s.y1 - s.y0;
    const l2 = dx * dx + dy * dy || 1e-6;
    const k = Math.min(1, Math.max(0, ((x - s.x0) * dx + (y - s.y0) * dy) / l2));
    const ex = x - s.x0 - dx * k;
    const ey = y - s.y0 - dy * k;
    const d = ex * ex + ey * ey;
    if (d < best) {
      best = d;
      t = s.t0 + (s.t1 - s.t0) * k;
      side = (ex * dy - ey * dx) / Math.sqrt(l2);
      stroke = s.stroke;
    }
  }
  return { t, side, stroke };
}

export interface Line { left: number; right: number; top: number; bottom: number }

/**
 * 명주 수건 영상(hero-hansam)의 윤곽. 높이를 1로 볼 때 위에서 아래로 24칸의 [왼쪽, 오른쪽] 끝이고,
 * 영상 전체에서 수건이 한 번이라도 닿는 곳을 모두 담는다. scripts/hero/silk.py가 찍어 준 값이다.
 */
export const SILK_ROWS: readonly (readonly [number, number] | null)[] = [
  null, [0.222, 0.885], [0.233, 0.893], [0.276, 0.89], [0.254, 0.872], [0.228, 0.856], [0.208, 0.856], [0.186, 0.858],
  [0.161, 0.858], [0.15, 0.804], [0.174, 0.846], [0.208, 0.897], [0.217, 0.994], [0.225, 0.994], [0.332, 1], [0.499, 1.026],
  [0.751, 1.056], [0.782, 1.06], [0.761, 1.054], [0.725, 1.038], [0.7, 1.024], [0.686, 1.006], [0.678, 0.986], [0.681, 0.954],
];
const SILK_RIGHT = Math.max(...SILK_ROWS.map((r) => r?.[1] ?? 0));

/**
 * 글을 하나도 가리지 않으면서 제목 곁에 수건을 되도록 크게 걸 자리.
 * 글은 언어와 화면 폭에 따라 두 줄에서 다섯 줄까지 바뀌어 자리를 미리 정해 둘 수 없다.
 * 수건은 네모가 아니라서 짧은 줄 옆으로는 파고들 수 있다 — 그래서 상자가 아니라 윤곽으로 잰다.
 */
export function placeSilk(
  blocks: readonly Line[],
  area: Line,
  { gap, min, max, middle }: { gap: number; min: number; max: number; middle: number }
): { left: number; top: number; height: number } | null {
  let best: { left: number; top: number; height: number } | null = null;
  let score = -Infinity;
  for (let height = Math.min(max, area.bottom - area.top); height >= min; height -= Math.max(2, height * 0.02)) {
    const row = height / SILK_ROWS.length;
    for (let top = area.top; top + height <= area.bottom; top += 4) {
      // 조금 작더라도 제목 곁이 낫다. 크기만 좇으면 제목과 동떨어진 구석에 걸린다
      const worth = height - Math.abs(top + height / 2 - middle) * 0.45;
      if (worth <= score) continue;
      let from = area.left;
      for (const b of blocks) {
        const a = Math.max(0, Math.floor((b.top - gap * 0.5 - top) / row));
        const z = Math.min(SILK_ROWS.length - 1, Math.floor((b.bottom + gap * 0.5 - top) / row));
        for (let i = a; i <= z; i++) {
          const r = SILK_ROWS[i];
          if (r) from = Math.max(from, b.right + gap - r[0] * height);
        }
      }
      const to = area.right - SILK_RIGHT * height;
      if (from > to) continue;
      best = { left: (from + to) / 2, top, height };
      score = worth;
    }
  }
  return best;
}
