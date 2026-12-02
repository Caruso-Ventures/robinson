import { defineConfig } from 'vitest/config';

// Each workspace package with a vitest.config.ts is its own test project.
export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/fixture-site'],
  },
});
