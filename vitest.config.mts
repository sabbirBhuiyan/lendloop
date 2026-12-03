import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const fromRoot = (path: string) =>
  fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  // The same aliases as tsconfig.json, so client helpers that import shared
  // Convex code (error codes, date rules) can be tested as they are.
  resolve: {
    alias: {
      '@convex': fromRoot('./convex'),
      '@': fromRoot('./src'),
    },
  },
  test: {
    // Convex functions run in a V8 isolate; edge-runtime is the closest match.
    environment: 'edge-runtime',
    server: { deps: { inline: ['convex-test'] } },
    // Convex functions, plus the client's pure helpers (no DOM needed).
    include: ['convex/**/*.test.ts', 'src/**/*.test.ts'],
  },
});
