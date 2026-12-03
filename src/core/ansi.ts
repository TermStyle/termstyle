export const ESC = '\u001B[';
export const RESET = ESC + '0m';

export const ansiCode = (code: number | string): string => ESC + code + 'm';
export const ansi = (code: number | string): string => String(code);

export const ansiCodes = {
  reset: 0,
  bold: 1,
  dim: 2,
  italic: 3,
  underline: 4,
  blink: 5,
  rapidBlink: 6,
  inverse: 7,
  hidden: 8,
  strikethrough: 9,

  resetBold: 22,
  resetDim: 22,
  resetItalic: 23,
  resetUnderline: 24,
  resetBlink: 25,
  resetInverse: 27,
  resetHidden: 28,
  resetStrikethrough: 29,

  black: 30,
  red: 31,
  green: 32,
  yellow: 33,
  blue: 34,
  magenta: 35,
  cyan: 36,
  white: 37,
  defaultColor: 39,

  bgBlack: 40,
  bgRed: 41,
  bgGreen: 42,
  bgYellow: 43,
  bgBlue: 44,
  bgMagenta: 45,
  bgCyan: 46,
  bgWhite: 47,
  bgDefaultColor: 49,

  brightBlack: 90,
  brightRed: 91,
  brightGreen: 92,
  brightYellow: 93,
  brightBlue: 94,
  brightMagenta: 95,
  brightCyan: 96,
  brightWhite: 97,

  bgBrightBlack: 100,
  bgBrightRed: 101,
  bgBrightGreen: 102,
  bgBrightYellow: 103,
  bgBrightBlue: 104,
  bgBrightMagenta: 105,
  bgBrightCyan: 106,
  bgBrightWhite: 107
} as const;

export type AnsiCode = keyof typeof ansiCodes;

export const rgb = (r: number, g: number, b: number): string => {
  return `38;2;${r};${g};${b}`;
};

export const bgRgb = (r: number, g: number, b: number): string => {
  return `48;2;${r};${g};${b}`;
};

export const ansi256 = (code: number): string => {
  return `38;5;${code}`;
};

export const bgAnsi256 = (code: number): string => {
  return `48;5;${code}`;
};

export const hexToRgb = (hex: string): [number, number, number] => {
  if (!hex || typeof hex !== 'string') {
    return [0, 0, 0]; // Default to black for invalid input
  }
  let cleanHex = hex.replace('#', '');

  // Handle 3-character hex codes
  if (cleanHex.length === 3) {
    cleanHex = cleanHex
      .split('')
      .map(char => char + char)
      .join('');
  }

  // Validate hex string length
  if (cleanHex.length !== 6) {
    return [0, 0, 0]; // Default to black for invalid hex length
  }

  const r = parseInt(cleanHex.slice(0, 2), 16);
  const g = parseInt(cleanHex.slice(2, 4), 16);
  const b = parseInt(cleanHex.slice(4, 6), 16);

  // Validate parsed values to prevent NaN from malformed hex strings
  if (isNaN(r) || isNaN(g) || isNaN(b)) {
    return [0, 0, 0]; // Default to black for invalid hex characters
  }

  return [r, g, b];
};

export const rgbToAnsi256 = (r: number, g: number, b: number): number => {
  // Check if it's a grayscale value (exact match)
  if (r === g && g === b) {
    if (r < 8) return 16;
    if (r > 238) return 231;
    // ANSI 256 grayscale: colors 232-255 represent rgb(8,8,8) to rgb(238,238,238)
    // incrementing by 10 for each level
    const index = Math.round((r - 8) / 10);
    return 232 + Math.min(index, 23);
  }

  const ansiR = Math.round(r / 51);
  const ansiG = Math.round(g / 51);
  const ansiB = Math.round(b / 51);

  return 16 + 36 * ansiR + 6 * ansiG + ansiB;
};

// CSI (ESC [ or C1 0x9B) parameter bytes, intermediate bytes, one final byte, and
// OSC (ESC ]) strings ended by BEL or ST. The character classes are disjoint, so
// matching stays linear even on long, unterminated or adversarial input.
const ANSI_PATTERN =
  // eslint-disable-next-line no-control-regex
  /(?:\u001B\[|\u009B)[0-?]*[ -/]*[@-~]|\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)/g;

