'use client';

/**
 * PerformanceCard
 * 공연 쇼케이스 카드 — 이미지 오버레이 스타일. 정식 상세는 갤러리 아카이브로 연결.
 */

import { ViewTransition } from 'react';
import Link from '@/components/common/AppLink';
import Image from 'next/image';
import type { EventWithCategory } from '@/types/gallery';
import { useLanguage } from '@/contexts/LanguageContext';
import VideoBadge from '@/components/common/VideoBadge';

interface PerformanceCardProps {
  event: EventWithCategory;
}

export default function PerformanceCard({ event }: PerformanceCardProps) {
  const { locale } = useLanguage();
  const isKo = locale === 'ko';
  const title = isKo ? event.title_ko : event.title_en || event.title_ko;
  const category = isKo
    ? event.category_name_ko
    : event.category_name_en || event.category_name_ko;
  const img = event.thumbnail_url || event.poster_url || event.first_image_url;

  const href = `/gallery/${event.year}/${event.slug}`;

  return (
    <Link href={href} className="performance-card" aria-label={title}>
      {/* 누른 사진이 상세의 첫 그림으로 커진다 — 무엇을 열었는지 눈이 따라간다 */}
      <ViewTransition name={`event-photo-${event.id}`} share="photo-morph" default="none">
        <div className="performance-card-media">
          {img ? (
            <Image
              src={img}
              alt={title}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              className="performance-card-img"
            />
          ) : (
            <div className="performance-card-placeholder" aria-hidden="true">
              <span>춤누리</span>
            </div>
          )}
          <div className="performance-card-scrim" aria-hidden="true" />
          <VideoBadge count={event.video_count} />
          <div className="performance-card-caption">
            <span className="performance-card-meta">
              {event.year}
              {category ? ` · ${category}` : ''}
            </span>
            <h3 className="performance-card-title">{title}</h3>
          </div>
        </div>
      </ViewTransition>
    </Link>
  );
}
