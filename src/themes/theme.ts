import { Style } from '../styles/style';

export interface ThemeColors {
  primary?: string | [number, number, number];
  secondary?: string | [number, number, number];
  success?: string | [number, number, number];
  error?: string | [number, number, number];
  warning?: string | [number, number, number];
  info?: string | [number, number, number];
  debug?: string | [number, number, number];
  muted?: string | [number, number, number];
  accent?: string | [number, number, number];
  highlight?: string | [number, number, number];
  [key: string]: string | [number, number, number] | undefined;
}

export interface ThemeStyles {
  heading1?: Style;
  heading2?: Style;
  heading3?: Style;
  text?: Style;
  bold?: Style;
  italic?: Style;
  underline?: Style;
  code?: Style;
  link?: Style;
  quote?: Style;
  list?: Style;
  [key: string]: Style | undefined;
}

export interface Theme {
  name: string;
  colors: ThemeColors;
  styles: ThemeStyles;
}

/** The named (non index-signature) keys of T. */
type KnownKeys<T> = keyof {
  [K in keyof T as string extends K ? never : number extends K ? never : K]: T[K];
};

/** The colour and style names every built-in theme defines (`primary`, `heading1`, ...). */
export type ThemeKey = KnownKeys<ThemeColors> | KnownKeys<ThemeStyles>;

/** A formatter returned by `ThemeManager.applyTheme()`: styles the text it is given. */
export type ThemeFormatter = (...args: any[]) => string;

/**
 * The formatters returned by `ThemeManager.applyTheme()`: one per colour and
 * style of the current theme. The keys in `K` (by default the names the
 * built-in themes define) are typed as present; any other key is indexed like
 * a `Record<string, ThemeFormatter>`.
 */
export type ThemedFormatters<K extends string = ThemeKey> = { [P in K]: ThemeFormatter } & Record<
  string,
  ThemeFormatter
>;

type StyleFactory = (base: Style) => Style;

/**
 * Builds a ThemeStyles object whose styles are created on access, so colour
 * codes are chosen for the colour level in effect when they are used rather
 * than the one detected at import time.
 */
function lazyStyles(factories: Record<string, StyleFactory>): ThemeStyles {
  const styles: ThemeStyles = {};
  for (const [name, factory] of Object.entries(factories)) {
    Object.defineProperty(styles, name, {
      get: () => factory(new Style()),
      enumerable: true,
      configurable: true
    });
  }
  return styles;
}

export const defaultTheme: Theme = {
  name: 'default',
  colors: {
    primary: '#0066cc',
    secondary: '#6c757d',
    success: '#28a745',
    error: '#dc3545',
    warning: '#ffc107',
    info: '#17a2b8',
    debug: '#6c757d',
    muted: '#999999',
    accent: '#e91e63',
    highlight: '#ffeb3b'
  },
  styles: lazyStyles({
    heading1: s => s.bold.underline,
    heading2: s => s.bold,
    heading3: s => s.underline,
    text: s => s,
    bold: s => s.bold,
    italic: s => s.italic,
    underline: s => s.underline,
    code: s => s.bgColor('#2d2d2d').color('#f8f8f2'),
    link: s => s.underline.color('#0066cc'),
    quote: s => s.italic.color('#6c757d'),
    list: s => s.color('#333333')
  })
};

export const themes: Record<string, Theme> = {
  default: defaultTheme,

  dark: {
    name: 'dark',
    colors: {
      primary: '#61afef',
      secondary: '#abb2bf',
      success: '#98c379',
      error: '#e06c75',
      warning: '#e5c07b',
      info: '#56b6c2',
      debug: '#5c6370',
      muted: '#5c6370',
      accent: '#c678dd',
      highlight: '#d19a66'
    },
    styles: lazyStyles({
      heading1: s => s.bold.color('#61afef'),
      heading2: s => s.bold.color('#98c379'),
      heading3: s => s.color('#e5c07b'),
      text: s => s.color('#abb2bf'),
      bold: s => s.bold,
      italic: s => s.italic,
      underline: s => s.underline,
      code: s => s.bgColor('#282c34').color('#abb2bf'),
      link: s => s.underline.color('#61afef'),
      quote: s => s.italic.color('#5c6370'),
      list: s => s.color('#abb2bf')
    })
  },

  ocean: {
    name: 'ocean',
    colors: {
      primary: '#0074d9',
      secondary: '#39cccc',
      success: '#2ecc40',
      error: '#ff4136',
      warning: '#ff851b',
      info: '#7fdbff',
      debug: '#b10dc9',
      muted: '#aaaaaa',
      accent: '#f012be',
      highlight: '#ffdc00'
    },
    styles: lazyStyles({
      heading1: s => s.bold.color('#0074d9'),
      heading2: s => s.bold.color('#39cccc'),
      heading3: s => s.color('#7fdbff'),
      text: s => s,
      bold: s => s.bold,
      italic: s => s.italic,
      underline: s => s.underline,
      code: s => s.bgColor('#001f3f').color('#7fdbff'),
      link: s => s.underline.color('#0074d9'),
      quote: s => s.italic.color('#39cccc'),
      list: s => s.color('#0074d9')
    })
  },

  forest: {
    name: 'forest',
    colors: {
      primary: '#228b22',
      secondary: '#8b4513',
      success: '#32cd32',
      error: '#dc143c',
      warning: '#ffa500',
      info: '#4682b4',
      debug: '#696969',
      muted: '#808080',
      accent: '#ff1493',
      highlight: '#ffd700'
    },
    styles: lazyStyles({
      heading1: s => s.bold.color('#228b22'),
      heading2: s => s.bold.color('#32cd32'),
      heading3: s => s.color('#8b4513'),
      text: s => s,
      bold: s => s.bold,
      italic: s => s.italic,
      underline: s => s.underline,
      code: s => s.bgColor('#013220').color('#90ee90'),
      link: s => s.underline.color('#228b22'),
      quote: s => s.italic.color('#8b4513'),
      list: s => s.color('#228b22')
    })
  }
};

