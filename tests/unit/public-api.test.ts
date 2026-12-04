import { describe, it, expect, beforeAll, afterAll } from 'vitest';
/**
 * Behaviour of the documented public API (README examples), at a forced colour level.
 */
import termstyle, {
  Formatter,
  ThemeManager,
  themes,
  themeCreate,
  conditional,
  ConditionalFormatter,
  createLogFormatter,
  createStatusFormatter,
  conditionalColor,
  templateParse,
  createTemplateTag,
  gradient,
  rainbow,
  box,
  bar,
  progressBar,
  multiProgress,
  stringWidth,
  stripAnsi,
  detectColorLevel,
  Style
} from '../../src/index';
import { updateTerminalInfo } from '../../src/utils/terminal';

const ESC = '\u001B[';
const sink = () => {
  const chunks: string[] = [];
  return {
    chunks,
    stream: { write: (c: string) => (chunks.push(c), true), writable: true } as any
  };
};

let savedForce: string | undefined;
beforeAll(() => {
  savedForce = process.env.FORCE_COLOR;
  process.env.FORCE_COLOR = '3';
  updateTerminalInfo();
});
afterAll(() => {
  if (savedForce === undefined) delete process.env.FORCE_COLOR;
  else process.env.FORCE_COLOR = savedForce;
  updateTerminalInfo();
});

describe('README: colours and styles', () => {
  it('chains styles and colours', () => {
    expect(termstyle.red('Error')).toBe(`${ESC}31mError${ESC}39m`);
    expect(termstyle.red.bold('x')).toBe(`${ESC}31m${ESC}1mx${ESC}22m${ESC}39m`);
    expect(termstyle.bgRed.white('x')).toBe(`${ESC}41m${ESC}37mx${ESC}39m${ESC}49m`);
    expect(termstyle.hex('#ff6b35')('x')).toBe(`${ESC}38;2;255;107;53mx${ESC}39m`);
    expect(termstyle.bgHex('#4ecdc4')('x')).toBe(`${ESC}48;2;78;205;196mx${ESC}49m`);
    expect(termstyle.rgb(255, 107, 53)('x')).toBe(`${ESC}38;2;255;107;53mx${ESC}39m`);
    expect(termstyle.color(196)('x')).toBe(`${ESC}38;5;196mx${ESC}39m`);
    expect(termstyle.bgColor(46)('x')).toBe(`${ESC}48;5;46mx${ESC}49m`);
    expect(termstyle.red.blue('x')).toBe(`${ESC}34mx${ESC}39m`);
    for (const name of [
      'dim',
      'italic',
      'underline',
      'inverse',
      'hidden',
      'strikethrough',
      'gray',
      'grey',
      'bgGray'
    ] as const) {
      expect(stripAnsi((termstyle as any)[name]('x'))).toBe('x');
      expect((termstyle as any)[name]('x')).not.toBe('x');
    }
  });

  it('supports tagged templates and multiple arguments', () => {
    const name = 'World';
    expect(termstyle.red`Hello ${name}!`).toBe(`${ESC}31mHello World!${ESC}39m`);
    expect(termstyle.green('a', 'b')).toBe(`${ESC}32ma b${ESC}39m`);
    expect(termstyle()).toBe('');
    expect(termstyle.strip(termstyle.red.bold('Styled text'))).toBe('Styled text');
  });

  it('honours an explicit level of 0', () => {
    expect(Formatter.create({ level: 0 }).red('x')).toBe('x');
  });

  it('downsamples to 256 colours at level 2', () => {
    const f = Formatter.create({ level: 2 });
    expect(f.hex('#ff0000')('x')).toBe(`${ESC}38;5;196mx${ESC}39m`);
    expect(f.bgRgb(0, 0, 255)('x')).toBe(`${ESC}48;5;21mx${ESC}49m`);
    expect(f.color('ff0000')('x')).toBe(`${ESC}38;5;196mx${ESC}39m`);
  });

  it('downsamples bare hex and backgrounds at level 1', () => {
    const f = Formatter.create({ level: 1 });
    expect(f.color('00ff00')('x')).toBe(`${ESC}92mx${ESC}39m`);
    expect(f.bgHex('#ff0000')('x')).toBe(`${ESC}101mx${ESC}49m`);
    expect(f.color('red')('x')).toBe(`${ESC}31mx${ESC}39m`);
    expect(f.bgColor('blue')('x')).toBe(`${ESC}44mx${ESC}49m`);
  });

  it('ignores invalid colours instead of throwing', () => {
    expect(new Style([], [], { force: true }).color('not-a-colour').apply('x')).toBe('x');
  });

  it('closes styles before each line break and re-opens them after it', () => {
    expect(termstyle.bgRed('a\nb')).toBe(`${ESC}41ma${ESC}49m\n${ESC}41mb${ESC}49m`);
    expect(termstyle.red.underline('a\r\nb')).toBe(
      `${ESC}31m${ESC}4ma${ESC}24m${ESC}39m\r\n${ESC}31m${ESC}4mb${ESC}24m${ESC}39m`
    );
    // nested: the inner style is closed at the break too, the outer one continues
    expect(termstyle.red(`a${termstyle.bold('b\nc')}d`)).toBe(
      `${ESC}31ma${ESC}1mb${ESC}22m${ESC}39m\n${ESC}31m${ESC}1mc${ESC}22md${ESC}39m`
    );
    // a prefix added to each line stays unstyled
    const prefixed = termstyle
      .bgRed('a\nb')
      .split('\n')
      .map(line => `> ${line}`)
      .join('\n');
    expect(prefixed.split('\n')[1]!.startsWith(`> ${ESC}41m`)).toBe(true);
    expect(termstyle.red('ab')).toBe(`${ESC}31mab${ESC}39m`);
  });
});

