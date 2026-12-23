'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  CAST_SECONDS, STRAND_COUNT, silkPoint, strandStart,
  type Box, type SilkMotion, type SilkPoint, type SilkScene,
} from '@/lib/headerSilk';

/**
 * 헤더의 삼색 비단 자락 — 로고의 세 붓질이 한삼(긴 소매)처럼 풀려 나온다.
 *
 * 모양과 '글자를 피하는 규칙'은 lib/headerSilk.ts에 있고 여기는 그리기와 시간만 맡는다.
 *
 * 움직임의 원칙은 정중동(靜中動)이다. 평소에는 느린 호흡뿐이고, 큰 동작은 까닭이 있을 때만 난다.
 * - 처음 들어왔을 때 한 번 펼쳐진다(탭마다 한 번. 메뉴를 옮길 때마다 다시 펼치지 않는다)
 * - 뿌림사위: 로고에 마우스를 올리거나, 한참 고요했을 때 파동 하나가 지나간다
 * - 마우스가 지나가면 비켜나고, 스크롤하면 바람을 탄다(휴대폰에서는 이것이 손맛이다)
 * - 본문을 읽는 동안(스크롤된 상태)에는 잦아들어 완전히 멈춘다. 그동안 CPU도 쓰지 않는다
 * - prefers-reduced-motion에서는 펼쳐진 한 장면을 그대로 둔다
 *
 * 로고가 없는 곳(관리 콘솔 사이드바·상단바)에서도 쓴다. 거기서는 뿌림과 마우스 반응 없이
 * 느린 흐름만 남긴다 — 일하는 화면이라 눈길을 끌 까닭이 없다.
 *
 * shadowBlur는 쓰지 않는다. 매 프레임 번짐을 계산하는 비용이 전체의 대부분이었다.
 */

type Rgb = readonly [number, number, number];
interface Palette {
  /** 로고 파일에서 뽑은 획의 색 — 이음매가 보이지 않으려면 로고와 같아야 한다 */
  stroke: readonly Rgb[];
  /** 비단으로 풀린 뒤의 색 */
  silk: readonly Rgb[];
  /** 바탕·접힌 그늘·올·가장자리의 농도 */
  body: number;
  fold: number;
  thread: number;
  edge: number;
  blend: GlobalCompositeOperation;
}
const PALETTE: Record<'light' | 'dark', Palette> = {
  // 한지 위: 겹친 곳이 진해지는 얇은 천
  light: {
    stroke: [[245, 50, 57], [254, 154, 28], [31, 115, 188]],
    silk: [[222, 52, 58], [236, 148, 34], [38, 112, 184]],
    body: 0.2, fold: 0.13, thread: 0.16, edge: 0.42, blend: 'multiply',
  },
  // 먹 위: 겹친 곳이 밝아지는 얇은 천. 로고의 짙은 파랑은 먹에 묻혀 밝은 쪽으로 옮긴다
  dark: {
    stroke: [[238, 8, 13], [254, 137, 0], [0, 68, 175]],
    silk: [[232, 58, 54], [240, 158, 52], [58, 128, 214]],
    body: 0.24, fold: 0.17, thread: 0.17, edge: 0.5, blend: 'screen',
  },
};

const INTRO_SECONDS = 2.8;
const REST_BEFORE_CAST = 24; // 고요가 이만큼 이어지면 뿌림 하나
const CAST_COOLDOWN = 3;
const SEEN_KEY = 'header-silk-seen';

/**
 * 헤더는 페이지마다 새로 마운트된다. 흐름이 끊기지 않게 시간은 모듈이 들고 있는다.
 *
 * 시각이 아니라 '그린 만큼 흐른 시간'으로 센다. 첫 화면은 페이지를 불러오느라 바빠
 * 프레임이 통째로 빠지는데, 시각으로 재면 그 사이 펼침이 끝나 버려 아무도 보지 못한다.
 */
const clock = { phase: 6, intro: Infinity, casts: [] as Array<{ age: number; strength: number }>, sinceCast: Infinity, painted: false };

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const nowSec = () => performance.now() / 1000;
const mix = (a: Rgb, b: Rgb, t: number) =>
  `${Math.round(a[0] + (b[0] - a[0]) * t)}, ${Math.round(a[1] + (b[1] - a[1]) * t)}, ${Math.round(a[2] + (b[2] - a[2]) * t)}`;
