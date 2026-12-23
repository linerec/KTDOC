/**
 * ApplicationSteps — 신청이 어디까지 왔고 무엇이 남았는지 한 줄로.
 *
 * 상태 딱지('확인 중')만으로는 다음이 무엇인지, 얼마나 남았는지 알 수 없어 학원에
 * 전화하게 된다. 단계 판단은 applicantProgress(lib/forms/responseLabels) 하나가 한다.
 * 끝난 신청(거절·취소)은 갈 길이 없으므로 그리지 않는다.
 */

import type { CSSProperties } from 'react';
import T from '@/components/common/T';
import { APPLICANT_STEPS, applicantProgress } from '@/lib/forms/responseLabels';
import type { ResponseStatus } from '@/types/forms';

export default function ApplicationSteps({ status }: { status: ResponseStatus }) {
  const progress = applicantProgress(status);
  if (!progress) return null;
  const last = APPLICANT_STEPS.length - 1;

  return (
    <ol
      className={`myapp-steps${progress.attention ? ' is-attention' : ''}`}
      style={{ '--steps-done': progress.step / last } as CSSProperties}
    >
      {APPLICANT_STEPS.map((s, i) => {
        const state = i < progress.step || progress.step === last ? 'done' : i === progress.step ? 'now' : 'next';
        return (
          <li key={s.key} data-state={state} aria-current={i === progress.step ? 'step' : undefined}>
            <span className="myapp-step-dot" aria-hidden="true">
              {state === 'done' ? '✓' : ''}
            </span>
            <span className="myapp-step-label">
              <T k={s.labelKey}>{s.label}</T>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
