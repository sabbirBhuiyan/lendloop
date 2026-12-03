import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Convex functions run in a V8 isolate; edge-runtime is the closest match.
    environment: 'edge-runtime',
    server: { deps: { inline: ['convex-test'] } },
    // Convex functions, plus the client's pure helpers (no DOM needed).
    include: ['convex/**/*.test.ts', 'src/**/*.test.ts'],
  },
});
