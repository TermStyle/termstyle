import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  // ESM dist/index.js (+ index.d.ts) and CommonJS dist/index.cjs (+ index.d.cts).
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  minify: true,
  sourcemap: true,
  splitting: false,
  shims: true,
  external: [],
  // Keep the syntax level of the 1.x builds.
  target: 'node14',
  platform: 'node',
  // Minification would otherwise rename classes (e.g. TermStyleError.name).
  keepNames: true,
  env: {
    NODE_ENV: 'production'
  }
});
