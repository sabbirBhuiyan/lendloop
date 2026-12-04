/**
 * Checks an uploaded photo and strips its metadata, without decoding pixels.
 *
 * Phone photos carry EXIF: GPS coordinates (where the lender lives), the
 * camera, the owner's name, and often a thumbnail of the uncropped original.
 * LendLoop stores no locations, so none of that may be kept. This walks the
 * file's structure, keeps only what is needed to draw the image (and its
 * colour profile), and rebuilds the file from those parts. Anything it does
 * not recognise is dropped, and bytes after the end of the image (where a
 * polyglot hides a second file) are cut off.
 *
 * Only JPEG and WebP are accepted: the browser re-encodes every photo to one
 * of the two before upload, so anything else did not come from our client.
 */

export type ImageType = 'image/jpeg' | 'image/webp';

export type CleanImage = {
  type: ImageType;
  bytes: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
};

export type ImageProblem = 'unsupported_type' | 'malformed' | 'animated';

export type ImageResult =
  { ok: true; image: CleanImage } | { ok: false; reason: ImageProblem };

const MALFORMED = { ok: false, reason: 'malformed' } as const;

export function sniffImageType(bytes: Uint8Array): ImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return bytes[2] === 0xff ? 'image/jpeg' : null;
  }
  if (
    bytes.length >= 12 &&
    ascii(bytes, 0, 4) === 'RIFF' &&
    ascii(bytes, 8, 4) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function cleanImage(bytes: Uint8Array): ImageResult {
  switch (sniffImageType(bytes)) {
    case 'image/jpeg':
      return cleanJpeg(bytes);
    case 'image/webp':
      return cleanWebp(bytes);
    default:
      return { ok: false, reason: 'unsupported_type' };
  }
}

// ---------------------------------------------------------------- JPEG

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;
const COM = 0xfe;

/** Start-of-frame markers carry the dimensions (C4, C8, CC are not frames). */
function isStartOfFrame(marker: number): boolean {
  return (
    marker >= 0xc0 &&
    marker <= 0xcf &&
    marker !== 0xc4 &&
    marker !== 0xc8 &&
    marker !== 0xcc
  );
}

/**
 * Application segments (APP0 to APP15) are where metadata lives. Keep only
 * the three that affect how the image is drawn: JFIF (APP0), the ICC colour
 * profile (APP2) and Adobe's colour-transform flag (APP14). EXIF and XMP
 * (APP1), Photoshop's IPTC block (APP13) and the rest go.
 */
function keepsSegment(marker: number, segment: Uint8Array): boolean {
  if (marker === COM) return false;
  if (marker < 0xe0 || marker > 0xef) return true;
  if (marker === 0xe0) return true;
  if (marker === 0xe2) return ascii(segment, 2, 12) === 'ICC_PROFILE\0';
  if (marker === 0xee) return ascii(segment, 2, 5) === 'Adobe';
  return false;
}

function cleanJpeg(bytes: Uint8Array): ImageResult {
  const parts: Uint8Array[] = [Uint8Array.of(0xff, SOI)];
  let width = 0;
  let height = 0;
  let sawScan = false;
  let i = 2;

  for (;;) {
    if (i >= bytes.length || bytes[i] !== 0xff) return MALFORMED;
    // Any number of 0xFF fill bytes may precede a marker.
    while (i < bytes.length && bytes[i] === 0xff) i++;
    if (i >= bytes.length) return MALFORMED;
    const marker = bytes[i]!;
    i++;

    if (marker === EOI) {
      parts.push(Uint8Array.of(0xff, EOI));
      break;
    }
    if (marker === SOI || marker === 0x00) return MALFORMED;
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      // Restart and TEM markers stand alone, with no length.
      parts.push(Uint8Array.of(0xff, marker));
      continue;
    }

    if (i + 2 > bytes.length) return MALFORMED;
    const length = (bytes[i]! << 8) | bytes[i + 1]!;
    if (length < 2 || i + length > bytes.length) return MALFORMED;
    const segment = bytes.subarray(i, i + length);
    i += length;

    if (isStartOfFrame(marker)) {
      if (length < 8) return MALFORMED;
      height = (segment[3]! << 8) | segment[4]!;
      width = (segment[5]! << 8) | segment[6]!;
    }
    if (keepsSegment(marker, segment)) {
      parts.push(Uint8Array.of(0xff, marker), segment);
    }

    if (marker === SOS) {
      if (width === 0 || height === 0) return MALFORMED;
      sawScan = true;
      // Entropy-coded data runs to the next real marker. Inside it, 0xFF is
      // followed by 0x00 (a stuffed byte) or a restart marker.
      const start = i;
      while (i + 1 < bytes.length) {
        if (bytes[i] !== 0xff) {
          i++;
          continue;
        }
        const next = bytes[i + 1]!;
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
          i += 2;
        } else if (next === 0xff) {
          i++;
        } else {
          break;
        }
      }
      if (i + 1 >= bytes.length) return MALFORMED;
      parts.push(bytes.subarray(start, i));
    }
  }

  if (!sawScan) return MALFORMED;
  return {
    ok: true,
    image: { type: 'image/jpeg', bytes: concat(parts), width, height },
  };
}

// ---------------------------------------------------------------- WebP

/** VP8X header flags (byte 0 of its payload). */
const VP8X_ICC = 0x20;
const VP8X_ALPHA = 0x10;
const VP8X_EXIF = 0x08;
const VP8X_XMP = 0x04;
const VP8X_ANIMATION = 0x02;