/** 손에서 던져진 천처럼 빠르게 나가 천천히 내려앉는다 */
const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 2.3);

function measure(host: HTMLElement, canvas: HTMLElement): SilkScene {
  const base = canvas.getBoundingClientRect();
  const box = (el: Element | null): Box | null => {
    const r = el?.getBoundingClientRect();
    return r && r.width > 0 && r.height > 0 ? { x: r.x - base.x, y: r.y - base.y, w: r.width, h: r.height } : null;
  };
  const logo = box(host.querySelector('.header-logo img'));
  const crop = box(host.querySelector('.header-logo'));
  const nav = box(host.querySelector('#main-nav'));
  // 드로어(모바일)도 #main-nav다. 헤더 아래쪽에 가로로 깔린 것만 메뉴 바로 친다
  const bar = nav && nav.x < 1 && nav.y > base.height * 0.4 ? nav.y : base.height;
  // 데스크톱에서 스크롤하면 로고단의 높이가 0으로 접힌다(globals.css의 max-height)
  const shown = logo ? Math.min(1, (crop?.h ?? 0) / logo.h) : 1;
  return {
    width: base.width,
    height: base.height,
    floor: bar,
    logo,
    toolbar: box(host.querySelector('.header-auth')),
    burger: box(host.querySelector('.mobile-menu-btn')),
    fold: logo ? 1 - shown : 0,
  };
}

function paint(ctx: CanvasRenderingContext2D, scene: SilkScene, motion: SilkMotion, palette: Palette) {
  const { width, height } = scene;
  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = palette.blend;
  const step = width < 700 ? 4 : 7;
  const threads = height < 120 ? 6 : 9;

  for (let i = 0; i < STRAND_COUNT; i++) {
    const xs: number[] = [];
    const ps: SilkPoint[] = [];
    for (let x = strandStart(scene, i); x < width + step; x += step) {
      xs.push(x);
      ps.push(silkPoint(scene, motion, i, x));
    }
    if (xs.length < 2) continue;

    const x0 = xs[0];
    const x1 = xs[xs.length - 1];
    /** 가로로 흐르는 농담. solid=true면 로고 가까이에서 획처럼 불투명해진다 */
    const tint = (alpha: number, solid: boolean, sheen: number) => {
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      const stops = 30;
      for (let k = 0; k <= stops; k++) {
        // 이음매가 있는 시작부에 눈금을 촘촘히 둔다
        const u = Math.pow(k / stops, 1.7);
        const p = ps[Math.min(ps.length - 1, Math.round(u * (ps.length - 1)))];
        const light = 1 - sheen + sheen * (0.5 + 0.5 * Math.sin(p.twist * 2 + 0.6));
        const a = (solid ? 1 + (alpha * light - 1) * p.silk : alpha * light * p.silk) * p.ink;
        g.addColorStop(u, `rgba(${mix(palette.stroke[i], palette.silk[i], p.silk)}, ${a.toFixed(3)})`);
      }
      return g;
    };
    /** 폭의 비율 from~to(-1~1) 사이를 한 겹 칠한다 */
    const band = (from: (p: SilkPoint) => number, to: (p: SilkPoint) => number) => {
      ctx.beginPath();
      for (let k = 0; k < xs.length; k++) ctx.lineTo(xs[k], ps[k].y + ps[k].half * from(ps[k]));
      for (let k = xs.length - 1; k >= 0; k--) ctx.lineTo(xs[k], ps[k].y + ps[k].half * to(ps[k]));
      ctx.closePath();
      ctx.fill();
    };

    // 바탕 한 겹, 그 위에 접힌 그늘 두 겹. 비틀리면서 그늘이 한쪽 가장자리로 쏠린다
    // (바탕은 폭의 절댓값으로 칠한다. 뒤집히는 한 점에서 틈이 벌어지지 않게)
    ctx.fillStyle = tint(palette.body, true, 0.35);
    band((p) => -Math.sign(p.half), (p) => Math.sign(p.half));
    ctx.fillStyle = tint(palette.fold, false, 0.6);
    band((p) => 0.15 - 0.55 * Math.sin(p.twist), () => 1);
    band((p) => 0.6 - 0.3 * Math.sin(p.twist), () => 1);

    // 결 — 비틀리는 곳에서 한 점으로 모였다 부채처럼 펴지는 올. 가장자리 두 올만 또렷하다
    const inner = tint(palette.thread, false, 0.5);
    const selvage = tint(palette.edge, false, 0.3);
    for (let n = 0; n < threads; n++) {
      const v = (n / (threads - 1)) * 2 - 1;
      const edge = Math.abs(v) === 1;
      ctx.strokeStyle = edge ? selvage : inner;
      ctx.lineWidth = edge ? 0.9 : 0.6;
      ctx.beginPath();
      for (let k = 0; k < xs.length; k++) ctx.lineTo(xs[k], ps[k].y + ps[k].half * v);
      ctx.stroke();
    }
  }
}

