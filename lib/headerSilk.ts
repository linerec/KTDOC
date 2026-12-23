/**
 * 헤더 삼색 비단 자락의 모양 계산 (순수 함수 — 그리기는 components/HeaderWaves.tsx)
 *
 * 로고의 세 붓질(적·황·청)을 손에서 풀려 나간 한삼 자락으로 본다. 각 자락은 로고 획의
 * 끝점에서 같은 굵기·같은 방향으로 이어져 나와 오른쪽으로 갈수록 넓게 펴진다.
 *
 * ── 글자를 긋지 않는다 ────────────────────────────────────────────────
 * 예전 선은 헤더 전체를 가로질러 워드마크와 메뉴 글자 위에 취소선처럼 걸렸다.
 * 지금은 x마다 '지나가도 되는 높이'(laneAt)를 먼저 정하고 그 안에서만 움직인다.
 * 위치는 통로 안의 비율(-1~1)로 계산하고 마지막에 softLimit을 지나므로, 흔들림을
 * 아무리 키워도 버튼·워드마크·메뉴로 넘어가지 않는다. headerSilk.test.ts가 잠근다.
 */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 헤더에서 실제로 잰 자리들. 좌표는 전부 캔버스 기준 px. */
export interface SilkScene {
  width: number;
  height: number;
  /** 자락이 넘지 않을 아래 끝(데스크톱은 메뉴 바 윗선, 그 밖은 헤더 바닥) */
  floor: number;
  /** 로고 이미지. 없으면(관리 콘솔) 화면 밖에서 들어와 밖으로 나간다 */
  logo: Box | null;
  /** 데스크톱 우측 버튼 묶음 */
  toolbar: Box | null;
  /** 모바일 메뉴 버튼 — 피할 높이가 없어 뒤로 지나가되 옅어진다 */
  burger: Box | null;
  /** 0 = 로고가 보임, 1 = 로고단이 접힘(데스크톱 스크롤). 세 올이 헤더 밑단으로 모인다 */
  fold: number;
}

/** 시간에 따라 변하는 값. 전부 0이면 정지한 구도다. */
export interface SilkMotion {
  /** 흐름의 위상(초). 실제 시간이 아니라 '흐른 만큼'이라 멈췄다 이어도 튀지 않는다 */
  phase: number;
  /** 풀려 나온 정도 0~1 */
  reveal: number;
  /** 바람(스크롤이 만드는 위아래 쏠림) -1~1 */
  wind: number;
  /** 뿌림사위 — 로고에서 바깥으로 달려 나가는 파동들 */
  casts: Array<{ age: number; strength: number }>;
  /** 마우스. pull 0이면 영향 없음 */
  pointer: { x: number; y: number; pull: number };
}

export interface SilkPoint {
  y: number;
  /** 부호 있는 반폭. 부호가 바뀌는 곳에서 자락이 뒤집힌다 */
  half: number;
  /** 폭이 비틀린 각(라디안) — 결을 부채처럼 펴고 광택을 정하는 데 쓴다 */
  twist: number;
  /** 0 = 로고 획 그대로(불투명), 1 = 비치는 비단 */
  silk: number;
  /** 자리별 농도 0~1 */
  ink: number;
}

/** 로고 이미지 안에서 세 획이 끝나는 자리(가로·세로 비율). 두 로고 파일에서 잰 값의 평균 */
export const LOGO_TIPS = [
  { x: 0.546, y: 0.0099 },
  { x: 0.521, y: 0.1412 },
  { x: 0.493, y: 0.2595 },
] as const;
/** 워드마크 글자가 시작되는 높이(로고 이미지 세로 비율) */
export const WORDMARK_TOP = 0.42;

const STRANDS = [
  { lane: -1, phase: 0.0, swell: 0.35, twist: 0.55, speed: 1.0 },
  { lane: 0.08, phase: 1.9, swell: 0.95, twist: 2.35, speed: 0.86 },
  { lane: 1, phase: 3.7, swell: 1.5, twist: 4.2, speed: 0.74 },
] as const;
export const STRAND_COUNT = STRANDS.length;

/** 자락 반폭이 통로 반높이에서 차지하는 최대 비율 */
const HALF_SHARE = 0.36;
const GAP = 8;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function smoothstep(a: number, b: number, v: number): number {
  const t = clamp((v - a) / (b - a || 1), 0, 1);
  return t * t * (3 - 2 * t);
}
/** 작은 값은 그대로 두고 한계 근처에서 부드럽게 눕힌다. 절댓값이 lim을 넘지 않는다 */
export function softLimit(v: number, lim: number): number {
  const r = Math.abs(v) / lim;
  return v / Math.pow(1 + r * r * r * r, 0.25);
}

