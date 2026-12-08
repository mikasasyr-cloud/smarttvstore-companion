import { useEffect, useState } from 'react';

export function useVisualViewportModal(open: boolean): {
  keyboardOffset: number;
  maxSheetHeight: number | null;
} {
  const [state, setState] = useState<{
    keyboardOffset: number;
    maxSheetHeight: number | null;
  }>({ keyboardOffset: 0, maxSheetHeight: null });

  useEffect(() => {
    if (!open || typeof window === 'undefined') {
      setState({ keyboardOffset: 0, maxSheetHeight: null });
      return;
    }

    const vv = window.visualViewport;
    if (!vv) return;

    const update = () => {
      const keyboardOffset = Math.max(
        0,
        Math.round(window.innerHeight - vv.height - vv.offsetTop),
      );
      const maxSheetHeight = Math.max(240, Math.floor(vv.height - 16));
      setState({ keyboardOffset, maxSheetHeight });
    };

    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [open]);

  return state;
}
