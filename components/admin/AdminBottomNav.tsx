'use client';

/**
 * AdminBottomNav — 모바일 하단 탭바(웹앱 톤)
 *
 * 역할이 볼 수 있는 메뉴 중 핵심 페이지 N개를 직행 탭으로, 마지막은 '더보기'로 둔다.
 * '더보기'는 전체 카테고리 메뉴 시트(AdminMoreSheet)를 연다.
 * 데스크톱에서는 CSS로 숨기고(사이드바 사용), 모바일에서만 노출한다.
 */

import Link from '@/components/common/AppLink';
import { MenuIcon } from '@/lib/admin/menu-icons';
import { useT } from '@/lib/i18n/useT';
import { pickBottomNav } from '@/lib/admin/bottomNav';
import { usePendingHref } from '@/lib/nav/pendingNav';
import { useMovingMark } from '@/lib/useMovingMark';
import type { NavMenu } from '@/types/permissions';

interface AdminBottomNavProps {
  menus: NavMenu[];
  activeHref: string;
  /** '더보기' 시트 열림 여부(열려 있으면 더보기 탭 강조). */
  moreOpen: boolean;
  onNavigate?: () => void;
  onMore: () => void;
}

export default function AdminBottomNav({
  menus,
  activeHref,
  moreOpen,
  onNavigate,
  onMore,
}: AdminBottomNavProps) {
  const t = useT();
  const tabs = pickBottomNav(menus, 4);

  // 현재 페이지가 직행 탭에 없으면 '더보기'를 활성으로 표시한다.
  // 누르는 순간에는 가는 중인 메뉴를 기준으로 한다 — 표시가 손가락을 바로 따라온다.
  const pendingHref = usePendingHref();
  const marked = menus.some((m) => m.href === pendingHref) ? pendingHref : activeHref;
  const moreActive = moreOpen || !tabs.some((tab) => tab.href === marked);
  const ref = useMovingMark<HTMLElement>(moreActive ? 'more' : marked);

  return (
    <nav ref={ref} className="admin-bottomnav" aria-label={t('admin.shell.navAria', '관리자 메뉴')}>
      {tabs.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          onClick={onNavigate}
          data-mark-key={item.href}
          className={`admin-bottomnav-item${
            item.href === marked && !moreActive ? ' is-active' : ''
          }`}
          aria-current={item.href === activeHref ? 'page' : undefined}
        >
          <span className="admin-bottomnav-icon" aria-hidden="true">
            <MenuIcon iconKey={item.iconKey} />
          </span>
          <span className="admin-bottomnav-label">
            {t(item.labelKey, item.label)}
          </span>
        </Link>
      ))}
      <button
        type="button"
        className={`admin-bottomnav-item admin-bottomnav-more${
          moreActive ? ' is-active' : ''
        }`}
        data-mark-key="more"
        aria-haspopup="dialog"
        aria-expanded={moreOpen}
        onClick={onMore}
      >
        <span className="admin-bottomnav-icon" aria-hidden="true">
          <MenuIcon iconKey="more" />
        </span>
        <span className="admin-bottomnav-label">
          {t('admin.shell.more', '더보기')}
        </span>
      </button>
    </nav>
  );
}
