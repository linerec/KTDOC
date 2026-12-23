/**
 * 겹으로 나눈 사진에 깊이를 준다 — 뒤의 한지 막과 앞의 사람이 서로 반대로 조금씩 밀린다.
 * 마우스가 있으면 마우스를, 없으면 스크롤을 따르고, 가만히 있어도 아주 느리게 일렁인다.
 * 여기서는 -1..1 언저리의 기울기(--lx, --ly)만 내보내고 얼마나 밀지는 globals.css가 정한다.
 */
export function lean(art: HTMLElement): () => void {
  const mouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  let aim = 0, x = 0, y = 0, frame = 0, began = 0, spent = 0;

  const point = (e: PointerEvent) => {
    const b = art.getBoundingClientRect();
    aim = clamp((e.clientX - b.left - b.width / 2) / (window.innerWidth * 0.6));
  };
  const tick = (now: number) => {
    began ||= now;
    const t = (spent + now - began) / 1000, ease = Math.min(1, t / 2.5), ramp = ease * ease * (3 - 2 * ease);
    const b = art.getBoundingClientRect();
    const scroll = clamp((b.top + b.height / 2 - window.innerHeight / 2) / (window.innerHeight * 0.7));
    x += (((mouse ? aim : scroll * 0.9) + 0.38 * Math.sin(t * 0.52)) * ramp - x) * 0.07;
    y += ((scroll + 0.2 * Math.sin(t * 0.37)) * ramp - y) * 0.07;
    art.style.setProperty('--lx', x.toFixed(4));
    art.style.setProperty('--ly', y.toFixed(4));
    frame = requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(frame);
    if (e.isIntersecting) {
      began = 0;
      frame = requestAnimationFrame(tick);
    } else if (began) {
      spent += performance.now() - began;
      began = 0;
    }
  });
  io.observe(art);
  if (mouse) window.addEventListener('pointermove', point, { passive: true });
  return () => {
    io.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', point);
    art.style.removeProperty('--lx');
    art.style.removeProperty('--ly');
  };
}
