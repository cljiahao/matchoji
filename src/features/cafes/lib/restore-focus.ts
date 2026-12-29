// Where focus goes when a log dialog closes: back to the button that opened it or, once a page
// refresh has removed that button, to the page itself rather than the top of the document.
export function restoreFocus(opener: HTMLElement | null) {
  const target = opener?.isConnected ? opener : document.querySelector('main');
  target?.focus();
}
