import { describe, expect, it } from 'vitest';

import { cleanImage } from './imageFile';
import * as fixtures from './imageFile.fixtures';

const text = (bytes: Uint8Array) => String.fromCharCode(...bytes);
const ascii = (value: string) =>
  Array.from(value, (char) => char.charCodeAt(0));

/** Strings any of the fixtures' metadata would leave behind. */
const METADATA = ['Exif', 'PhoneCo', 'Robin Example', 'xmpmeta', 'XMP '];

function cleaned(bytes: Uint8Array) {
  const result = cleanImage(bytes);
  if (!result.ok) throw new Error(`rejected: ${result.reason}`);
  return result.image;
}

// Hand-built JPEG parts: the cleaner reads structure, not pixels.
function segment(marker: number, payload: number[]): number[] {
  const length = payload.length + 2;
  return [0xff, marker, length >> 8, length & 0xff, ...payload];
}
const sof = (width: number, height: number) =>
  segment(0xc0, [
    8,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255,
    1,
    1,
    0x11,
    0,
  ]);
const sos = segment(0xda, [1, 1, 0, 0, 63, 0]);
// Scan data with a stuffed 0xFF00 and a restart marker inside it.
const scan = [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56];
const jpeg = (...parts: number[][]) =>
  Uint8Array.from([0xff, 0xd8, ...parts.flat(), 0xff, 0xd9]);

// Hand-built WebP parts.
function chunk(fourcc: string, data: number[]): number[] {
  const size = data.length;
  const header = [
    ...ascii(fourcc),
    size & 255,
    (size >> 8) & 255,
    (size >> 16) & 255,
    size >>> 24,
  ];
  return [...header, ...data, ...(size & 1 ? [0] : [])];
}
function webp(...chunks: number[][]): Uint8Array {
  const body = [...ascii('WEBP'), ...chunks.flat()];
  const size = body.length;
  return Uint8Array.from([
    ...ascii('RIFF'),
    size & 255,
    (size >> 8) & 255,
    (size >> 16) & 255,
    size >>> 24,
    ...body,
  ]);
}
function vp8l(width: number, height: number): number[] {
  const bits = (width - 1) | ((height - 1) << 14);
  return chunk('VP8L', [
    0x2f,
    bits & 255,
    (bits >> 8) & 255,
    (bits >> 16) & 255,
    bits >>> 24,
    0,
    0,
  ]);
}
function vp8x(flags: number, width: number, height: number): number[] {
  const w = width - 1;
  const h = height - 1;
  return chunk('VP8X', [
    flags,
    0,
    0,
    0,
    w & 255,
    (w >> 8) & 255,
    w >> 16,
    h & 255,
    (h >> 8) & 255,
    h >> 16,
  ]);
}