export default function HeaderWaves({ className = 'header-waves' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useIsoLayoutEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !host || !ctx) return;

    const root = document.documentElement;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    let scene = measure(host, canvas);
    const branded = scene.logo !== null;
    let palette = PALETTE.light;
    let raf = 0;
    let last = nowSec();
    let drawnAt = 0;
    let settleUntil = 0; // 헤더 크기·정렬이 바뀌는 동안만 매 프레임 다시 잰다
    let quietSince = nowSec();
    let speed = 1;
    // 용수철로 따라가는 값들 — 도중에 방향이 바뀌어도 속도가 이어진다
    const wind = { v: 0, to: 0, vel: 0 };
    const pull = { v: 0, to: 0, vel: 0 };
    const px = { v: 0, to: 0, vel: 0 };
    const spring = (s: { v: number; to: number; vel: number }, stiff: number, damp: number, dt: number) => {
      s.vel += ((s.to - s.v) * stiff - s.vel * damp) * dt;
      s.v += s.vel * dt;
    };
    const mouse = { y: 0, onLogo: false };
    let scrollY = window.scrollY;

    const readTheme = () => {
      // 지면이 어두우면 어두운 팔레트. 공개·콘솔 두 테마 속성을 따로 알 필요가 없다
      const ground = getComputedStyle(host).getPropertyValue('--bg-rgb').split(',').map(Number);
      palette = PALETTE[(ground[0] || 0) > 128 ? 'light' : 'dark'];
    };
    const resize = (dt = Infinity) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.round(w * dpr);
      const bh = Math.round(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const before = scene.toolbar;
      scene = measure(host, canvas);
      // 로그인 상태가 확인되면 버튼 묶음이 한순간에 넓어진다. 자락은 천천히 비켜 준다
      if (before && scene.toolbar) {
        const x = scene.toolbar.x + (before.x - scene.toolbar.x) * Math.exp(-dt * 5.5);
        scene.toolbar = { ...scene.toolbar, x, w: scene.toolbar.x + scene.toolbar.w - x };
      }
    };
    const cast = (strength: number) => {
      if (!branded || clock.sinceCast < CAST_COOLDOWN || clock.intro < INTRO_SECONDS) return;
      clock.sinceCast = 0;
      clock.casts.push({ age: 0, strength });
    };
    const draw = () => {
      if (scene.width < 2 || scene.height < 2) return;
      paint(ctx, scene, {
        phase: clock.phase,
        reveal: !branded || reduce ? 1 : easeOut(clock.intro / INTRO_SECONDS),
        wind: Math.max(-1, Math.min(1, wind.v)),
        casts: reduce ? [] : clock.casts,
        pointer: { x: px.v, y: mouse.y, pull: Math.max(0, pull.v) },
      }, palette);
      clock.painted = true;
    };

    const frame = () => {
      raf = 0;
      const t = nowSec();
      const dt = Math.min(0.05, t - last);
      const settling = t < settleUntil;
      if (settling) resize(dt);
      if (scene.width < 2) return; // 감춰진 자리(예: 데스크톱의 콘솔 상단바). 보이면 ResizeObserver가 깨운다

      const reading = branded && window.scrollY > 50;
      const intro = clock.intro < INTRO_SECONDS;
      const swaying = Math.abs(wind.v) + Math.abs(wind.vel) + Math.abs(wind.to) > 0.004;
      const pointed = pull.to > 0 || pull.v > 0.004;
      const lively = settling || intro || swaying || pointed || clock.casts.length > 0;

      // 느리게 흐를 때는 초당 30장이면 충분하다
      if (!lively && t - drawnAt < 0.031) {
        raf = requestAnimationFrame(frame);
        return;
      }
      last = t;
      speed += ((reading ? 0 : 1) - speed) * (1 - Math.exp(-dt * 1.6));
      clock.phase += dt * speed;
      clock.intro += dt;
      clock.sinceCast += dt;
      for (const c of clock.casts) c.age += dt;
      clock.casts = clock.casts.filter((c) => c.age < CAST_SECONDS + 0.6);
      wind.to *= Math.exp(-dt * 3.4);
      spring(wind, 46, 5.4, dt); // 살짝 되흔들리다 멎는다
      spring(pull, 60, 13, dt);
      spring(px, 90, 17, dt);
      if (lively || reading) quietSince = t;
      else if (t - quietSince > REST_BEFORE_CAST) cast(0.55);
      draw();
      drawnAt = t;
      // 읽는 동안 다 잦아들면 멈춘다. 스크롤·크기 변화·테마 변화가 다시 깨운다
      if (reading && !lively && speed < 0.02) return;
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (reduce) {
        resize();
        draw();
        return;
      }
      if (raf || document.hidden || canvas.clientWidth === 0) return;
      last = nowSec();
      raf = requestAnimationFrame(frame);
    };
    const settle = () => {
      settleUntil = nowSec() + 0.9;
      wake();
    };

    readTheme();
    resize();
    if (branded && !reduce && !clock.painted) {
      let seen = false;
      try {
        seen = sessionStorage.getItem(SEEN_KEY) === '1';
        sessionStorage.setItem(SEEN_KEY, '1');
      } catch {
        // 저장소가 막힌 브라우저 — 매번 펼쳐져도 문제없다
      }
      if (!seen && window.scrollY <= 50) {
        clock.intro = 0;
      }
    }
    px.v = px.to = scene.width / 2;
    draw(); // 페이지를 옮길 때 빈 헤더가 한 장 끼지 않게 첫 장은 바로 그린다
    wake();

    const size = new ResizeObserver(settle);
    size.observe(canvas);
    const logoImg = host.querySelector('.header-logo img');
    if (logoImg) size.observe(logoImg);
    const toolbar = host.querySelector('.header-auth');
    if (toolbar) size.observe(toolbar);
    const align = new MutationObserver(settle);
    align.observe(host, { attributes: true, attributeFilter: ['class'] });
    const theme = new MutationObserver(() => {
      readTheme();
      settle();
    });
    theme.observe(root, { attributes: true, attributeFilter: ['data-site-theme', 'data-admin-theme'] });

    const onScroll = () => {
      const y = window.scrollY;
      wind.to = Math.max(-1, Math.min(1, wind.to + (y - scrollY) / 110));
      scrollY = y;
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const base = canvas.getBoundingClientRect();
      const x = e.clientX - base.x;
      const y = e.clientY - base.y;
      const inside = y >= 0 && y <= scene.floor && x >= 0 && x <= base.width && scene.fold < 0.5;
      if (inside && pull.v < 0.02) px.v = x; // 멀리서 미끄러져 오지 않고 들어온 자리에서 시작한다
      px.to = x;
      mouse.y = y;
      pull.to = inside ? 1 : 0;
      const L = scene.logo;
      const onLogo = !!L && inside && x >= L.x && x <= L.x + L.w && y >= L.y && y <= L.y + L.h;
      if (onLogo && !mouse.onLogo) cast(1);
      mouse.onLogo = onLogo;
      if (inside) wake();
    };
    const onLeave = () => {
      pull.to = 0;
      mouse.onLogo = false;
    };
    const onVisibility = () => {
      if (!document.hidden) {
        quietSince = nowSec();
        wake();
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    if (!reduce) {
      document.addEventListener('visibilitychange', onVisibility);
      if (branded) window.addEventListener('scroll', onScroll, { passive: true });
      if (branded && canHover) {
        window.addEventListener('pointermove', onMove, { passive: true });
        root.addEventListener('pointerleave', onLeave);
      }
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      size.disconnect();
      align.disconnect();
      theme.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
