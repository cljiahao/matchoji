'use client';

import { useEffect, useRef, type ComponentProps } from 'react';

// Where the reader was when a page that showed this section last went away: 'top', or how far
// the top of the window was below the section's own top (so the layout above it can differ next
// time); `null` when no such page has, `undefined` when storage is blocked. Only a page the reader
// reached through `#<id>` writes it: a plain `/regions` page is at the top whatever they choose
// later, and would otherwise hide a cut-off `#<id>` load.
type Place = 'top' | number | null | undefined;

function readPlace(key: string): Place {
  try {
    const note = sessionStorage.getItem(key);
    if (note === 'top') return note;
    const offset = parseFloat(note ?? '');
    return Number.isFinite(offset) ? offset : null;
  } catch {
    return undefined;
  }
}

function writePlace(key: string, section: HTMLElement | null) {
  try {
    const top = section?.getBoundingClientRect().top;
    const note = window.scrollY > 0 && top !== undefined ? String(Math.round(-top)) : 'top';
    sessionStorage.setItem(key, note);
  } catch {
    // Storage is blocked.
  }
}

// The page is streamed, so the browser can give up on `#<id>` before the section is in the
// document, and can restore a reload's old position only as far as the document had grown by
// then. Settling once the section has mounted covers both; instant, so nothing animates.
export function AnchoredSection({ id, ...props }: ComponentProps<'section'> & { id: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const [entry] = performance.getEntriesByType('navigation');
    const type = (entry as PerformanceNavigationTiming | undefined)?.type;
    const key = `place:${window.location.pathname}#${id}`;
    const place = type === 'reload' ? readPlace(key) : null;

    // Off while a settle is pending: a reload cut off before it would record a place the reader
    // never chose, over the note from the page that did show the section.
    let recording = false;
    const remember = () => {
      if (recording && window.location.hash === `#${id}`) writePlace(key, ref.current);
    };
    // visibilitychange covers phones, which can drop a hidden tab without a pagehide.
    const rememberWhenHidden = () => {
      if (document.visibilityState === 'hidden') remember();
    };
    window.addEventListener('pagehide', remember);
    document.addEventListener('visibilitychange', rememberWhenHidden);

    const settle = () => {
      if (window.location.hash === `#${id}`) {
        const section = ref.current;
        if (typeof place === 'number') {
          // Put the section back where it was; the browser's own restore can be short or over.
          const behind = (section?.getBoundingClientRect().top ?? 0) + place;
          if (section && Math.abs(behind) > 1) {
            window.scrollTo({ top: window.scrollY + behind, behavior: 'instant' });
          }
        } else if (window.scrollY === 0) {
          // Only a page still at the top: a reader who has scrolled stays where they are.
          section?.scrollIntoView({ behavior: 'instant' });
        }
      }
      recording = true;
    };

    // The browser restores these itself: back, and a reload of a reader who was at the top. With
    // blocked storage a reload cannot be told from one that needs the jump, so it is left too.
    let onLoad: (() => void) | undefined;
    if (type === 'back_forward' || place === 'top' || place === undefined) {
      recording = true;
    } else if (type === 'reload') {
      // A reload restores its old position, by its own reckoning, once `load` has fired and the
      // document has grown, so settle two frames after both.
      const later = () => requestAnimationFrame(() => requestAnimationFrame(settle));
      if (document.readyState === 'complete') {
        later();
      } else {
        onLoad = later;
        window.addEventListener('load', onLoad, { once: true });
      }
    } else {
      settle();
    }
    return () => {
      window.removeEventListener('pagehide', remember);
      document.removeEventListener('visibilitychange', rememberWhenHidden);
      if (onLoad) window.removeEventListener('load', onLoad);
    };
  }, [id]);

  return <section ref={ref} id={id} {...props} />;
}
