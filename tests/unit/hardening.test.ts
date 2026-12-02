import { describe, it, expect, afterEach, vi } from 'vitest';
/**
 * Regression tests for the 1.1.0 hardening pass.
 * Each block reproduces a defect that shipped in 1.0.1.
 */

import termstyle, {
  Formatter,
  ThemeManager,
  themes,
  conditional,
  templateParse,
  createTemplateTag,
  gradient,
  box,
  stripAnsi,
  Spinner,
  spinner as startSpinner,
  progressBar,
  getTerminalInfo
} from '../../src/index';
import { updateTerminalInfo } from '../../src/utils/terminal';
import { cacheManager } from '../../src/core/cache-manager';

const ESC = '\u001B[';
const COLOR_ENV = [
  'FORCE_COLOR',
  'NO_COLOR',
  'NODE_DISABLE_COLORS',
  'TERM',
  'COLORTERM',
  'TERM_PROGRAM',
  'CI',
  'GITHUB_ACTIONS',
  'CONTINUOUS_INTEGRATION',
  'BUILD_NUMBER',
  'RUN_ID',
  'COLUMNS',
  'LINES'
];

/** Runs `fn` with a clean colour environment and a chosen TTY state, then restores everything. */
function withEnv<T>(vars: Record<string, string | undefined>, isTTY: boolean, fn: () => T): T {
  const saved: Record<string, string | undefined> = {};
  for (const key of COLOR_ENV) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
  for (const [key, value] of Object.entries(vars)) {
    if (value !== undefined) process.env[key] = value;
  }
  const ttyDescriptor = Object.getOwnPropertyDescriptor(process.stdout, 'isTTY');
  Object.defineProperty(process.stdout, 'isTTY', {
    value: isTTY,
    configurable: true,
    writable: true
  });
  try {
    updateTerminalInfo();
    return fn();
  } finally {
    for (const key of COLOR_ENV) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    if (ttyDescriptor) Object.defineProperty(process.stdout, 'isTTY', ttyDescriptor);
    else delete (process.stdout as { isTTY?: boolean }).isTTY;
    updateTerminalInfo();
  }
}

const level = (vars: Record<string, string | undefined>, isTTY = false) =>
  withEnv(vars, isTTY, () => getTerminalInfo().colorLevel);

describe('colour support detection follows Node conventions', () => {
  it.each([
    ['', 1],
    ['1', 1],
    ['true', 1],
    ['2', 2],
    ['3', 3],
    ['5', 3],
    ['0', 0],
    ['false', 0]
  ])('FORCE_COLOR=%j gives level %i even without a TTY', (value, expected) => {
    expect(level({ FORCE_COLOR: value })).toBe(expected);
  });

  it('FORCE_COLOR takes precedence over NO_COLOR', () => {
    expect(level({ FORCE_COLOR: '1', NO_COLOR: '1' })).toBe(1);
  });

  it('an empty NO_COLOR does not disable colours', () => {
    expect(level({ NO_COLOR: '', TERM: 'xterm-256color' }, true)).toBe(2);
  });

  it('a non-empty NO_COLOR disables colours', () => {
    expect(level({ NO_COLOR: '1', TERM: 'xterm-256color' }, true)).toBe(0);
  });

  it('TERM=dumb disables colours even with COLORTERM=truecolor', () => {
    expect(level({ TERM: 'dumb', COLORTERM: 'truecolor' }, true)).toBe(0);
  });

  it('a plain xterm TTY supports the 16 basic colours', () => {
    expect(level({ TERM: 'xterm' }, true)).toBe(1);
    expect(level({ TERM: 'screen' }, true)).toBe(1);
  });

  it('COLORTERM=truecolor / 24bit means 16 million colours', () => {
    expect(level({ TERM: 'xterm-256color', COLORTERM: 'truecolor' }, true)).toBe(3);
    expect(level({ TERM: 'xterm-256color', COLORTERM: '24bit' }, true)).toBe(3);
  });

  it('a non-TTY stream without FORCE_COLOR gets no colours', () => {
    expect(level({ TERM: 'xterm-256color', COLORTERM: 'truecolor' }, false)).toBe(0);
  });

  it('termstyle.level and termstyle.supportsColor are live, not frozen at import', () => {
    withEnv({ FORCE_COLOR: '3' }, false, () => {
      expect(termstyle.level).toBe(3);
      expect(termstyle.supportsColor).toBe(true);
    });
    withEnv({ FORCE_COLOR: '0' }, false, () => {
      expect(termstyle.level).toBe(0);
      expect(termstyle.supportsColor).toBe(false);
    });
  });

  it('falls back to COLUMNS/LINES when stdout is not a TTY', () => {
    withEnv({ COLUMNS: '132', LINES: '50' }, false, () => {
      const cols = Object.getOwnPropertyDescriptor(process.stdout, 'columns');
      Object.defineProperty(process.stdout, 'columns', { value: undefined, configurable: true });
      try {
        const info = getTerminalInfo();
        expect(info.columns).toBe(132);
        expect(info.rows).toBe(50);
      } finally {
        if (cols) Object.defineProperty(process.stdout, 'columns', cols);
        else delete (process.stdout as { columns?: number }).columns;
      }
    });
  });
});