/** Maps an ANSI-256 colour index to the closest of the 16 basic colours (foreground code 30-37 / 90-97). */
export const ansi256ToAnsi16 = (code: number): number => {
  if (code < 8) return 30 + code;
  if (code < 16) return 90 + (code - 8);
  let red: number;
  let green: number;
  let blue: number;
  if (code >= 232) {
    red = green = blue = ((code - 232) * 10 + 8) / 255;
  } else {
    const index = code - 16;
    const remainder = index % 36;
    red = Math.floor(index / 36) / 5;
    green = Math.floor(remainder / 6) / 5;
    blue = (remainder % 6) / 5;
  }
  const value = Math.max(red, green, blue) * 2;
  if (value === 0) return 30;
  let result = 30 + ((Math.round(blue) << 2) | (Math.round(green) << 1) | Math.round(red));
  if (value === 2) result += 60;
  return result;
};

/** Maps an RGB colour to the closest basic foreground code (30-37 / 90-97). */
export const rgbToAnsi16 = (r: number, g: number, b: number): number =>
  ansi256ToAnsi16(rgbToAnsi256(r, g, b));

export const stripAnsi = (str: string): string => {
  if (typeof str !== 'string') {
    return String(str);
  }
  if (!str.includes('\u001B') && !str.includes('\u009B')) {
    return str;
  }
  return str.replace(ANSI_PATTERN, '');
};

/**
 * Splits a string into ANSI escape sequences and visible text, in order.
 * Used by effects that must not cut through an escape sequence.
 */
export const tokenizeAnsi = (str: string): Array<{ ansi: boolean; value: string }> => {
  const tokens: Array<{ ansi: boolean; value: string }> = [];
  let last = 0;
  ANSI_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ANSI_PATTERN.exec(str)) !== null) {
    if (match.index > last) tokens.push({ ansi: false, value: str.slice(last, match.index) });
    tokens.push({ ansi: true, value: match[0] });
    last = match.index + match[0].length;
  }
  if (last < str.length) tokens.push({ ansi: false, value: str.slice(last) });
  return tokens;
};

// East Asian Wide / Fullwidth ranges and wide emoji blocks (sorted, inclusive).
const WIDE_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0x1100, 0x115f],
  [0x231a, 0x231b],
  [0x2329, 0x232a],
  [0x23e9, 0x23ec],
  [0x23f0, 0x23f0],
  [0x23f3, 0x23f3],
  [0x25fd, 0x25fe],
  [0x2614, 0x2615],
  [0x2648, 0x2653],
  [0x267f, 0x267f],
  [0x2693, 0x2693],
  [0x26a1, 0x26a1],
  [0x26aa, 0x26ab],
  [0x26bd, 0x26be],
  [0x26c4, 0x26c5],
  [0x26ce, 0x26ce],
  [0x26d4, 0x26d4],
  [0x26ea, 0x26ea],
  [0x26f2, 0x26f3],
  [0x26f5, 0x26f5],
  [0x26fa, 0x26fa],
  [0x26fd, 0x26fd],
  [0x2705, 0x2705],
  [0x270a, 0x270b],
  [0x2728, 0x2728],
  [0x274c, 0x274c],
  [0x274e, 0x274e],
  [0x2753, 0x2755],
  [0x2757, 0x2757],
  [0x2795, 0x2797],
  [0x27b0, 0x27b0],
  [0x27bf, 0x27bf],
  [0x2b1b, 0x2b1c],
  [0x2b50, 0x2b50],
  [0x2b55, 0x2b55],
  [0x2e80, 0x303e],
  [0x3041, 0x33ff],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xa000, 0xa4cf],
  [0xa960, 0xa97f],
  [0xac00, 0xd7a3],
  [0xf900, 0xfaff],
  [0xfe10, 0xfe19],
  [0xfe30, 0xfe6f],
  [0xff00, 0xff60],
  [0xffe0, 0xffe6],
  [0x16fe0, 0x16fe4],
  [0x17000, 0x18aff],
  [0x1b000, 0x1b2ff],
  [0x1f004, 0x1f004],
  [0x1f0cf, 0x1f0cf],
  [0x1f18e, 0x1f18e],
  [0x1f191, 0x1f19a],
  [0x1f200, 0x1f202],
  [0x1f210, 0x1f23b],
  [0x1f240, 0x1f248],
  [0x1f250, 0x1f251],
  [0x1f260, 0x1f265],
  [0x1f300, 0x1f64f],
  [0x1f680, 0x1f6ff],
  [0x1f7e0, 0x1f7eb],
  [0x1f90c, 0x1f9ff],
  [0x1fa70, 0x1faff],
  [0x20000, 0x2fffd],
  [0x30000, 0x3fffd]
];

