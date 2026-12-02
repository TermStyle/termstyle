import { describe, it, expect, vi, afterEach } from 'vitest';
/**
 * Error classes, recovery helpers and error context (src/core/errors.ts).
 */

import {
  AnimationError,
  ConfigurationError,
  ErrorCode,
  ErrorContext,
  ErrorRecovery,
  ResourceError,
  TermStyleError,
  TerminalError,
  ValidationError
} from '../../src/core/errors';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  ErrorContext.clear();
});

describe('TermStyleError', () => {
  it('carries code, details, suggestions and a timestamp', () => {
    const error = new TermStyleError({
      code: ErrorCode.INVALID_TEXT_INPUT,
      message: 'bad text',
      details: { text: 1 },
      suggestions: ['pass a string']
    });

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('TermStyleError');
    expect(error.code).toBe(ErrorCode.INVALID_TEXT_INPUT);
    expect(error.timestamp).toBeInstanceOf(Date);
    expect(error.getFullMessage()).toBe(
      `[${ErrorCode.INVALID_TEXT_INPUT}] bad text\nDetails: {\n  "text": 1\n}\nSuggestions:\n  - pass a string`
    );
    expect(error.toJSON()).toMatchObject({
      name: 'TermStyleError',
      code: ErrorCode.INVALID_TEXT_INPUT,
      message: 'bad text',
      details: { text: 1 },
      suggestions: ['pass a string'],
      timestamp: error.timestamp.toISOString()
    });
  });

  it('omits empty details and suggestions from the full message', () => {
    const error = new TermStyleError({
      code: ErrorCode.OPERATION_TIMEOUT,
      message: 'slow',
      details: {},
      suggestions: []
    });
    expect(error.getFullMessage()).toBe(`[${ErrorCode.OPERATION_TIMEOUT}] slow`);
  });

  it('appends the cause to the stack', () => {
    const cause = new Error('root cause');
    const error = new TermStyleError({
      code: ErrorCode.OPERATION_TIMEOUT,
      message: 'wrapped',
      cause
    });
    expect(error.cause).toBe(cause);
    expect(error.stack).toContain('Caused by: Error: root cause');
  });

  it('does not append a cause without a stack', () => {
    const cause = new Error('no stack');
    cause.stack = undefined;
    const error = new TermStyleError({
      code: ErrorCode.OPERATION_TIMEOUT,
      message: 'wrapped',
      cause
    });
    expect(error.stack).not.toContain('Caused by');
  });

  it('works without Error.captureStackTrace', () => {
    const capture = Error.captureStackTrace;
    // @ts-expect-error -- simulating a runtime without captureStackTrace
    Error.captureStackTrace = undefined;
    try {
      expect(new TermStyleError({ code: ErrorCode.OPERATION_TIMEOUT, message: 'm' }).message).toBe(
        'm'
      );
    } finally {
      Error.captureStackTrace = capture;
    }
  });
});

describe('error subclasses', () => {
  it('set their name, default code and suggestions', () => {
    const validation = new ValidationError('v', ErrorCode.INVALID_COLOR_INPUT, { input: 'x' });
    expect(validation).toBeInstanceOf(TermStyleError);
    expect(validation.name).toBe('ValidationError');
    expect(validation.details).toEqual({ input: 'x' });
    expect(validation.suggestions).toHaveLength(3);

    const resourceCause = new Error('busy');
    const resource = new ResourceError('r', undefined, resourceCause);
    expect(resource.code).toBe(ErrorCode.RESOURCE_CLEANUP_FAILED);
    expect(resource.cause).toBe(resourceCause);

    expect(new AnimationError('a').code).toBe(ErrorCode.ANIMATION_FRAME_ERROR);
    expect(new ConfigurationError('c').code).toBe(ErrorCode.CONFIG_INVALID_OPTION);
    expect(new AnimationError('a').name).toBe('AnimationError');
    expect(new ConfigurationError('c', ErrorCode.CONFIG_INVALID_OPTION, { k: 1 }).details).toEqual({
      k: 1
    });
  });

  it('TerminalError suggests colour settings for TERMINAL_NO_COLOR', () => {
    const noColor = new TerminalError('no colour', ErrorCode.TERMINAL_NO_COLOR);
    expect(noColor.suggestions![0]).toContain('FORCE_COLOR');

    const unsupported = new TerminalError('old terminal');
    expect(unsupported.code).toBe(ErrorCode.TERMINAL_NOT_SUPPORTED);
    expect(unsupported.suggestions![0]).toContain('different terminal');
  });
});

