'use client';

/**
 * 히어로 제목의 붓글씨 — "춤으로 잇다, 전통으로 피어나다."를 말뜻대로 움직인다.
 *
 *   1) 붓이 획순대로 제목을 쓴다. 갓 쓴 먹은 금빛이고 마르며 상아색이 된다(금니 사경).
 *   2) 첫 줄의 쉼표에서 살풀이의 명주 수건이 허공에 풀려 내려온다.
 *   3) 다 쓰면 '춤누리' 낙관을 찍는다.
 *
 * 글자는 언제나 진짜 글(h1)이다. 쓰는 동안만 투명하게 두고 같은 자리·같은 폰트로 캔버스에
 * 그리다가, 다 쓰면 캔버스를 걷는다 — 검색·낭독기·복사·콘솔 편집은 전과 같다.
 * 스크립트가 늦거나 죽으면 CSS가 글을 그냥 보여 준다(.hero-title의 heroTitleFallback).
 *
 * 수건은 Hero.tsx의 .hero-silk 안에 있는 영상이다. 배경과 screen으로 섞여야 해서 글 상자
 * (.hero-left, 자기만의 스태킹 컨텍스트) 바깥에 둔다. 여기서는 자리와 재생만 정한다.
 */

import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useBuilder } from '@/contexts/BuilderContext';
import { arrival, placeSilk, schedule, type Line } from '@/lib/heroBrush';

const LINE1_AT = 0.3;
const LINE1_FOR = 1.7;
const LINE2_AT = 1.75;
const LINE2_FOR = 1.95;
const SILK_AT = 1.9;
/** 금빛 먹이 마르는 시간 */
const DRY = 0.8;
const INK_END = LINE2_AT + LINE2_FOR + DRY;
const SEAL_AT = LINE2_AT + LINE2_FOR + 0.4;
/** 글씨를 건너뛸 때(되돌아온 방문자) 시계를 여기서 시작한다 */
const QUICK_AT = SEAL_AT - 0.9;
/** hero-hansam 영상에서 풀림이 끝나고 흔들림이 시작되는 때. scripts/hero/silk.py의 INTRO와 같다 */
const SWAY_AT = 5.5;
/** 낙관 그림(hero-seal.webp)의 세로/가로 */
const SEAL_RATIO = 316 / 240;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v: number) => { const x = clamp(v); return x * x * (3 - 2 * x); };
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/* ── 글씨 ─────────────────────────────────────────────────────────── */

interface Glyph { char: string; x: number; base: number; advance: number; row: 0 | 1 }
interface Measured { glyphs: Glyph[]; lines: Line[]; font: string; size: number; end: [number, number] }

function measure(title: HTMLElement, origin: DOMRect): Measured | null {
  const style = getComputedStyle(title);
  const size = parseFloat(style.fontSize);
  const font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) return null;
  probe.font = font;
  const ascent = probe.measureText('가').fontBoundingBoxAscent;
  const glyphs: Glyph[] = [];
  const range = document.createRange();
  title.querySelectorAll<HTMLElement>('.hero-title-line').forEach((el, row) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
      let at = 0;
      for (const char of n.data) {
        range.setStart(n, at);
        range.setEnd(n, (at += char.length));
        const r = range.getBoundingClientRect();
        if (!char.trim() || !r.width) continue;
        glyphs.push({ char, x: r.left - origin.left, base: r.top - origin.top + ascent, advance: r.width, row: row ? 1 : 0 });
      }
    }
  });
  if (!glyphs.length) return null;
  const lines: (Line & { base: number })[] = [];
  for (const g of glyphs) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.base - g.base) < size * 0.3) last.right = Math.max(last.right, g.x + g.advance);
    else lines.push({ left: g.x, right: g.x + g.advance, top: g.base - size * 0.86, bottom: g.base + size * 0.14, base: g.base });
  }
  const tail = lines[lines.length - 1];
  return { glyphs, lines, font, size, end: [tail.right, tail.base] };
}

/** 먹 픽셀마다 붓이 닿는 때를 매겨 1/60초 단위로 묶어 둔다. 프레임마다 젖은 먹만 다시 칠한다 */
class Lettering {
  private ctx: CanvasRenderingContext2D;
  private image: ImageData;
  private pos: Uint32Array;
  private ink: Uint8Array;
  private time: Float32Array;
  private bucket: Uint32Array;
  private from = 0;

