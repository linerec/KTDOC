'use client';

/**
 * AdminNavLinks — 그룹(카테고리)으로 묶인 네비 목록
 *
 * 데스크톱 사이드바와 모바일 '더보기' 시트가 공유하는 렌더러다.
 * 그룹이 바뀌는 첫 항목에서 섹션 소제목(라벨 있음) 또는 간격(단독 항목)을 삽입한다.
 * 라벨은 useT로 번역하고 없으면 서버가 준 한국어로 폴백한다.
 *
 * 선택 표시는 하나가 옮겨 다닌다(useMovingMark). 누르는 순간 그 메뉴로 가고, 화면이
 * 뜰 때까지 기다리지 않는다 — aria-current만은 실제로 서 있는 화면을 가리킨다.
 */

import { Fragment } from 'react';
import Link from '@/components/common/AppLink';
import { MenuIcon } from '@/lib/admin/menu-icons';
import { useT } from '@/lib/i18n/useT';
import { usePendingHref } from '@/lib/nav/pendingNav';
import { useMovingMark } from '@/lib/useMovingMark';
import type { NavMenu } from '@/types/permissions';

interface AdminNavLinksProps {
  menus: NavMenu[];
  activeHref: string;
  /** true면 운영진 전용(원생·학부모 미노출) 메뉴에 점을 표시. */
  showStaffMarks?: boolean;
  /** 링크 클릭 시(드로어·시트 닫기 등). */
  onNavigate?: () => void;
  className?: string;
  ariaLabel?: string;
}

export default function AdminNavLinks({
  menus,
  activeHref,
  showStaffMarks = false,
  onNavigate,
  className = 'admin-nav',
  ariaLabel,
}: AdminNavLinksProps) {
  const t = useT();
  const pendingHref = usePendingHref();
  const marked = menus.some((m) => m.href === pendingHref) ? pendingHref : activeHref;
  const ref = useMovingMark<HTMLElement>(marked);

  return (
    <nav ref={ref} className={className} aria-label={ariaLabel}>
      {menus.map((item, i) => {
        // 그룹이 바뀌는 첫 항목에서 섹션 헤더(라벨 있음) 또는 간격(단독 항목)을 삽입한다.
        const groupStart = item.group !== menus[i - 1]?.group;
        return (
          <Fragment key={item.key}>
            {groupStart &&
              (item.groupLabel ? (
                <div className="admin-nav-group">
                  {t(item.groupLabelKey, item.groupLabel)}
                </div>
              ) : i > 0 ? (
                <div className="admin-nav-gap" aria-hidden="true" />
              ) : null)}
            <Link
              href={item.href}
              onClick={onNavigate}
              data-mark-key={item.href}
              className={`admin-nav-link${item.sub ? ' is-sub' : ''}${
                item.href === marked ? ' is-active' : ''
              }`}
              aria-current={item.href === activeHref ? 'page' : undefined}
            >
              <span className="admin-nav-icon" aria-hidden="true">
                <MenuIcon iconKey={item.iconKey} />
              </span>
              <span className="admin-nav-label">
                {t(item.labelKey, item.label)}
              </span>
              {showStaffMarks && item.staffOnly && (
                <span
                  className="admin-nav-dot"
                  title={t(
                    'admin.shell.staffOnlyTitle',
                    '운영진 전용 · 원생·학부모에게는 보이지 않는 메뉴'
                  )}
                  aria-label={t('admin.shell.staffOnlyAria', '운영진 전용 메뉴')}
                />
              )}
            </Link>
          </Fragment>
        );
      })}
    </nav>
  );
}
