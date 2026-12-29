'use client';

import { useEffect, useRef, type ComponentProps } from 'react';

// The page is streamed, so the browser can give up on `#<id>` before the section is in the
// document. Scrolling once it has mounted covers that; instant, so nothing animates.
export function AnchoredSection({ id, ...props }: ComponentProps<'section'> & { id: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    // Only a page still at the top: a reader who has scrolled stays where they are. On reload or
    // back, the browser restores their place itself.
    const [entry] = performance.getEntriesByType('navigation');
    const restoring = entry && (entry as PerformanceNavigationTiming).type !== 'navigate';
    if (!restoring && window.location.hash === `#${id}` && window.scrollY === 0) {
      ref.current?.scrollIntoView({ behavior: 'instant' });
    }
  }, [id]);

  return <section ref={ref} id={id} {...props} />;
}
