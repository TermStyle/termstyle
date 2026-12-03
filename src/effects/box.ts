import { Style } from '../styles/style';
import { stringWidth, charWidth, tokenizeAnsi } from '../core/ansi';

export type BoxStyle = 'single' | 'double' | 'round' | 'bold' | 'ascii';

export interface BoxOptions {
  padding?: number | { top?: number; right?: number; bottom?: number; left?: number };
  margin?: number | { top?: number; right?: number; bottom?: number; left?: number };
  borderStyle?: BoxStyle;
  borderColor?: string | [number, number, number];
  backgroundColor?: string | [number, number, number];
  align?: 'left' | 'center' | 'right';
  title?: string;
  titleAlignment?: 'left' | 'center' | 'right';
  width?: number;
  wrap?: boolean;
}

const boxStyles = {
  single: {
    topLeft: '┌',
    topRight: '┐',
    bottomLeft: '└',
    bottomRight: '┘',
    horizontal: '─',
    vertical: '│'
  },
  double: {
    topLeft: '╔',
    topRight: '╗',
    bottomLeft: '╚',
    bottomRight: '╝',
    horizontal: '═',
    vertical: '║'
  },
  round: {
    topLeft: '╭',
    topRight: '╮',
    bottomLeft: '╰',
    bottomRight: '╯',
    horizontal: '─',
    vertical: '│'
  },
  bold: {
    topLeft: '┏',
    topRight: '┓',
    bottomLeft: '┗',
    bottomRight: '┛',
    horizontal: '━',
    vertical: '┃'
  },
  ascii: {
    topLeft: '+',
    topRight: '+',
    bottomLeft: '+',
    bottomRight: '+',
    horizontal: '-',
    vertical: '|'
  }
} as const;

function getPadding(padding: BoxOptions['padding']): {
  top: number;
  right: number;
  bottom: number;
  left: number;
} {
  if (typeof padding === 'number') {
    return { top: padding, right: padding, bottom: padding, left: padding };
  }
  return {
    top: padding?.top ?? 0,
    right: padding?.right ?? 0,
    bottom: padding?.bottom ?? 0,
    left: padding?.left ?? 0
  };
}

/**
 * Splits a word wider than `width` columns into chunks of at most `width`
 * columns. Never cuts through an ANSI escape sequence or a surrogate pair.
 */