describe('README: effects', () => {
  it('rainbow and gradient colour every visible character', () => {
    const out = rainbow('Rainbow');
    expect(stripAnsi(out)).toBe('Rainbow');
    expect(out.match(/38;2;/g)).toHaveLength(7);
    const g = gradient('Gradient text', ['red', 'yellow', 'green']);
    expect(stripAnsi(g)).toBe('Gradient text');
    expect(stripAnsi(gradient('Smooth', ['#ff0000', '#00ff00', '#0000ff']))).toBe('Smooth');
    expect(stripAnsi((gradient as any)(['red', 'blue'])('curried'))).toBe('curried');
    expect(stripAnsi((rainbow as any)()('curried'))).toBe('curried');
    expect(
      stripAnsi(gradient('hsv', ['red', 'blue'], { interpolation: 'bezier', hsvSpin: 'long' }))
    ).toBe('hsv');
    expect(stripAnsi((gradient as any).linear('lin', { from: 'red', to: 'blue' }))).toBe('lin');
    expect(gradient('one', ['red'])).toBe(`${ESC}38;2;255;0;0mone${ESC}39m`);
  });

  it('gradient picks codes for the current colour level', () => {
    process.env.FORCE_COLOR = '1';
    updateTerminalInfo();
    try {
      expect(gradient('ab', ['red', 'blue'])).toMatch(
        new RegExp(`^${ESC.replace('[', '\\[')}(3|9)\\dma`)
      );
    } finally {
      process.env.FORCE_COLOR = '3';
      updateTerminalInfo();
    }
  });

  it('draws the README box', () => {
    expect(box('Hello World')).toBe(['┌───────────┐', '│Hello World│', '└───────────┘'].join('\n'));
    const fancy = box('Important Message', {
      padding: 1,
      margin: 1,
      borderStyle: 'double',
      borderColor: 'blue',
      align: 'center'
    });
    const lines = stripAnsi(fancy).split('\n');
    expect(lines[0]).toBe('');
    expect(lines[1]).toBe(' ╔═══════════════════╗');
    expect(lines[3]).toBe(' ║ Important Message ║');
    expect(new Set(lines.slice(1, -1).map(l => stringWidth(l))).size).toBe(1);
  });

  it('draws titles, alignments and backgrounds', () => {
    for (const titleAlignment of ['left', 'center', 'right'] as const) {
      const out = stripAnsi(
        box('content here', { title: 'T', titleAlignment, borderStyle: 'round' })
      );
      const widths = out.split('\n').map(l => stringWidth(l));
      expect(new Set(widths).size).toBe(1);
    }
    const right = stripAnsi(box('a\nabc', { align: 'right', borderStyle: 'ascii' }));
    expect(right.split('\n')[1]).toBe('|  a|');
    const bg = box('x', { backgroundColor: 'red', borderStyle: 'bold' });
    expect(bg).toContain(`${ESC}41m`);
    const wrapped = stripAnsi(box('the quick brown fox', { width: 10 }));
    expect(wrapped.split('\n').every(l => stringWidth(l) === 10)).toBe(true);
  });

  it('keeps styled content from colouring the border of the next rows', () => {
    const red = new Style([], [], { level: 1 }).red;
    const wrapped = box(red.apply('hello world foo'), { width: 12 }).split('\n');
    expect(wrapped[1]).toBe(`│${ESC}31mhello${ESC}39m     │`);
    expect(wrapped[2]).toBe(`│${ESC}31mworld foo${ESC}39m │`);
    const lines = box(red.apply('ab\ncd')).split('\n');
    expect(lines[1]).toBe(`│${ESC}31mab${ESC}39m│`);
    expect(lines[2]).toBe(`│${ESC}31mcd${ESC}39m│`);
    expect(box(`${ESC}1;38;5;200ma\nb${ESC}0m`).split('\n')[2]).toBe(
      `│${ESC}1m${ESC}38;5;200mb${ESC}0m│`
    );
  });

  it('renders progress bars as in the README', () => {
    const { stream, chunks } = sink();
    const p = progressBar({ total: 100, width: 40, complete: '█', incomplete: '░', stream });
    p.update(25);
    expect(p.getRenderString()).toMatch(/^█{10}░{30} 25%/);
    p.tick(75, { extra: 'x' });
    p.complete();
    expect(chunks.join('')).toContain('100%');
    expect(bar(50, 100, { width: 20 })).toBe('█'.repeat(10) + '░'.repeat(10));
    expect(() => bar(NaN, 100)).toThrow();
  });

  it('formats progress tokens, head and colours', () => {
    const { stream, chunks } = sink();
    const p = progressBar({
      total: 10,
      width: 10,
      head: '>',
      format: ':bar :current/:total :elapsed :eta :name',
      barColor: 'green',
      completeColor: 'cyan',
      renderThrottle: 1,
      stream
    });
    p.update(5, { name: 'job' });
    expect(stripAnsi(chunks.join(''))).toContain('████>░░░░░ 5/10');
    expect(chunks.join('')).toContain('job');
    p.update(10);
    expect(chunks.join('')).toContain(`${ESC}36m`);
    expect(() => p.update(Infinity)).toThrow();
    expect(() => p.tick(NaN)).toThrow();
    p.dispose();
    expect(() => progressBar({ total: -1 })).toThrow();
    expect(() => progressBar({ width: 0 })).toThrow();
  });

  it('renders several bars with multiProgress', () => {
    const { stream, chunks } = sink();
    const multi = multiProgress({ stream, width: 10 });
    const a = multi.newBar(':bar :percent', { total: 10 });
    const b = multi.newBar(':bar :percent', { total: 20 });
    a.update(5);
    b.update(5);
    multi.update();
    const out = stripAnsi(chunks.join(''));
    expect(out).toContain('50%');
    expect(out).toContain('25%');
    multi.dispose();
    expect(() => multi.newBar('x')).toThrow();
  });
});

