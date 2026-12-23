'use client';

/**
 * 홈 맨 아래의 산수(山水) — 안개가 흐르고 두루미가 해(다크에서는 달) 앞을 지나는 20초 루프.
 *
 * 낮과 밤은 색만 뒤집은 한 그림이 아니라 따로 그린 두 벌이고, 세로 화면용 구도도 따로
 * 있다. 네 벌을 다 받게 할 수는 없으므로 여기서 **지금 필요한 한 벌만** 고른다.
 *
 * 정지 그림은 CSS 배경(.traditional-landscape)이 맡는다. 테마 속성과 화면 폭만 보고
 * 정해지므로 스크립트가 돌기 전에도, 자동재생이 막혀도, 동작 최소화를 켜도 그림은 있다.
 * 영상의 첫 프레임이 그 정지 그림과 같아서 위에 얹혀도 바뀐 티가 나지 않는다.
 */

import { useEffect, useRef, useState } from 'react';
import { useSiteTheme } from '@/contexts/SiteThemeContext';

/** globals.css의 .traditional-landscape 미디어쿼리와 같은 값이어야 한다 */
const TALL_QUERY = '(max-width: 700px)';

export default function SansuLandscape() {
  const { isDark } = useSiteTheme();
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isTall, setIsTall] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);

  useEffect(() => {
    const tall = window.matchMedia(TALL_QUERY);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let near = false;
    const update = () => {
      setIsTall(tall.matches);
      setWanted(near && !still.matches);
    };
    // 맨 아래 구획이라 끝까지 내려오지 않는 방문자가 많다. 가까이 왔을 때만 받고,
    // 화면을 벗어나면 멈춘다.
    const observer = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        if (near) videoRef.current?.play().catch(() => {});
        else videoRef.current?.pause();
        if (near) update();
      },
      { rootMargin: '400px 0px' }
    );
    if (boxRef.current) observer.observe(boxRef.current);
    tall.addEventListener('change', update);
    still.addEventListener('change', update);
    return () => {
      observer.disconnect();
      tall.removeEventListener('change', update);
      still.removeEventListener('change', update);
    };
  }, []);

  const name = `/assets/video/sansu-${isDark ? 'night' : 'day'}${isTall ? '-tall' : ''}`;

  return (
    <div ref={boxRef} className="traditional-landscape" aria-hidden="true">
      {wanted && (
        <video
          key={name}
          ref={videoRef}
          className={`traditional-landscape-video${playing === name ? ' is-playing' : ''}`}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          onPlaying={() => setPlaying(name)}
        >
          <source src={`${name}.webm`} type="video/webm" />
          <source src={`${name}.mp4`} type="video/mp4" />
        </video>
      )}
    </div>
  );
}
