'use client';

import { useEffect, useRef, type ComponentProps } from 'react';

type Place = 'top' | 'away';

// Where the reader was when a page that showed this section last went away. Only a page that
// mounted the section writes it, so a reload cut off before the section arrived cannot hide
// where the reader had been.
function lastPlace(key: string): Place | null {
  try {
    const value = sessionStorage.getItem(key);
    return value === 'top' || value === 'away' ? value : null;
  } catch {
    return null;
  }
}

function rememberPlace(key: string) {
  try {
    sessionStorage.setItem(key, window.scrollY > 0 ? 'away' : 'top');
  } catch {
    // Storage is blocked.
  }
}

function storageWorks(): boolean {
  try {
    sessionStorage.getItem('');
    return true;
  } catch {
    return false;
  }
}

// On back, or on a reload of a reader who was at the top, the place is the browser's to restore.
// A reload of a reader who was further down, or of a page that never showed the section, still
// needs the jump when the browser could not put them back. Without storage the two look alike,
// so a reload is left alone.
function leavesPlaceToBrowser(type: NavigationTimingType | undefined, key: string): boolean {
  if (type === 'back_forward') return true;
  if (type !== 'reload') return false;
  return !storageWorks() || lastPlace(key) === 'top';
}

// The page is streamed, so the browser can give up on `#<id>` before the section is in the
// document. Scrolling once it has mounted covers that; instant, so nothing animates.
export function AnchoredSection({ id, ...props }: ComponentProps<'section'> & { id: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const [entry] = performance.getEntriesByType('navigation');
    const type = (entry as PerformanceNavigationTiming | undefined)?.type;
    const key = `place:${window.location.pathname}#${id}`;

    // visibilitychange covers phones, which can drop a hidden tab without a pagehide.
    const remember = () => rememberPlace(key);
    const rememberWhenHidden = () => {
      if (document.visibilityState === 'hidden') remember();
    };
    window.addEventListener('pagehide', remember);
    document.addEventListener('visibilitychange', rememberWhenHidden);
    const stopRemembering = () => {
      window.removeEventListener('pagehide', remember);
      document.removeEventListener('visibilitychange', rememberWhenHidden);
    };

    if (leavesPlaceToBrowser(type, key)) return stopRemembering;

    // Only a page still at the top: a reader who has scrolled stays where they are.
    const jump = () => {
      if (window.location.hash === `#${id}` && window.scrollY === 0) {
        ref.current?.scrollIntoView({ behavior: 'instant' });
      }
    };
    // A reload puts back its old position, the top, just after `load`, undoing an earlier jump.
    let onLoad: (() => void) | undefined;
    if (type === 'reload' && document.readyState !== 'complete') {
      onLoad = () => setTimeout(jump);
      window.addEventListener('load', onLoad, { once: true });
    } else {
      jump();
    }
    return () => {
      stopRemembering();
      if (onLoad) window.removeEventListener('load', onLoad);
    };
  }, [id]);

  return <section ref={ref} id={id} {...props} />;
}
