export interface Coordinates {
  lat: number;
  lng: number;
}

export type ParsedLocation =
  | ({ kind: 'found' } & Coordinates)
  // A short link holds no coordinates, and following it would mean fetching a pasted URL.
  | { kind: 'short-link' }
  | { kind: 'unrecognised' };

const NUMBER = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
const PAIR = new RegExp(String.raw`^${NUMBER}\s*,[\s+]*${NUMBER}$`);
// The pin of a place; the "@" pair is only where the map was centred.
const PIN = new RegExp(String.raw`!3d${NUMBER}!4d${NUMBER}`, 'g');
const VIEW = new RegExp(String.raw`/@${NUMBER},${NUMBER}`);

const SHORT_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl', 'g.co', 'share.google']);
const MAPS_HOST = /^(?:www\.|maps\.)?google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/;

const UNRECOGNISED: ParsedLocation = { kind: 'unrecognised' };

function found(lat: string, lng: string): ParsedLocation {
  const point = { lat: Number(lat), lng: Number(lng) };
  return Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180
    ? { kind: 'found', ...point }
    : UNRECOGNISED;
}

function decoded(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

// Reads "lat, lng" or a full Google Maps link from the text alone; nothing is ever requested.
export function parseLocation(text: string): ParsedLocation {
  const input = text.trim();
  const plain = PAIR.exec(input);
  if (plain) return found(plain[1], plain[2]);

  // A phone's share sheet puts the place name around the link.
  const link = /https?:\/\/\S+/i.exec(input)?.[0] ?? `https://${input}`;
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return UNRECOGNISED;
  }
  if (SHORT_HOSTS.has(url.hostname)) return { kind: 'short-link' };
  if (!MAPS_HOST.test(url.hostname)) return UNRECOGNISED;

  const path = decoded(url.pathname);
  const pin = [...decoded(url.href).matchAll(PIN)].at(-1);
  if (pin) return found(pin[1], pin[2]);
  for (const key of ['q', 'query', 'destination', 'll']) {
    const match = PAIR.exec(url.searchParams.get(key)?.trim() ?? '');
    if (match) return found(match[1], match[2]);
  }
  const segment = path
    .split('/')
    .map((part) => PAIR.exec(part))
    .find(Boolean);
  if (segment) return found(segment[1], segment[2]);
  const view = VIEW.exec(path);
  return view ? found(view[1], view[2]) : UNRECOGNISED;
}
