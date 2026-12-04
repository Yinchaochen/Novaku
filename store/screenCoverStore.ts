import { useEffect } from 'react';
import { create } from 'zustand';

/**
 * How many sheets, modals and walkthroughs cover the screen right now. Motion in
 * the background (the Plaza intro video) holds still while any is open: a tester
 * could not read the first-run questions with the video looping behind them
 * (2026-12-04, WCAG 2.2.2).
 */
export const useScreenCoverStore = create<{ count: number }>(() => ({ count: 0 }));

/** Call from an overlay with its own visibility; the count follows it. */
export function useCoversScreen(visible: boolean) {
  useEffect(() => {
    if (!visible) return;
    useScreenCoverStore.setState((state) => ({ count: state.count + 1 }));
    return () => useScreenCoverStore.setState((state) => ({ count: state.count - 1 }));
  }, [visible]);
}
