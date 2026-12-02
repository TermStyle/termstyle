import { describe, it, expect, afterEach } from 'vitest';
/**
 * Regression tests for the fixes after 1.3.0.
 * Each block reproduces a defect that shipped in 1.3.0.
 */

import * as api from '../../src/index';
import {
  AnimationError,
  ProgressBar,
  Spinner,
  Style,
  TermStyleError,
  stripAnsi,
  templateParse
} from '../../src/index';
import { ErrorContext } from '../../src/core/errors';

function lastFrame(
  options: ConstructorParameters<typeof ProgressBar>[0],
  tokens?: Record<string, string>
): string {
  const frames: string[] = [];
  const stream = {
    write: (s: string) => (frames.push(s), true),
    writable: true
  } as unknown as NodeJS.WriteStream;
  const bar = new ProgressBar({ total: 2, width: 4, renderThrottle: 1, stream, ...options });
  bar.tick(1, tokens);
  bar.dispose();
  return stripAnsi(frames.at(-1) ?? '').replace(/^\r/, '');
}

describe('replacement patterns are inserted literally', () => {
  it('ProgressBar tokens and bar characters keep $&, $$ and $`', () => {
    expect(lastFrame({ format: '[:file]' }, { file: 'cost $& and $$5 and $`' })).toBe(
      '[cost $& and $$5 and $`]'
    );
    expect(lastFrame({ format: ':bar|', complete: '$$', incomplete: '.' })).toBe('$$$$..|');
  });

  it('templateParse variables keep $$ and $&', () => {
    expect(templateParse('Total: {{price}} ({{note}})', { price: '$$5', note: '$&' })).toBe(
      'Total: $$5 ($&)'
    );
  });
});

describe('ANSI 256 colour numbers', () => {
  const env = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = env;
  });

  it('outside 0-255 leave the text unstyled', () => {
    process.env.NODE_ENV = 'test';
    const style = new Style([], [], { level: 2 });
    for (const bad of [256, -1, 12.5]) {
      expect(style.color(bad).apply('x')).toBe('x');
      expect(style.bgColor(bad).apply('x')).toBe('x');
    }
    expect(style.color(255).apply('x')).toBe('\u001b[38;5;255mx\u001b[39m');
  });

  it('throw a ValidationError in development, like other invalid colours', () => {
    process.env.NODE_ENV = 'development';
    expect(() => new Style([], [], { level: 2 }).color(256)).toThrow(/integer from 0 to 255/);
  });
});

describe('error classes', () => {
  it('are exported from the package entry and are the ones thrown', () => {
    for (const name of [
      'TermStyleError',
      'ValidationError',
      'TerminalError',
      'ResourceError',
      'AnimationError',
      'ConfigurationError',
      'ErrorCode'
    ]) {
      expect(api).toHaveProperty(name);
    }
    expect(() => new Spinner('x', { interval: -1 })).toThrow(AnimationError);
    expect(() => new Spinner('x', { interval: -1 })).toThrow(TermStyleError);
  });
});

describe('ErrorContext.withContext()', () => {
  afterEach(() => {
    ErrorContext.clear();
  });

  it('restores the values a nested call or add() set before it', () => {
    ErrorContext.add('user', 'outer-user');
    let afterInner: unknown;
    ErrorContext.withContext({ op: 'outer' }, () => {
      ErrorContext.withContext({ op: 'inner', user: 'temp' }, () => undefined);
      afterInner = ErrorContext.getAll();
    });
    expect(afterInner).toEqual({ user: 'outer-user', op: 'outer' });
    expect(ErrorContext.getAll()).toEqual({ user: 'outer-user' });
  });
});