describe('cleaning uploaded photos', () => {
  it('removes GPS, camera and owner metadata from real JPEGs and WebPs', () => {
    for (const [name, bytes, type] of [
      ['jpeg', fixtures.jpeg, 'image/jpeg'],
      ['jpegProgressive', fixtures.jpegProgressive, 'image/jpeg'],
      ['webpLossy', fixtures.webpLossy, 'image/webp'],
    ] as const) {
      // The fixture really does carry it, so the test can't pass vacuously.
      expect(text(bytes), name).toContain('Robin Example');
      const image = cleaned(bytes);
      expect(image, name).toMatchObject({ type, width: 32, height: 24 });
      for (const leftover of METADATA)
        expect(text(image.bytes), name).not.toContain(leftover);
      expect(image.bytes.length, name).toBeLessThan(bytes.length);
      // Cleaning is stable: a cleaned file comes through unchanged.
      expect(cleaned(image.bytes).bytes, name).toEqual(image.bytes);
    }
  });

  it('leaves a simple WebP with nothing to strip exactly as it was', () => {
    const image = cleaned(fixtures.webpLossless);
    expect(image).toMatchObject({ type: 'image/webp', width: 20, height: 10 });
    expect(image.bytes).toEqual(fixtures.webpLossless);
  });

  it('keeps what draws the JPEG (JFIF, colour profile, tables, scan) and drops the rest', () => {
    const jfif = segment(0xe0, [...ascii('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0]);
    const icc = segment(0xe2, [...ascii('ICC_PROFILE\0'), 1, 1, 9, 9]);
    const exif = segment(0xe1, [...ascii('Exif\0\0'), 1, 2, 3]);
    const iptc = segment(0xed, ascii('Photoshop 3.0\0 caption'));
    const comment = segment(0xfe, ascii('taken at 12 Elm Road'));
    const tables = segment(0xdb, [0, ...new Array<number>(64).fill(1)]);
    const image = cleaned(
      jpeg(jfif, exif, icc, iptc, comment, tables, sof(800, 600), sos, scan),
    );
    expect(image).toMatchObject({ width: 800, height: 600 });
    expect(image.bytes).toEqual(
      jpeg(jfif, icc, tables, sof(800, 600), sos, scan),
    );
  });

  it('cuts off anything hidden after the end of the image', () => {
    const trailer = ascii('<script>alert(1)</script>');
    const fromJpeg = cleaned(Uint8Array.from([...fixtures.jpeg, ...trailer]));
    expect(fromJpeg.bytes).toEqual(cleaned(fixtures.jpeg).bytes);
    const fromWebp = cleaned(
      Uint8Array.from([...fixtures.webpLossless, ...trailer]),
    );
    expect(fromWebp.bytes).toEqual(fixtures.webpLossless);
  });

  it('drops EXIF and XMP chunks from an extended WebP and clears their flags', () => {
    const EXIF_FLAG = 0x08;
    const XMP_FLAG = 0x04;
    const image = cleaned(
      webp(
        vp8x(EXIF_FLAG | XMP_FLAG | 0x10, 640, 480),
        vp8l(640, 480),
        chunk('EXIF', ascii('GPS 51.5N')),
        chunk('XMP ', ascii('<x:xmpmeta/>')),
        chunk('ZZZZ', [1, 2, 3]),
      ),
    );
    expect(image).toMatchObject({ width: 640, height: 480 });
    expect(image.bytes).toEqual(webp(vp8x(0x10, 640, 480), vp8l(640, 480)));
  });

  it('refuses anything that is not a JPEG or WebP, whatever it claims to be', () => {
    for (const bytes of [
      new Uint8Array(),
      Uint8Array.from(ascii('<html><script>alert(1)</script></html>')),
      Uint8Array.from(ascii('<svg xmlns="http://www.w3.org/2000/svg"/>')),
      Uint8Array.from([0x89, ...ascii('PNG\r\n\x1a\n')]),
      Uint8Array.from(ascii('GIF89a')),
    ]) {
      expect(cleanImage(bytes)).toEqual({
        ok: false,
        reason: 'unsupported_type',
      });
    }
  });

  it('refuses broken files', () => {
    const malformed = { ok: false, reason: 'malformed' };
    // Cut off mid-file.
    expect(cleanImage(fixtures.jpeg.subarray(0, 400))).toEqual(malformed);
    expect(cleanImage(fixtures.webpLossy.subarray(0, 60))).toEqual(malformed);
    // A scan before any frame header: no size to trust.
    expect(cleanImage(jpeg(sos, scan))).toEqual(malformed);
    // No scan at all.
    expect(cleanImage(jpeg(sof(800, 600)))).toEqual(malformed);
    // A segment longer than the file.
    expect(
      cleanImage(Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0x40, 0x00, 1, 2])),
    ).toEqual(malformed);
    // Two images in one WebP.
    expect(
      cleanImage(webp(vp8x(0, 10, 10), vp8l(10, 10), vp8l(10, 10))),
    ).toEqual(malformed);
  });

  it('refuses animated WebP', () => {
    const animated = { ok: false, reason: 'animated' };
    expect(cleanImage(webp(vp8x(0x02, 10, 10), vp8l(10, 10)))).toEqual(
      animated,
    );
    expect(
      cleanImage(
        webp(vp8x(0, 10, 10), chunk('ANIM', [0, 0, 0, 0, 0, 0]), vp8l(10, 10)),
      ),
    ).toEqual(animated);
  });
});