describe('ErrorRecovery', () => {
  it('recover() returns the result, a fallback value or a fallback function result', () => {
    const fail = (): number => {
      throw new Error('fail');
    };
    expect(ErrorRecovery.recover(() => 1, 2)).toBe(1);
    expect(ErrorRecovery.recover(fail, 2)).toBe(2);
    expect(ErrorRecovery.recover(fail, () => 3)).toBe(3);
  });

  it('recover() logs only with logError and DEBUG set', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const fail = (): number => {
      throw new Error('fail');
    };

    vi.stubEnv('DEBUG', '');
    ErrorRecovery.recover(fail, 0, true);
    expect(consoleError).not.toHaveBeenCalled();

    vi.stubEnv('DEBUG', '1');
    ErrorRecovery.recover(fail, 0, true);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  it('retry() succeeds after failures with exponential backoff', async () => {
    vi.useFakeTimers();
    let calls = 0;
    const operation = (): Promise<string> => {
      calls++;
      return calls < 3 ? Promise.reject(new Error(`try ${calls}`)) : Promise.resolve('done');
    };

    const result = ErrorRecovery.retry(operation, 3, 10);
    await vi.advanceTimersByTimeAsync(10); // after the first failure
    expect(calls).toBe(2);
    await vi.advanceTimersByTimeAsync(20); // after the second failure
    await expect(result).resolves.toBe('done');
    expect(calls).toBe(3);
  });

  it('retry() gives up with a TermStyleError naming the last failure', async () => {
    const last = new Error('still failing');
    const error = await ErrorRecovery.retry(() => Promise.reject(last), 1, 0).catch(
      (e: unknown) => e
    );
    expect(error).toBeInstanceOf(TermStyleError);
    expect((error as TermStyleError).code).toBe(ErrorCode.OPERATION_TIMEOUT);
    expect((error as TermStyleError).cause).toBe(last);
    expect((error as TermStyleError).details).toEqual({ maxAttempts: 1, initialDelay: 0 });
  });

  it('retry() uses three attempts and a 100 ms start delay by default', async () => {
    vi.useFakeTimers();
    let calls = 0;
    const result = ErrorRecovery.retry(() => {
      calls++;
      return Promise.reject(new Error('no'));
    }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(100 + 200);
    expect(calls).toBe(3);
    expect(((await result) as TermStyleError).details).toEqual({
      maxAttempts: 3,
      initialDelay: 100
    });
  });

  it('withErrorBoundary() returns the handler result or rethrows', () => {
    const boom = new Error('boom');
    const fails = (): number => {
      throw boom;
    };
    expect(
      ErrorRecovery.withErrorBoundary(
        (n: number) => n * 2,
        () => 0
      )(4)
    ).toBe(8);
    expect(ErrorRecovery.withErrorBoundary(fails, () => 7)()).toBe(7);
    expect(() => ErrorRecovery.withErrorBoundary(fails, () => undefined)()).toThrow(boom);
  });

  it('makeSafe() returns the default value instead of throwing', () => {
    const safe = ErrorRecovery.makeSafe((s: string) => JSON.parse(s) as number, -1);
    expect(safe('5')).toBe(5);
    expect(safe('{')).toBe(-1);
  });
});

describe('ErrorContext', () => {
  it('adds, lists, removes and clears entries', () => {
    ErrorContext.add('a', 1);
    ErrorContext.add('b', 2);
    expect(ErrorContext.getAll()).toEqual({ a: 1, b: 2 });
    ErrorContext.remove('a');
    expect(ErrorContext.getAll()).toEqual({ b: 2 });
    ErrorContext.clear();
    expect(ErrorContext.getAll()).toEqual({});
  });

  it('withContext() adds entries for the duration of the call, also when it throws', () => {
    expect(ErrorContext.withContext({ op: 'render' }, () => ErrorContext.getAll())).toEqual({
      op: 'render'
    });
    expect(ErrorContext.getAll()).toEqual({});

    expect(() =>
      ErrorContext.withContext({ op: 'fail' }, () => {
        throw new Error('inside');
      })
    ).toThrow('inside');
    expect(ErrorContext.getAll()).toEqual({});
  });
});
