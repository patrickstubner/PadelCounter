import { readFileSync } from 'node:fs';
import { pluginReact } from '@rsbuild/plugin-react';
import { defineConfig } from '@rstest/core';

const appVersion = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version;

export default defineConfig({
  plugins: [pluginReact()],
  source: {
    define: {
      'import.meta.env.APP_VERSION': JSON.stringify(appVersion),
    },
  },
  testEnvironment: 'node',
  include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
});
