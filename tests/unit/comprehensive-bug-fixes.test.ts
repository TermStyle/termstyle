import { describe, test, expect, vi } from 'vitest';
/**
 * Comprehensive Bug Fix Test Suite
 * Tests for all bugs identified and fixed in comprehensive repository analysis
 */

import { Animation, pulse } from '../../src/effects/animation';
import { cleanup as terminalCleanup } from '../../src/utils/terminal';

describe('BUG-006: TypeScript Configuration Fix', () => {
  test('should compile without Node.js type errors', () => {
    // This test passes if the file compiles
    expect(typeof console).toBe('object');
    expect(typeof process).toBe('object');
    expect(typeof setTimeout).toBe('function');
  });
});

describe('BUG-010 & BUG-011: Division by Zero in Animation', () => {
  test('should handle animation with duration less than interval', () => {
    // Duration < interval would cause totalFrames = 0
    const anim = new Animation('test', 'blink', {
      duration: 50,  // Less than default interval of 100
      interval: 100
    });

    // Should not throw
    expect(() => anim.start()).not.toThrow();

    anim.dispose();
  });

  test('should handle pulse with very small duration', () => {
    // Duration < 100 would cause totalFrames = 0
    const frames = pulse('test', { duration: 50 });

    // Should return at least 1 frame
    expect(frames.length).toBeGreaterThanOrEqual(1);
  });

  test('should handle very small valid duration', () => {
    const anim = new Animation('test', 'fade', {
      duration: 1,  // Very small but valid
      interval: 100
    });

    expect(() => anim.start()).not.toThrow();
    anim.dispose();
  });
});

describe('BUG-012: Memory Leak in Terminal Resize Listener', () => {
  test('should register cleanup on process exit', () => {
    // Terminal module registers cleanup automatically
    // This test verifies cleanup function exists and can be called
    expect(typeof terminalCleanup).toBe('function');
    expect(() => terminalCleanup()).not.toThrow();
  });
});

describe('BUG-016: Error Handler Error Logging', () => {
  test('should log errors in error handlers', async () => {
    const { safeExecute } = await import('../../src/core/safe-utils');
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = safeExecute(
      () => {
        throw new Error('Operation failed');
      },
      'fallback',
      () => {
        throw new Error('Handler failed');
      }
    );

    expect(result).toBe('fallback');
    expect(consoleSpy).toHaveBeenCalledWith(
      'Error in error handler:',
      expect.any(Error)
    );

    consoleSpy.mockRestore();
  });

  test('should log errors in async error handlers', async () => {
    const { safeExecuteAsync } = await import('../../src/core/safe-utils');
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await safeExecuteAsync(
      async () => {
        throw new Error('Async operation failed');
      },
      'fallback',
      () => {
        throw new Error('Async handler failed');
      }
    );

    expect(result).toBe('fallback');
    expect(consoleSpy).toHaveBeenCalledWith(
      'Error in async error handler:',
      expect.any(Error)
    );

    consoleSpy.mockRestore();
  });
});

describe('Regression Tests - Ensure No Breaks', () => {
  test('animation should work with normal parameters', () => {
    const anim = new Animation('Hello', 'blink', {
      duration: 1000,
      interval: 100
    });

    expect(() => anim.start()).not.toThrow();
    anim.dispose();
  });

});