type Chunk = { fourcc: string; data: Uint8Array };

function cleanWebp(bytes: Uint8Array): ImageResult {
  const riffSize = u32le(bytes, 4);
  const end = 8 + riffSize;
  // Anything past the declared end is not part of the image: dropped below.
  if (riffSize < 4 || end > bytes.length) return MALFORMED;

  const chunks: Chunk[] = [];
  let i = 12;
  while (i < end) {
    if (i + 8 > end) return MALFORMED;
    const fourcc = ascii(bytes, i, 4);
    const size = u32le(bytes, i + 4);
    const dataStart = i + 8;
    const padded = size + (size & 1);
    if (dataStart + padded > end) return MALFORMED;
    chunks.push({ fourcc, data: bytes.subarray(dataStart, dataStart + size) });
    i = dataStart + padded;
  }

  const first = chunks[0];
  if (!first) return MALFORMED;

  if (first.fourcc === 'VP8 ' || first.fourcc === 'VP8L') {
    // Simple format: one image chunk, nothing else allowed to ride along.
    const size = bitstreamSize(first);
    if (!size) return MALFORMED;
    return webpResult([first], size);
  }
  if (first.fourcc !== 'VP8X' || first.data.length < 10) return MALFORMED;

  const flags = first.data[0]!;
  if (
    flags & VP8X_ANIMATION ||
    chunks.some((chunk) => chunk.fourcc === 'ANIM' || chunk.fourcc === 'ANMF')
  ) {
    return { ok: false, reason: 'animated' };
  }

  const kept = chunks.filter((chunk) =>
    ['ICCP', 'ALPH', 'VP8 ', 'VP8L'].includes(chunk.fourcc),
  );
  const images = kept.filter(
    (chunk) => chunk.fourcc === 'VP8 ' || chunk.fourcc === 'VP8L',
  );
  if (images.length !== 1 || !bitstreamSize(images[0]!)) return MALFORMED;

  const header = first.data.slice(0, 10);
  let cleanFlags = flags & ~(VP8X_EXIF | VP8X_XMP);
  if (!kept.some((chunk) => chunk.fourcc === 'ICCP')) cleanFlags &= ~VP8X_ICC;
  if (
    !kept.some((chunk) => chunk.fourcc === 'ALPH') &&
    images[0]!.fourcc === 'VP8 '
  ) {
    cleanFlags &= ~VP8X_ALPHA;
  }
  header[0] = cleanFlags;
  const width = u24le(header, 4) + 1;
  const height = u24le(header, 7) + 1;
  return webpResult([{ fourcc: 'VP8X', data: header }, ...kept], {
    width,
    height,
  });
}

/** Dimensions from the bitstream header of a VP8 or VP8L chunk. */
function bitstreamSize(chunk: Chunk): { width: number; height: number } | null {
  const data = chunk.data;
  if (chunk.fourcc === 'VP8 ') {
    // A key frame: start code 9D 01 2A, then 14-bit width and height.
    if (data.length < 10 || data[0]! & 1) return null;
    if (data[3] !== 0x9d || data[4] !== 0x01 || data[5] !== 0x2a) return null;
    const width = u16le(data, 6) & 0x3fff;
    const height = u16le(data, 8) & 0x3fff;
    return width && height ? { width, height } : null;
  }
  if (chunk.fourcc === 'VP8L') {
    if (data.length < 5 || data[0] !== 0x2f) return null;
    const bits = u32le(data, 1);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  return null;
}

function webpResult(
  chunks: Chunk[],
  size: { width: number; height: number },
): ImageResult {
  const parts: Uint8Array[] = [];
  let body = 4; // "WEBP"
  for (const chunk of chunks) {
    const header = new Uint8Array(8);
    header.set(encodeAscii(chunk.fourcc), 0);
    new DataView(header.buffer).setUint32(4, chunk.data.length, true);
    parts.push(header, chunk.data);
    body += 8 + chunk.data.length;
    if (chunk.data.length & 1) {
      parts.push(Uint8Array.of(0));
      body += 1;
    }
  }
  const riff = new Uint8Array(12);
  riff.set(encodeAscii('RIFF'), 0);
  new DataView(riff.buffer).setUint32(4, body, true);
  riff.set(encodeAscii('WEBP'), 8);
  return {
    ok: true,
    image: { type: 'image/webp', bytes: concat([riff, ...parts]), ...size },
  };
}

// ---------------------------------------------------------------- bytes

function ascii(bytes: Uint8Array, start: number, length: number): string {
  if (start + length > bytes.length) return '';
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

function encodeAscii(text: string): Uint8Array {
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}

function u16le(bytes: Uint8Array, at: number): number {
  return bytes[at]! | (bytes[at + 1]! << 8);
}

function u24le(bytes: Uint8Array, at: number): number {
  return bytes[at]! | (bytes[at + 1]! << 8) | (bytes[at + 2]! << 16);
}

function u32le(bytes: Uint8Array, at: number): number {
  if (at + 4 > bytes.length) return 0;
  return (
    (bytes[at]! |
      (bytes[at + 1]! << 8) |
      (bytes[at + 2]! << 16) |
      (bytes[at + 3]! << 24)) >>>
    0
  );
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(
    parts.reduce((total, part) => total + part.length, 0),
  );
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
