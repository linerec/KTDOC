'use client';

/**
 * GalleryFilter Component
 * 필터 UI - 연도, 카테고리 선택
 *
 * 휴대폰에서는 버튼 하나로 접어 둔다. 필터가 네 줄을 차지해 첫 사진이 화면 밖으로
 * 밀렸다. 접혀 있어도 무엇이 걸려 있는지는 버튼에 적는다 — 사진이 적게 보이는
 * 이유를 모르면 "사진이 없어졌다"가 된다. 넓은 화면에서는 늘 펼쳐져 있다(CSS).
 */

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import type { EventCategory } from '@/types/gallery';
import { useLanguage } from '@/contexts/LanguageContext';
import IntlObject from '@/components/common/IntlObject';
import { useNavPending } from '@/lib/nav/pendingNav';

const SEARCH_DELAY_MS = 350;

interface GalleryFilterProps {
  years: number[];
  categories: EventCategory[];
}

export default function GalleryFilter({
  years,
  categories,
}: GalleryFilterProps) {
  const { locale, messages } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [isOpen, setIsOpen] = useState(false);
  useNavPending(isPending);

  const currentYear = searchParams.get('year') || '';
  const currentCategory = searchParams.get('category') || '';
  const currentSearch = searchParams.get('search') || '';
  const currentKind = searchParams.get('kind') || '';

  const updateFilters = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());

      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }

      // Reset page when filters change
      params.delete('page');

      startTransition(() => {
        router.push(`/gallery?${params.toString()}`);
      });
    },
    [router, searchParams]
  );

  const clearFilters = useCallback(() => {
    startTransition(() => {
      router.push('/gallery');
    });
  }, [router]);

  const hasActiveFilters = currentYear || currentCategory || currentSearch || currentKind;

  // 검색은 손이 멈춘 뒤에 보낸다. 주소를 곧바로 입력값으로 쓰면 글자마다 서버를
  // 다녀오는 사이 다음 글자가 지워지고, 한글은 조합이 끊긴다.
  const [searchText, setSearchText] = useState(currentSearch);
  const [searchFromUrl, setSearchFromUrl] = useState(currentSearch);
  if (searchFromUrl !== currentSearch) {
    setSearchFromUrl(currentSearch);
    setSearchText(currentSearch);
  }
  const searchTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(searchTimer.current), []);
  const onSearchInput = (value: string) => {
    setSearchText(value);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(
      () => updateFilters('search', value.trim()),
      SEARCH_DELAY_MS
    );
  };

  const activeCategory = categories.find((c) => c.slug === currentCategory);
  const activeSummary = [
    currentYear,
    activeCategory && (locale === 'ko' ? activeCategory.name_ko : activeCategory.name_en),
    currentKind === 'performance' && (messages['timeline.kind.performance'] || '공연'),
    currentKind === 'school' && (messages['timeline.kind.school'] || '학내 행사'),
    currentSearch && `“${currentSearch}”`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      className={`gallery-filter ${isPending ? 'gallery-filter-pending' : ''}`}
      data-open={isOpen || undefined}
    >
      <button
        type="button"
        className="gallery-filter-toggle"
        aria-expanded={isOpen}
        aria-controls="gallery-filter-body"
        onClick={() => setIsOpen((v) => !v)}
      >
        <span className="gallery-filter-toggle-name">
          {messages['gallery.filter.toggle'] || '필터'}
        </span>
        {activeSummary && <span className="gallery-filter-toggle-now">{activeSummary}</span>}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <div className="gallery-filter-body" id="gallery-filter-body">
        <div className="gallery-filter-row">
          {/* Year Filter */}
          <div className="gallery-filter-group">
            <IntlObject keycode="gallery.filter.year" returnType="label" className="gallery-filter-label" />
            <select
              id="year-filter"
              className="gallery-filter-select"
              value={currentYear}
              onChange={(e) => updateFilters('year', e.target.value)}
            >
              <option value="">{messages['common.all'] || 'All'}</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          {/* Category Filter */}
          <div className="gallery-filter-group">
            <IntlObject keycode="gallery.filter.category" returnType="label" className="gallery-filter-label" />
            <select
              id="category-filter"
              className="gallery-filter-select"
              value={currentCategory}
              onChange={(e) => updateFilters('category', e.target.value)}
            >
              <option value="">{messages['common.all'] || 'All'}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {locale === 'ko' ? cat.name_ko : cat.name_en}
                </option>
              ))}
            </select>
          </div>

          {/* Kind Filter — 공연/학내 행사 */}
          <div className="gallery-filter-group">
            <IntlObject keycode="gallery.filter.kind" returnType="label" className="gallery-filter-label" />
            <select
              id="kind-filter"
              className="gallery-filter-select"
              value={currentKind}
              onChange={(e) => updateFilters('kind', e.target.value)}
            >
              <option value="">{messages['common.all'] || 'All'}</option>
              <option value="performance">
                {messages['timeline.kind.performance'] || '공연'}
              </option>
              <option value="school">
                {messages['timeline.kind.school'] || '학내 행사'}
              </option>
            </select>
          </div>

          {/* Search Input */}
          <div className="gallery-filter-group gallery-filter-search">
            <IntlObject keycode="gallery.filter.search" returnType="label" className="gallery-filter-label" />
            <input
              id="search-filter"
              type="text"
              className="gallery-filter-input"
              placeholder={messages['gallery.filter.searchPlaceholder'] || 'Search events...'}
              value={searchText}
              onChange={(e) => onSearchInput(e.target.value)}
            />
          </div>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <button
              type="button"
              className="gallery-filter-clear"
              onClick={clearFilters}
            >
              <IntlObject keycode="gallery.filter.clear" />
            </button>
          )}
        </div>

        {/* Year Quick Links */}
        <div className="gallery-year-links">
          {years.slice(0, 10).map((year) => (
            <button
              key={year}
              type="button"
              className={`gallery-year-link ${currentYear === String(year) ? 'active' : ''}`}
              onClick={() => updateFilters('year', currentYear === String(year) ? '' : String(year))}
            >
              {year}
            </button>
          ))}
          {years.length > 10 && (
            <span className="gallery-year-more">+{years.length - 10}</span>
          )}
        </div>
      </div>
    </div>
  );
}
