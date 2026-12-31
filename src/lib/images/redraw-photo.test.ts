// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { stubCanvas } from '../../../test/support/canvas';
import { PHOTO_MAX_BYTES, PHOTO_TOO_LARGE, PHOTO_UNREADABLE, redrawPhoto } from './redraw-photo';

const source = () => new File(['original'], 'IMG_1.heic', { type: 'image/heic' });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('redrawPhoto', () => {
  it('returns a new JPEG, never the input, drawn on white with the orientation applied', async () => {
    const canvas = stubCanvas();
    const input = source();
    const out = await redrawPhoto(input);

    expect(out).not.toBe(input);
    expect(out.type).toBe('image/jpeg');
    expect(out.name).toBe('photo.jpg');
    expect(await out.text()).toBe('redrawn');
    expect(canvas.decode).toHaveBeenCalledWith(input, { imageOrientation: 'from-image' });
    expect(canvas.ops).toEqual(['fill #ffffff', 'draw']);
    expect(canvas.close).toHaveBeenCalled();
  });

  it('caps the long edge at 1200px', async () => {
    const canvas = stubCanvas({ width: 3000, height: 4000 });
    await redrawPhoto(source());
    expect(canvas.size()).toEqual([900, 1200]);
  });

  it('does not enlarge a small photo', async () => {
    const canvas = stubCanvas({ width: 640, height: 480 });
    await redrawPhoto(source());
    expect(canvas.size()).toEqual([640, 480]);
  });

  it('refuses a file over 20 MB before decoding it', async () => {
    const canvas = stubCanvas();
    const big = source();
    Object.defineProperty(big, 'size', { value: PHOTO_MAX_BYTES + 1 });
    await expect(redrawPhoto(big)).rejects.toThrow(PHOTO_TOO_LARGE);
    expect(canvas.decode).not.toHaveBeenCalled();
  });

  it.each([
    ['decoding fails', { decodeFails: true }],
    ['there is no canvas context', { noContext: true }],
    ['encoding gives nothing', { blob: null }],
    ['encoding gives another format', { blob: new Blob(['x'], { type: 'image/png' }) }],
  ])('throws when %s', async (_, options) => {
    stubCanvas(options);
    await expect(redrawPhoto(source())).rejects.toThrow(PHOTO_UNREADABLE);
  });

  it('throws where the browser cannot decode at all', async () => {
    vi.stubGlobal('createImageBitmap', undefined);
    await expect(redrawPhoto(source())).rejects.toThrow(PHOTO_UNREADABLE);
  });
});
