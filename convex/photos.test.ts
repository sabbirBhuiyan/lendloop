import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api, internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import * as fixtures from './lib/imageFile.fixtures';
import { createPerson, newTest, sampleTool, type Person } from './test.setup';

const APP_ORIGIN = 'http://localhost:3000';
const NOW = new Date('2026-06-10T12:00:00Z');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

type T = ReturnType<typeof newTest>;

function post(
  who: Person | T,
  body: Uint8Array<ArrayBuffer>,
  type = 'image/jpeg',
  headers: Record<string, string> = {},
) {
  const client = 'as' in who ? who.as : who;
  return client.fetch('/photos', {
    method: 'POST',
    headers: { 'content-type': type, origin: APP_ORIGIN, ...headers },
    body,
  });
}

async function upload(
  person: Person,
  body = fixtures.photoJpeg,
  type = 'image/jpeg',
) {
  const response = await post(person, body, type);
  expect(response.status).toBe(201);
  const { photoId } = (await response.json()) as { photoId: Id<'toolPhotos'> };
  return photoId;
}

async function errorOf(response: Response) {
  return ((await response.json()) as { error: { code: string } }).error.code;
}

const storedFiles = (t: T) =>
  t.run((ctx) => ctx.db.system.query('_storage').collect());

// A JPEG that reads as `width` x `height`: the server checks structure, not pixels.
function jpegOfSize(width: number, height: number): Uint8Array<ArrayBuffer> {
  const sof = [
    0xff,
    0xc0,
    0,
    11,
    8,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255,
    1,
    1,
    0x11,
    0,
  ];
  const sos = [0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0];
  return Uint8Array.from([0xff, 0xd8, ...sof, ...sos, 1, 2, 3, 0xff, 0xd9]);
}

describe('photo uploads', () => {
  it('stores only a cleaned copy, owned by the uploader and not yet on a listing', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const photoId = await upload(maya);

    const stored = await t.run(async (ctx) => {
      const photo = await ctx.db.get('toolPhotos', photoId);
      const blob = await ctx.storage.get(photo!.storageId);
      return { photo, type: blob!.type, text: await blob!.text() };
    });
    expect(stored.photo).toMatchObject({
      ownerId: maya.id,
      width: 400,
      height: 300,
    });
    expect(stored.photo?.toolId).toBeUndefined();
    expect(stored.type).toBe('image/jpeg');
    // The fixture carries GPS, a camera make and a name; none of it is kept.
    expect(String.fromCharCode(...fixtures.photoJpeg)).toContain(
      'Robin Example',
    );
    for (const leftover of ['Exif', 'PhoneCo', 'Robin Example']) {
      expect(stored.text).not.toContain(leftover);
    }
    expect(await storedFiles(t)).toHaveLength(1);

    await upload(maya, fixtures.photoWebp, 'image/webp');
    expect(await storedFiles(t)).toHaveLength(2);
  });

  it('refuses a signed-out upload, and stores nothing', async () => {
    const t = newTest();
    const response = await post(t, fixtures.photoJpeg);
    expect(response.status).toBe(401);
    expect(await errorOf(response)).toBe('UNAUTHENTICATED');
    expect(await storedFiles(t)).toEqual([]);
  });

  it('refuses anything that is not really a JPEG or WebP, whatever its label', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const html = Uint8Array.from(
      '<html><script>alert(1)</script></html>',
      (c) => c.charCodeAt(0),
    );
    for (const [body, type] of [
      [html, 'image/jpeg'],
      [fixtures.photoJpeg, 'image/svg+xml'],
      [fixtures.photoJpeg, 'text/html'],
      // A real WebP labelled JPEG: the label must match the bytes.
      [fixtures.photoWebp, 'image/jpeg'],
    ] as const) {
      const response = await post(maya, body, type);
      expect(response.status, type).toBe(415);
    }
    expect(await storedFiles(t)).toEqual([]);
  });

  it('refuses files too big in bytes, too small or too large in pixels', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const huge = new Uint8Array(2_000_001);
    huge.set(fixtures.photoJpeg);
    expect((await post(maya, huge)).status).toBe(413);
    // Said so up front: refused before the body is read.
    expect(
      (
        await post(maya, fixtures.photoJpeg, 'image/jpeg', {
          'content-length': '5000000',
        })
      ).status,
    ).toBe(413);
    expect((await post(maya, fixtures.jpeg)).status).toBe(422); // 32 x 24
    expect((await post(maya, jpegOfSize(3000, 2000))).status).toBe(422);
    expect((await post(maya, jpegOfSize(800, 600))).status).toBe(201);
    expect(await storedFiles(t)).toHaveLength(1);
  });

  it('answers only the app: other sites are refused, preflight included', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const ok = await post(maya, fixtures.photoJpeg);
    expect(ok.headers.get('access-control-allow-origin')).toBe(APP_ORIGIN);

    const evil = await post(maya, fixtures.photoJpeg, 'image/jpeg', {
      origin: 'https://evil.example',
    });
    expect(evil.status).toBe(403);
    expect(evil.headers.get('access-control-allow-origin')).toBeNull();

    const preflight = (origin: string) =>
      t.fetch('/photos', { method: 'OPTIONS', headers: { origin } });
    const fromApp = await preflight(APP_ORIGIN);
    expect(fromApp.status).toBe(204);
    expect(fromApp.headers.get('access-control-allow-origin')).toBe(APP_ORIGIN);
    expect(fromApp.headers.get('access-control-allow-headers')).toBe(
      'authorization, content-type',
    );
    const fromElsewhere = await preflight('https://evil.example');
    expect(fromElsewhere.status).toBe(403);
    expect(fromElsewhere.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('caps unsaved uploads, and rate-limits uploading', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const first = [];
    for (let i = 0; i < 6; i++) first.push(await upload(maya));
    const full = await post(maya, fixtures.photoJpeg);
    expect(full.status).toBe(409);
    expect(await errorOf(full)).toBe('LIMIT_REACHED');

    // Discarding makes room, but the upload rate still catches up with her.
    for (const photoId of first)
      await maya.as.mutation(api.photos.discard, { photoId });
    for (let i = 0; i < 6; i++) {
      await maya.as.mutation(api.photos.discard, {
        photoId: await upload(maya),
      });
    }
    const tooFast = await post(maya, fixtures.photoJpeg);
    expect(tooFast.status).toBe(429);
    expect(await errorOf(tooFast)).toBe('RATE_LIMITED');
    expect(await storedFiles(t)).toEqual([]);
  });

  it('discards only your own unsaved upload', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const sam = await createPerson(t, 'Sam');
    const loose = await upload(maya);
    const onListing = await upload(maya);
    await maya.as.mutation(api.tools.create, {
      ...sampleTool,
      photoIds: [onListing],
    });

    await sam.as.mutation(api.photos.discard, { photoId: loose });
    await maya.as.mutation(api.photos.discard, { photoId: onListing });
    expect(await storedFiles(t)).toHaveLength(2);

    await maya.as.mutation(api.photos.discard, { photoId: loose });
    expect(await t.run((ctx) => ctx.db.get('toolPhotos', loose))).toBeNull();
    expect(await storedFiles(t)).toHaveLength(1);
  });
});

