import test from 'node:test';
import assert from 'node:assert/strict';
import { arrival, hasStrokes, placeSilk, schedule, SILK_ROWS, strokesFor, type Line } from './heroBrush.ts';

const KO = '춤으로잇다,전통으로피어나다.';
const EN = 'ConnectedbyDance,BloomingThroughTradition';

test('지금 제목에 쓰이는 글자는 한글·영문 모두 획순을 갖는다', () => {
  for (const c of KO + EN) assert.ok(hasStrokes(c), `획이 없는 글자: ${c}`);
});

test('처음 보는 글자도 끝까지 쓰인다 — 제목은 콘솔에서 바뀔 수 있다', () => {
  for (const c of '꽃Z漢?') {
    const [segs] = schedule([{ char: c, advance: 90 }], 1, 0.5);
    assert.ok(segs.length > 0);
    assert.ok(Math.abs(segs[segs.length - 1].t1 - 1.5) < 1e-6);
  }
});

test('획은 겹치지 않고 차례로, 정한 시간 안에 끝난다', () => {
  const chars = [...KO].map((char) => ({ char, advance: 90 }));
  const segs = schedule(chars, 0.4, 2).flat();
  let last = 0.4;
  for (const s of segs) {
    assert.ok(s.t0 >= last - 1e-9 && s.t1 >= s.t0);
    last = s.t1;
  }
  assert.ok(Math.abs(last - 2.4) < 1e-6);
});

test('붓은 획의 앞에서 뒤로 지나간다', () => {
  const [segs] = schedule([{ char: '다', advance: 90 }], 0, 1);
  assert.ok(arrival(segs, 10, 65).t < arrival(segs, 50, 65).t, '가로획은 왼쪽부터');
  assert.ok(arrival(segs, 72, 80).t < arrival(segs, 72, -5).t, '세로획은 위부터');
  assert.ok(arrival(segs, 16, 40).t < arrival(segs, 72, 40).t, 'ㄷ 다음에 ㅏ');
  assert.equal(strokesFor('다', 90).length, 4);
});

/** 운영 화면에서 잰 줄(2026-12-23) */
const line = (left: number, right: number, top: number, bottom: number): Line => ({ left, right, top, bottom });
const CASES: Record<string, { blocks: Line[]; area: Line; font: number }> = {
  'ko 1440': { blocks: [line(60, 294, 255, 275), line(60, 501, 300, 390), line(60, 372, 384, 474), line(60, 440, 468, 558), line(60, 650, 582, 628)], area: line(60, 823, 206, 900), font: 81 },
  'en 1440': { blocks: [line(60, 294, 246, 265), line(60, 482, 290, 372), line(60, 454, 374, 456), line(60, 441, 458, 540), line(60, 400, 542, 624), line(60, 470, 626, 708), line(60, 616, 740, 830)], area: line(60, 823, 206, 1060), font: 81 },
  'ko 390': { blocks: [line(20, 200, 130, 149), line(20, 212, 167, 203), line(20, 156, 204, 240), line(20, 195, 240, 277), line(20, 318, 295, 322)], area: line(20, 396, 92, 504), font: 36 },
  'en 390': { blocks: [line(20, 200, 130, 149), line(20, 204, 167, 203), line(20, 192, 204, 240), line(20, 345, 240, 277), line(20, 208, 277, 313), line(20, 300, 330, 384)], area: line(20, 396, 92, 567), font: 36 },
};

test('수건은 어느 언어·화면에서도 글에 닿지 않고 화면 안에 걸린다', () => {
  for (const [name, { blocks, area, font }] of Object.entries(CASES)) {
    const gap = font * 0.16;
    const spot = placeSilk(blocks, area, { gap, min: 90, max: 460, middle: (blocks[1].top + blocks[blocks.length - 2].bottom) / 2 });
    assert.ok(spot, name);
    assert.ok(spot.top >= area.top && spot.top + spot.height <= area.bottom, name);
    SILK_ROWS.forEach((r, i) => {
      if (!r) return;
      const y0 = spot.top + (i / SILK_ROWS.length) * spot.height, y1 = y0 + spot.height / SILK_ROWS.length;
      assert.ok(spot.left + r[1] * spot.height <= area.right + 1e-6, `${name}: 오른쪽으로 넘친다`);
      for (const b of blocks) {
        if (b.bottom > y0 && b.top < y1) assert.ok(spot.left + r[0] * spot.height >= b.right + gap - 1e-6, `${name}: 글과 겹친다`);
      }
    });
  }
});

test('걸 자리가 없으면 억지로 걸지 않는다', () => {
  assert.equal(placeSilk([line(0, 380, 0, 400)], line(0, 390, 0, 400), { gap: 6, min: 90, max: 460, middle: 200 }), null);
});
