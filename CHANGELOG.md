# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- A condition function that throws in `ConditionalFormatter#formatText()` (via `when()` /
  `elsif()`) or `conditional.when()`, or an async condition that rejects, is no longer treated as
  false with the error dropped (it was only logged when `DEBUG` was set): the error now reaches
  the caller.
- An `Animation` `onComplete` callback that throws is reported with `console.error` (prefixed
  `[TermStyle]`) instead of being dropped unless `DEBUG` was set, and a rejected promise from an
  async `onComplete` is no longer left unhandled.

## [1.4.4] - 2026-12-04

### Fixed
- `ThemeManager` looks up theme, colour and style names as own properties only. Names of
  `Object.prototype` members resolved to them: `setTheme('constructor')` succeeded and made
  the `Object` function the current theme (the next `getColor()` threw a `TypeError`),
  `new ThemeManager('toString')` did not fall back to the default theme, and
  `getColor('constructor')` / `getStyle('toString')` returned functions. They are now unknown
  names; a custom theme registered under such a name (including `__proto__`) still works.

## [1.4.3] - 2026-12-04

### Fixed
- An option passed explicitly as `undefined` replaced its default. `new Animation(text, type,
  { interval: undefined })` (and `animate()`) handed `setInterval` an undefined delay, which
  the runtime runs every millisecond, so the animation ran about 100 times too fast;
  `new ProgressBar({ total: undefined })` rendered `NaN/undefined 0%`, `format: undefined`
  threw a `TypeError` on the first `tick()`, and `MultiProgress#newBar(format, { total:
  undefined })` lost the `MultiProgress` defaults the same way. Undefined options now keep
  their defaults.

## [1.4.2] - 2026-12-03

### Fixed
- Styled text that contained line breaks kept the style open across them
  (`termstyle.bgRed('a\nb')` gave `ESC[41ma\nbESC[49m`), so the background colour was still
  active at the line feed and could fill the rest of the row, a prefix that a log tool adds to
  each line was drawn in the style, and a single line taken from the output was unbalanced.
  Styles are now closed before each `\n` (and `\r\n`) and opened again after it, as chalk does:
  `ESC[41maESC[49m\nESC[41mbESC[49m`. Single-line output is unchanged.
- `stringWidth()` dropped the character after any zero width joiner, so `'a\u200db'` measured
  1 column instead of 2 (and `box()` drew such lines too narrow). Only a pictograph joined to a
  pictograph (emoji ZWJ sequences such as 👨‍👩‍👧) is now counted inside the previous glyph.
- `box()` split styled content into rows (at `\n` and when wrapping) without closing the
  style, so the content colour spilled onto the border of the following rows. Each row now
  turns its styles off before the border and on again on the next row.

## [1.4.1] - 2026-12-02

### Fixed
- `rainbow()` was declared as returning `string | ((text) => string)` for every call, so
  `termstyle.rainbow('text')` could not be used as a string without a cast. It now has
  overloads that follow the runtime: `rainbow(text, options?)` returns `string`, `rainbow()`
  returns `(text, options?) => string`, and any other first argument returns `string` (`''`).
  The 1.x `(...args: any[])` signature is kept as the last overload for spread arguments.
  (`gradient()` already had such overloads.) Code that narrowed the old union and called the
  function branch after `rainbow(text)` now sees `never` there and should drop that branch.
- `ThemeManager.applyTheme()` returned `Record<string, (...args: any[]) => any>`, so with
  `noUncheckedIndexedAccess` the README example `colors.primary('text')` did not compile. It
  is now generic over the theme's keys and returns `ThemedFormatters<K>`: the names the
  built-in themes define (`primary`, `success`, `heading1`, ...) are typed as present, a custom
  theme's names can be given as the type argument (`applyTheme<'brand'>()`), other keys are
  still indexed like a `Record`, and every formatter returns `string`. The result is still
  assignable to the old `Record` type. New exported types: `ThemeKey`, `ThemeFormatter`,
  `ThemedFormatters`.

### Documentation
- README progress bar example: the sample line showed an ETA of `0:00`, but right after
  `progressBar.update(25)` no time has passed and `:etas` is blank (`25% `). The comment now
  shows the ETA one second after the start (`0:03`) and says it stays blank until then.
- `tests/readme/readme-examples.test.ts` runs every README example verbatim (colours forced to
  level 3, stdout captured) and checks the output the README shows; a drift guard fails when a
  README code block changes without the test.

## [1.4.0] - 2026-12-02

### Fixed
- Progress bar token values, bar characters and `templateParse()` variables containing
  `$&`, `$$`, `` $` `` or `$'` were mangled, because they were passed to
  `String.prototype.replace` as replacement patterns: `{ file: 'cost $$5' }` printed
  `cost $5`, and `$&` printed the placeholder itself. They are now inserted literally.
- ANSI 256 colour numbers outside 0–255 (or not whole numbers) were written as invalid
  escape sequences such as `ESC[38;5;256m`, or mapped to an arbitrary basic colour on
  16-colour terminals. `color(n)` / `bgColor(n)` now treat them like other invalid
  colours: the text is left unstyled (a `ValidationError` is thrown when
  `NODE_ENV=development`).