describe('photos on listings', () => {
  it('shows a listing’s photos in order to signed-in neighbours, never on the public page', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const sam = await createPerson(t, 'Sam');
    const wide = await upload(maya);
    const second = await upload(maya, fixtures.photoWebp, 'image/webp');
    await maya.as.mutation(api.tools.create, {
      ...sampleTool,
      photoIds: [second, wide],
    });

    const [tool] = await sam.as.query(api.tools.listBoard, {});
    expect(tool?.photos).toHaveLength(2);
    // No ids for other neighbours: only what it takes to show them.
    for (const photo of tool!.photos) {
      expect(Object.keys(photo).sort()).toEqual(['height', 'url', 'width']);
      expect(photo.url).toMatch(
        /^http:\/\/convex\.test\/photos\/[0-9a-f-]{36}$/,
      );
    }
    const [mine] = await maya.as.query(api.tools.listMine, {});
    expect(mine?.photos.map((photo) => photo._id)).toEqual([second, wide]);

    expect(await t.query(api.tools.listPublic, {})).toEqual([
      { name: 'Cordless drill', category: 'power_tools' },
    ]);
  });

  it('serves a photo only while it is on a listing, briefly cacheable', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const get = (path: string) => t.fetch(path, { method: 'GET' });
    const pathOf = (url: string) => new URL(url).pathname;

    const photoId = await upload(maya);
    const key = await t.run(
      async (ctx) => (await ctx.db.get('toolPhotos', photoId))!.key,
    );
    // Unsaved: not even the uploader's to fetch (the form previews it locally).
    expect((await get(`/photos/${key}`)).status).toBe(404);

    const toolId = await maya.as.mutation(api.tools.create, {
      ...sampleTool,
      photoIds: [photoId],
    });
    const [tool] = await maya.as.query(api.tools.listBoard, {});
    const path = pathOf(tool!.photos[0]!.url);
    expect(path).toBe(`/photos/${key}`);

    const served = await get(path);
    expect(served.status).toBe(200);
    expect(served.headers.get('content-type')).toBe('image/jpeg');
    expect(served.headers.get('cache-control')).toBe('public, max-age=3600');
    expect(served.headers.get('x-content-type-options')).toBe('nosniff');
    expect(served.headers.get('cross-origin-resource-policy')).toBe(
      'same-origin',
    );
    const bytes = new Uint8Array(await served.arrayBuffer());
    expect(bytes.slice(0, 2)).toEqual(Uint8Array.of(0xff, 0xd8));
    expect(String.fromCharCode(...bytes)).not.toContain('Robin Example');

    for (const unknown of [
      `/photos/${crypto.randomUUID()}`,
      '/photos/not-a-key',
      `/photos/${key}/../x`,
    ]) {
      expect((await get(unknown)).status, unknown).toBe(404);
    }

    await maya.as.mutation(api.tools.remove, { toolId });
    expect((await get(path)).status).toBe(404);
  });

  it('shows the cover on both sides of a loan', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const sam = await createPerson(t, 'Sam');
    const cover = await upload(maya, fixtures.photoWebp, 'image/webp');
    const toolId = await maya.as.mutation(api.tools.create, {
      ...sampleTool,
      photoIds: [cover, await upload(maya)],
    });
    await sam.as.mutation(api.loans.request, {
      toolId,
      startDate: '2026-06-14',
      endDate: '2026-06-15',
    });
    const [board] = await sam.as.query(api.tools.listBoard, {});
    const [mine] = await sam.as.query(api.loans.listMine, {});
    const [incoming] = await maya.as.query(api.loans.listIncoming, {});
    expect(mine?.tool?.cover).toEqual(board?.photos[0]);
    expect(incoming?.tool?.cover).toEqual(board?.photos[0]);
    expect(mine?.tool?.cover).toMatchObject({ width: 400, height: 300 });
  });

  it('attaches only your own unsaved uploads, at most three, each once', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const sam = await createPerson(t, 'Sam');
    const mayas = [
      await upload(maya),
      await upload(maya),
      await upload(maya),
      await upload(maya),
    ];

    await expect(
      sam.as.mutation(api.tools.create, {
        ...sampleTool,
        photoIds: [mayas[0]!],
      }),
    ).rejects.toThrow(/couldn’t be found/);
    await expect(
      maya.as.mutation(api.tools.create, { ...sampleTool, photoIds: mayas }),
    ).rejects.toThrow(/at most 3 photos/);
    await expect(
      maya.as.mutation(api.tools.create, {
        ...sampleTool,
        photoIds: [mayas[0]!, mayas[0]!],
      }),
    ).rejects.toThrow(/added twice/);

    // Already on one listing: can't be borrowed for another.
    await maya.as.mutation(api.tools.create, {
      ...sampleTool,
      photoIds: [mayas[0]!],
    });
    await expect(
      maya.as.mutation(api.tools.create, {
        ...sampleTool,
        photoIds: [mayas[0]!],
      }),
    ).rejects.toThrow(/couldn’t be found/);
    // The refused creates left nothing behind.
    expect(await maya.as.query(api.tools.listMine, {})).toHaveLength(1);
  });

  it('editing reorders and drops photos, and deletes the dropped files', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const [a, b, c] = [
      await upload(maya),
      await upload(maya),
      await upload(maya),
    ];
    const toolId = await maya.as.mutation(api.tools.create, {
      ...sampleTool,
      photoIds: [a, b, c],
    });

    await maya.as.mutation(api.tools.update, {
      toolId,
      ...sampleTool,
      photoIds: [c, a],
    });
    const ids = async () =>
      (await maya.as.query(api.tools.listMine, {}))[0]?.photos.map(
        (p) => p._id,
      );
    expect(await ids()).toEqual([c, a]);
    expect(await t.run((ctx) => ctx.db.get('toolPhotos', b))).toBeNull();
    expect(await storedFiles(t)).toHaveLength(2);

    // Leaving photoIds out keeps them as they are.
    await maya.as.mutation(api.tools.update, {
      toolId,
      ...sampleTool,
      name: 'Hammer drill',
    });
    expect(await ids()).toEqual([c, a]);
  });

  it('deleting or removing a listing deletes its photos', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const admin = await createPerson(t, 'Ada', { role: 'admin' });
    const own = await maya.as.mutation(api.tools.create, {
      ...sampleTool,
      photoIds: [await upload(maya), await upload(maya)],
    });
    const other = await maya.as.mutation(api.tools.create, {
      ...sampleTool,
      name: 'Ladder',
      photoIds: [await upload(maya)],
    });
    expect(await storedFiles(t)).toHaveLength(3);

    await maya.as.mutation(api.tools.remove, { toolId: own });
    expect(await storedFiles(t)).toHaveLength(1);
    await admin.as.mutation(api.admin.removeTool, {
      toolId: other,
      reason: 'Not a tool',
    });
    expect(await storedFiles(t)).toEqual([]);
    expect(await t.run((ctx) => ctx.db.query('toolPhotos').collect())).toEqual(
      [],
    );
  });

  it('sweeps uploads never saved to a listing after an hour', async () => {
    const t = newTest();
    const maya = await createPerson(t, 'Maya');
    const saved = await upload(maya);
    await maya.as.mutation(api.tools.create, {
      ...sampleTool,
      photoIds: [saved],
    });
    const abandoned = await upload(maya);

    vi.setSystemTime(new Date(NOW.getTime() + 30 * 60_000));
    const recent = await upload(maya);
    await t.mutation(internal.photos.sweepPending, {});
    expect(await storedFiles(t)).toHaveLength(3);

    vi.setSystemTime(new Date(NOW.getTime() + 61 * 60_000));
    await t.mutation(internal.photos.sweepPending, {});
    const left = await t.run((ctx) => ctx.db.query('toolPhotos').collect());
    expect(left.map((photo) => photo._id).sort()).toEqual(
      [saved, recent].sort(),
    );
    expect(
      await t.run((ctx) => ctx.db.get('toolPhotos', abandoned)),
    ).toBeNull();
    expect(await storedFiles(t)).toHaveLength(2);
  });
});
