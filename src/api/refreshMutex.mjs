/**
 * Cópia ESM pura para smoke AUTH-008 (node --test).
 * Mantenha alinhada a refreshMutex.ts.
 */
export function createRefreshMutex(doRefresh) {
  let inflight = null;
  return () => {
    if (!inflight) {
      inflight = doRefresh().finally(() => {
        inflight = null;
      });
    }
    return inflight;
  };
}
