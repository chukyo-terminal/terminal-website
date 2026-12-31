import { defineConfig } from 'vitest/config';


export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    include: ['src/**/*.test.ts'],
    env: {
      LOG_LEVEL: 'silent',
    },
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