// Helper function to create theme proxy objects
export function create(colors: ThemeColors): any {
  const style = new Style();
  const proxy: any = {};

  // Add color methods
  Object.entries(colors).forEach(([name, color]) => {
    if (color) {
      proxy[name] = (text: string) => style.color(color).apply(text);
    }
  });

  return proxy;
}

/**
 * Own-property lookup: theme, colour and style names such as "constructor" or
 * "toString" must not resolve to Object.prototype members.
 */
function own<T>(table: Record<string, T>, name: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(table, name) ? table[name] : undefined;
}

export class ThemeManager {
  private currentTheme: Theme;
  // No prototype: registerTheme('__proto__', ...) stores a theme like any other name.
  private customThemes: Record<string, Theme> = Object.create(null);

  constructor(themeName: string = 'default') {
    this.currentTheme = own(themes, themeName) || defaultTheme;
  }

  setTheme(themeName: string): void {
    const theme = own(themes, themeName) || own(this.customThemes, themeName);
    if (theme) {
      this.currentTheme = theme;
    } else {
      throw new Error(`Theme '${themeName}' not found`);
    }
  }

  getTheme(): Theme {
    return this.currentTheme;
  }

  registerTheme(theme: Theme): void;
  registerTheme(name: string, theme: Omit<Theme, 'name'>): void;
  registerTheme(nameOrTheme: string | Theme, theme?: Omit<Theme, 'name'>): void {
    if (typeof nameOrTheme === 'string' && theme) {
      this.customThemes[nameOrTheme] = { name: nameOrTheme, ...theme };
    } else if (typeof nameOrTheme === 'object' && 'name' in nameOrTheme) {
      this.customThemes[nameOrTheme.name] = nameOrTheme;
    } else {
      throw new Error('Invalid arguments to registerTheme');
    }
  }

  /**
   * Registers a theme built from a colour palette (and optional styles) and
   * makes it the current theme.
   */
  create(name: string, colors: ThemeColors, styles: ThemeStyles = {}): Theme {
    const theme: Theme = { name, colors: { ...colors }, styles: { ...styles } };
    this.customThemes[name] = theme;
    this.currentTheme = theme;
    return theme;
  }

  getColor(colorName: string): string | [number, number, number] | undefined {
    return own(this.currentTheme.colors, colorName);
  }

  getStyle(styleName: string): Style | undefined {
    return own(this.currentTheme.styles, styleName);
  }

  /**
   * Returns a formatter per colour and style of the current theme, e.g.
   * `applyTheme().primary('text')`. The built-in names (`primary`, `success`,
   * `heading1`, ...) are typed as present; name a custom theme's keys with the
   * type argument: `applyTheme<'brand' | 'accent'>()`. A name the current
   * theme does not define has no formatter at runtime.
   */
  applyTheme<K extends string = ThemeKey>(): ThemedFormatters<K> {
    const themedFormatters: Record<string, ThemeFormatter> = {};

    // Create themed color functions
    Object.entries(this.currentTheme.colors).forEach(([name, color]) => {
      if (color) {
        themedFormatters[name] = (text: string) => {
          return new Style().color(color).apply(text);
        };
      }
    });

    // Create themed style functions
    Object.entries(this.currentTheme.styles).forEach(([name, style]) => {
      if (style) {
        themedFormatters[name] = (text: string) => style.apply(text);
      }
    });

    return themedFormatters as ThemedFormatters<K>;
  }

  getCurrentTheme(): string {
    return this.currentTheme.name;
  }
}

// Export default for CommonJS compatibility
export default Object.assign(create, {
  create,
  ThemeManager,
  themes,
  defaultTheme
});