describe('nested styles re-open the outer style after an inner close', () => {
  const f = Formatter.create({ force: true });

  it('keeps the outer foreground colour after a nested colour', () => {
    expect(f.red(`a ${f.blue('b')} c`)).toBe(`${ESC}31ma ${ESC}34mb${ESC}39m${ESC}31m c${ESC}39m`);
  });

  it('keeps bold after a nested dim (both close with 22)', () => {
    expect(f.bold(`a ${f.dim('b')} c`)).toBe(`${ESC}1ma ${ESC}2mb${ESC}22m${ESC}1m c${ESC}22m`);
  });

  it('keeps the outer background after a nested background', () => {
    const out = f.bgRed(`a ${f.bgBlue('b')} c`);
    expect(out).toBe(`${ESC}41ma ${ESC}44mb${ESC}49m${ESC}41m c${ESC}49m`);
  });
});

describe('16-colour terminals still get hex / rgb / 256 colours (downsampled)', () => {
  const basic = Formatter.create({ level: 1 });

  it('hex and rgb map to the nearest basic colour', () => {
    expect(basic.hex('#ff0000')('x')).toBe(`${ESC}91mx${ESC}39m`);
    expect(basic.rgb(0, 128, 0)('x')).toBe(`${ESC}32mx${ESC}39m`);
  });

  it('ANSI-256 codes map to the nearest basic colour', () => {
    expect(basic.color(196)('x')).toBe(`${ESC}91mx${ESC}39m`);
    expect(basic.bgColor(21)('x')).toBe(`${ESC}104mx${ESC}49m`);
  });
});

describe('stripAnsi', () => {
  it('removes private-mode CSI sequences and OSC hyperlinks', () => {
    expect(stripAnsi(`${ESC}?25lhidden${ESC}?25h`)).toBe('hidden');
    expect(stripAnsi('\u001B]8;;https://example.com\u0007link\u001B]8;;\u0007')).toBe('link');
  });

  it('is linear on adversarial input', () => {
    const inputs = [
      `${ESC}${';'.repeat(200_000)}`,
      `${ESC}1;`.repeat(100_000),
      '\u001B]'.repeat(100_000),
      `\u001B]8;;${'a'.repeat(200_000)}`
    ];
    for (const input of inputs) {
      const start = Date.now();
      stripAnsi(input);
      expect(Date.now() - start).toBeLessThan(500);
    }
  });
});

describe('box measures display width, not UTF-16 length', () => {
  it('aligns East Asian wide characters', () => {
    expect(box('ab\n日本')).toBe(['┌────┐', '│ab  │', '│日本│', '└────┘'].join('\n'));
  });

  it('aligns combining marks and emoji with modifiers', () => {
    expect(box('é\n👍🏽')).toBe(['┌──┐', '│é │', '│👍🏽│', '└──┘'].join('\n'));
  });

  it('never splits a surrogate pair when wrapping', () => {
    const out = box('😀😀😀', { width: 5 });
    expect(out).not.toMatch(
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/
    );
    expect(out).toBe(['┌───┐', '│😀 │', '│😀 │', '│😀 │', '└───┘'].join('\n'));
  });
});

describe('gradient', () => {
  const colourful = <T>(fn: () => T): T => withEnv({ FORCE_COLOR: '3' }, false, fn);

  it('does not corrupt ANSI sequences already in the text', () => {
    colourful(() => {
      const bold = Formatter.create({ force: true }).bold('ab');
      const out = gradient(bold, ['red', 'blue']);
      expect(out.startsWith(`${ESC}1m`)).toBe(true);
      expect(out.endsWith(`${ESC}22m`)).toBe(true);
      expect(stripAnsi(out)).toBe('ab');
    });
  });

  it('never returns the cached output of a different text', () => {
    // Same length and same 32-bit FNV-1a hash: the 1.0.1 cache key could not tell them apart.
    colourful(() => {
      cacheManager.clear();
      const a = gradient('4H1aaa', ['red', 'blue']);
      const b = gradient('7HAbaa', ['red', 'blue']);
      expect(stripAnsi(a)).toBe('4H1aaa');
      expect(stripAnsi(b)).toBe('7HAbaa');
    });
  });

  it('does not reuse output rendered for another colour level', () => {
    const truecolor = withEnv({ FORCE_COLOR: '3' }, false, () =>
      gradient('level', ['red', 'blue'])
    );
    const ansi256 = withEnv({ FORCE_COLOR: '2' }, false, () => gradient('level', ['red', 'blue']));
    expect(truecolor).toContain('38;2;');
    expect(ansi256).toContain('38;5;');
  });
});

