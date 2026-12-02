import convexPlugin from '@convex-dev/eslint-plugin';
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import tseslint from 'typescript-eslint';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // Convex rules: explicit table ids, arg validators, no .filter in queries,
  // typed env instead of process.env, no Date.now()/Math.random in queries...
  ...convexPlugin.configs.recommended,
  {
    files: ['convex/**/*.ts'],
    rules: {
      '@convex-dev/require-access-control': 'error',
      '@convex-dev/import-wrong-runtime': 'error',
    },
  },
  {
    // Type-aware rules. An un-awaited ctx.db.patch or ctx.scheduler call is
    // a silent bug in Convex, so floating promises are errors.
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { fixStyle: 'inline-type-imports' },
      ],
    },
  },
  {
    files: ['convex/**/*.test.ts', 'convex/test.setup.ts'],
    rules: { '@convex-dev/no-process-env': 'off' },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'convex/_generated/**',
  ]),
]);
