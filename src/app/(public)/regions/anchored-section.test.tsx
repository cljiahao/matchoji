// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnchoredSection } from './anchored-section';

const scrollIntoView = vi.fn<(arg?: boolean | ScrollIntoViewOptions) => void>();

function open({ hash = '#supply', scrollY = 0, type = 'navigate', shownBefore = false } = {}) {
  if (shownBefore) sessionStorage.setItem('shown:/regions#supply', '');
  window.history.replaceState(null, '', `/regions${hash}`);
  vi.stubGlobal('scrollY', scrollY);
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
    { type } as unknown as PerformanceEntry,
  ]);
  render(<AnchoredSection id="supply">figures</AnchoredSection>);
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

  it.each([
    ['there is no hash', { hash: '' }],
    ['the hash is for something else', { hash: '#main-content' }],
    ['the reader has scrolled', { scrollY: 40 }],
    ['the browser is restoring a reload', { type: 'reload', shownBefore: true }],
    ['the browser is restoring a back navigation', { type: 'back_forward' }],
  ])('stays put when %s', (_, options) => {
    open(options);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
