// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnchoredSection } from './anchored-section';

const scrollIntoView = vi.fn<(arg?: boolean | ScrollIntoViewOptions) => void>();

type Options = {
  hash?: string;
  scrollY?: number;
  type?: string;
  lastPlace?: 'top' | 'away';
};

function open({ hash = '#supply', scrollY = 0, type = 'navigate', lastPlace }: Options = {}) {
  if (lastPlace) sessionStorage.setItem('place:/regions#supply', lastPlace);
  window.history.replaceState(null, '', `/regions${hash}`);
  vi.stubGlobal('scrollY', scrollY);
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
    { type } as unknown as PerformanceEntry,
  ]);
  return render(<AnchoredSection id="supply">figures</AnchoredSection>);
}

describe('AnchoredSection', () => {
  beforeEach(() => {
    // The shared setup stubs HTMLElement's, which would shadow one set on Element.
    vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(scrollIntoView);
  });

  afterEach(() => {
    scrollIntoView.mockReset();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('scrolls to itself, without motion, when the address points at it', () => {
    open();
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: 'instant' });
  });

  it('scrolls on a reload that came before the section was ever shown', () => {
    open({ type: 'reload' });
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  // The second load never reaches the figures, so the browser saves the top as the place and the
  // third load has nothing to restore.
  it('scrolls on a reload that follows a page which showed the figures and one cut off before them', () => {
    const first = open();
    vi.stubGlobal('scrollY', 300);
    window.dispatchEvent(new Event('pagehide'));
    first.unmount();
    scrollIntoView.mockClear();
    vi.stubGlobal('scrollY', 0);
    open({ type: 'reload' });
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it('remembers whether the reader was at the top or away when the page goes', () => {
    open({ type: 'navigate' });
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem('place:/regions#supply')).toBe('top');
    vi.stubGlobal('scrollY', 300);
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem('place:/regions#supply')).toBe('away');
  });

  it('waits for load on a reload, which puts the old position back just after it', () => {
    vi.useFakeTimers();
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    open({ type: 'reload' });
    expect(scrollIntoView).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    vi.runAllTimers();
    expect(scrollIntoView).toHaveBeenCalledOnce();
    vi.useRealTimers();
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
