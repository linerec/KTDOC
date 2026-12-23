import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import sharp from 'sharp';
import { arrivals, BLOOM, DEVELOP, END, passes, reach, STROKES, FORM, STAGE, stageArrivals } from './missionBrush.ts';

const N = 200;
const alpha = (name: string) =>
  sharp(`public/assets/images/site/${name}`).resize(N, N).ensureAlpha().extractChannel(3).raw().toBuffer();

test('획의 시작·끝·폭이 그림을 만든 스크립트와 같다', () => {
  const py = readFileSync('scripts/mission/brush.py', 'utf8');
  const rows = [...py.matchAll(/^ {4}\(\d+, \(([\d.]+), ([\d.]+)\), \(([\d.]+), ([\d.]+)\), ([\d.]+),/gm)];
  assert.deepEqual(
    rows.map((r) => r.slice(1).map(Number)),
    STROKES.map((s) => [...s.from, ...s.to, s.half]),
  );
});

test('붓결이 가운데(얼굴이 오는 자리)를 가르지 않는다', async () => {
  const layers = await Promise.all([1, 2, 3].map((i) => alpha(`mission-ink-${i}.webp`)));
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (Math.hypot((x / N - 0.5) / 0.24, (y / N - 0.5) / 0.27) > 1) continue;
      const through = layers.reduce((m, l) => m * (1 - l[y * N + x] / 255), 1);
      assert.ok(through < 0.03, `(${x / N}, ${y / N})이 ${Math.round(through * 100)}% 비친다`);
    }
  }
});

test('붓 자국이 화폭 끝에서 반듯하게 잘리지 않는다', async () => {
  for (const name of ['mission-ink-1.webp', 'mission-ink-2.webp', 'mission-ink-3.webp', 'mission-wash.webp']) {
    const a = await alpha(name);
    for (let i = 0; i < N; i++) {
      for (const p of [i, (N - 1) * N + i, i * N, i * N + N - 1]) assert.ok(a[p] < 40, `${name} 가장자리 ${a[p]}`);
    }
  }
});

test('획은 차례로 그어지고 통과 시각은 붓끝의 위치와 맞는다', () => {
  STROKES.forEach((s, i) => {
    if (i) assert.ok(s.at > STROKES[i - 1].at);
    for (const u of [0, 0.3, 0.7, 1]) assert.ok(Math.abs(reach(s, passes(s, u)) - u) < 1e-6);
  });
});

test('붓이 닿은 곳은 끝나기 전에 모두 색을 되찾는다', async () => {
  const { develop, bloom } = arrivals(N);
  const layers = await Promise.all([1, 2, 3].map((i) => alpha(`mission-ink-${i}.webp`)));
  for (let i = 0; i < N * N; i++) {
    if (layers.every((l) => l[i] < 20)) continue;
    assert.ok(develop[i] + DEVELOP <= END && bloom[i] + BLOOM <= END, `${i}: ${develop[i]} ${bloom[i]}`);
  }
});

test('국화는 사람이 다 나타난 자리에서만 핀다 — 가려진 국화는 그려져 있지 않다', () => {
  const n = 144, { figure, color, flower } = stageArrivals(n);
  for (let i = 0; i < n * n; i++) {
    const x = ((i % n) + 0.5) / n, y = (Math.floor(i / n) + 0.5) / n;
    if (x < 0.4 || x > 0.8 || y < 0.36 || y > 0.94) continue; // 한지 막에서 사람이 가리는 자리
    assert.ok(flower[i] + FORM <= STAGE.end, '장면이 끝나기 전에 다 피어야 CSS로 넘어갈 때 튀지 않는다');
    assert.ok(flower[i] >= figure[i] + FORM, `(${x.toFixed(2)}, ${y.toFixed(2)}) 국화 ${flower[i]} < 사람 ${figure[i] + FORM}`);
  }
  for (const when of [figure, color]) assert.ok(Math.max(...when) + FORM <= STAGE.end);
});
