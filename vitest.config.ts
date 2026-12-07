import { defineConfig } from 'vitest/config';

// Plain Vitest in a Node environment: these specs cover the framework-light
// logic (retry behaviour, error messages, the server-status signal). They
// don't render components, so no DOM or Angular TestBed is needed.
export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    setupFiles: ['src/test-setup.ts'],
  },
});
