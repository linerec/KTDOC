'use client';

import { useEffect, useRef } from 'react';
import { useBuilder } from '@/contexts/BuilderContext';
import { flatScene, stageScene, type Layers } from '@/lib/missionCanvas';
import { lean } from '@/lib/missionDepth';

/**
 * 소개 사진이 등장하는 순간. 넓은 붓이 세 번 지나가고, 먹 위로 한지 막이 족자처럼 펼쳐지고,
 * 사람이 먹 그림자로 나타나 색을 얻고, 그 뒤에 국화가 핀다. 한 번뿐이고, 끝나면 캔버스는 비워진다.
 *
 * **다 그린 모습은 캔버스가 아니라 CSS다.** 긋기가 실패해도, 동작 최소화에서도 붓 자국 안의
 * 사진은 그대로 보인다. 겹(한지 막·사람)은 번들 사진 `sogo-stage.jpg`를 나눈 것이라, 관리
 * 콘솔에서 **다른 사진으로 바꾸면 겹을 쓰지 않고** 사진 한 장으로 같은 붓질을 한다.
 */
const SITE = '/assets/images/site';
const MASKS = [1, 2, 3].map((i) => `${SITE}/mission-ink-${i}.webp`);
const LAYERS = ['mission-panel-plain', 'mission-panel', 'mission-figure'].map((n) => `${SITE}/${n}.webp`);
const LAYERED = '/sogo-stage.jpg';
const SETTLE = 1200; // globals.css의 [data-ink='settle'] 전환(900ms)이 느린 기기에서도 다 끝난 뒤(ms)

let shown = false; // 이번 방문에서 이미 그었으면 다시 돌아왔을 때 기다리게 하지 않는다

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });

export default function MissionInk() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { isEditMode } = useBuilder();

  useEffect(() => {
    const canvas = ref.current, art = canvas?.closest<HTMLElement>('.mission-art');
    if (!canvas || !art) return;
    let gone = false, frame = 0, timer = 0;
    let still = () => {};
    const finish = () => {
      art.dataset.ink = 'done';
      canvas.width = canvas.height = 0;
    };
    const stop = () => {
      gone = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      still();
      delete art.dataset.layers;
    };
    // 편집 중이거나 동작 최소화면 사진 한 장 그대로 둔다
    if (isEditMode || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return stop;
    }

    const photo = async () => {
      const until = performance.now() + 2500;
      while (!gone && performance.now() < until) {
        const img = art.querySelector<HTMLImageElement>('.mission-image');
        if (img?.complete && img.naturalWidth) return img;
        await new Promise((r) => setTimeout(r, 60));
      }
      throw new Error('사진이 늦다');
    };
    /** 나눠 둔 그 사진이면 겹을 준비한다. 다른 사진이거나 겹이 안 오면 null. */
    const split = async (img: HTMLImageElement): Promise<Layers | null> => {
      if (!decodeURIComponent(img.currentSrc || img.src).includes(LAYERED)) return null;
      return Promise.all(LAYERS.map(load)).then(([plain, panel, figure]) => ({ plain, panel, figure }), () => null);
    };
    const deepen = () => {
      art.dataset.layers = '';
      still = lean(art);
    };

    // 이미 봤거나 지금 보고 있는 사진이면 등장은 건너뛰고 깊이만 준다
    const box = art.getBoundingClientRect();
    if (shown || (box.top < window.innerHeight * 0.8 && box.bottom > 0 && performance.now() > 1500)) {
      finish();
      photo().then(split).then((layers) => layers && !gone && deepen(), () => {});
      return stop;
    }

    art.dataset.ink = 'wait';
    const ready = Promise.all([Promise.all(MASKS.map(load)), photo().then(async (img) => [img, await split(img)] as const)]);
    ready.catch(() => {});

    const play = async () => {
      const [masks, [img, layers]] = await ready;
      if (gone) return;
      const size = Math.min(1200, Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2.5)));
      const out = canvas.getContext('2d');
      if (!out || !size) throw new Error('캔버스를 못 쓴다');
      canvas.width = canvas.height = size;
      const ink = getComputedStyle(art).getPropertyValue('--mission-ink').trim() || '#0d0a0a';
      const scene = layers ? stageScene(out, size, ink, masks, layers) : flatScene(out, size, ink, masks, img);
      let start = 0;
      const draw = (now: number) => {
        if (gone) return;
        start ||= now;
        const t = (now - start) / 1000;
        if (t < scene.end) {
          scene.draw(t);
          frame = requestAnimationFrame(draw);
          return;
        }
        // CSS 그림이 밑에서 떠오르는 만큼 캔버스가 걷힌다. 브라우저가 사진을 놓는 자리는 반 픽셀까지
        // 맞출 수 없어, 한 번에 바꾸면 사진이 움찔한다
        if (layers) deepen();
        art.dataset.ink = 'settle';
        timer = window.setTimeout(finish, SETTLE);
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
      io.disconnect();
      stop();
    };
  }, [isEditMode]);

  return <canvas ref={ref} className="mission-ink-canvas" />;
}
