/**
 * Public types follow what the runtime returns. The expectTypeOf assertions
 * are checked by `npm run typecheck` (tsconfig.test.json, which has
 * noUncheckedIndexedAccess); the expect() assertions pin the runtime
 * behaviour the types describe.
 */
import { describe, it, expect, expectTypeOf, beforeAll, afterAll } from 'vitest';
import termstyle, {
  gradient,
  rainbow,
  stripAnsi,
  ThemeManager,
  type GradientOptions,
  type ThemedFormatters
} from '../../src/index';
import { updateTerminalInfo } from '../../src/utils/terminal';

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

describe('rainbow() and gradient() types', () => {
  it('rainbow(text) returns a string', () => {
    const out = termstyle.rainbow('Rainbow');
    expectTypeOf(out).toEqualTypeOf<string>();
    expectTypeOf(rainbow('x', { interpolation: 'linear' })).toEqualTypeOf<string>();
    expect(typeof out).toBe('string');
    expect(stripAnsi(out)).toBe('Rainbow');
    expect(out.length).toBeGreaterThan('Rainbow'.length);
  });

  it('rainbow() returns a function of (text, options?)', () => {
    const paint = rainbow();
    expectTypeOf(paint).toEqualTypeOf<(text: string, options?: GradientOptions) => string>();
    expect(typeof paint).toBe('function');
    expect(stripAnsi(paint('curried'))).toBe('curried');
    expect(stripAnsi(paint('curried', { hsvSpin: 'long' }))).toBe('curried');
  });

  it('rainbow() with a non-string first argument still returns a string', () => {
    const anything: unknown = 42;
    expectTypeOf(rainbow(anything)).toEqualTypeOf<string>();
    expect(rainbow(anything)).toBe('');
  });

  it('the 1.x catch-all signature is still there for spread arguments', () => {
    const args: string[] = ['spread'];
    expectTypeOf(rainbow(...args)).toEqualTypeOf<string | ((text: string) => string)>();
    expect(stripAnsi(rainbow(...args) as string)).toBe('spread');
    expectTypeOf<ReturnType<typeof rainbow>>().toEqualTypeOf<string | ((text: string) => string)>();
  });

  it('gradient(text, colors) returns a string, gradient(colors) a function', () => {
    expectTypeOf(termstyle.gradient('x', ['red', 'blue'])).toEqualTypeOf<string>();
    expectTypeOf(gradient(['red', 'blue'])).toEqualTypeOf<
      (text: string, options?: GradientOptions) => string
    >();
    expect(stripAnsi(gradient(['red', 'blue'])('ab'))).toBe('ab');
  });
});

describe('ThemeManager.applyTheme() types', () => {
  it('the built-in colour and style names are typed formatters', () => {
    const colors = new ThemeManager('ocean').applyTheme();
    expectTypeOf(colors.primary).toEqualTypeOf<(...args: any[]) => string>();
    expectTypeOf(colors.heading1('H')).toEqualTypeOf<string>();
    expect(colors.primary('x')).toBe('\u001b[38;2;0;116;217mx\u001b[39m');
    expect(typeof colors.heading1('H')).toBe('string');
  });

  it('a type argument names the keys of a custom theme', () => {
    const manager = new ThemeManager();
    manager.create('brand', { brand: '#007acc' });
    const colors = manager.applyTheme<'brand'>();
    expectTypeOf(colors.brand).toEqualTypeOf<(...args: any[]) => string>();
    expect(colors.brand('x')).toBe('\u001b[38;2;0;122;204mx\u001b[39m');
  });

  it('other keys are still indexed like a Record', () => {
    const colors = new ThemeManager().applyTheme();
    expectTypeOf(colors['not-a-colour']).toEqualTypeOf<((...args: any[]) => string) | undefined>();
    expect(colors['not-a-colour']).toBeUndefined();
    const record: Record<string, (...args: any[]) => any> = colors;
    const formatters: ThemedFormatters = colors;
    expect(Object.keys(record)).toEqual(Object.keys(formatters));
  });
});
