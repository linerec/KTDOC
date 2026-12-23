'use client';

/**
 * AdminSkeleton — 콘솔 화면이 오기 전에 먼저 앉는 윤곽.
 *
 * 제목·목록이 놓일 자리를 그대로 본떠서 내용이 올 때 화면이 튀지 않게 한다.
 * 반짝이지 않는다 — 진행은 맨 위의 붓획(NavStroke)이 말하고, 이쪽은 "여기에 무엇이
 * 올지"만 말한다.
 *
 * ⚠ loading.tsx를 app/admin 바로 아래에 두지 말 것. loading.tsx가 없는 화면은 Next가
 * 메뉴가 보일 때 내용까지 통째로 미리 받아 두는데, 두는 순간 윤곽만 미리 받는다.
 * 콘솔 전체에 한 번 걸었더니 '내 알림'이 0.02초에서 0.3초로 느려졌다(2026-12 실측,
 * 데이터 왕복 150ms 가정). 원래도 기다리던 화면(캘린더·둘러보기)에만 둔다 — 다른
 * 메뉴는 옮겨 가는 선택 표시와 붓획이 답한다.
 */

import { useNavPending } from '@/lib/nav/pendingNav';
import { useT } from '@/lib/i18n/useT';

interface AdminSkeletonProps {
  shape: 'cards' | 'calendar' | 'detail';
}

const COUNT = { cards: 6, calendar: 35, detail: 4 } as const;

export default function AdminSkeleton({ shape }: AdminSkeletonProps) {
  const t = useT();
  useNavPending(true);

  return (
    <div className="admin-page admin-skeleton" aria-busy="true">
      <span className="sr-only" role="status">
        {t('admin.common.loading', '불러오는 중...')}
      </span>
      <div aria-hidden="true">
        <div className="admin-header">
          <div className="admin-header-content">
            <div className="sk sk-title" />
            <div className="sk sk-line" />
          </div>
        </div>
        <div className={`sk-body is-${shape}`}>
          {Array.from({ length: COUNT[shape] }, (_, i) => (
            <div className="sk" key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