function splitWord(word: string, width: number): string[] {
  const chunks: string[] = [];
  let current = '';
  let currentWidth = 0;
  for (const token of tokenizeAnsi(word)) {
    if (token.ansi) {
      current += token.value;
      continue;
    }
    for (const char of token.value) {
      const w = charWidth(char);
      if (currentWidth + w > width && currentWidth > 0) {
        chunks.push(current);
        current = '';
        currentWidth = 0;
      }
      current += char;
      currentWidth += w;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function wrapText(text: string, width: number): string[] {
  const lines: string[] = [];
  const words = text.split(' ');
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;

    if (stringWidth(testLine) <= width) {
      currentLine = testLine;
    } else {
      // Save current line if it exists
      if (currentLine) lines.push(currentLine);

      // Words longer than the width are split into chunks that fit
      if (stringWidth(word) > width) {
        const chunks = splitWord(word, width);
        currentLine = chunks.pop() ?? '';
        lines.push(...chunks);
      } else {
        currentLine = word;
      }
    }
  }

  if (currentLine) lines.push(currentLine);
  return lines;
}

// SGR attributes a content line can leave switched on, and the code that turns each off.
const SGR_OFF: Record<string, number> = {
  bold: 22,
  dim: 22,
  italic: 23,
  underline: 24,
  blink: 25,
  inverse: 27,
  hidden: 28,
  strikethrough: 29,
  fg: 39,
  bg: 49,
  overline: 55
};
const SGR_ON: Record<number, string> = {
  1: 'bold',
  2: 'dim',
  3: 'italic',
  4: 'underline',
  5: 'blink',
  6: 'blink',
  7: 'inverse',
  8: 'hidden',
  9: 'strikethrough',
  53: 'overline'
};

/** Updates `state` (attribute -> sequence that sets it) with the parameters of one SGR sequence. */
function applySgr(state: Map<string, string>, params: string): void {
  const codes = params === '' ? [0] : params.split(';').map(Number);
  for (let i = 0; i < codes.length; i++) {
    const code = codes[i]!;
    if (code === 0) {
      state.clear();
      continue;
    }
    const offFor = Object.keys(SGR_OFF).filter(attribute => SGR_OFF[attribute] === code);
    if (offFor.length > 0) {
      for (const attribute of offFor) state.delete(attribute);
      continue;
    }
    let attribute = SGR_ON[code];
    let length = 1;
    if ((code >= 30 && code <= 38) || (code >= 90 && code <= 97)) attribute = 'fg';
    if ((code >= 40 && code <= 48) || (code >= 100 && code <= 107)) attribute = 'bg';
    if (code === 38 || code === 48) length = codes[i + 1] === 5 ? 3 : codes[i + 1] === 2 ? 5 : 1;
    if (attribute) state.set(attribute, `\u001B[${codes.slice(i, i + length).join(';')}m`);
    i += length - 1;
  }
}

/**
 * Makes every content line self-contained: styles still active at the end of a line are
 * turned off there and switched on again at the start of the next line, so the border
 * drawn between them never takes the content's colour.
 */
function closeStylesPerLine(lines: string[]): string[] {
  const state = new Map<string, string>();
  return lines.map(line => {
    const reopen = [...state.values()].join('');
    for (const token of tokenizeAnsi(line)) {
      const params = token.value.slice(2, -1);
      if (token.ansi && token.value.startsWith('\u001B[') && token.value.endsWith('m')) {
        if (/^[\d;]*$/.test(params)) applySgr(state, params);
      }
    }
    const off = new Set([...state.keys()].map(attribute => SGR_OFF[attribute]));
    return reopen + line + [...off].map(code => `\u001B[${code}m`).join('');
  });
}

function alignText(text: string, width: number, align: 'left' | 'center' | 'right'): string {
  const textLength = stringWidth(text);
  const totalPadding = width - textLength;

  if (totalPadding <= 0) return text;

  switch (align) {
    case 'center': {
      const leftPad = Math.floor(totalPadding / 2);
      const rightPad = totalPadding - leftPad;
      return ' '.repeat(leftPad) + text + ' '.repeat(rightPad);
    }
    case 'right': {
      return ' '.repeat(totalPadding) + text;
    }
    default:
      return text + ' '.repeat(totalPadding);
  }
}

export function box(content: string, options: BoxOptions = {}): string {
  const {
    padding = 0,
    margin = 0,
    borderStyle = 'single',
    borderColor,
    backgroundColor,
    align = 'left',
    title,
    titleAlignment = 'center',
    width,
    wrap = true
  } = options;

  const style = boxStyles[borderStyle];
  const pad = getPadding(padding);
  const mar = getPadding(margin);

  let lines = content.split('\n');

  // FIX BUG-002: Validate that computed width is positive before wrapping
  if (width && wrap) {
    const availableWidth = Math.max(1, width - pad.left - pad.right - 2);
    lines = lines.flatMap(line => wrapText(line, availableWidth));
  }
  lines = closeStylesPerLine(lines);

  // FIX BUG-001: Use reduce instead of spread operator to prevent stack overflow with large arrays
  const maxLineLength = lines.reduce((max, line) => Math.max(max, stringWidth(line)), 0);

  // Calculate minimum width needed for the title (including spacing)
  let titleWidth = 0;
  if (title) {
    const titleLen = stringWidth(title);
    if (titleLen > maxLineLength) {
      // When title is longer than content, ensure at least 3 chars padding on each side
      titleWidth = titleLen + 8; // 8 for "─── title ───"
    } else {
      titleWidth = titleLen + 4; // 4 for "─ title ─"
    }
  }

  // Content width should accommodate both content and title
  const minContentWidth = Math.max(maxLineLength + pad.left + pad.right, titleWidth);

  const contentWidth = width ? Math.max(width - 2, titleWidth) : minContentWidth;

  const paddedLines = lines.map(line => {
    const aligned = alignText(line, contentWidth - pad.left - pad.right, align);
    return ' '.repeat(pad.left) + aligned + ' '.repeat(pad.right);
  });

  for (let i = 0; i < pad.top; i++) {
    paddedLines.unshift(' '.repeat(contentWidth));
  }

  for (let i = 0; i < pad.bottom; i++) {
    paddedLines.push(' '.repeat(contentWidth));
  }

  let borderStyle_ = new Style();
  if (borderColor) {
    borderStyle_ =
      typeof borderColor === 'string'
        ? borderStyle_.color(borderColor)
        : borderStyle_.color(borderColor);
  }

  let topBorder = style.topLeft + style.horizontal.repeat(contentWidth) + style.topRight;

  if (title) {
    const titleLength = stringWidth(title);
    const availableSpace = contentWidth - titleLength - 2; // -2 for the spaces around title

    // FIX BUG-001: Validate availableSpace is non-negative before using in .repeat()
    // When title is too long, prevent RangeError by ensuring repeat count is >= 0
    const safeAvailableSpace = Math.max(0, availableSpace);

    let leftPadding: string, rightPadding: string;

    switch (titleAlignment) {
      case 'center': {
        const leftSpaces = Math.ceil(safeAvailableSpace / 2);
        const rightSpaces = safeAvailableSpace - leftSpaces;
        leftPadding = style.horizontal.repeat(leftSpaces) + ' ';
        rightPadding = ' ' + style.horizontal.repeat(rightSpaces);
        break;
      }
      case 'left': {
        leftPadding = ' ';
        rightPadding = ' ' + style.horizontal.repeat(safeAvailableSpace);
        break;
      }
      case 'right': {
        leftPadding = style.horizontal.repeat(safeAvailableSpace) + ' ';
        rightPadding = ' ';
        break;
      }
      default: {
        const defaultLeftSpaces = Math.floor(safeAvailableSpace / 2);
        const defaultRightSpaces = safeAvailableSpace - defaultLeftSpaces;
        leftPadding = style.horizontal.repeat(defaultLeftSpaces) + ' ';
        rightPadding = ' ' + style.horizontal.repeat(defaultRightSpaces);
      }
    }

    topBorder = style.topLeft + leftPadding + title + rightPadding + style.topRight;
  }

  const bottomBorder = style.bottomLeft + style.horizontal.repeat(contentWidth) + style.bottomRight;

  const boxLines: string[] = [];

  boxLines.push(borderStyle_.apply(topBorder));

  paddedLines.forEach(line => {
    let fullLine = borderStyle_.apply(style.vertical) + line + borderStyle_.apply(style.vertical);

    if (backgroundColor) {
      const bgStyle =
        typeof backgroundColor === 'string'
          ? new Style().bgColor(backgroundColor)
          : new Style().bgColor(backgroundColor);
      fullLine = bgStyle.apply(fullLine);
    }

    boxLines.push(fullLine);
  });

  boxLines.push(borderStyle_.apply(bottomBorder));

  if (mar.top > 0) {
    for (let i = 0; i < mar.top; i++) {
      boxLines.unshift('');
    }
  }

  if (mar.bottom > 0) {
    for (let i = 0; i < mar.bottom; i++) {
      boxLines.push('');
    }
  }

  return boxLines
    .map(line => {
      if (mar.left > 0 && line !== '') {
        return ' '.repeat(mar.left) + line;
      }
      return line;
    })
    .join('\n');
}

// Add create alias for backward compatibility
export const create = box;

// Export default for CommonJS compatibility
export default Object.assign(box, {
  box,
  create
});
