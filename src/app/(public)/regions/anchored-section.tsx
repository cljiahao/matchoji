'use client';

import { useEffect, useRef, type ComponentProps } from 'react';

// Where the reader was when a page that showed this section last went away. Only a page the
// reader reached through `#<id>` writes it: a plain `/regions` page is at the top whatever they
// choose later, and would otherwise hide a cut-off `#<id>` load. `undefined`: storage is blocked.
type Place = 'top' | 'away' | null | undefined;

function readPlace(key: string): Place {
  try {
    const note = sessionStorage.getItem(key);
    return note === 'top' || note === 'away' ? note : null;
  } catch {
    return undefined;
  }
}

// Navigation timing describes the document's own load, so only the first mount of this component
// in the document may read it, even when an in-app link from another page led there. Strict mode
// mounts twice in one task, so the flag only drops after it.
let firstMount: boolean | undefined;

// The page is streamed, so the browser can give up on `#<id>` before the section is in the
// document. Scrolling once it has mounted covers that; instant, so nothing animates. A page that
// is not at the top is never moved.
export function AnchoredSection({ id, ...props }: ComponentProps<'section'> & { id: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (firstMount === undefined) {
      firstMount = true;
      setTimeout(() => {
        firstMount = false;
      });
    }
    const [entry] = performance.getEntriesByType('navigation');
    const type = firstMount ? (entry as PerformanceNavigationTiming | undefined)?.type : undefined;
    const key = `place:${window.location.pathname}#${id}`;
    const place = type === 'reload' ? readPlace(key) : null;

    // Off while a jump is pending: a reload cut off before it would record a place the reader
    // never chose, over the note from the page that did show the section.
    let recording = false;
    const remember = () => {
      if (!recording || window.location.hash !== `#${id}`) return;
      try {
        sessionStorage.setItem(key, window.scrollY > 0 ? 'away' : 'top');
      } catch {
        // Storage is blocked.
      }
    };
    // visibilitychange covers phones, which can drop a hidden tab without a pagehide.
    const rememberWhenHidden = () => {
      if (document.visibilityState === 'hidden') remember();
    };
    window.addEventListener('pagehide', remember);
    document.addEventListener('visibilitychange', rememberWhenHidden);

    const jump = () => {
      if (window.location.hash === `#${id}` && window.scrollY === 0) {
        ref.current?.scrollIntoView({ behavior: 'instant' });
      }
      recording = true;
    };

    // The browser restores these itself: back, and a reload of a reader who was at the top. With
    // blocked storage a reload cannot be told from one that needs the jump, so it is left too.
    let onLoad: (() => void) | undefined;
    if (type === 'back_forward' || place === 'top' || place === undefined) {
      recording = true;
    } else if (type === 'reload' && document.readyState !== 'complete') {
      // A reload puts its old position, the top, back just after `load`, undoing an earlier jump.
      onLoad = () => setTimeout(jump);
      window.addEventListener('load', onLoad, { once: true });
    } else {
      jump();
    }
    return () => {
      window.removeEventListener('pagehide', remember);
      document.removeEventListener('visibilitychange', rememberWhenHidden);
      if (onLoad) window.removeEventListener('load', onLoad);
    };
  }, [id]);

  return <section ref={ref} id={id} {...props} />;
}
