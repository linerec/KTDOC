'use client';

/**
 * LinkPending — 이 링크가 눌려 다음 화면을 기다리는 중임을 pendingNav에 알린다.
 *
 * 반드시 <Link> 안에 둔다(useLinkStatus가 가장 가까운 Link를 본다). 그리는 것은 없다.
 * 미리 받아 둔 화면으로 가면 기다림 자체가 없어 아무 일도 하지 않는다.
 */

import { useLinkStatus } from 'next/link';
import { useNavPending } from '@/lib/nav/pendingNav';

export default function LinkPending({ href }: { href: string }) {
  const { pending } = useLinkStatus();
  useNavPending(pending, href);
  return null;
}
