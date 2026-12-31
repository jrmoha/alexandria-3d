import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, so the build works in any folder, such as GitHub Pages.
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    // Only stops tests that hang. All test files share the processor, so on a busy computer a good test can take over 5 seconds.
    testTimeout: 20_000,
  },
});
