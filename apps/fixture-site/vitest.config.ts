import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'fixture-site',
    include: ['src/**/*.test.ts'],
  },
});