/** 자락이 시작되는 x — 로고 획 끝에서 조금 안쪽(획에 덮여 이음매가 보이지 않는다) */
export function strandStart(scene: SilkScene, i: number): number {
  const free = -20;
  if (!scene.logo) return free;
  const tip = scene.logo.x + scene.logo.w * LOGO_TIPS[i].x - 3;
  return lerp(tip, free, smoothstep(0, 1, scene.fold));
}

/**
 * 로고와 버튼이 너무 붙어 워드마크 위에서 버튼 아래로 내려갈 자리가 없는가.
 * (가운데 정렬 + 좁은 데스크톱) 이때는 억지로 지나가지 않고 버튼 앞에서 스러진다
 */
function isTight({ logo, toolbar }: SilkScene): boolean {
  return !!logo && !!toolbar && toolbar.x - (logo.x + logo.w) < 140;
}

/** x에서 지나가도 되는 높이의 위·아래 끝 */
export function laneAt(scene: SilkScene, x: number): { top: number; bottom: number } {
  const { logo, toolbar, width } = scene;
  let top = logo ? Math.max(5, logo.y - 6) : 4;
  let bottom = scene.floor - (scene.height < 120 ? 5 : GAP);
  if (toolbar && !isTight(scene)) {
    const under = toolbar.y + toolbar.h + GAP;
    // 버튼 아래로 충분히 지나갈 수 있을 때만 내려간다
    if (under < bottom - 16) {
      const from = Math.max(toolbar.x - Math.min(260, width * 0.2), logo ? logo.x + logo.w + 6 : 0);
      top = lerp(top, under, smoothstep(from, toolbar.x - 14, x));
    }
  }
  if (logo) {
    const word = logo.y + logo.h * WORDMARK_TOP - 3;
    const right = logo.x + logo.w + 6;
    bottom = lerp(word, bottom, smoothstep(right, right + Math.min(190, width * 0.26), x));
  }
  return { top, bottom: Math.max(bottom, top + 4) };
}

/** 뿌림 하나가 지금 어디까지 갔고 얼마나 남았는지. 처음에 빠르고 갈수록 잦아든다 */
export function castState(age: number, reach: number): { at: number; gain: number; spread: number } {
  const t = clamp(age / CAST_SECONDS, 0, 1);
  const out = 1 - Math.pow(1 - t, 2.2);
  const fade = Math.sin(Math.PI * Math.pow(t, 0.55));
  return { at: out * reach * 1.12, gain: age < 0 || t >= 1 ? 0 : fade, spread: lerp(46, 150, out) };
}
export const CAST_SECONDS = 4.2;

/** 들숨은 천천히 차오르고 잠깐 맺었다가 날숨으로 풀린다. 0~1 */
export function breath(phase: number): number {
  const c = (((phase / 12) % 1) + 1) % 1;
  return c < 0.46 ? smoothstep(0, 0.46, c) : c < 0.56 ? 1 : 1 - smoothstep(0.56, 0.98, c);
}

