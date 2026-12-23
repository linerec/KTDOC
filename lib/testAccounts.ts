/**
 * 테스트(샘플) 계정 — 각 역할(원생·선생님·학부모)의 관리 콘솔을 상시 점검하기 위한 고정 계정.
 *
 * - 데이터 단일 출처는 testAccounts.json 이며, 회원 관리 화면(게시 패널)과
 *   시드 스크립트(scripts/seedTestAccounts.mjs)가 같은 파일을 공유한다.
 * - **비밀번호는 여기에 두지 않는다.** 저장소가 공개이고, 이 파일은 클라이언트 번들에도
 *   실린다 — JSON에 적으면 화면에서 가려도 누구나 받을 수 있다. 값은 환경변수
 *   TEST_ACCOUNT_PASSWORD 하나이고, 화면에는 서버(app/admin/members/page.tsx)가
 *   관리자에게만 prop으로 내려 준다.
 * - 계정 생성/리셋: `npm run seed:test` (환경변수가 없으면 멈춘다)
 */
import type { MemberRole } from '@/types/members';
import accounts from './testAccounts.json';

export interface TestAccount {
  role: MemberRole;
  email: string;
  name: string;
  /** 원생: 입학년도 */
  enrollmentYear?: number;
  /** 학부모: 연결할 자녀(원생) 이름 */
  childName?: string;
  /** 학부모: 연결할 자녀(원생) 입학년도 */
  childEnrollmentYear?: number;
}

export const TEST_ACCOUNTS = accounts as unknown as TestAccount[];

/** 테스트 계정 이메일 집합 (회원 목록에서 배지 표시 등에 활용 가능) */
export const TEST_ACCOUNT_EMAILS = new Set(TEST_ACCOUNTS.map((a) => a.email));