describe('helpers respect colour detection instead of forcing colours', () => {
  it('template tags, conditional formatters and themes emit plain text at level 0', () => {
    withEnv({ NO_COLOR: '1' }, false, () => {
      expect(templateParse('{red}x{/red}')).toBe('x');
      expect(createTemplateTag()`{bold}x{/bold}`).toBe('x');
      expect(conditional(true).red('x')).toBe('x');
      expect(new ThemeManager().applyTheme().primary!('x')).toBe('x');
      expect(termstyle.template`{red}x{/red}`).toBe('x');
    });
  });

  it('template tags ignore inherited object keys', () => {
    expect(templateParse('{constructor}x{/constructor}')).toBe('{constructor}x{/constructor}');
  });
});

describe('README examples', () => {
  it('themes can be looked up by name', () => {
    expect(themes.ocean!.name).toBe('ocean');
  });

  it('ThemeManager#create registers and activates a custom theme', () => {
    const manager = new ThemeManager();
    manager.create('myTheme', { primary: '#007acc', success: '#4caf50' });
    expect(manager.getCurrentTheme()).toBe('myTheme');
    withEnv({ FORCE_COLOR: '3' }, false, () => {
      expect(manager.applyTheme().primary!('x')).toBe(`${ESC}38;2;0;122;204mx${ESC}39m`);
    });
  });

  it('progress bars expose the rendered line as a string', () => {
    const bar = progressBar({
      total: 100,
      width: 40,
      stream: { write: () => true, writable: true } as any
    });
    bar.update(25);
    expect(bar.getRenderString()).toMatch(/^█{10}░{30} 25%/);
    bar.dispose();
  });
});

describe('Spinner', () => {
  type Capture = { writes: string[]; restore: () => void };
  const capture = (isTTY: boolean): Capture => {
    const writes: string[] = [];
    const original = process.stdout.write;
    const tty = Object.getOwnPropertyDescriptor(process.stdout, 'isTTY');
    Object.defineProperty(process.stdout, 'isTTY', {
      value: isTTY,
      configurable: true,
      writable: true
    });
    (process.stdout as any).write = (chunk: string) => {
      writes.push(String(chunk));
      return true;
    };
    return {
      writes,
      restore: () => {
        process.stdout.write = original;
        if (tty) Object.defineProperty(process.stdout, 'isTTY', tty);
        else delete (process.stdout as { isTTY?: boolean }).isTTY;
      }
    };
  };

  afterEach(() => vi.useRealTimers());

  it('accepts the README options object form', () => {
    const out = capture(false);
    try {
      const s = startSpinner({ text: 'Loading', spinner: 'dots2' });
      expect(s.text).toBe('Loading');
      expect((s as any).frames[0]).toBe('⣾');
      s.stop();
    } finally {
      out.restore();
    }
  });

  it('has a writable text property', () => {
    const s = new Spinner('Loading...');
    s.text = 'Processing...';
    expect(s.text).toBe('Processing...');
    s.dispose();
  });

  it('erases the previous frame so shorter text leaves no residue', () => {
    vi.useFakeTimers();
    const out = capture(true);
    try {
      const s = new Spinner('a long piece of text');
      s.start();
      vi.advanceTimersByTime(100);
      s.update('short');
      vi.advanceTimersByTime(100);
      const frame = out.writes.filter(w => w.includes('short')).pop();
      expect(frame).toContain(`${ESC}2K`);
      s.dispose();
    } finally {
      out.restore();
    }
  });

  it('applies the color option to the frame', () => {
    vi.useFakeTimers();
    const out = capture(true);
    try {
      withEnv({ FORCE_COLOR: '1' }, true, () => {
        const s = new Spinner('x', { spinner: 'line', color: 'cyan' });
        s.start();
        vi.advanceTimersByTime(200);
        expect(out.writes.join('')).toContain(`${ESC}36m-${ESC}39m`);
        s.dispose();
      });
    } finally {
      out.restore();
    }
  });

  it('does not animate or write cursor codes when stdout is not a TTY', () => {
    vi.useFakeTimers();
    const out = capture(false);
    try {
      const s = new Spinner('working');
      s.start();
      vi.advanceTimersByTime(500);
      s.succeed('done');
      const all = out.writes.join('');
      expect(all).not.toContain('\r');
      expect(all).not.toContain('?25');
      expect(all).toBe('✓ done\n');
    } finally {
      out.restore();
    }
  });

  it('uses an unref()ed timer so a forgotten spinner cannot keep the process alive', () => {
    const out = capture(true);
    try {
      const s = new Spinner('x');
      s.start();
      const timer = (s as any).intervalId as NodeJS.Timeout;
      expect(timer.hasRef()).toBe(false);
      s.dispose();
    } finally {
      out.restore();
    }
  });
});
