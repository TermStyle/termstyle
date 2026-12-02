// ESM entry: default and named exports are the same objects as in CommonJS.
process.env.FORCE_COLOR = '3';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import termstyle, { Style, stripAnsi, gradient, rainbow, detectColorLevel } from '@oxog/termstyle';

const require = createRequire(import.meta.url);
const cjs = require('@oxog/termstyle');

assert.equal(termstyle.Style, Style);
assert.equal(typeof cjs.Style, 'function');
assert.equal(stripAnsi(rainbow('Rainbow colored text')), 'Rainbow colored text');
assert.equal(stripAnsi(gradient('Gradient text', ['red', 'yellow', 'green'])), 'Gradient text');
assert.equal(detectColorLevel({ env: { FORCE_COLOR: 'true' }, isTTY: false }), 1);
assert.equal(
  detectColorLevel({ env: { NO_COLOR: '', TERM: 'xterm' }, isTTY: true, platform: 'linux' }),
  1
);
console.log('README examples (ESM) ok');
