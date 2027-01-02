export const PHOTO_MAX_EDGE = 1200;
export const PHOTO_MAX_BYTES = 20 * 1024 * 1024;
const JPEG_QUALITY = 0.85;

export const PHOTO_UNREADABLE = 'This photo could not be read. Save it as a JPEG and try again.';
export const PHOTO_TOO_LARGE = 'This photo is over 20 MB. Choose a smaller one.';

export class PhotoError extends Error {
  override name = 'PhotoError';
}

// Redraws the pixels as a new JPEG, so hidden data such as GPS location is never published.
// Every failure throws: returning the original would publish exactly what this removes.
export async function redrawPhoto(file: File): Promise<File> {
  if (file.size > PHOTO_MAX_BYTES) throw new PhotoError(PHOTO_TOO_LARGE);
  let bitmap: ImageBitmap | undefined;
  try {
    // The EXIF orientation is lost with the rest of the data, so it has to be applied here.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new PhotoError(PHOTO_UNREADABLE);
    // JPEG has no transparency; without this, clear pixels turn black.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
    );
    // A browser that cannot encode JPEG silently hands back a PNG.
    if (!blob || blob.type !== 'image/jpeg') throw new PhotoError(PHOTO_UNREADABLE);
    return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
  } catch {
    throw new PhotoError(PHOTO_UNREADABLE);
  } finally {
    bitmap?.close();
  }
}
