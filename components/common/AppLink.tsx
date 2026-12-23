'use client';

/**
 * AppLink — 누르면 "여는 중"이라고 답하는 링크. 쓰는 법은 next/link와 똑같다.
 *
 * next/link만 쓰면 다음 화면이 준비될 때까지(길면 1초) 화면에 아무 변화가 없어
 * 한 번 더 누르게 된다. 이것은 안에 LinkPending을 품고 있어 맨 위에 붓획(NavStroke)이
 * 그어진다. 관리 콘솔과 공개 목록 카드의 링크는 next/link 대신 이것을 쓴다.
 * 새 창으로 여는 링크는 이 창에서 기다릴 것이 없으므로 아무 표시도 하지 않는다.
 */

import NextLink from 'next/link';
import type { ComponentProps } from 'react';
import LinkPending from './LinkPending';

type AppLinkProps = Omit<ComponentProps<typeof NextLink>, 'href'> & { href: string };

export default function AppLink({ children, ...props }: AppLinkProps) {
  return (
    <NextLink {...props}>
      <LinkPending href={props.href} />
      {children}
    </NextLink>
  );
}
