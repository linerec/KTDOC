import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOGO_TIPS, STRAND_COUNT, WORDMARK_TOP, breath, silkPoint, softLimit, strandStart,
  type SilkMotion, type SilkScene,
} from './headerSilk.ts';

/** 운영 화면에서 잰 자리(2026-12-23). 데스크톱은 로고 왼쪽·가운데, 로그인 전·후 버튼 폭 */
function desktop(width: number, align: 'left' | 'center', toolbarW: number): SilkScene {
  const logo = { x: align === 'left' ? Math.max((width - 1400) / 2, 0) + 60 : (width - 185) / 2, y: 30, w: 185, h: 112 };
  return {
    width, height: 206, floor: 154, logo, burger: null, fold: 0,
    toolbar: { x: width - 60 - toolbarW, y: 45, w: toolbarW, h: 32 },
  };
}
function compact(width: number, scrolled: boolean): SilkScene {
  const h = scrolled ? 46 : 64;
  return {
    width, height: scrolled ? 70 : 92, floor: scrolled ? 70 : 92, fold: 0, toolbar: null,
    logo: { x: 16, y: scrolled ? 12 : 16, w: h * 1.65, h },
    burger: { x: width - 60, y: scrolled ? 13 : 26, w: 44, h: 44 },
  };
}
const SCENES: Array<[string, SilkScene]> = [
  ...[1101, 1280, 1440, 1920, 2560].flatMap((w) =>
    (['left', 'center'] as const).flatMap((a) =>
      // 1320px 이하에서는 CSS가 이름을 접어 로그인 후에도 버튼 묶음이 좁다
      [326, w <= 1320 ? 380 : 470].map((t): [string, SilkScene] => [`pc ${w} ${a} ${t}`, desktop(w, a, t)]))),
  ...[320, 375, 390, 430, 768, 1100].flatMap((w) =>
    [false, true].map((s): [string, SilkScene] => [`compact ${w} ${s}`, compact(w, s)])),
];
/** 흔들림을 한꺼번에 최대로 — 실제로는 겹치지 않는 조건까지 */
function* storms(scene: SilkScene): Generator<SilkMotion> {
  for (let phase = 0; phase < 90; phase += 7.3) {
    for (const wind of [-1, 0, 1]) {
      for (const age of [0.3, 1.2, 2.6]) {
        yield {
          phase, wind, reveal: 1,
          casts: [{ age, strength: 1 }, { age: age + 0.8, strength: 1 }],
          pointer: { x: scene.width * ((phase / 90 + 0.35) % 1), y: scene.floor / 2, pull: 1 },
        };
      }
    }
  }
}
const still: SilkMotion = { phase: 0, reveal: 1, wind: 0, casts: [], pointer: { x: 0, y: 0, pull: 0 } };

test('어떤 폭·정렬·흔들림에서도 버튼·워드마크·메뉴 위로 지나가지 않는다', () => {
  for (const [name, scene] of SCENES) {
    for (const m of storms(scene)) {
      for (let i = 0; i < STRAND_COUNT; i++) {
        for (let x = strandStart(scene, i); x <= scene.width; x += 9) {
          const p = silkPoint(scene, m, i, x);
          if (p.ink < 0.01) continue; // 스러진 자리는 보이지 않는다
          const hi = p.y - Math.abs(p.half);
          const lo = p.y + Math.abs(p.half);
          assert.ok(hi >= 0 && lo <= scene.floor, `${name} 헤더 밖 x=${x} ${hi}~${lo}`);
          const L = scene.logo!;
          if (x >= L.x && x <= L.x + L.w) {
            assert.ok(lo < L.y + L.h * WORDMARK_TOP, `${name} 워드마크 x=${x} ${lo}`);
          }
          const T = scene.toolbar;
          if (T && x >= T.x && x <= T.x + T.w) {
            assert.ok(hi > T.y + T.h, `${name} 버튼 x=${x} ${hi}`);
          }
        }
      }
    }
  }
});

test('자락은 로고 획의 끝점에서 시작한다 — 흔들려도 손에서 놓치지 않는다', () => {
  for (const [name, scene] of SCENES) {
    for (const m of storms(scene)) {
      LOGO_TIPS.forEach((tip, i) => {
        const x = scene.logo!.x + scene.logo!.w * tip.x;
        const p = silkPoint(scene, m, i, x);
        assert.ok(Math.abs(p.y - (scene.logo!.y + scene.logo!.h * tip.y)) < 0.8, `${name} ${i} ${p.y}`);
        assert.ok(Math.abs(p.half) < 0.8);
      });
    }
  }
});

test('접히면 세 올이 헤더 밑단 6px 안에 모인다 — 메뉴 글자를 긋지 않는다', () => {
  const scene = { ...desktop(1440, 'left', 326), height: 50, floor: 50, fold: 1 };
  for (const m of storms(scene)) {
    for (let i = 0; i < STRAND_COUNT; i++) {
      for (let x = 0; x <= 1440; x += 20) assert.ok(silkPoint(scene, m, i, x).y >= 44);
    }
  }
});

test('시간이 조금 흐르면 모양도 조금만 변한다 — 튀는 프레임이 없다', () => {
  for (const [name, scene] of SCENES) {
    for (let t = 0; t < 40; t += 0.37) {
      for (let i = 0; i < STRAND_COUNT; i++) {
        for (let x = strandStart(scene, i); x < scene.width; x += 60) {
          const a = silkPoint(scene, { ...still, phase: t }, i, x);
          const b = silkPoint(scene, { ...still, phase: t + 1 / 30 }, i, x);
          assert.ok(Math.abs(a.y - b.y) < 0.7 && Math.abs(Math.abs(a.half) - Math.abs(b.half)) < 0.7, `${name} t=${t}`);
        }
      }
    }
  }
});

test('softLimit은 한계를 넘지 않고, 호흡은 0과 1 사이에 있다', () => {
  for (let v = -50; v <= 50; v += 0.5) assert.ok(Math.abs(softLimit(v, 0.7)) <= 0.7);
  for (let t = -20; t < 60; t += 0.1) assert.ok(breath(t) >= 0 && breath(t) <= 1);
});
