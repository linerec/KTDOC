'use client';

/**
 * NavStroke — 다음 화면을 여는 동안 맨 위에 그어지는 붓획 하나.
 *
 * 로고의 세 붓질(赤·黃·靑)을 한 줄로 이은 것이다. 여는 동안 천천히 나아가다가
 * 화면이 뜨면 끝까지 그어지고 사라진다. 빨리 끝난 이동에서는 보이지 않는다
 * (시작을 0.12초 늦춘다 — 번쩍임은 정보가 아니다). 모양은 globals.css .nav-stroke.
 */

import { useEffect, useState } from 'react';
import { useIsNavigating } from '@/lib/nav/pendingNav';

export default function NavStroke() {
  const navigating = useIsNavigating();
  const [was, setWas] = useState(navigating);
  const [phase, setPhase] = useState<'idle' | 'run' | 'done'>('idle');

  if (was !== navigating) {
    setWas(navigating);
    setPhase(navigating ? 'run' : 'done');
  }

  useEffect(() => {
    if (phase !== 'done') return;
    const timer = window.setTimeout(() => setPhase('idle'), 420);
    return () => window.clearTimeout(timer);
  }, [phase]);

  return <div className="nav-stroke" data-phase={phase} aria-hidden="true" />;
}