describe('README: conditional formatting, templates and themes', () => {
  it('conditional formatters', () => {
    expect(conditional(true).red('Error occurred')).toBe(`${ESC}31mError occurred${ESC}39m`);
    expect(conditional(false).red('x')).toBe('x');
    expect(conditional(undefined).bold.red('x')).toBe('x');
    expect(conditional(0).hex('#ffffff')('x')).toBe('x');
    expect(conditional(null).apply('x')).toBe('x');
    expect(conditional(false).red`a ${1} b`).toBe('a 1 b');
    expect(conditional(true).red.bold('x')).toBe(`${ESC}31m${ESC}1mx${ESC}22m${ESC}39m`);
    expect(conditional(true).hex('#ff0000')('x')).toBe(`${ESC}38;2;255;0;0mx${ESC}39m`);
    const chain = new ConditionalFormatter()
      .when(() => false, new Style().red)
      .elsif(true, new Style().green)
      .else('fallback');
    expect(chain.format('x')).toBe(`${ESC}32mx${ESC}39m`);
    const failing = new ConditionalFormatter({ defaultStyle: undefined, fallback: 'fb' }).when(
      () => {
        throw new Error('nope');
      },
      'never'
    );
    // A throwing condition reaches the caller (it used to count as false).
    expect(() => failing.formatText('x')).toThrow('nope');
    expect((conditional as any).when(true, 'x', new Style().red)).toBe(`${ESC}31mx${ESC}39m`);
    expect((conditional as any).when(() => false, 'x', 'y')).toBe('x');
    expect(conditionalColor('plain', new Style().red)).toBe(`${ESC}31mplain${ESC}39m`);
    expect(conditionalColor(`${ESC}1mstyled`, 'fallback')).toBe(`${ESC}1mstyled`);
  });

  it('async conditions resolve', async () => {
    await expect((conditional as any).when(async () => true, 'x', 'yes')).resolves.toBe('yes');
    await expect(
      (conditional as any).when(
        async () => {
          throw new Error('x');
        },
        'x',
        'yes'
      )
    ).rejects.toThrow('x');
  });

  it('status and log formatters', () => {
    const status = createStatusFormatter();
    expect(stripAnsi(status.success('done'))).toBe('✓ done');
    expect(stripAnsi(status.error('e'))).toBe('✗ e');
    expect(stripAnsi(status.warning('w'))).toBe('⚠ w');
    expect(stripAnsi(status.info('i'))).toBe('ℹ i');
    expect(stripAnsi(status.pending('p'))).toBe('◌ p');
    expect(stripAnsi(status.skipped('s'))).toBe('⊘ s');
    const logger = createLogFormatter({ timestamp: true, usePrefix: true, minLevel: 'debug' });
    expect(stripAnsi(logger.info('Information message') as string)).toMatch(
      /^\[\d{4}-.*\] ℹ️ \[INFO\] Information message$/
    );
    expect(logger.debug('d')).toContain('[DEBUG]');
    expect(logger.warn('w')).toContain('[WARN]');
    expect(logger.error('e')).toContain('[ERROR]');
    expect(logger.fatal('f')).toContain('[FATAL]');
    expect(logger.trace('t')).toBeNull();
    expect(createLogFormatter().debug('hidden')).toBeNull();
  });

  it('template tags', () => {
    const user = 'John';
    const out = termstyle.template`User ${termstyle.green(user)} achieved ${termstyle.yellow.bold('95%')} success rate!`;
    expect(stripAnsi(out)).toBe('User John achieved 95% success rate!');
    expect(templateParse('{bold}{{name}}{/bold}', { name: 'Ann' })).toBe(`${ESC}1mAnn${ESC}22m`);
    expect(templateParse('{success}ok{/success}')).toContain(`${ESC}32m`);
    const tag = createTemplateTag({ helpers: { shout: new Style().red.bold } });
    expect(tag`{shout}hey{/shout}`).toBe(`${ESC}31m${ESC}1mhey${ESC}22m${ESC}39m`);
    expect(tag`${'$'}{red\`inline\`}`).toBe(`${ESC}31minline${ESC}39m`);
    expect(() => templateParse('x'.repeat(50_001))).toThrow();
  });

  it('themes', () => {
    expect(Object.keys(themes)).toEqual(['default', 'dark', 'ocean', 'forest']);
    const manager = new ThemeManager('ocean');
    expect(manager.getCurrentTheme()).toBe('ocean');
    expect(manager.getColor('primary')).toBe('#0074d9');
    expect(manager.getStyle('heading1')?.apply('H')).toBe(
      `${ESC}1m${ESC}38;2;0;116;217mH${ESC}39m${ESC}22m`
    );
    const fns = manager.applyTheme();
    expect(fns.primary('x')).toBe(`${ESC}38;2;0;116;217mx${ESC}39m`);
    expect(fns.code('x')).toContain('48;2;0;31;63');
    manager.setTheme('dark');
    expect(manager.getTheme().name).toBe('dark');
    expect(() => manager.setTheme('missing')).toThrow();
    manager.registerTheme('mine', { colors: { primary: 'red' }, styles: {} });
    manager.setTheme('mine');
    expect(manager.applyTheme().primary('x')).toBe(`${ESC}31mx${ESC}39m`);
    expect(() => (manager as any).registerTheme(42)).toThrow();
    const custom = themeCreate({ brand: '#007acc' });
    expect(custom.brand('x')).toBe(`${ESC}38;2;0;122;204mx${ESC}39m`);
  });
});

