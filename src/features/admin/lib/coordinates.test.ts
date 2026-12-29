import { describe, expect, it } from 'vitest';

import { parseLocation } from './coordinates';

const found = { kind: 'found', lat: 1.2801, lng: 103.8009 };

describe('parseLocation', () => {
  it.each([
    '1.2801, 103.8009',
    '1.2801,103.8009',
    'https://www.google.com/maps/place/Kurasu/@1.3,103.9,17z/data=!3m1!4b1!3d1.2801!4d103.8009',
    'https://www.google.com.sg/maps/@1.2801,103.8009,17z',
    'https://maps.google.com/?q=1.2801,103.8009',
    'https://www.google.com/maps/search/?api=1&query=1.2801%2C103.8009',
    'https://www.google.com/maps/search/1.2801,+103.8009',
    'www.google.com/maps/place/1.2801,103.8009',
  ])('reads %s', (text) => {
    expect(parseLocation(text)).toEqual(found);
  });

  it('reads negative coordinates', () => {
    expect(parseLocation('-33.86, -151.2')).toEqual({ kind: 'found', lat: -33.86, lng: -151.2 });
  });

  it.each([
    'https://maps.app.goo.gl/AbC123',
    'maps.app.goo.gl/AbC123',
    'https://goo.gl/maps/x',
    'https://share.google/AbC123',
    'Kurasu https://maps.app.goo.gl/x',
  ])('calls %s a short link', (text) => {
    expect(parseLocation(text)).toEqual({ kind: 'short-link' });
  });

  it('reads a full link inside share text', () => {
    expect(parseLocation('Kurasu https://maps.google.com/?q=1.2801,103.8009 See you')).toEqual(
      found
    );
  });

  it.each([
    '',
    'Tiong Bahru',
    '91, 103',
    '1.28, 181',
    'https://evil.example/maps/@1.2801,103.8009,17z',
    'https://google.com.evil.example/?q=1.2801,103.8009',
    'https://www.google.com/maps/place/Kurasu',
    'https://www.google.com/maps/%E0%A4%A',
  ])('does not guess from %j', (text) => {
    expect(parseLocation(text)).toEqual({ kind: 'unrecognised' });
  });
});
