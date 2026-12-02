import { Style } from './styles/style';
import { Formatter } from './formatter';

export type Condition = boolean | (() => boolean);
export type ConditionalStyle = [Condition, Style | string];

export interface ConditionalOptions {
  defaultStyle?: Style;
  fallback?: string;
}

export class ConditionalFormatter {
  private conditions: ConditionalStyle[] = [];
  private options: ConditionalOptions;
  public format: any;

  constructor(condition: boolean, options?: ConditionalOptions);
  constructor(options?: ConditionalOptions);
  constructor(
    conditionOrOptions?: boolean | ConditionalOptions,
    optionsParam?: ConditionalOptions
  ) {
    let condition: boolean | undefined;
    let options: ConditionalOptions;

    if (typeof conditionOrOptions === 'boolean') {
      condition = conditionOrOptions;
      options = optionsParam || {};
    } else {
      options = conditionOrOptions || {};
    }

    this.options = {
      defaultStyle: new Style(),
      fallback: '',
      ...options
    };

    // Handle explicit undefined defaultStyle
    if (
      options &&
      typeof options === 'object' &&
      'defaultStyle' in options &&
      options.defaultStyle === undefined
    ) {
      this.options.defaultStyle = undefined;
    }

    // If condition is provided, create a conditional formatter
    if (condition !== undefined) {
      this.format = conditional(condition, options);
    } else {
      // Create a format method that applies the configured conditions
      this.format = (text: string) => this.formatText(text);
    }
  }

  when(condition: Condition, style: Style | string): this {
    this.conditions.push([condition, style]);
    return this;
  }

  elsif(condition: Condition, style: Style | string): this {
    return this.when(condition, style);
  }

  else(style: Style | string): this {
    this.conditions.push([true, style]);
    return this;
  }

  formatText(text: string): string {
    for (const [condition, style] of this.conditions) {
      let isTrue: boolean;
      try {
        isTrue = typeof condition === 'function' ? condition() : condition;
      } catch (error) {
        // Fix: Add debug logging for swallowed errors
        if (typeof process !== 'undefined' && process.env && process.env.DEBUG) {
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('Condition evaluation error:', error);
          }
        }
        // If condition function throws, treat as false
        isTrue = false;
      }

      if (isTrue) {
        if (typeof style === 'string') {
          return style;
        }
        return style.apply(text);
      }
    }

    if (this.options.defaultStyle) {
      return this.options.defaultStyle.apply(text);
    }

    return this.options.fallback || text;
  }
}

export function conditional(): ConditionalFormatter;
export function conditional(condition: any, options?: ConditionalOptions): any;
export function conditional(
  condition?: any,
  options?: ConditionalOptions
  // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents -- implementation signature as published in 1.x
): any & { when: (...args: any[]) => any } {
  // If no arguments provided, return a new ConditionalFormatter for chaining
  if (arguments.length === 0) {
    return new ConditionalFormatter(options);
  }

  if (condition) {
    // Same chainable API as the main export: conditional(x).red.bold('text')
    return Formatter.create();
  }
  // For falsy values including null, return no-op proxy
  return createNoOpProxy();
}

// Helper function to create a no-op proxy
function createNoOpProxy(): any {
  const noOp = (...args: unknown[]): string => {
    const [first] = args;
    if (Array.isArray(first) && 'raw' in first) {
      // Tagged template: return the plain interpolated text
      return String.raw({ raw: first }, ...args.slice(1));
    }
    // eslint-disable-next-line @typescript-eslint/no-base-to-string -- any value is printed as in 1.x
    return first == null ? '' : String(first);
  };

  // Style getters return the same callable proxy and colour methods return a
  // function that yields it, so chains such as .bold.red('x') or .hex('#fff')('x')
  // work and simply return the text unchanged.
  const colorMethods = new Set(['rgb', 'hex', 'bgRgb', 'bgHex', 'color', 'bgColor']);
  const proxy: any = new Proxy(noOp, {
    get: (_target, prop) => {
      if (prop === 'apply') return (text: string) => noOp(text);
      if (typeof prop === 'string' && colorMethods.has(prop)) return () => proxy;
      return proxy;
    },
    apply: (_target, _thisArg, args) => noOp(...args)
  });
  return proxy;
}

export interface LogLevel {
  name: string;
  value: number;
  style: Style;
  prefix?: string;
}