  constructor(canvas: HTMLCanvasElement, m: Measured, dpr: number) {
    const pad = m.size * 0.2;
    const x0 = Math.min(...m.lines.map((l) => l.left)) - pad;
    const y0 = m.lines[0].top - pad;
    const w = Math.ceil((Math.max(...m.lines.map((l) => l.right)) + pad - x0) * dpr);
    const h = Math.ceil((m.lines[m.lines.length - 1].bottom + pad * 2 - y0) * dpr);
    canvas.width = w;
    canvas.height = h;
    Object.assign(canvas.style, { left: `${x0}px`, top: `${y0}px`, width: `${w / dpr}px`, height: `${h / dpr}px` });
    this.ctx = canvas.getContext('2d')!;
    this.image = this.ctx.createImageData(w, h);

    const cell = document.createElement('canvas');
    const cw = (cell.width = Math.ceil(m.size * 1.7 * dpr));
    const ch = (cell.height = Math.ceil(m.size * 1.5 * dpr));
    const cx = cell.getContext('2d', { willReadFrequently: true })!;
    cx.font = m.font;
    cx.fillStyle = '#fff';
    const pos: number[] = [], ink: number[] = [], time: number[] = [];
    const unit = 100 / (m.size * dpr);
    for (const row of [0, 1] as const) {
      const glyphs = m.glyphs.filter((g) => g.row === row);
      const plan = schedule(
        glyphs.map((g) => ({ char: g.char, advance: (g.advance / m.size) * 100 })),
        row ? LINE2_AT : LINE1_AT, row ? LINE2_FOR : LINE1_FOR
      );
      glyphs.forEach((g, i) => {
        // 캔버스 화소에 맞춰 옮기고, 남는 소수점은 글자를 그릴 때 준다
        const gx = (g.x - x0 - m.size * 0.25) * dpr, gy = (g.base - y0 - m.size) * dpr;
        const ix = Math.floor(gx), iy = Math.floor(gy);
        const ox = gx - ix + m.size * 0.25 * dpr, oy = gy - iy + m.size * dpr;
        cx.setTransform(1, 0, 0, 1, 0, 0);
        cx.clearRect(0, 0, cw, ch);
        cx.setTransform(dpr, 0, 0, dpr, ox, oy);
        cx.fillText(g.char, 0, 0);
        const data = cx.getImageData(0, 0, cw, ch).data;
        for (let y = 0; y < ch; y++) {
          const py = y + iy;
          if (py < 0 || py >= h) continue;
          for (let x = 0; x < cw; x++) {
            const a = data[(y * cw + x) * 4 + 3];
            const px = x + ix;
            if (!a || px < 0 || px >= w) continue;
            const hit = arrival(plan[i], (x - ox) * unit, (oy - y) * unit);
            // 붓털마다 닿는 때가 조금씩 다르다 — 앞머리가 갈라져 보인다
            const hair = hash(hit.stroke * 31 + Math.round(hit.side * 0.9)) * 0.05 + Math.abs(hit.side) * 0.003;
            pos.push(py * w + px);
            ink.push(a);
            time.push(hit.t + hair);
          }
        }
      });
    }
    const buckets = Math.ceil((INK_END + 0.2) * 60);
    const count = new Uint32Array(buckets + 2);
    const key = time.map((t) => clamp(Math.floor(t * 60), 0, buckets));
    for (const k of key) count[k + 1]++;
    for (let i = 1; i < count.length; i++) count[i] += count[i - 1];
    this.bucket = count.slice();
    this.pos = new Uint32Array(pos.length);
    this.ink = new Uint8Array(pos.length);
    this.time = new Float32Array(pos.length);
    key.forEach((k, i) => {
      const at = count[k]++;
      this.pos[at] = pos[i];
      this.ink[at] = ink[i];
      this.time[at] = time[i];
    });
  }

  draw(now: number) {
    const last = this.bucket.length - 1;
    const to = this.bucket[clamp(Math.floor(now * 60) + 1, 0, last)];
    const d = this.image.data;
    for (let i = this.from; i < to; i++) {
      const age = now - this.time[i];
      if (age <= 0) continue;
      const p = this.pos[i] * 4;
      // 닿은 순간 흰 금 → 금 → 마르면 상아
      const hot = clamp(age / 0.16), dry = smooth((age - 0.12) / (DRY - 0.12));
      const r = 255 - 19 * hot, g = 240 - 52 * hot, b = 196 - 104 * hot;
      d[p] = r + (246 - r) * dry;
      d[p + 1] = g + (239 - g) * dry;
      d[p + 2] = b + (226 - b) * dry;
      d[p + 3] = this.ink[i] * clamp(age / 0.05);
    }
    this.from = this.bucket[clamp(Math.floor((now - DRY) * 60) - 1, 0, last)];
    this.ctx.putImageData(this.image, 0, 0);
  }
}