- `ErrorContext.withContext()` removed its keys when the callback finished instead of
  restoring the values they had before, so a nested call with the same key, or a key set
  earlier with `ErrorContext.add()`, was lost for the rest of the outer call. Earlier
  values are now restored (also when the callback throws).

### Added
- The error classes termstyle throws are exported from the package entry, with their
  types: `TermStyleError` (the base class), `ValidationError`, `TerminalError`,
  `ResourceError`, `AnimationError`, `ConfigurationError`, plus the `ErrorCode` enum and
  the `ErrorDetails` type, so callers can check `error instanceof ValidationError` or
  `error.code`. The default export is unchanged.

### Internal
- The changelog's stale second "Unreleased" heading is now a separate "Roadmap" section,
  and `src/core/errors.ts` is fully covered by tests.

## [1.3.0] - 2026-12-02

### Fixed
- Stopped spinners and animations are no longer kept alive. Every `Spinner` and
  `Animation` registered itself for exit cleanup when it was created and stayed registered
  after `stop()` / `succeed()` / `fail()` / `clear()`, so a long-running program that
  shows a spinner per task held on to every spinner it ever created. They are now
  tracked only while running (and while an animation is paused), which is when exit and
  Ctrl+C cleanup has something to restore.
- `bgHex('ff0000')` / `bgColor('ff0000')` (hex without `#`) gave a white background
  instead of red, although `hex()` / `color()` accept the same value, and an unknown
  background colour name gave a white background instead of leaving the text unchanged
  as `color()` does. Background and foreground colours now resolve strings the same way;
  `color()` also accepts the `rgb()` / `hsl()` strings `bgColor()` already did.
- `color('constructor')` (or `'__proto__'`) wrote a malformed escape sequence
  (`ESC[function Object() { [native code] }m`) and `ColorProcessor.isValidColorName()`
  accepted such `Object.prototype` names. They are now unknown colours.

## [1.2.0] - 2026-12-02

### Changed
- The package is now `"type": "module"`. The ESM build moved from `dist/index.mjs` to
  `dist/index.js` (types `dist/index.d.ts`) and the CommonJS build from `dist/index.js`
  to `dist/index.cjs` (types `dist/index.d.cts`); `main`, `module` and `types` point to
  the new files. `import` and `require` of `@oxog/termstyle` resolve through `exports`
  as before and expose the same exports. Tools that ignore `exports` and load
  `dist/index.js` directly now get the ESM build.
- The minified bundles keep their names (`keepNames`): exported classes and functions
  report their real `.name` (1.x reported minified names such as `Style.name === 'r'`),
  and error objects, whose `name` comes from `this.constructor.name`, are named
  `ValidationError`, `TerminalError` etc. again.
- Node.js 18 or newer is required (`engines` was `>=14.0.0`; Node 14 and 16 are
  end-of-life and were not tested).

### Internal
- Tests run on vitest 4 instead of jest (every test kept, coverage thresholds
  unchanged); lint is ESLint 10 with typescript-eslint recommended-type-checked
  (the Proxy-based formatter/conditional/template/theme/gradient modules keep their
  published `any` types through a scoped override) and sources are type-checked with
  `noUncheckedIndexedAccess`; the fixes are type-only. Tooling follows the shared @oxog
  standard (managed CI, Trusted Publishing release workflow, packed-archive checks with
  publint and Are The Types Wrong).
- Removed unused dev tooling (jest plugins and reporters, the unused snapshot
  serializer, eslint plugins, cross-env, rimraf, fast-check); the benchmark was renamed
  to `.cjs`.
- Tooling: adopted oxog-standard.

## [1.1.0] - 2026-11-30

First release since 1.0.1. The `1.0.4` and `1.0.5` entries below describe
versions that were never published to npm; their contents are part of this release.

### Fixed
- **The library no longer changes how your process ends.** Creating a spinner,
  animation or progress bar installed `uncaughtException` and `unhandledRejection`
  handlers that only logged the error, so crashes left the program running with
  exit code 0, and a `SIGINT`/`SIGTERM` handler that swallowed the first Ctrl+C.
  Now the cursor is restored on `exit`, and `SIGINT`/`SIGTERM` are re-raised after
  cleanup unless your application handles them itself.
- Spinner and animation timers are `unref()`ed: a spinner that is never stopped
  no longer keeps the process alive forever.
- Color detection follows Node.js / `supports-color`: `FORCE_COLOR=''`, `true` and
  numbers above 3 were treated as "no color"; `FORCE_COLOR` now wins over `NO_COLOR`;
  an empty `NO_COLOR` no longer disables colors; `TERM=dumb` disables colors even
  with `COLORTERM`; `COLORTERM=24bit` means truecolor; common terminals such as
  `TERM=xterm`, `screen`, `tmux` and `linux` now get 16 colors (they got none).
- `termstyle.level` and `termstyle.supportsColor` were frozen at import time;
  they now reflect the current terminal state.
- Nested styles no longer cut each other off: `red('a ' + blue('b') + ' c')`
  keeps ` c` red, and `bold('a ' + dim('b') + ' c')` keeps ` c` bold.
