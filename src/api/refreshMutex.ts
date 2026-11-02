/**
 * Mutex in-process para refresh de token (AUTH-005 / AUTH-008).
 * Chamadas concorrentes compartilham a mesma Promise.
 */
export function createRefreshMutex(doRefresh: () => Promise<string>): () => Promise<string> {
  let inflight: Promise<string> | null = null;
  return () => {
    if (!inflight) {
      inflight = doRefresh().finally(() => {
        inflight = null;
      });
    }
    return inflight;
  };
}
