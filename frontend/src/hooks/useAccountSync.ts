import { useEffect } from 'react';
import { useAuth } from '../store/useAuth';
import { useProgress } from '../store/useProgress';

/**
 * Keeps the logged-in account in sync with local progress: pushes a debounced
 * snapshot whenever puzzles, games or courses change, and flushes on unmount.
 */
export function useAccountSync(): void {
  const token = useAuth((s) => s.token);

  useEffect(() => {
    if (!token) return;
    let timer: number | null = null;
    const schedule = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        void useAuth.getState().syncProgress();
      }, 1800);
    };
    const unsubscribe = useProgress.subscribe(schedule);
    return () => {
      unsubscribe();
      if (timer) window.clearTimeout(timer);
    };
  }, [token]);
}
