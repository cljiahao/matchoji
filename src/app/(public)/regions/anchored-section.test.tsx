// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnchoredSection } from './anchored-section';

const scrollIntoView = vi.fn<(arg?: boolean | ScrollIntoViewOptions) => void>();
const scrollTo = vi.fn<(arg?: ScrollToOptions) => void>();

type Options = {
  hash?: string;
  scrollY?: number;
  type?: string;
  lastPlace?: 'top' | number;
  sectionTop?: number;
};

function open({
  hash = '#supply',
  scrollY = 0,
  type = 'navigate',
  lastPlace,
  sectionTop = 0,
}: Options = {}) {
  if (lastPlace !== undefined) sessionStorage.setItem('place:/regions#supply', String(lastPlace));
  window.history.replaceState(null, '', `/regions${hash}`);
  vi.stubGlobal('scrollY', scrollY);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top: sectionTop,
  } as DOMRect);
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
    { type } as unknown as PerformanceEntry,
  ]);
  return render(<AnchoredSection id="supply">figures</AnchoredSection>);
}

describe('AnchoredSection', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // The shared setup stubs HTMLElement's, which would shadow one set on Element.
    vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(scrollIntoView);
    vi.spyOn(window, 'scrollTo').mockImplementation(scrollTo as typeof window.scrollTo);
  });

  afterEach(() => {
    scrollIntoView.mockReset();
    scrollTo.mockReset();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    sessionStorage.clear();
  });

  it('scrolls to itself, without motion, when the address points at it', () => {
    open();
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: 'instant' });
  });

  it('scrolls on a reload that came before the section was ever shown', () => {
    open({ type: 'reload' });
    vi.advanceTimersByTime(100);
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  // The second load never reaches the figures, so the browser saves the top as the place and the
  // third load has nothing to restore.
  it('puts the reader back on a reload that follows a page which showed the figures and one cut off before them', () => {
    const first = open({ sectionTop: 96 });
    vi.stubGlobal('scrollY', 1446);
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem('place:/regions#supply')).toBe('-96');
    first.unmount();
    open({ type: 'reload', sectionTop: 1542 });
    vi.advanceTimersByTime(100);
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 1446, behavior: 'instant' });
  });

  // The browser restores only as far as the document had grown when it tried.
  it('finishes a restore the browser cut short on a reload', () => {
    open({ type: 'reload', lastPlace: -96, scrollY: 157, sectionTop: 1389 });
    expect(scrollTo).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 1450, behavior: 'instant' });
  });

  // Its own reckoning, from the element it was anchored to, can land off the place by some pixels.
  it('corrects a restore that overshot on a reload', () => {
    open({ type: 'reload', lastPlace: -96, scrollY: 2004, sectionTop: 42 });
    vi.advanceTimersByTime(100);
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 1950, behavior: 'instant' });
  });

  it('leaves a reload alone when the browser has restored the place', () => {
    open({ type: 'reload', lastPlace: -96, scrollY: 1446, sectionTop: 96 });
    vi.advanceTimersByTime(100);
    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('remembers how far down the reader was when the page goes', () => {
    open({ type: 'navigate' });
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem('place:/regions#supply')).toBe('top');
    vi.stubGlobal('scrollY', 300);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: -200,
    } as DOMRect);
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem('place:/regions#supply')).toBe('200');
  });

  it('writes no note from a page that was not opened at the section', () => {
    open({ hash: '' });
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem('place:/regions#supply')).toBeNull();
  });

  // A plain /regions page must not leave "top" behind: the cut-off #supply load that follows it
  // has no restored place, so its reload still has to jump.
  it('scrolls on a reload after a plain page of the same path went away', () => {
    const plain = open({ hash: '' });
    window.dispatchEvent(new Event('pagehide'));
    plain.unmount();
    open({ type: 'reload' });
    vi.advanceTimersByTime(100);
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  // The reload that is itself reloaded before its jump never showed the section, so it has
  // nothing to record, and the earlier note must survive it.
  it('keeps the earlier note when a reload is reloaded before its jump', () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    open({ type: 'reload', lastPlace: -96 });
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem('place:/regions#supply')).toBe('-96');
  });

  it('scrolls on the second reload when the first was reloaded before its jump', () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    const pending = open({ type: 'reload' });
    window.dispatchEvent(new Event('pagehide'));
    pending.unmount();
    open({ type: 'reload' });
    window.dispatchEvent(new Event('load'));
    vi.runAllTimers();
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it('records the place when the tab is hidden, and not when it is shown', () => {
    open();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(sessionStorage.getItem('place:/regions#supply')).toBeNull();
    visibility.mockReturnValue('hidden');
    vi.stubGlobal('scrollY', 300);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(sessionStorage.getItem('place:/regions#supply')).toBe('0');
  });

  it('removes its listeners when unmounted', () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const view = open({ type: 'reload' });
    view.unmount();
    window.dispatchEvent(new Event('pagehide'));
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('load'));
    vi.runAllTimers();
    expect(sessionStorage.getItem('place:/regions#supply')).toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('waits for load on a reload, which puts the old position back just after it', () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    open({ type: 'reload' });
    expect(scrollIntoView).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    vi.runAllTimers();
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it('leaves a reload alone when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    open({ type: 'reload' });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it.each<[string, Options]>([
    ['there is no hash', { hash: '' }],
    ['the hash is for something else', { hash: '#main-content' }],
    ['the reader has scrolled', { scrollY: 40 }],
    ['the reader was at the top before a reload', { type: 'reload', lastPlace: 'top' }],
    ['the browser is restoring a back navigation', { type: 'back_forward' }],
  ])('stays put when %s', (_, options) => {
    open(options);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
