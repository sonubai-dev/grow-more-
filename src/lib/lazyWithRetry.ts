import React, { lazy } from 'react';

const CHUNK_RETRY_KEY = 'zellonai_chunk_retry_v1';

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const msg = (
    error instanceof Error ? `${error.name} ${error.message}` : String(error)
  ).toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('loading chunk') ||
    msg.includes('chunkloaderror') ||
    msg.includes('unable to preload css')
  );
}

/**
 * Wraps React.lazy() so when a fresh Vercel deployment invalidates old hashed
 * JS/CSS chunk URLs in an already-open tab, the app triggers one clean reload
 * instead of crashing with a white screen.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      const mod = await importer();
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem(CHUNK_RETRY_KEY);
        }
      } catch {
        // ignore storage access issues
      }
      return mod;
    } catch (error) {
      if (isChunkLoadError(error) && typeof window !== 'undefined') {
        let alreadyRetried = false;
        try {
          alreadyRetried = sessionStorage.getItem(CHUNK_RETRY_KEY) === '1';
          if (!alreadyRetried) {
            sessionStorage.setItem(CHUNK_RETRY_KEY, '1');
            window.location.reload();
            return new Promise<never>(() => {});
          }
        } catch {
          // fallback: propagate to AppErrorBoundary if sessionStorage blocked
        }
      }
      throw error;
    }
  });
}
