'use client';

import { useEffect, useRef, type ComponentProps } from 'react';

// On back, or on reload of a page that already showed the section, the reader's place is the
// browser's to restore. A reload before the section arrived has no place to restore. Without
// storage the two look alike, so a reload is left alone.
function isReturning(type: NavigationTimingType | undefined, key: string): boolean {
  let shown = true;
  try {
    shown = sessionStorage.getItem(key) !== null;
    sessionStorage.setItem(key, '');
  } catch {
    // Storage is blocked.
  }
  return type === 'back_forward' || (type === 'reload' && shown);
}

// The page is streamed, so the browser can give up on `#<id>` before the section is in the
// document. Scrolling once it has mounted covers that; instant, so nothing animates.
export function AnchoredSection({ id, ...props }: ComponentProps<'section'> & { id: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const [entry] = performance.getEntriesByType('navigation');
    const type = (entry as PerformanceNavigationTiming | undefined)?.type;
    if (isReturning(type, `shown:${window.location.pathname}#${id}`)) return;

    // Only a page still at the top: a reader who has scrolled stays where they are.
    const jump = () => {
      if (window.location.hash === `#${id}` && window.scrollY === 0) {
        ref.current?.scrollIntoView({ behavior: 'instant' });
      }
    };
    // A reload puts back its old position, the top, just after `load`, undoing an earlier jump.
    if (type === 'reload' && document.readyState !== 'complete') {
      window.addEventListener('load', () => setTimeout(jump), { once: true });
    } else {
      jump();
    }
  }, [id]);

  return <section ref={ref} id={id} {...props} />;
}
