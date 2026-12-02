// Runs the README examples against the installed archive (CommonJS entry).
process.env.FORCE_COLOR = '3';
const assert = require('node:assert/strict');
const pkg = require('@oxog/termstyle');
const termstyle = pkg.default;
const E = '\u001B[';

assert.equal(termstyle.red('Error message'), `${E}31mError message${E}39m`);
assert.equal(termstyle.red.bold('x'), `${E}31m${E}1mx${E}22m${E}39m`);
assert.equal(termstyle.hex('#ff6b35')('x'), `${E}38;2;255;107;53mx${E}39m`);
// Nested styles keep the outer colour after the inner one closes
assert.equal(
  termstyle.red(`a ${termstyle.blue('b')} c`),
  `${E}31ma ${E}34mb${E}39m${E}31m c${E}39m`
);
assert.equal(termstyle.strip(termstyle.red.bold('Styled text')), 'Styled text');
assert.equal(termstyle.level, 3);
assert.equal(termstyle.supportsColor, true);

assert.equal(
  termstyle.box('Hello World'),
  ['┌───────────┐', '│Hello World│', '└───────────┘'].join('\n')
);
assert.equal(termstyle.box('ab\n日本'), ['┌────┐', '│ab  │', '│日本│', '└────┘'].join('\n'));
assert.equal(termstyle.stringWidth('日本😀'), 6);

const bar = termstyle.progressBar({
  total: 100,
  width: 40,
  stream: { write: () => true, writable: true }
});
bar.update(25);
assert.match(bar.getRenderString(), /^█{10}░{30} 25%/);
bar.dispose();
assert.equal(termstyle.bar(50, 100, { width: 20 }), '█'.repeat(10) + '░'.repeat(10));

const spinner = termstyle.spinner({ text: 'Loading', spinner: 'dots2' });
spinner.text = 'Processing...';
assert.equal(spinner.text, 'Processing...');
spinner.stop();

assert.equal(termstyle.conditional(true).red('x'), `${E}31mx${E}39m`);
assert.equal(termstyle.conditional(false).red('x'), 'x');
assert.equal(termstyle.themes.ocean.name, 'ocean');
const manager = new termstyle.ThemeManager();
manager.create('myTheme', { primary: '#007acc' });
assert.equal(manager.applyTheme().primary('x'), `${E}38;2;0;122;204mx${E}39m`);
assert.equal(termstyle.template`{red}x{/red}`, `${E}31mx${E}39m`);

console.log('README examples (CJS) ok');
