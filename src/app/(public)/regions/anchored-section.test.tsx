// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnchoredSection } from './anchored-section';

const scrollIntoView = vi.fn<(arg?: boolean | ScrollIntoViewOptions) => void>();

function open({ hash = '#supply', scrollY = 0, type = 'navigate' } = {}) {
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
  });

  it('scrolls to itself, without motion, when the address points at it', () => {
    open();
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: 'instant' });
  });

  it.each([
    ['there is no hash', { hash: '' }],
    ['the hash is for something else', { hash: '#main-content' }],
    ['the reader has scrolled', { scrollY: 40 }],
    ['the browser is restoring a reload', { type: 'reload' }],
    ['the browser is restoring a back navigation', { type: 'back_forward' }],
  ])('stays put when %s', (_, options) => {
    open(options);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
