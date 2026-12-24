import { useEffect } from 'react';

const CHECK_MS = 5 * 60_000;
const IDLE_MS = 60_000;

/** Reloads when a newer version has been published, but never while someone is using the app. */
export function useAutoUpdate() {
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let lastTouch = Date.now();
    let updateReady = false;
    const touched = () => (lastTouch = Date.now());
    const running = new URL(document.querySelector<HTMLScriptElement>('script[type=module][src]')!.src).pathname;

    const reloadWhenIdle = () => {
      const busy = document.querySelector('.sheet, .timer, .cook') || Date.now() - lastTouch < IDLE_MS;
      if (updateReady && navigator.onLine && !busy) location.reload();
    };
    const check = async () => {
      if (updateReady || document.visibilityState !== 'visible') return;
      try {
        const page = await fetch('/', { cache: 'no-store' });
        const html = await page.text();
        // Only trust a page that is really this app, not, say, a wifi login page.
        updateReady = page.ok && html.includes('/assets/index-') && !html.includes(running);
      } catch {
        // Offline; the next check will do.
      }
    };
    const timers = [setInterval(check, CHECK_MS), setInterval(reloadWhenIdle, 10_000)];
    addEventListener('pointerdown', touched);
    addEventListener('keydown', touched);
    document.addEventListener('visibilitychange', check);
    return () => {
      timers.forEach(clearInterval);
      removeEventListener('pointerdown', touched);
      removeEventListener('keydown', touched);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
}
