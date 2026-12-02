import { Formatter, type FormatterAPI } from './formatter';
import { Style, type StyleOptions } from './styles/style';
import {
  terminal,
  getTerminalInfo,
  detectColorLevel,
  type TerminalInfo,
  type ColorDetectionInput
} from './utils/terminal';
import { gradientEnhanced as gradient, rainbow, type GradientOptions } from './effects/gradient';
import {
  animate,
  Animation,
  type AnimationType,
  type AnimationOptions,
  spinner,
  Spinner,
  type SpinnerName,
  spinners
} from './effects/animation';
import { box, type BoxOptions, type BoxStyle } from './effects/box';
import {
  progressBar,
  ProgressBar,
  type ProgressBarOptions,
  multiProgress,
  MultiProgress,
  type MultiProgressOptions,
  bar
} from './effects/progress';
import {
  createTemplateTag,
  type TemplateFunction,
  type TemplateHelpers,
  parse as templateParse
} from './template';
import {
  type Theme,
  ThemeManager,
  themes,
  defaultTheme,
  type ThemeColors,
  type ThemeStyles,
  type ThemeKey,
  type ThemeFormatter,
  type ThemedFormatters,
  create as themeCreate
} from './themes/theme';
import {
  conditional,
  ConditionalFormatter,
  type ConditionalOptions,
  createLogFormatter,
  LogFormatter,
  createStatusFormatter,
  type StatusFormatter,
  logLevels,
  color as conditionalColor
} from './conditional';
import { stripAnsi, stringWidth } from './core/ansi';
import { cacheManager } from './core/cache-manager';

const formatter = Formatter.create() as FormatterAPI;

export type TermStyle = FormatterAPI & {
  Style: typeof Style;
  Formatter: typeof Formatter;

  gradient: typeof gradient;
  rainbow: typeof rainbow;

  animate: typeof animate;
  Animation: typeof Animation;
  spinner: typeof spinner;
  Spinner: typeof Spinner;
  spinners: typeof spinners;

  box: typeof box;

  progressBar: typeof progressBar;
  ProgressBar: typeof ProgressBar;
  multiProgress: typeof multiProgress;
  MultiProgress: typeof MultiProgress;
  bar: typeof bar;

  template: TemplateFunction;
  createTemplate: typeof createTemplateTag;
  templateParse: typeof templateParse;

  ThemeManager: typeof ThemeManager;
  themes: typeof themes;

  conditional: typeof conditional;
  ConditionalFormatter: typeof ConditionalFormatter;
  createLogFormatter: typeof createLogFormatter;
  LogFormatter: typeof LogFormatter;
  createStatusFormatter: typeof createStatusFormatter;
  logLevels: typeof logLevels;
  conditionalColor: typeof conditionalColor;

  terminal: typeof terminal;
  getTerminalInfo: typeof getTerminalInfo;

  strip: typeof stripAnsi;
  stripAnsi: typeof stripAnsi;
  stringWidth: typeof stringWidth;

  create: typeof Formatter.create;

  supportsColor: boolean;
  level: 0 | 1 | 2 | 3;
};

const termstyle = Object.assign(formatter, {
  Style,
  Formatter,

  gradient,
  rainbow,

  animate,
  Animation,
  spinner,
  Spinner,
  spinners,

  box,

  progressBar,
  ProgressBar,
  multiProgress,
  MultiProgress,
  bar,

  template: createTemplateTag(),
  createTemplate: createTemplateTag,
  templateParse,

  ThemeManager,
  themes,

  conditional,
  ConditionalFormatter,
  createLogFormatter,
  LogFormatter,
  createStatusFormatter,
  logLevels,
  conditionalColor,

  terminal,
  getTerminalInfo,

  strip: stripAnsi,
  stripAnsi,
  stringWidth,

  // eslint-disable-next-line @typescript-eslint/unbound-method -- static create() does not use `this`
  create: Formatter.create
}) as unknown as TermStyle;

// Object.assign would copy the *current* values of getters, freezing them at
// import time. Define them as real accessors so they follow the terminal state.
Object.defineProperties(termstyle, {
  supportsColor: { get: () => terminal().supportsColor, enumerable: true, configurable: true },
  level: { get: () => terminal().colorLevel, enumerable: true, configurable: true }
});

// Create a style instance for easy access
const style = new Style();

export default termstyle;

// Export classes and functions
export {
  Style,
  Formatter,
  style,
  gradient,
  rainbow,
  bar,
  themeCreate,
  animate,
  Animation,
  spinner,
  Spinner,
  spinners,
  box,
  progressBar,
  ProgressBar,
  multiProgress,
  MultiProgress,
  createTemplateTag,
  templateParse,
  ThemeManager,
  themes,
  defaultTheme,
  conditional,
  ConditionalFormatter,
  createLogFormatter,
  LogFormatter,
  createStatusFormatter,
  logLevels,
  conditionalColor,
  terminal,
  getTerminalInfo,
  stripAnsi,
  stringWidth,
  detectColorLevel,
  cacheManager
};

// Errors thrown by termstyle, so callers can check `instanceof` and `code`
export {
  TermStyleError,
  ValidationError,
  TerminalError,
  ResourceError,
  AnimationError,
  ConfigurationError,
  ErrorCode,
  type ErrorDetails
} from './core/errors';

// Export types separately
export type {
  StyleOptions,
  FormatterAPI,
  GradientOptions,
  AnimationType,
  AnimationOptions,
  SpinnerName,
  BoxOptions,
  BoxStyle,
  ProgressBarOptions,
  MultiProgressOptions,
  TemplateFunction,
  TemplateHelpers,
  Theme,
  ThemeColors,
  ThemeStyles,
  ThemeKey,
  ThemeFormatter,
  ThemedFormatters,
  ConditionalOptions,
  StatusFormatter,
  TerminalInfo,
  ColorDetectionInput
};