/* ── 무대 ─────────────────────────────────────────────────────────── */

const KEYS = ['hero.headline.line1', 'hero.headline.line2a', 'hero.headline.line2b'];

/** 같은 방문에서 홈으로 되돌아온 사람에게는 글씨 쓰는 시간을 다시 기다리게 하지 않는다 */
let written = false;

export default function HeroInk() {
  const { locale, messages, isLoading } = useLanguage();
  const { isEditMode } = useBuilder();
  const inkRef = useRef<HTMLCanvasElement>(null);
  const sealRef = useRef<HTMLSpanElement>(null);
  /** 글이 뒤늦게 갱신돼도(콘솔에서 고친 글은 한 박자 늦게 온다) 시계는 이어 간다 */
  const clock = useRef({ locale: '', now: 0 });
  const text = KEYS.map((k) => messages[k]).join('\n');

  // 언어를 바꾸면 새 글이 한 번 번쩍 보였다 사라지지 않게, 칠해지기 전에 비운다
  useLayoutEffect(() => {
    const title = inkRef.current?.closest('.hero-left')?.querySelector<HTMLElement>('.hero-title');
    if (!title || isEditMode || !clock.current.locale || clock.current.locale === locale) return;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) title.dataset.ink = 'writing';
  }, [locale, isEditMode]);

  useEffect(() => {
    const ink = inkRef.current, seal = sealRef.current;
    const stage = ink?.closest<HTMLElement>('.hero-left');
    const hero = ink?.closest<HTMLElement>('#hero');
    const title = stage?.querySelector<HTMLElement>('.hero-title');
    const silk = hero?.querySelector<HTMLElement>('.hero-silk');
    const video = silk?.querySelector('video');
    if (!ink || !seal || !stage || !hero || !title || !silk || !video) return;

    const c = clock.current;
    const clear = () => {
      video.pause();
      silk.dataset.state = '';
      seal.dataset.on = '';
    };
    if (isEditMode) {
      title.dataset.ink = 'done';
      ink.dataset.done = 'true';
      clear();
      return;
    }

    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let gone = false, frame = 0, last = 0, seen = true;
    let letters: Lettering | null = null;

    /** 글을 재서 낙관과 수건을 앉힌다 */
    const build = (): Measured | null => {
      const origin = stage.getBoundingClientRect();
      const m = measure(title, origin);
      if (!m) return null;
      const box = (el: Element): Line => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const r = el.matches('a') ? el.getBoundingClientRect() : range.getBoundingClientRect();
        return { left: r.left - origin.left, right: r.right - origin.left, top: r.top - origin.top, bottom: r.bottom - origin.top };
      };

      const w = Math.max(m.size * 0.46, 18), h = w * SEAL_RATIO;
      const at: Line = { left: m.end[0] + m.size * 0.2, right: 0, top: 0, bottom: m.end[1] + m.size * 0.06 };
      at.right = at.left + w;
      at.top = at.bottom - h;
      seal.hidden = at.right > stage.clientWidth;
      Object.assign(seal.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${w}px`, height: `${h}px` });

      // 글 상자는 떠오르며 나타나는 중일 수 있다. 자리는 transform이 섞이지 않는 offset으로 잰다
      let ox = 0, oy = 0;
      for (let el: HTMLElement | null = stage; el && el !== hero; el = el.offsetParent as HTMLElement | null) {
        ox += el.offsetLeft;
        oy += el.offsetTop;
      }
      const side = hero.querySelector('.hero-right')?.getBoundingClientRect();
      const beside = !!side && side.left > origin.left + 40;
      const area: Line = {
        left: 0,
        right: (beside ? side.left - 8 : document.documentElement.clientWidth + 6) - origin.left,
        top: parseFloat(getComputedStyle(hero).paddingTop) - oy,
        bottom: beside || !side ? hero.offsetHeight - oy : side.top - origin.top - 8,
      };
      const words = [...stage.querySelectorAll('.hero-kicker, .hero-lede, .hero-since, .btn-youtube')].map(box);
      const spot = placeSilk([...words, ...m.lines, ...(seal.hidden ? [] : [at])], area, {
        gap: m.size * 0.16, min: 90, max: 460, middle: (m.lines[0].top + m.end[1]) / 2,
      });
      silk.hidden = !spot;
      if (spot) Object.assign(silk.style, { left: `${spot.left + ox}px`, top: `${spot.top + oy}px`, height: `${spot.height}px` });
      return m;
    };

    const settle = () => {
      title.dataset.ink = 'done';
      ink.dataset.done = 'true';
      written = true;
    };
    const unfurl = () => {
      if (silk.dataset.state) return;
      silk.dataset.state = 'wait';
      video.currentTime = 0;
      // 자동재생이 막힌 기기(저전력 모드 등)에는 다 풀린 그림을 건다
      video.play().catch((e: Error) => { if (!gone && e.name !== 'AbortError') silk.dataset.state = 'still'; });
    };
    const onPlaying = () => { if (silk.dataset.state === 'wait') silk.dataset.state = 'on'; };
    const onEnded = () => {
      video.currentTime = SWAY_AT;
      video.play().catch(() => {});
    };

    const step = (ms: number) => {
      frame = 0;
      if (gone) return;
      // 화면이 버벅여도 획을 건너뛰지 않는다
      c.now += Math.min(last ? (ms - last) / 1000 : 0.016, 0.05);
      last = ms;
      if (letters) {
        letters.draw(c.now);
        if (c.now >= INK_END) { letters = null; settle(); }
      }
      if (c.now >= SILK_AT) unfurl();
      if (c.now >= SEAL_AT) seal.dataset.on = 'true';
      if (c.now < INK_END) play();
    };
    const play = () => {
      if (frame || gone || !seen || still.matches) return;
      frame = requestAnimationFrame(step);
    };

    const finish = () => {
      cancelAnimationFrame(frame);
      c.locale = locale;
      c.now = INK_END;
      letters = null;
      build();
      video.pause();
      silk.dataset.state = 'still';
      seal.dataset.on = 'true';
      settle();
    };

    const begin = async () => {
      const font = getComputedStyle(title);
      const load = document.fonts.load(`${font.fontWeight} ${font.fontSize} ${font.fontFamily}`, title.textContent ?? '');
      await Promise.race([load, new Promise((r) => setTimeout(r, 1200))]).catch(() => {});
      if (gone) return;
      if (still.matches) return finish();
      if (c.locale !== locale) {
        // 스크립트가 늦어 글이 이미 보이면 지웠다 다시 쓰지 않는다
        const shown = title.dataset.ink !== 'writing' && Number(getComputedStyle(title.firstElementChild!).opacity) > 0.05;
        const quick = !c.locale && (written || shown);
        c.now = quick ? QUICK_AT : 0;
        c.locale = locale;
        clear();
        title.dataset.ink = quick ? 'done' : 'writing';
      }
      const m = build();
      if (!m || title.dataset.ink === 'done') settle();
      else {
        ink.dataset.done = 'false';
        letters = new Lettering(ink, m, Math.min(window.devicePixelRatio || 1, 3));
      }
      play();
    };

    // 콘솔에서 고친 글이 올 때까지 잠깐 기다린다. 너무 늦으면 있는 글로 시작한다
    const wait = window.setTimeout(begin, isLoading ? 700 : 60);
    video.muted = true;
    if (!still.matches && video.preload !== 'auto') video.preload = 'auto';

    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (!seen) {
        cancelAnimationFrame(frame);
        frame = last = 0;
        video.pause();
      } else if (c.locale === locale) {
        if (c.now < INK_END) play();
        if (silk.dataset.state === 'on' || silk.dataset.state === 'wait') video.play().catch(() => {});
      }
    });
    io.observe(hero);

    let width = window.innerWidth, resize = 0;
    const onResize = () => {
      // 휴대폰은 주소창이 접힐 때마다 resize가 온다 — 폭이 바뀔 때만 다시 앉힌다
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      window.clearTimeout(resize);
      resize = window.setTimeout(() => {
        if (gone || c.locale !== locale) return;
        const m = build();
        if (m && letters) letters = new Lettering(ink, m, Math.min(window.devicePixelRatio || 1, 3));
      }, 160);
    };
    window.addEventListener('resize', onResize);
    still.addEventListener('change', finish);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('ended', onEnded);

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      [wait, resize].forEach((t) => window.clearTimeout(t));
      io.disconnect();
      window.removeEventListener('resize', onResize);
      still.removeEventListener('change', finish);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('ended', onEnded);
    };
  }, [locale, text, isLoading, isEditMode]);

  return (
    <>
      <canvas ref={inkRef} className="hero-ink-canvas" aria-hidden="true" />
      <span ref={sealRef} className="hero-seal" aria-hidden="true" />
    </>
  );
}
