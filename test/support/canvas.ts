import { vi } from 'vitest';

interface CanvasOptions {
  width?: number;
  height?: number;
  blob?: Blob | null;
  decodeFails?: boolean;
  noContext?: boolean;
}

// jsdom has neither createImageBitmap nor a canvas, so tests stand both in.
export function stubCanvas({
  width = 100,
  height = 80,
  blob = new Blob(['redrawn'], { type: 'image/jpeg' }),
  decodeFails = false,
  noContext = false,
}: CanvasOptions = {}) {
  const ops: string[] = [];
  const close = vi.fn();
  const decode = vi.fn(async () => {
    if (decodeFails) throw new Error('cannot decode');
    return { width, height, close };
  });
  vi.stubGlobal('createImageBitmap', decode);

  let size = (): number[] => [];
  const context = {
    fillStyle: '',
    fillRect: () => ops.push(`fill ${context.fillStyle}`),
    drawImage: () => ops.push('draw'),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement
  ) {
    size = () => [this.width, this.height];
    return (noContext ? null : context) as never;
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(blob));

  return { ops, close, decode, size: () => size() };
}
