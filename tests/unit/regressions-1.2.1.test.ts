import { describe, it, expect, afterEach, vi } from 'vitest';
/**
 * Regression tests for the fixes after 1.2.0.
 * Each block reproduces a defect that shipped in 1.2.0.
 */

import { Spinner, Animation, Style } from '../../src/index';
import { ResourceManager } from '../../src/core/resource-manager';
import { ColorProcessor } from '../../src/core/color-processor';

describe('finished spinners and animations are released', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stop(), succeed() and clear() unregister from the ResourceManager', () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const before = ResourceManager.getResourceCount();

    for (let i = 0; i < 20; i++) {
      const s = new Spinner(`task ${i}`).start();
      if (i % 3 === 0) s.succeed('done');
      else if (i % 3 === 1) s.stop();
      else s.clear();
    }
    for (let i = 0; i < 5; i++) {
      const a = new Animation('a', 'blink');
      a.start();
      a.stop();
    }
    expect(ResourceManager.getResourceCount()).toBe(before);

    const running = new Spinner('running').start();
    expect(ResourceManager.getResourceCount()).toBe(before + 1);
    running.stop();
    expect(ResourceManager.getResourceCount()).toBe(before);
  });
});

describe('colour strings', () => {
  const truecolor = new Style([], [], { level: 3 });

  it('bgHex() / bgColor() accept hex without # like hex() / color()', () => {
    expect(truecolor.bgHex('ff0000').apply('x')).toBe('\u001b[48;2;255;0;0mx\u001b[49m');
    expect(truecolor.hex('ff0000').apply('x')).toBe('\u001b[38;2;255;0;0mx\u001b[39m');
  });

  it('an unknown background colour leaves the text unstyled instead of white', () => {
    expect(truecolor.bgColor('notacolor').apply('x')).toBe('x');
    expect(truecolor.color('notacolor').apply('x')).toBe('x');
  });

  it('Object.prototype keys are not colour names', () => {
    for (const level of [1, 2, 3] as const) {
      const style = new Style([], [], { level });
      for (const key of ['constructor', '__proto__', 'valueOf']) {
        expect(style.color(key).apply('x')).toBe('x');
        expect(style.bgColor(key).apply('x')).toBe('x');
      }
    }
    expect(ColorProcessor.isValidColorName('constructor')).toBe(false);
  });
});
