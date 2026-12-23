import { useSyncExternalStore } from 'react';

/**
 * "지금 브라우저인가" — 서버 렌더·하이드레이션에서는 false, 그 뒤로 true.
 *
 * createPortal처럼 document가 있어야 하는 자리에 쓴다. useEffect로 setMounted(true)를
 * 해도 결과는 같지만 렌더가 한 번 더 돌고, 같은 네 줄이 파일마다 복사된다.
 * 서버 스냅샷(false)과 클라이언트 스냅샷(true)이 다르다는 사실만으로 React가
 * 하이드레이션 시점에 알아서 맞춰 준다. 구독할 외부 상태는 없다.
 * (함수 참조가 렌더마다 바뀌면 재구독이 도니 컴포넌트 밖에 둔다.)
 */
const NO_SUBSCRIPTION = () => () => {};
const IS_BROWSER = () => true;
const IS_SERVER = () => false;

export function useMounted(): boolean {
  return useSyncExternalStore(NO_SUBSCRIPTION, IS_BROWSER, IS_SERVER);
}
