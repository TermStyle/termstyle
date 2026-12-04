import { afterEach, describe, it, expect, vi } from 'vitest';
/**
 * Regression tests for fixes after 1.4.4 (errors from user callbacks). Each
 * block failed against 1.4.4.
 */
import { Animation, ConditionalFormatter, conditional } from '../../src/index';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('condition functions that throw reach the caller', () => {
  const boom = (): boolean => {
    throw new Error('condition boom');
  };

  it('ConditionalFormatter.formatText() throws the condition error', () => {
    const formatter = new ConditionalFormatter({ fallback: 'fb' }).when(boom, 'never');
    expect(() => formatter.formatText('x')).toThrow('condition boom');
    // control: a condition returning false still falls through
    expect(
      new ConditionalFormatter({ defaultStyle: undefined, fallback: 'fb' })
        .when(() => false, 'never')
        .formatText('x')
    ).toBe('fb');
  });

  it('conditional.when() throws a sync error and rejects with an async one', async () => {
    expect(() => (conditional as any).when(boom, 'x', 'yes')).toThrow('condition boom');
    await expect((conditional as any).when(async () => boom(), 'x', 'yes')).rejects.toThrow(
      'condition boom'
    );
  });
});

describe('Animation onComplete errors are reported, not dropped', () => {
  function finish(onComplete: () => void): void {
    vi.useFakeTimers();
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const animation = new Animation('hi', 'blink', {
      duration: 100,
      interval: 50,
      iterations: 1,
      onComplete
    });
    animation.start();
    expect(() => vi.advanceTimersByTime(200)).not.toThrow();
    animation.dispose();
  }

  it('a throwing onComplete goes to console.error and the animation still stops', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    finish(() => {
      throw new Error('complete boom');
    });
    expect(errors).toHaveBeenCalledWith(
      '[TermStyle] Error in onComplete callback:',
      expect.objectContaining({ message: 'complete boom' })
    );
  });

  it('a rejecting async onComplete goes to console.error', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    finish(async () => {
      throw new Error('async complete boom');
    });
    vi.useRealTimers();
    await Promise.resolve();
    expect(errors).toHaveBeenCalledWith(
      '[TermStyle] Error in onComplete callback:',
      expect.objectContaining({ message: 'async complete boom' })
    );
  });
});
