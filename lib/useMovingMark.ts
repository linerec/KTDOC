import { useLayoutEffect, useRef } from 'react';

/**
 * useMovingMark — 고른 항목을 가리키는 표시가 항목 사이를 '옮겨 간다'.
 *
 * 항목마다 배경을 켰다 끄면 무엇이 바뀌었는지 눈이 찾아야 한다. 표시 하나가 옮겨
 * 가면 어디서 어디로 갔는지 따라가기만 하면 된다.
 *
 * 쓰는 법: 묶음에 ref를 달고, 항목마다 data-mark-key를 준다. 위치는 묶음의 CSS 변수
 * (--mark-x/y/w/h)로만 나가고 그리는 것은 CSS(::before)가 한다. 자바스크립트가 아직
 * 없을 때는 data-mark가 없으므로 항목 자신의 선택 배경이 그대로 보인다.
 * 첫 위치는 움직임 없이 앉힌다 — 화면을 열 때마다 날아오면 안 된다.
 */
export function useMovingMark<T extends HTMLElement>(activeKey: string | null) {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const target = activeKey
      ? Array.from(box.querySelectorAll<HTMLElement>('[data-mark-key]')).find(
          (el) => el.dataset.markKey === activeKey
        )
      : undefined;
    if (!target) {
      delete box.dataset.mark;
      return;
    }

    const place = () => {
      const b = box.getBoundingClientRect();
      const r = target.getBoundingClientRect();
      if (r.width === 0) return; // 접혀 있거나 숨은 묶음 — 보일 때 다시 잰다
      box.style.setProperty('--mark-x', `${r.left - b.left}px`);
      box.style.setProperty('--mark-y', `${r.top - b.top}px`);
      box.style.setProperty('--mark-w', `${r.width}px`);
      box.style.setProperty('--mark-h', `${r.height}px`);
      if (!box.dataset.mark) {
        box.dataset.mark = 'still';
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (box.dataset.mark) box.dataset.mark = 'moving';
          })
        );
      }
    };

    place();
    // 언어 전환·글꼴 로드·헤더 축소로 항목 크기가 바뀌면 따라간다.
    const ro = new ResizeObserver(place);
    ro.observe(box);
    ro.observe(target);
    return () => ro.disconnect();
  }, [activeKey]);

  return ref;
}
