import { describe, it, expect } from 'vitest';
/**
 * Regression tests for fixes after 1.4.3. Each block failed against 1.4.3.
 */
import { ThemeManager } from '../../src/index';

describe('ThemeManager looks up own theme, colour and style names only', () => {
  const names = ['constructor', 'toString', '__proto__'];

  it('rejects names of Object.prototype members as unknown themes', () => {
    for (const name of names) {
      const manager = new ThemeManager();
      expect(() => manager.setTheme(name)).toThrow(`Theme '${name}' not found`);
      expect(new ThemeManager(name).getCurrentTheme()).toBe('default');
      expect(manager.getColor(name)).toBeUndefined();
      expect(manager.getStyle(name)).toBeUndefined();
    }
  });

  it('still registers and selects custom themes with such names', () => {
    for (const name of names) {
      const manager = new ThemeManager();
      manager.registerTheme(name, { colors: { primary: '#ff0000' }, styles: {} });
      manager.setTheme(name);
      expect(manager.getCurrentTheme()).toBe(name);
      expect(manager.getColor('primary')).toBe('#ff0000');
    }
  });
});
