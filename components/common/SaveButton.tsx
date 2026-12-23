'use client';

/**
 * SaveButton — 누른 버튼이 그 자리에서 답한다: 저장 → 저장 중… → 저장됨 ✓ → 저장
 *
 * 결과 문구가 화면 위쪽이나 스크롤 밖에 뜨면 "저장됐나?" 하고 한 번 더 누르게 된다.
 * 손가락이 있던 자리에서 끝났다고 말하고, 잠시 뒤 원래 글자로 돌아온다.
 *
 * busy가 true → false로 바뀌고 failed가 아니면 '됐다'로 본다. 실패는 여기서 말하지
 * 않는다 — 이유를 적는 자리(각 폼의 오류 문구)가 이미 있다.
 * 세 문구를 한 칸에 겹쳐 두어 글자가 바뀌어도 버튼 폭이 흔들리지 않는다.
 */

import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useT } from '@/lib/i18n/useT';

const DONE_MS = 1800;

interface SaveButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  busy: boolean;
  /** 마지막 시도가 실패했는가(보통 !!error). */
  failed?: boolean;
  busyLabel?: string;
  doneLabel?: string;
  children: ReactNode;
}

export default function SaveButton({
  busy,
  failed = false,
  busyLabel,
  doneLabel,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}: SaveButtonProps) {
  const t = useT();
  const [wasBusy, setWasBusy] = useState(busy);
  const [done, setDone] = useState(false);

  if (wasBusy !== busy) {
    setWasBusy(busy);
    setDone(!busy && !failed);
  }

  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setDone(false), DONE_MS);
    return () => window.clearTimeout(timer);
  }, [done]);

  const state = busy ? 'busy' : done ? 'done' : 'idle';
  const doneText = doneLabel ?? t('admin.common.savedMark', '저장됨 ✓');
  const labels: [typeof state, ReactNode][] = [
    ['idle', children],
    ['busy', busyLabel ?? t('admin.common.saving', '저장 중...')],
    ['done', doneText],
  ];

  return (
    <>
      <button
        {...rest}
        type={type}
        className={`${className} save-btn`}
        data-state={state}
        disabled={disabled || busy}
      >
        <span className="save-btn-stack">
          {labels.map(([key, label]) => (
            <span key={key} className="save-btn-label" aria-hidden={state !== key}>
              {label}
            </span>
          ))}
        </span>
      </button>
      <span className="sr-only" role="status">
        {state === 'done' ? doneText : ''}
      </span>
    </>
  );
}