export const logLevels: Record<string, LogLevel> = {
  trace: { name: 'TRACE', value: 10, style: new Style().gray, prefix: '🔍' },
  debug: { name: 'DEBUG', value: 20, style: new Style().cyan, prefix: '🐛' },
  info: { name: 'INFO', value: 30, style: new Style().blue, prefix: 'ℹ️' },
  warn: { name: 'WARN', value: 40, style: new Style().yellow, prefix: '⚠️' },
  error: { name: 'ERROR', value: 50, style: new Style().red, prefix: '❌' },
  fatal: { name: 'FATAL', value: 60, style: new Style().red.bold.inverse, prefix: '💀' }
};

export class LogFormatter {
  private minLevel: number;
  private usePrefix: boolean;
  private timestamp: boolean;

  constructor(options: { minLevel?: string; usePrefix?: boolean; timestamp?: boolean } = {}) {
    this.minLevel = logLevels[options.minLevel || 'info']!.value;
    this.usePrefix = options.usePrefix ?? true;
    this.timestamp = options.timestamp ?? false;
  }

  format(level: string, message: string): string | null {
    const logLevel = logLevels[level];
    if (!logLevel || logLevel.value < this.minLevel) {
      return null;
    }

    let output = '';

    if (this.timestamp) {
      const time = new Date().toISOString();
      output += new Style().gray.apply(`[${time}] `);
    }

    if (this.usePrefix && logLevel.prefix) {
      output += logLevel.prefix + ' ';
    }

    output += logLevel.style.apply(`[${logLevel.name}]`) + ' ';
    output += message;

    return output;
  }

  trace(message: string): string | null {
    return this.format('trace', message);
  }

  debug(message: string): string | null {
    return this.format('debug', message);
  }

  info(message: string): string | null {
    return this.format('info', message);
  }

  warn(message: string): string | null {
    return this.format('warn', message);
  }

  error(message: string): string | null {
    return this.format('error', message);
  }

  fatal(message: string): string | null {
    return this.format('fatal', message);
  }
}

export function createLogFormatter(
  options?: ConstructorParameters<typeof LogFormatter>[0]
): LogFormatter {
  return new LogFormatter(options);
}

export interface StatusFormatter {
  success(text: string): string;
  error(text: string): string;
  warning(text: string): string;
  info(text: string): string;
  pending(text: string): string;
  skipped(text: string): string;
}

export function createStatusFormatter(): StatusFormatter {
  return {
    success: (text: string) => new Style().green.apply('✓ ') + text,
    error: (text: string) => new Style().red.apply('✗ ') + text,
    warning: (text: string) => new Style().yellow.apply('⚠ ') + text,
    info: (text: string) => new Style().blue.apply('ℹ ') + text,
    pending: (text: string) => new Style().gray.apply('◌ ') + text,
    skipped: (text: string) => new Style().gray.dim.apply('⊘ ') + text
  };
}

// Helper function for color conditional
export function color(input: string, fallback?: string | Style): string {
  // If input contains ANSI codes, return it, otherwise return fallback
  if (input && typeof input === 'string' && input.includes('\u001B[')) {
    return input;
  }

  // Handle fallback - if it's a Style object, apply it to the input
  if (fallback && typeof fallback === 'object' && 'apply' in fallback) {
    return fallback.apply(input);
  }

  return (fallback as string) || input;
}

// Add when method to conditional function for chaining API
conditional.when = function (
  condition: Condition | (() => Promise<boolean>),
  text: string,
  style?: Style | string
): string | Promise<string> {
  try {
    if (typeof condition === 'function') {
      const result = condition();
      // Handle async functions that return promises
      if (
        result &&
        typeof result === 'object' &&
        'then' in result &&
        typeof result.then === 'function'
      ) {
        return result
          .then((isTrue: boolean) => {
            if (isTrue && style) {
              if (typeof style === 'string') {
                return style;
              }
              return style.apply(text);
            }
            return text;
          })
          .catch(() => {
            // If async condition rejects, return text unchanged
            return text;
          });
      }
      // Handle sync functions
      const isTrue = result as boolean;
      if (isTrue && style) {
        if (typeof style === 'string') {
          return style;
        }
        return style.apply(text);
      }
      return text;
    }

    // Handle boolean conditions
    const isTrue = condition;
    if (isTrue && style) {
      if (typeof style === 'string') {
        return style;
      }
      return style.apply(text);
    }
    return text;
  } catch (error) {
    // Fix: Add debug logging for swallowed errors
    if (typeof process !== 'undefined' && process.env && process.env.DEBUG) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('Conditional formatting error:', error);
      }
    }
    // If condition throws, return text unchanged
    return text;
  }
};