- Hex, RGB and ANSI-256 colors produced no color at all on 16-color terminals;
  they are now mapped to the closest basic color (backgrounds too).
- `box()` measured text with `String#length`: CJK characters, emoji and combining
  marks broke the border alignment, and wrapping could split an emoji's surrogate pair.
- `gradient()` / `rainbow()` corrupted ANSI sequences already present in the text,
  could return the cached gradient of a *different* text (32-bit hash collision in
  the cache key), and could return output cached for another color level.
- `stripAnsi()` left private-mode sequences (`ESC[?25l`) and OSC hyperlinks in place.
- Template tags, `conditional()` and themes always emitted colors (forced), ignoring
  `NO_COLOR`, `FORCE_COLOR=0` and non-TTY output. `{constructor}...{/constructor}`
  in templates resolved to `Object.prototype.constructor`.
- Cursor hide/show sequences were written to stdout even when it was a pipe or file.
- Spinner: `spinner({ text, spinner })` (README) rendered `[object Object]` with the
  default spinner; `spinner.text = '...'` was not part of the typed API; the `color`
  option was ignored; a shorter text left characters of the previous frame behind;
  in pipes and CI logs it wrote a carriage-return frame every 80 ms.
- `conditional(value)` results could not be chained (`.bold.red('x')`, `.hex('#fff')('x')`).
- README examples that did not work: `themes.get('ocean')`,
  `ThemeManager#create(...)`, `progressBar.render()` and the log formatter's
  `debug()` example.

### Added
- `stringWidth(text)` (also `termstyle.stringWidth`): display width in terminal columns.
- `detectColorLevel({ env, isTTY, platform? })`: the pure color-detection function.
- `ThemeManager#create(name, colors, styles?)`: registers a theme and makes it current.
- `SpinnerOptions` (`text`, `spinner`, `color`, `interval`), `spinner.text` accessor,
  `spinner.isSpinning`; spinner methods return the spinner for chaining.
- `getTerminalInfo()` falls back to the `COLUMNS` / `LINES` environment variables
  when stdout is not a TTY.

### Changed
- `exports` now has separate type declarations for `import` (`index.d.mts`) and
  `require` (`index.d.ts`), so TypeScript resolves the right module format under
  `moduleResolution: node16/nodenext/bundler`.
- Behavior you may notice: output in pipes, CI and with `NO_COLOR` is now plain
  text for templates, themes and `conditional()`; spinners print only their final
  line when stdout is not a TTY, and `stop()` without text prints nothing there;
  `conditional(true)` returns the same chainable formatter as `termstyle`;
  `create({ force: true }).color(n)` now always emits the 256-color code; built-in
  theme `styles` are created on access (colors match the current level).
- Removed internal modules that were never reachable from the package entry point
  and therefore never shipped (container, plugin, memory, animation-engine, etc.).
- Release tooling: CI on Node 18–24, packed-archive verification
  (`npm run test:package`), manual publish workflow; removed `publish.sh` and the
  unused semantic-release configuration.

## [1.0.5] - 2025-06-20

### Added
- Initial release of @oxog/termstyle
- Full color support (16, 256, and true color)
- Chainable API for style combinations
- Advanced gradient effects with customizable colors
- Box drawing with multiple border styles
- Progress bars with customizable appearance
- Animation support (spinners, blinking, typewriter)
- Template literal support for clean syntax
- Theme system with predefined and custom themes
- Conditional formatting based on values
- High-performance caching system
- Memory management with automatic cleanup
- Cross-platform terminal detection
- TypeScript support with full type definitions
- Zero runtime dependencies

### Features
- **Colors**: RGB, Hex, HSL color support
- **Styles**: Bold, italic, underline, strikethrough, dim, inverse, hidden
- **Effects**: Gradients, animations, progress indicators
- **Utilities**: ANSI stripping, text length calculation, color support detection
- **Performance**: Intelligent caching, lazy evaluation, memory pooling
- **Compatibility**: Works across Windows, macOS, and Linux terminals

### Documentation
- Comprehensive README with examples
- API reference documentation
- Contributing guidelines
- Security policy
- Example usage patterns

### Development
- TypeScript codebase with strict typing
- Comprehensive test suite with 100% coverage
- ESLint and Prettier configuration
- Automated building and publishing
- Jest testing framework with custom matchers

## [1.0.4] - 2025-06-19

### Changed
- Improved build output with minified distribution files
- Enhanced TypeScript type definitions
- Optimized bundle size for better performance

### Fixed
- Fixed gradient effect parameter handling
- Improved error handling for invalid color inputs
- Enhanced terminal detection reliability

### Development
- Comprehensive verification test suite added and validated
- 100% method coverage confirmed with 708 passing tests
- Performance benchmarks established

## Roadmap

Planned features, not yet scheduled for a release:

- Additional animation types
- More predefined themes
- Enhanced gradient algorithms
- Plugin system for extensions
- Performance optimizations
- Browser compatibility improvements

---

For more details about any release, see the [releases page](https://github.com/TermStyle/termstyle/releases).