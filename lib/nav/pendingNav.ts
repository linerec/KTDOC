import { useEffect, useSyncExternalStore } from 'react';

/**
 * pendingNav — "지금 어디로 가는 중인가"를 한 곳에 둔다.
 *
 * 메뉴를 누르고 다음 화면이 뜰 때까지 0.5초 남짓 아무 변화가 없으면 사람은 한 번 더
 * 누른다. 그래서 누르는 순간 두 가지가 답한다 — 선택 표시가 그 메뉴로 옮겨 가고
 * (useMovingMark), 화면 맨 위에 붓획이 그어진다(NavStroke). 둘이 같은 사실을 봐야
 * 어긋나지 않으므로 상태는 여기 하나다.
 *
 * 등록하는 쪽: <LinkPending/>(Link 안에 둔다) · useNavPending(필터처럼 router를 쓰는
 * 자리) · 스켈레톤(떠 있는 동안). 여럿이 겹칠 수 있어 '마지막에 시작한 것'이 답이다.
 */
interface NavToken {
  href: string | null;
}

let tokens: readonly NavToken[] = [];
const listeners = new Set<() => void>();

function set(next: readonly NavToken[]) {
  tokens = next;
  listeners.forEach((l) => l());
}

/** 이동 시작을 알린다. 돌려받은 함수를 부르면 끝난다. */
export function beginNav(href: string | null = null): () => void {
  const token: NavToken = { href };
  set([...tokens, token]);
  return () => set(tokens.filter((x) => x !== token));
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const noneOnServer = () => null;

/** 지금 이동 중인 주소. 이동 중이 아니거나 주소를 모르면 null. */
export function usePendingHref(): string | null {
  return useSyncExternalStore(subscribe, () => tokens.at(-1)?.href ?? null, noneOnServer);
}

/** 이동 중인가. */
export function useIsNavigating(): boolean {
  return useSyncExternalStore(subscribe, () => tokens.length > 0, () => false);
}

/** useTransition의 isPending을 같은 신호로 잇는다. */
export function useNavPending(pending: boolean, href: string | null = null): void {
  useEffect(() => (pending ? beginNav(href) : undefined), [pending, href]);
}
