/**
 * README examples, verbatim. Every ```javascript block of README.md is
 * reproduced below between `README` markers and run against the package
 * source (the `import termstyle from '@oxog/termstyle'` line is hoisted to the
 * top of this file; the `require(...).default` form is run against the packed
 * archive by tests/package/readme.cjs). The drift guard at the bottom fails
 * when a README block changes without this file being updated.
 *
 * Colours are forced to level 3 (FORCE_COLOR=3), so the escape codes are the
 * true-colour ones. Output written to stdout (progress bar, spinner) and
 * console.log is captured. Lines marked `(test)` are test setup inside an
 * example, not part of it.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import termstyle from '../../src/index';
import { updateTerminalInfo } from '../../src/utils/terminal';

// vitest runs from the package root
const readmePath = resolve(process.cwd(), 'README.md');
const thisFile = resolve(process.cwd(), 'tests/readme/readme-examples.test.ts');

const E = '\u001B[';
const savedEnv = { FORCE_COLOR: process.env.FORCE_COLOR, DEBUG: process.env.DEBUG };

let logs: unknown[][];
let stdout: string[];

beforeAll(() => {
  process.env.FORCE_COLOR = '3';
  updateTerminalInfo();
});

afterAll(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  updateTerminalInfo();
});

beforeEach(() => {
  logs = [];
  stdout = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    logs.push(args);
  });
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
    stdout.push(String(chunk));
    return true;
  });
});

afterEach(() => {
  vi.useRealTimers();
});

const plain = (value: unknown) => termstyle.strip(String(value));

describe('README examples (FORCE_COLOR=3)', () => {
  it('Quick Start', () => {
    // README:begin
    // or with ES modules

    // Basic colors
    console.log(termstyle.red('Error message'));
    console.log(termstyle.green('Success message'));
    console.log(termstyle.blue('Info message'));

    // Styles
    console.log(termstyle.bold('Bold text'));
    console.log(termstyle.italic('Italic text'));
    console.log(termstyle.underline('Underlined text'));

    // Chaining
    console.log(termstyle.red.bold('Bold red text'));
    console.log(termstyle.blue.underline.italic('Blue underlined italic'));

    // Background colors
    console.log(termstyle.bgRed.white('White text on red background'));
    console.log(termstyle.bgGreen.black('Black text on green background'));
    // README:end
    expect(logs).toEqual([
      [`${E}31mError message${E}39m`],
      [`${E}32mSuccess message${E}39m`],
      [`${E}34mInfo message${E}39m`],
      [`${E}1mBold text${E}22m`],
      [`${E}3mItalic text${E}23m`],
      [`${E}4mUnderlined text${E}24m`],
      [`${E}31m${E}1mBold red text${E}22m${E}39m`],
      [`${E}34m${E}4m${E}3mBlue underlined italic${E}23m${E}24m${E}39m`],
      [`${E}41m${E}37mWhite text on red background${E}39m${E}49m`],
      [`${E}42m${E}30mBlack text on green background${E}39m${E}49m`],
    ]);
  });

  it('Basic Colors', () => {
    // README:begin
    // Foreground colors
    termstyle.black('Black text')
    termstyle.red('Red text')
    termstyle.green('Green text')
    termstyle.yellow('Yellow text')
    termstyle.blue('Blue text')
    termstyle.magenta('Magenta text')
    termstyle.cyan('Cyan text')
    termstyle.white('White text')
    termstyle.gray('Gray text')

    // Background colors
    termstyle.bgBlack('Text on black background')
    termstyle.bgRed('Text on red background')
    termstyle.bgGreen('Text on green background')
    termstyle.bgYellow('Text on yellow background')
    termstyle.bgBlue('Text on blue background')
    termstyle.bgMagenta('Text on magenta background')
    termstyle.bgCyan('Text on cyan background')
    termstyle.bgWhite('Text on white background')
    termstyle.bgGray('Text on gray background')
    // README:end
    const fg = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'] as const;
    fg.forEach((name, i) => {
      expect(termstyle[name]('x')).toBe(`${E}${30 + i}mx${E}39m`);
      const bg = `bg${name[0]?.toUpperCase()}${name.slice(1)}` as 'bgRed';
      expect(termstyle[bg]('x')).toBe(`${E}${40 + i}mx${E}49m`);
    });
    expect(termstyle.gray('x')).toBe(`${E}90mx${E}39m`);
    expect(termstyle.bgGray('x')).toBe(`${E}100mx${E}49m`);
  });

  it('Advanced Colors', () => {
    const out: string[] = [];
    const record = (value: string) => out.push(value);
    // README:begin
    // Hex colors
    termstyle.hex('#ff6b35')('Orange text')
    termstyle.bgHex('#4ecdc4')('Text on teal background')

    // RGB colors
    termstyle.rgb(255, 107, 53)('RGB orange text')
    termstyle.bgRgb(78, 205, 196)('Text on RGB teal background')

    // ANSI 256 colors (0-255)
    termstyle.color(196)('ANSI 256 red')
    termstyle.bgColor(46)('Text on ANSI 256 green background')
    // README:end
    record(termstyle.hex('#ff6b35')('Orange text'));
    record(termstyle.bgHex('#4ecdc4')('Text on teal background'));
    record(termstyle.rgb(255, 107, 53)('RGB orange text'));
    record(termstyle.bgRgb(78, 205, 196)('Text on RGB teal background'));
    record(termstyle.color(196)('ANSI 256 red'));
    record(termstyle.bgColor(46)('Text on ANSI 256 green background'));
    expect(out).toEqual([
      `${E}38;2;255;107;53mOrange text${E}39m`,
      `${E}48;2;78;205;196mText on teal background${E}49m`,
      `${E}38;2;255;107;53mRGB orange text${E}39m`,
      `${E}48;2;78;205;196mText on RGB teal background${E}49m`,
      `${E}38;5;196mANSI 256 red${E}39m`,
      `${E}48;5;46mText on ANSI 256 green background${E}49m`,
    ]);
  });

  it('Text Styles', () => {
    // README:begin
    termstyle.bold('Bold text')
    termstyle.dim('Dim text')
    termstyle.italic('Italic text')
    termstyle.underline('Underlined text')
    termstyle.inverse('Inverse text')
    termstyle.hidden('Hidden text')
    termstyle.strikethrough('Strikethrough text')

    // Combine multiple styles
    termstyle.bold.italic.underline('Bold, italic, and underlined')
    termstyle.red.bgYellow.bold('Bold red text on yellow background')
    // README:end
    expect(termstyle.dim('x')).toBe(`${E}2mx${E}22m`);
    expect(termstyle.inverse('x')).toBe(`${E}7mx${E}27m`);
    expect(termstyle.hidden('x')).toBe(`${E}8mx${E}28m`);
    expect(termstyle.strikethrough('x')).toBe(`${E}9mx${E}29m`);
    expect(termstyle.bold.italic.underline('x')).toBe(`${E}1m${E}3m${E}4mx${E}24m${E}23m${E}22m`);
    expect(termstyle.red.bgYellow.bold('x')).toBe(`${E}31m${E}43m${E}1mx${E}22m${E}49m${E}39m`);
  });

  it('Gradient Text', () => {
    // README:begin
    // Rainbow gradient
    termstyle.rainbow('Rainbow colored text')

    // Custom gradient
    termstyle.gradient('Gradient text', ['red', 'yellow', 'green'])

    // Hex gradient
    termstyle.gradient('Smooth gradient', ['#ff0000', '#00ff00', '#0000ff'])
    // README:end
    const rainbow = termstyle.rainbow('Rainbow colored text');
    const custom = termstyle.gradient('Gradient text', ['red', 'yellow', 'green']);
    const hex = termstyle.gradient('Smooth gradient', ['#ff0000', '#00ff00', '#0000ff']);
    expect(plain(rainbow)).toBe('Rainbow colored text');
    expect(plain(custom)).toBe('Gradient text');
    expect(plain(hex)).toBe('Smooth gradient');
    // one true colour per visible character; the hex gradient starts red and ends blue
    expect(hex.startsWith(`${E}38;2;255;0;0mS`)).toBe(true);
    expect(hex).toContain(`${E}38;2;0;255;0mg`); // the middle stop
    expect(new Set(String(rainbow).match(/38;2;\d+;\d+;\d+/g)).size).toBeGreaterThan(5);
  });

  it('Box Drawing', () => {
    // README:begin
    // Simple box
    const simple = // (test)
    termstyle.box('Hello World')
    // ┌───────────┐
    // │Hello World│
    // └───────────┘

    // Customized box
    const custom = // (test)
    termstyle.box('Important Message', {
      padding: 1,
      margin: 1,
      borderStyle: 'double',
      borderColor: 'blue',
      align: 'center'
    })
    // README:end
    expect(simple).toBe(['┌───────────┐', '│Hello World│', '└───────────┘'].join('\n'));
    expect(plain(custom).split('\n')).toEqual([
      '',
      ' ╔═══════════════════╗',
      ' ║                   ║',
      ' ║ Important Message ║',
      ' ║                   ║',
      ' ╚═══════════════════╝',
      '',
    ]);
    expect(custom).toContain(`${E}34m╔`);
  });

  it('Progress Bars', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    // README:begin
    // Create a progress bar
    const progressBar = termstyle.progressBar({
      total: 100,
      width: 40,
      complete: '█',
      incomplete: '░'
    });
    vi.advanceTimersByTime(1000); // (test) one second later

    // Update progress (redraws the bar in place on the stream, stdout by default)
    progressBar.update(25);  // 25%
    expect(stdout.join('')).toContain(`\r${E}2K${'█'.repeat(10)}${'░'.repeat(30)} 25%`); // (test)

    // Get the rendered line as a string instead
    console.log(progressBar.getRenderString());
    // ██████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 25% 0:03   (default format ':bar :percent :etas';
    // 0:03 is the ETA one second after the start; it stays blank until time has passed)

    progressBar.complete();  // final render, newline, cursor shown again

    // Simple progress bar
    console.log(termstyle.bar(50, 100, { width: 20 }));
    // ██████████░░░░░░░░░░
    // README:end
    vi.useRealTimers();
    expect(logs).toEqual([
      [`${'█'.repeat(10)}${'░'.repeat(30)} 25% 0:03`],
      ['██████████░░░░░░░░░░'],
    ]);
    const written = stdout.join('');
    // complete(): final render, then the newline (cursor codes are only written on a TTY)
    expect(written.endsWith(`\r${E}2K${'█'.repeat(40)} 100% \n`)).toBe(true);
  });

  it('Progress Bars: the ETA is blank while no time has passed', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const sink = { write: () => true, writable: true } as unknown as NodeJS.WriteStream;
      const bar = termstyle.progressBar({ total: 100, width: 40, stream: sink });
      bar.update(25);
      expect(bar.getRenderString()).toBe(`${'█'.repeat(10)}${'░'.repeat(30)} 25% `);
      vi.advanceTimersByTime(30_000);
      expect(bar.getRenderString()).toBe(`${'█'.repeat(10)}${'░'.repeat(30)} 25% 1:30`);
      bar.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it('Spinners (stdout is not a TTY: only the final line)', () => {
    // README:begin
    // Create a spinner
    const spinner = termstyle.spinner('Loading...');
    spinner.start();

    // Update text
    spinner.text = 'Processing...';

    // Stop with success
    spinner.succeed('Complete!');

    // Different spinner styles
    const customSpinner = termstyle.spinner({
      text: 'Loading',
      spinner: 'dots2', // dots, line, circle, etc.
      color: 'cyan'
    });
    expect(customSpinner.isSpinning).toBe(true); // (test)
    customSpinner.stop();
    // README:end
    expect(spinner.text).toBe('Processing...');
    expect(customSpinner.isSpinning).toBe(false);
    expect(stdout).toEqual(['✓ Complete!\n']);
  });

  it('Spinners on a TTY animate and restore the cursor', () => {
    vi.useFakeTimers();
    const isTTY = Object.getOwnPropertyDescriptor(process.stdout, 'isTTY');
    Object.defineProperty(process.stdout, 'isTTY', { value: true, configurable: true });
    try {
      const spinner = termstyle.spinner('Loading...');
      vi.advanceTimersByTime(250);
      spinner.text = 'Processing...';
      vi.advanceTimersByTime(100);
      spinner.succeed('Complete!');
      const written = stdout.join('');
      expect(written).toContain(`${E}?25l`); // cursor hidden while spinning
      expect(written).toContain(' Loading...');
      expect(written).toContain(' Processing...');
      expect(written.endsWith(`\r${E}2K✓ Complete!\n${E}?25h`)).toBe(true);
    } finally {
      if (isTTY) Object.defineProperty(process.stdout, 'isTTY', isTTY);
      else delete (process.stdout as { isTTY?: boolean }).isTTY;
      vi.useRealTimers();
    }
  });

  it('Conditional Formatting', () => {
    delete process.env.DEBUG;
    // README:begin
    // Conditional styling
    const isError = true;
    console.log(
      termstyle.conditional(isError).red('Error occurred')
    );

    // Conditional chains
    const debug = // (test)
    termstyle.conditional(process.env.DEBUG).gray('Debug info')

    // Status formatters
    const status = termstyle.createStatusFormatter();
    console.log(status.success('Operation completed'));
    console.log(status.error('Operation failed'));
    console.log(status.warning('Please review'));
    console.log(status.info('For your information'));
    // README:end
    expect(debug).toBe('Debug info'); // DEBUG unset: no style
    process.env.DEBUG = '1';
    expect(termstyle.conditional(process.env.DEBUG).gray('Debug info')).toBe(
      `${E}90mDebug info${E}39m`
    );
    expect(logs.map((args) => plain(args[0]))).toEqual([
      'Error occurred',
      '✓ Operation completed',
      '✗ Operation failed',
      '⚠ Please review',
      'ℹ For your information',
    ]);
    expect(logs[0]).toEqual([`${E}31mError occurred${E}39m`]);
  });

  it('Template Literals', () => {
    // README:begin
    // Template literal support
    const name = 'World';
    console.log(termstyle.red`Hello ${name}!`);

    // Complex templates
    const user = 'John';
    const score = 95;
    console.log(
      termstyle.template`User ${termstyle.green(user)} achieved ${
        termstyle.yellow.bold(`${score}%`)
      } success rate!`
    );
    // README:end
    expect(logs).toEqual([
      [`${E}31mHello World!${E}39m`],
      [
        `User ${E}32mJohn${E}39m achieved ${E}33m${E}1m95%${E}22m${E}39m success rate!`,
      ],
    ]);
  });

  it('Themes', () => {
    // README:begin
    // Use built-in themes: default, dark, ocean, forest
    const theme = termstyle.themes.ocean;
    expect(theme?.name).toBe('ocean'); // (test)

    // Create a custom theme (registers it and makes it current)
    const customTheme = new termstyle.ThemeManager();
    customTheme.create('myTheme', {
      primary: '#007acc',
      success: '#4caf50',
      error: '#f44336',
      warning: '#ff9800'
    });

    // Apply theme colors
    const colors = customTheme.applyTheme();
    // @ts-expect-error noUncheckedIndexedAccess: applyTheme() returns a Record // (test)
    console.log(colors.primary('Primary text'));
    // @ts-expect-error noUncheckedIndexedAccess: applyTheme() returns a Record // (test)
    console.log(colors.success('Success message'));
    // README:end
    expect(Object.keys(termstyle.themes)).toEqual(['default', 'dark', 'ocean', 'forest']);
    expect(customTheme.getCurrentTheme()).toBe('myTheme');
    expect(logs).toEqual([
      [`${E}38;2;0;122;204mPrimary text${E}39m`],
      [`${E}38;2;76;175;80mSuccess message${E}39m`],
    ]);
  });

  it('Utilities', () => {
    // README:begin
    // Strip ANSI codes
    const styled = termstyle.red.bold('Styled text');
    const plain = termstyle.strip(styled);
    console.log(plain); // 'Styled text'

    // Display width (ANSI codes count as 0, CJK characters and emoji as 2)
    const width = // (test)
    termstyle.stringWidth('日本😀'); // 6

    // Check color support
    console.log(termstyle.supportsColor); // true/false
    console.log(termstyle.level); // 0, 1, 2, or 3

    // Get terminal info
    const info = termstyle.getTerminalInfo();
    console.log(info);
    // {
    //   supportsColor: true,
    //   colorLevel: 3,
    //   isTTY: true,
    //   isCI: false,
    //   width: 120,
    //   height: 30,
    //   columns: 120,   // COLUMNS env var, then 80, when stdout is not a TTY
    //   rows: 30        // LINES env var, then 24, when stdout is not a TTY
    // }
    // README:end
    expect(width).toBe(6);
    expect(termstyle.stringWidth(termstyle.red('日本😀'))).toBe(6);
    expect(logs.slice(0, 3)).toEqual([['Styled text'], [true], [3]]);
    expect(Object.keys(info)).toEqual([
      'supportsColor',
      'colorLevel',
      'isTTY',
      'isCI',
      'width',
      'height',
      'columns',
      'rows',
    ]);
    expect(info).toMatchObject({ supportsColor: true, colorLevel: 3 });
    expect(logs[3]).toEqual([info]);
  });

  it('Utilities: columns and rows fall back to COLUMNS / LINES, then 80 x 24, off a TTY', () => {
    const saved = { COLUMNS: process.env.COLUMNS, LINES: process.env.LINES };
    const isTTY = Object.getOwnPropertyDescriptor(process.stdout, 'isTTY');
    Object.defineProperty(process.stdout, 'isTTY', { value: false, configurable: true });
    try {
      process.env.COLUMNS = '132';
      process.env.LINES = '50';
      updateTerminalInfo();
      expect(termstyle.getTerminalInfo()).toMatchObject({ isTTY: false, columns: 132, rows: 50 });
      delete process.env.COLUMNS;
      delete process.env.LINES;
      updateTerminalInfo();
      expect(termstyle.getTerminalInfo()).toMatchObject({ isTTY: false, columns: 80, rows: 24 });
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      if (isTTY) Object.defineProperty(process.stdout, 'isTTY', isTTY);
      else delete (process.stdout as { isTTY?: boolean }).isTTY;
      updateTerminalInfo();
    }
  });

  it('Create Custom Formatter', () => {
    // README:begin
    // Create a custom formatter instance
    const myStyle = termstyle.create({ force: true });

    // Log formatter
    const logger = termstyle.createLogFormatter({
      timestamp: true,
      usePrefix: true,
      minLevel: 'debug' // default 'info': lower levels return null
    });

    console.log(logger.info('Information message'));
    console.log(logger.warn('Warning message'));
    console.log(logger.error('Error message'));
    console.log(logger.debug('Debug message'));
    // README:end
    expect(myStyle.red('x')).toBe(`${E}31mx${E}39m`);
    const lines = logs.map((args) => plain(args[0]));
    const stamp = String.raw`\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\]`;
    expect(lines).toEqual([
      expect.stringMatching(new RegExp(`^${stamp} ℹ️ \\[INFO\\] Information message$`)),
      expect.stringMatching(new RegExp(`^${stamp} ⚠️ \\[WARN\\] Warning message$`)),
      expect.stringMatching(new RegExp(`^${stamp} ❌ \\[ERROR\\] Error message$`)),
      expect.stringMatching(new RegExp(`^${stamp} 🐛 \\[DEBUG\\] Debug message$`)),
    ]);
    expect(termstyle.createLogFormatter().debug('Debug message')).toBeNull();
  });

  it('Method Chaining', () => {
    const isProduction = true;
    // README:begin
    // Complex chaining
    const complex = // (test)
    termstyle
      .red
      .bgYellow
      .bold
      .underline
      .italic('Complex styled text');

    // Conditional chaining
    const productionError = termstyle.conditional(isProduction).red('Production error!');
    console.log(productionError);
    // README:end
    expect(complex).toBe(
      `${E}31m${E}43m${E}1m${E}4m${E}3mComplex styled text${E}23m${E}24m${E}22m${E}49m${E}39m`
    );
    expect(logs).toEqual([[`${E}31mProduction error!${E}39m`]]);
  });

  it('Performance', () => {
    // README:begin
    // Efficient for loops
    const styled = termstyle.red.bold;
    for (let i = 0; i < 1000; i++) {
      console.log(styled(`Item ${i}`));
    }
    // README:end
    expect(logs).toHaveLength(1000);
    expect(logs[999]).toEqual([`${E}31m${E}1mItem 999${E}22m${E}39m`]);
  });
});

function readmeBlocks(): string[] {
  const readme = readFileSync(readmePath, 'utf8');
  return [...readme.matchAll(/```(?:ts|typescript|js|javascript)\n([\s\S]*?)```/g)].map(
    (m) => m[1] as string
  );
}

describe('README module loading', () => {
  it('the Quick Start shows both entry points; the CommonJS one is run by tests/package/readme.cjs', () => {
    const quickStart = readmeBlocks()[0] ?? '';
    expect(quickStart.split('\n').slice(0, 3)).toEqual([
      "const termstyle = require('@oxog/termstyle').default;",
      '// or with ES modules',
      "import termstyle from '@oxog/termstyle';",
    ]);
    const cjs = readFileSync(resolve(process.cwd(), 'tests/package/readme.cjs'), 'utf8');
    expect(cjs).toContain("const pkg = require('@oxog/termstyle');\nconst termstyle = pkg.default;");
  });
});

describe('README drift guard', () => {
  it('every README example is reproduced verbatim in this file', () => {
    const source = readFileSync(thisFile, 'utf8');
    const normalize = (code: string) => code.replace(/\s+/g, ' ').trim();
    // lines marked "(test)" are setup inside an example, not part of it
    const reproduced = [...source.matchAll(/\/\/ README:begin\n([\s\S]*?)\/\/ README:end/g)].map(
      (m) => normalize((m[1] as string).replace(/^.*\/\/ \(test\).*\n/gm, ''))
    );
    const blocks = readmeBlocks();
    for (const block of blocks) {
      // module loading lines are checked above
      const code = normalize(block.replace(/^(?:import .*|const \w+ = require\(.*)\n/gm, ''));
      expect(reproduced, code.slice(0, 60)).toContain(code);
    }
    expect(blocks).toHaveLength(15);
    expect(reproduced).toHaveLength(15);
  });
});
