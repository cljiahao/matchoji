// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const scrollIntoView = vi.fn<(arg?: boolean | ScrollIntoViewOptions) => void>();
const scrollTo = vi.fn<(arg?: ScrollToOptions) => void>();
const KEY = 'place:/regions#supply';

type Options = {
  hash?: string;
  scrollY?: number;
  type?: string;
  lastPlace?: 'top' | 'away';
  // A new document starts with fresh module state; a later mount in the same one does not.
  sameDocument?: boolean;
  strict?: boolean;
};

async function open({
  hash = '#supply',
  scrollY = 0,
  type = 'navigate',
  lastPlace,
  sameDocument = false,
  strict = false,
}: Options = {}) {
  if (!sameDocument) vi.resetModules();
  const { AnchoredSection } = await import('./anchored-section');
  if (lastPlace) sessionStorage.setItem(KEY, lastPlace);
  window.history.replaceState(null, '', `/regions${hash}`);
  vi.stubGlobal('scrollY', scrollY);
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
    { type } as unknown as PerformanceEntry,
  ]);
  const section = <AnchoredSection id="supply">figures</AnchoredSection>;
  return render(strict ? <StrictMode>{section}</StrictMode> : section);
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

  it('scrolls to itself, without motion, when the address points at it', async () => {
    await open();
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: 'instant' });
  });

  it('scrolls on a reload that came before the section was ever shown', async () => {
    await open({ type: 'reload' });
    vi.runAllTimers();
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  // The second load never reaches the figures, so the browser saves the top as the place and the
  // third load has nothing to restore.
  it('scrolls on a reload that follows a page which showed the figures and one cut off before them', async () => {
    const first = await open();
    vi.stubGlobal('scrollY', 300);
    window.dispatchEvent(new Event('pagehide'));
    first.unmount();
    scrollIntoView.mockClear();
    await open({ type: 'reload' });
    vi.runAllTimers();
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it('remembers whether the reader was at the top or away when the page goes', async () => {
    await open();
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem(KEY)).toBe('top');
    vi.stubGlobal('scrollY', 300);
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem(KEY)).toBe('away');
  });

  it('writes no note from a page that was not opened at the section', async () => {
    await open({ hash: '' });
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  // A plain /regions page must not leave "top" behind: the cut-off #supply load that follows it
  // has no restored place, so its reload still has to jump.
  it('scrolls on a reload after a plain page of the same path went away', async () => {
    const plain = await open({ hash: '' });
    window.dispatchEvent(new Event('pagehide'));
    plain.unmount();
    await open({ type: 'reload' });
    vi.runAllTimers();
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  // The reload that is itself reloaded before its jump never showed the section, so it has
  // nothing to record, and the earlier note must survive it.
  it('keeps the earlier note when a reload is reloaded before its jump', async () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    await open({ type: 'reload', lastPlace: 'away' });
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem(KEY)).toBe('away');
  });

  it('scrolls on the second reload when the first was reloaded before its jump', async () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    const pending = await open({ type: 'reload' });
    window.dispatchEvent(new Event('pagehide'));
    pending.unmount();
    await open({ type: 'reload' });
    window.dispatchEvent(new Event('load'));
    vi.runAllTimers();
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it('records the place when the tab is hidden, and not when it is shown', async () => {
    await open();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(sessionStorage.getItem(KEY)).toBeNull();
    visibility.mockReturnValue('hidden');
    vi.stubGlobal('scrollY', 300);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(sessionStorage.getItem(KEY)).toBe('away');
  });

  it('removes its listeners when unmounted', async () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const view = await open({ type: 'reload' });
    view.unmount();
    window.dispatchEvent(new Event('pagehide'));
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('load'));
    vi.runAllTimers();
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('waits for load on a reload, which puts the old position back just after it', async () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    await open({ type: 'reload' });
    expect(scrollIntoView).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    vi.runAllTimers();
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it('leaves a reload alone when storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    await open({ type: 'reload' });
    vi.runAllTimers();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  // The browser may restore short of the section or past it; either way the reader stays.
  it('moves nothing on a reload that restored a scrolled place', async () => {
    await open({ type: 'reload', lastPlace: 'away', scrollY: 157 });
    vi.runAllTimers();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('moves nothing when the reader scrolls while the jump is pending', async () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    await open({ type: 'reload' });
    vi.stubGlobal('scrollY', 400);
    window.dispatchEvent(new Event('load'));
    vi.runAllTimers();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  // Navigation timing still says reload after an in-app link and Back, but that mount is a
  // client-side one and must not use the reload's note.
  it('moves nothing on a later mount, at a scrolled position, after a reload', async () => {
    const first = await open({ type: 'reload' });
    vi.runAllTimers();
    first.unmount();
    scrollIntoView.mockClear();
    await open({ type: 'reload', scrollY: 300, sameDocument: true });
    vi.runAllTimers();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('treats a later mount as a normal navigation, whatever the note says', async () => {
    const first = await open({ type: 'reload', lastPlace: 'top' });
    vi.runAllTimers();
    first.unmount();
    await open({ type: 'reload', lastPlace: 'top', sameDocument: true });
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it("keeps a reload a reload through strict mode's second mount", async () => {
    await open({ type: 'reload', lastPlace: 'top', strict: true });
    vi.runAllTimers();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it.each<[string, Options]>([
    ['there is no hash', { hash: '' }],
    ['the hash is for something else', { hash: '#main-content' }],
    ['the reader has scrolled', { scrollY: 40 }],
    ['the reader was at the top before a reload', { type: 'reload', lastPlace: 'top' }],
    ['the browser is restoring a back navigation', { type: 'back_forward' }],
  ])('stays put when %s', async (_, options) => {
    await open(options);
    vi.runAllTimers();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