const isWide = (cp: number): boolean => {
  let lo = 0;
  let hi = WIDE_RANGES.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [from, to] = WIDE_RANGES[mid]!;
    if (cp < from) hi = mid - 1;
    else if (cp > to) lo = mid + 1;
    else return true;
  }
  return false;
};

const isZeroWidth = (cp: number): boolean =>
  cp === 0x200b ||
  cp === 0x200c ||
  cp === 0x200d ||
  cp === 0x2060 ||
  cp === 0xfeff ||
  (cp >= 0xfe00 && cp <= 0xfe0f) || // variation selectors
  (cp >= 0x1f3fb && cp <= 0x1f3ff) || // emoji skin-tone modifiers
  (cp >= 0xe0000 && cp <= 0xe007f) || // tags
  (cp >= 0xe0100 && cp <= 0xe01ef); // variation selectors supplement

const COMBINING_MARK = /\p{M}/u;
const PICTOGRAPHIC = /\p{Extended_Pictographic}/u;

/** Width of a single code point (or emoji sequence part) in terminal columns. */
export const charWidth = (char: string): number => {
  const cp = char.codePointAt(0);
  if (cp === undefined) return 0;
  if (cp < 0x20 || (cp >= 0x7f && cp < 0xa0)) return 0; // control characters
  if (cp < 0x300) return 1; // fast path for Latin
  if (isZeroWidth(cp) || COMBINING_MARK.test(char)) return 0;
  return isWide(cp) ? 2 : 1;
};

/**
 * Number of terminal columns `str` occupies: ANSI sequences count as 0,
 * East Asian wide characters and emoji as 2, combining marks as 0.
 */
export const stringWidth = (str: string): number => {
  if (typeof str !== 'string' || str.length === 0) return 0;
  const plain = stripAnsi(str);
  let width = 0;
  let joined = false; // previous code point was a zero width joiner after a pictograph
  let pictograph = false; // previous glyph is a pictograph (emoji)
  let narrowPictograph = false; // previous glyph is a text-presentation pictograph
  for (const char of plain) {
    const cp = char.codePointAt(0)!;
    if (joined) {
      joined = false;
      // A pictograph joined to a pictograph renders inside it (ZWJ emoji sequences).
      if (PICTOGRAPHIC.test(char)) continue;
    }
    if (cp === 0x200d) {
      joined = pictograph;
      continue;
    }
    if (cp === 0xfe0f && narrowPictograph) {
      // VS16 turns a text-presentation pictograph (e.g. U+2600) into a wide emoji.
      width += 1;
      narrowPictograph = false;
      continue;
    }
    const w = charWidth(char);
    width += w;
    if (w > 0) {
      pictograph = PICTOGRAPHIC.test(char);
      narrowPictograph = w === 1 && pictograph;
    }
  }
  return width;
};

export const cursorUp = (n: number = 1): string => ESC + n + 'A';
export const cursorDown = (n: number = 1): string => ESC + n + 'B';
export const cursorForward = (n: number = 1): string => ESC + n + 'C';
export const cursorBackward = (n: number = 1): string => ESC + n + 'D';
export const cursorPosition = (row: number, col: number): string => ESC + row + ';' + col + 'H';
export const eraseLine = (): string => ESC + '2K';
export const eraseScreen = (): string => ESC + '2J';
export const saveCursor = (): string => ESC + 's';
export const restoreCursor = (): string => ESC + 'u';
export const hideCursor = (): string => ESC + '?25l';
export const showCursor = (): string => ESC + '?25h';