export function silkPoint(scene: SilkScene, m: SilkMotion, i: number, x: number): SilkPoint {
  const s = STRANDS[i];
  const { width, height, logo } = scene;
  const start = strandStart(scene, i);
  const d = Math.max(0, x - start);
  const span = Math.max(1, width - start);
  // 버튼이 로고에 가까우면 그 전에 통로로 내려가 있어야 한다
  const gate = scene.toolbar && scene.toolbar.x > start ? scene.toolbar.x - 14 - start : Infinity;
  const reach = Math.min(clamp(span * 0.25, 84, 320) * (1.06 - i * 0.14), Math.max(60, gate));
  const { top, bottom } = laneAt(scene, x);
  const mid = (top + bottom) / 2;
  const room = (bottom - top) / 2;

  // 손(로고)에 가까울수록 붙잡혀 있고 멀수록 자유롭게 흔들린다
  const free = logo ? smoothstep(0, reach * 1.25, d) : 1;
  const air = breath(m.phase + s.phase * 0.35);

  const long = clamp(span * 0.62, 230, 860);
  const flow = m.phase * s.speed;
  const wave =
    0.2 * Math.sin((d / long) * Math.PI * 2 - flow * 0.3 + s.phase) +
    0.09 * Math.sin((d / (long * 0.43)) * Math.PI * 2 - flow * 0.44 + s.phase * 1.7);
  // 모였다 벌어지는 큰 구도 — 시간과 거의 무관해 화면이 산만해지지 않는다
  const gather = 0.5 - 0.34 * smoothstep(0.12, 0.46, d / span) + 0.3 * smoothstep(0.52, 1, d / span);
  const swell = 0.25 * Math.sin((d / span) * Math.PI * 1.9 + s.swell + 0.18 * Math.sin(flow * 0.11));

  let n = s.lane * gather + swell + wave * (0.75 + 0.35 * air) - 0.07 * air;
  let twist = (d / (long * 1.18)) * Math.PI - flow * 0.12 + s.twist + 0.5 * Math.sin((d / long) * 4.1 + s.phase);
  let open = 0.84 + 0.16 * air;

  n += m.wind * 0.85 * free * (0.6 + 0.4 * Math.sin((d / long) * Math.PI * 2 + s.phase * 0.5));

  for (const c of m.casts) {
    const { at, gain, spread } = castState(c.age - i * 0.13, span);
    if (gain <= 0) continue;
    const q = (d - at) / spread;
    const near = Math.exp(-q * q) * gain * c.strength;
    n += -0.62 * near * Math.cos(q * 1.5);
    open += 0.35 * near;
    // 파동이 지나간 자리는 한 번 뒤집힌 채 남는다. 반 바퀴라 모양은 이어진다
    twist += Math.PI * 0.5 * near;
  }

  let push = 0;
  if (m.pointer.pull > 0.001) {
    const g = (x - m.pointer.x) / 130;
    push = Math.exp(-g * g) * m.pointer.pull * free;
    open += 0.3 * push;
  }

  // 로고가 없는 곳(관리 콘솔)은 일하는 화면이다. 가늘고 옅게, 끝은 잘리지 않고 스러지게
  const calm = logo ? 1 : 0.42;
  const share = HALF_SHARE * calm * Math.min(1, 26 / Math.max(1, room * HALF_SHARE));
  n = softLimit(n, 1 - share);
  let y = mid + n * room;
  if (push > 0) {
    // 소매 바람에 밀리듯 마우스에서 비켜난다
    const away = Math.tanh((y - m.pointer.y) / 14);
    y = mid + softLimit(n + away * 0.34 * push, 1 - share) * room;
  }

  const full = share * room * clamp(open, 0, 1.25) / 1.25;
  let half = full * Math.cos(twist);
  let silk = 1;
  let ink = logo ? 1 : 0.7 * (1 - smoothstep(width * 0.8, width, x));

  if (logo) {
    // 획 끝에서는 획의 굵기와 방향을 그대로 이어받는다
    const tipY = logo.y + logo.h * LOGO_TIPS[i].y;
    const lead = Math.min(tipY + d * 0.05, lerp(tipY, bottom - 3, 0.6));
    y = lerp(lead, y, smoothstep(0, reach, d));
    const grow = smoothstep(0, reach * 0.7, d);
    const nib = 0.62 * Math.max(0.75, logo.h / 112) * (1 - grow);
    half = Math.sign(half || 1) * Math.hypot(half * grow, nib);
    silk = smoothstep(4, reach * 0.55, d);
  }

  // 뒤집히는 자리에서도 올 하나 굵기는 남긴다 — 실이 끊긴 것처럼 보이지 않게
  half = Math.sign(half || 1) * Math.hypot(half, 0.32);

  if (scene.fold > 0) {
    // 로고단이 접히면 세 올이 헤더 밑단으로 모여 끝동처럼 앉는다
    const f = smoothstep(0, 1, scene.fold);
    y = lerp(y, height - 3 + (i - 1) * 1.5, f);
    half = lerp(half, 0.6, f);
    silk = lerp(silk, 0.5, f);
  }

  // 풀려 나오는 끝은 붓끝처럼 가늘어진다
  if (m.reveal < 1) {
    const tipAt = span * 1.15 * m.reveal;
    const tail = 1 - smoothstep(tipAt - Math.max(90, span * 0.16), tipAt, d);
    half *= tail;
    ink *= smoothstep(0, 0.25, tail);
  }
  if (scene.toolbar && isTight(scene)) {
    ink *= 1 - smoothstep(scene.toolbar.x - 130, scene.toolbar.x - 34, x) * (1 - scene.fold);
  }
  if (scene.burger) {
    ink *= lerp(1, 0.2, smoothstep(scene.burger.x - 44, scene.burger.x + 4, x) * (1 - scene.fold));
  }
  return { y, half, twist, silk, ink };
}