describe('utilities', () => {
  it('stringWidth', () => {
    expect(stringWidth('abc')).toBe(3);
    expect(stringWidth(`${ESC}31mabc${ESC}39m`)).toBe(3);
    expect(stringWidth('日本語')).toBe(6);
    expect(stringWidth('😀')).toBe(2);
    expect(stringWidth('👨‍👩‍👧')).toBe(2);
    expect(stringWidth('☀️')).toBe(2);
    expect(stringWidth('é')).toBe(1);
    expect(stringWidth('')).toBe(0);
    expect(stringWidth('\u0007')).toBe(0);
    expect(termstyle.stringWidth('ｱ')).toBe(1);
  });

  it('stringWidth joins only pictographs after a zero width joiner', () => {
    expect(stringWidth('🏳️‍🌈')).toBe(2);
    expect(stringWidth('❤️‍🔥')).toBe(2);
    expect(stringWidth('a\u200db')).toBe(2);
    expect(stringWidth('a\u200d日')).toBe(3);
    expect(stringWidth('😀\u200da')).toBe(3);
    expect(stringWidth('a\u200d😀')).toBe(3);
  });

  it('detectColorLevel handles Windows builds and CI', () => {
    expect(
      detectColorLevel({ env: {}, isTTY: true, platform: 'win32', osRelease: '10.0.19045' })
    ).toBe(3);
    expect(
      detectColorLevel({ env: {}, isTTY: true, platform: 'win32', osRelease: '10.0.10586' })
    ).toBe(2);
    expect(
      detectColorLevel({ env: {}, isTTY: true, platform: 'win32', osRelease: '6.1.7601' })
    ).toBe(1);
    expect(
      detectColorLevel({
        env: { CI: 'true', GITHUB_ACTIONS: 'true' },
        isTTY: true,
        platform: 'linux'
      })
    ).toBe(3);
    expect(
      detectColorLevel({ env: { CI: 'true', GITLAB_CI: '1' }, isTTY: true, platform: 'linux' })
    ).toBe(1);
    expect(detectColorLevel({ env: { CI: 'true' }, isTTY: true, platform: 'linux' })).toBe(0);
    expect(
      detectColorLevel({
        env: { TERM_PROGRAM: 'iTerm.app', TERM_PROGRAM_VERSION: '3.4' },
        isTTY: true,
        platform: 'darwin'
      })
    ).toBe(3);
    expect(
      detectColorLevel({ env: { TERM_PROGRAM: 'Apple_Terminal' }, isTTY: true, platform: 'darwin' })
    ).toBe(2);
    expect(detectColorLevel({ env: { TERM: 'xterm-kitty' }, isTTY: true, platform: 'linux' })).toBe(
      3
    );
    expect(
      detectColorLevel({
        env: { COLORTERM: 'yes', TERM: 'unknown' },
        isTTY: true,
        platform: 'linux'
      })
    ).toBe(1);
    expect(
      detectColorLevel({
        env: { NODE_DISABLE_COLORS: '1', TERM: 'xterm' },
        isTTY: true,
        platform: 'linux'
      })
    ).toBe(0);
    expect(detectColorLevel({ env: { FORCE_COLOR: 'yes' }, isTTY: false, platform: 'linux' })).toBe(
      1
    );
  });

  it('getTerminalInfo reports sizes', () => {
    const info = termstyle.getTerminalInfo();
    expect(info.columns).toBeGreaterThan(0);
    expect(info.rows).toBeGreaterThan(0);
    expect(info.supportsColor).toBe(true);
    expect(info.colorLevel).toBe(3);
    expect(termstyle.terminal().colorLevel).toBe(3);
  });
});
