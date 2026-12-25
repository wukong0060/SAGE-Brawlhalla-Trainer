import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@sage-forge/core': here('./packages/core/src/index.ts'),
      '@sage-forge/content': here('./packages/content/src/index.ts'),
    },
  },
  test: {
    include: [
      'packages/core/test/**/*.test.ts',
      'packages/content/test/**/*.test.ts',
      'apps/web/src/**/*.test.ts',
      'apps/web/test/**/*.test.ts',
    ],
    environment: 'node',
  },
});
