import { release } from 'os';

export interface TerminalInfo {
  supportsColor: boolean;
  colorLevel: 0 | 1 | 2 | 3;
  isTTY: boolean;
  isCI: boolean;
  width: number;
  height: number;
  columns: number;
  rows: number;
}

const getIsCI = (): boolean =>
  Boolean(
    process.env.CI ||
    process.env.CONTINUOUS_INTEGRATION ||
    process.env.BUILD_NUMBER ||
    process.env.RUN_ID ||
    false
  );

type ColorLevel = 0 | 1 | 2 | 3;

export interface ColorDetectionInput {
  env: NodeJS.ProcessEnv;
  isTTY: boolean;
  platform?: NodeJS.Platform;
  osRelease?: string;
}

/**
 * Parses FORCE_COLOR the way Node.js and supports-color do:
 * '' / 'true' / '1' -> 16 colours, '2' -> 256, '3' (or more) -> 16 million,
 * '0' / 'false' -> no colour. Returns undefined when FORCE_COLOR is not set.
 */
function parseForceColor(value: string | undefined): ColorLevel | undefined {
  if (value === undefined) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === '' || normalized === 'true') return 1;
  if (normalized === 'false') return 0;
  const level = Number.parseInt(normalized, 10);
  if (Number.isNaN(level)) return 1; // set to something: the user asked for colour
  return Math.max(0, Math.min(3, level)) as ColorLevel;
}

/**
 * Pure colour-level detection (exported for testing and custom streams).
 * Precedence: FORCE_COLOR > NO_COLOR / NODE_DISABLE_COLORS (when non-empty) >
 * non-TTY > TERM=dumb > Windows build > CI > COLORTERM / TERM heuristics.
 */
export function detectColorLevel({
  env,
  isTTY,
  platform = process.platform,
  osRelease
}: ColorDetectionInput): ColorLevel {
  const forced = parseForceColor(env.FORCE_COLOR);
  if (forced !== undefined) return forced;

  if (env.NO_COLOR || env.NODE_DISABLE_COLORS) return 0;
  if (!isTTY) return 0;
  if (env.TERM === 'dumb') return 0;

  if (platform === 'win32') {
    const parts = (osRelease ?? safeRelease()).split('.');
    const major = Number.parseInt(parts[0]!, 10);
    const build = Number.parseInt(parts[2]!, 10);
    if (Number.isNaN(major) || Number.isNaN(build)) return 1;
    if (major >= 10 && build >= 10586) return build >= 14931 ? 3 : 2;
    return 1;
  }

  if (env.CI) {
    if (env.GITHUB_ACTIONS || env.GITEA_ACTIONS) return 3;
    if (
      ['TRAVIS', 'CIRCLECI', 'APPVEYOR', 'GITLAB_CI', 'BUILDKITE', 'DRONE'].some(
        name => name in env
      )
    )
      return 1;
    return 0;
  }

  const colorterm = env.COLORTERM?.toLowerCase();
  if (colorterm === 'truecolor' || colorterm === '24bit') return 3;
  if (env.TERM === 'xterm-kitty' || env.TERM === 'xterm-ghostty' || env.TERM === 'wezterm')
    return 3;
  if (env.TERM_PROGRAM === 'iTerm.app') {
    const major = Number.parseInt((env.TERM_PROGRAM_VERSION || '').split('.')[0]!, 10);
    return major >= 3 ? 3 : 2;
  }
  if (env.TERM_PROGRAM === 'Apple_Terminal') return 2;

  const term = env.TERM || '';
  if (/-256(?:colou?r)?$/i.test(term)) return 2;
  if (/^(?:screen|xterm|vt100|vt220|rxvt|tmux|alacritty)|color|ansi|cygwin|linux/i.test(term))
    return 1;
  if (colorterm) return 1;

  return 0;
}

function safeRelease(): string {
  try {
    return release();
  } catch {
    return '';
  }
}

const getColorLevel = (): ColorLevel => {
  try {
    return detectColorLevel({ env: process.env, isTTY: Boolean(process.stdout?.isTTY) });
  } catch {
    return 0; // Safe fallback
  }
};

/** Positive integer from an environment variable such as COLUMNS, or undefined. */
function envSize(value: string | undefined): number | undefined {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export const getTerminalInfo = (): TerminalInfo => {
  try {
    const colorLevel = getColorLevel();
    // Not a TTY (piped, CI): stdout has no size, so honour COLUMNS/LINES before the 80x24 default.
    const columns = Math.max(1, process.stdout?.columns || envSize(process.env.COLUMNS) || 80);
    const rows = Math.max(1, process.stdout?.rows || envSize(process.env.LINES) || 24);

    return {
      supportsColor: colorLevel > 0,
      colorLevel,
      isTTY: Boolean(process.stdout?.isTTY),
      isCI: getIsCI(),
      width: columns,
      height: rows,
      columns,
      rows
    };
  } catch {
    // Safe fallback terminal info
    return {
      supportsColor: false,
      colorLevel: 0,
      isTTY: false,
      isCI: false,
      width: 80,
      height: 24,
      columns: 80,
      rows: 24
    };
  }
};

let terminalInfo: TerminalInfo | null = null;
let terminalInfoTimestamp = 0;
let resizeListener: (() => void) | null = null;

// Cache TTL in milliseconds (5 minutes)
const TERMINAL_INFO_TTL = 5 * 60 * 1000;

export const terminal = (): TerminalInfo => {
  const now = Date.now();

  // Check if cache is expired or doesn't exist
  if (!terminalInfo || now - terminalInfoTimestamp > TERMINAL_INFO_TTL) {
    terminalInfo = getTerminalInfo();
    terminalInfoTimestamp = now;
  }

  return terminalInfo;
};

export const updateTerminalInfo = (): void => {
  terminalInfo = getTerminalInfo();
  terminalInfoTimestamp = Date.now();
};

export const cleanup = (): void => {
  if (
    resizeListener &&
    typeof process !== 'undefined' &&
    process.stdout &&
    typeof process.stdout.removeListener === 'function'
  ) {
    try {
      process.stdout.removeListener('resize', resizeListener);
      resizeListener = null;
    } catch {
      // Ignore cleanup errors
    }
  }
  terminalInfo = null;
};

// Safe event listener registration - prevent duplicate listeners
if (typeof process !== 'undefined' && process.stdout && typeof process.stdout.on === 'function') {
  try {
    // Only register if we haven't already
    if (!resizeListener) {
      resizeListener = updateTerminalInfo;
      process.stdout.on('resize', resizeListener);

      // Register cleanup on process exit to prevent memory leaks
      if (typeof process.once === 'function') {
        process.once('exit', cleanup);
      }
    }
  } catch {
    // Ignore event listener registration errors
  }
}
