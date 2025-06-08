import { useEffect } from 'react';

export function useKeyboard({ state, step, expand, onUndo, onReset }) {
  useEffect(() => {
    if (!state) return;
    const onKeyDown = (e) => {
      if (e.code === 'KeyZ' && !e.metaKey && !e.ctrlKey) { onUndo(); return; }
      if (e.code === 'KeyR' && !e.metaKey && !e.ctrlKey) { onReset(); return; }
      const digit = e.code.match(/^Digit(\d)$/)?.[1];
      if (!digit) return;
      const tid = Number(digit) - 1;
      if (tid < 0 || tid >= state.threads.length) return;
      if (e.shiftKey) expand(tid);
      else step(tid);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state, step, expand, onUndo, onReset]);
}
