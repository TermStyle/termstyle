import { eraseLine } from '../core/ansi';
import { Style } from '../styles/style';
import { ResourceManager, type Disposable } from '../core/resource-manager';
import { cursorManager } from '../core/cursor-manager';
import { safeExecute, withoutUndefined } from '../core/safe-utils';
import { InputValidator } from '../core/validators';
import { AnimationError, ErrorCode } from '../core/errors';

export type AnimationType = 'blink' | 'pulse' | 'slide' | 'typewriter' | 'fade';

export interface AnimationOptions {
  duration?: number;
  interval?: number;
  iterations?: number;
  onComplete?: () => void;
}

export class Animation implements Disposable {
  private intervalId?: NodeJS.Timeout;
  private running = false;
  private isDisposed = false;
  private componentId: string;
  private frameCount = 0;
  private startTime = 0;
  private pausedFrame = 0;
  private pausedIteration = 0;

  constructor(
    private text: string,
    private type: AnimationType,
    private options: AnimationOptions = {}
  ) {
    // Validate text input
    const textValidation = InputValidator.validateText(text);
    if (!textValidation.valid) {
      throw new AnimationError(textValidation.error!, ErrorCode.INVALID_TEXT_INPUT, { text });
    }
    this.text = textValidation.value!.text;

    // Validate animation options
    if (options.duration !== undefined) {
      const durationValidation = InputValidator.validatePositiveNumber(
        options.duration,
        'duration'
      );
      if (!durationValidation.valid) {
        throw new AnimationError(durationValidation.error!, ErrorCode.INVALID_NUMBER_INPUT, {
          duration: options.duration
        });
      }
    }

    if (options.interval !== undefined) {
      const intervalValidation = InputValidator.validatePositiveNumber(
        options.interval,
        'interval'
      );
      if (!intervalValidation.valid) {
        throw new AnimationError(intervalValidation.error!, ErrorCode.INVALID_NUMBER_INPUT, {
          interval: options.interval
        });
      }
    }

    if (options.iterations !== undefined && options.iterations !== Infinity) {
      const iterationsValidation = InputValidator.validatePositiveNumber(
        options.iterations,
        'iterations'
      );
      if (!iterationsValidation.valid) {
        throw new AnimationError(iterationsValidation.error!, ErrorCode.INVALID_NUMBER_INPUT, {
          iterations: options.iterations
        });
      }
    }

    this.options = {
      duration: 1000,
      interval: 100,
      iterations: Infinity,
      // An explicit `interval: undefined` must not reach setInterval (clamped to 1ms).
      ...withoutUndefined(options)
    };

    // Generate unique component ID for cursor management
    this.componentId = `animation-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  }

  start(): void {
    if (this.running || this.isDisposed) return;

    // Tracked for cleanup at exit only while running, so finished animations
    // are not kept alive by the ResourceManager.
    ResourceManager.register(this);

    // Atomic disposal: Clear any existing interval BEFORE creating new one
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }

    this.running = true;

    // Hide cursor using cursor manager
    cursorManager.hide(this.componentId);

    // Fix: Start frame at 0 instead of 1 to properly show progress 0.0 to 1.0
    let frame = this.pausedFrame || 0;
    let iteration = this.pausedIteration || 0;
    // Ensure totalFrames is at least 1 to prevent division by zero
    const totalFrames = Math.max(
      1,
      Math.floor((this.options.duration || 1000) / (this.options.interval || 100))
    );

    this.intervalId = setInterval(() => {
      // Double-check disposal state to prevent zombie timers
      if (this.isDisposed || !this.running) {
        this.stop();
        return;
      }

      // FIX BUG-008: Handle single-frame animations properly to avoid division by zero
      const progress = totalFrames === 1 ? 1.0 : Math.min(1.0, frame / (totalFrames - 1));

      const success = safeExecute(() => {
        if (typeof process !== 'undefined' && process.stdout) {
          // Use carriage return to go to beginning of current line instead of absolute positioning
          process.stdout.write('\r' + eraseLine());

          switch (this.type) {
            case 'blink':
              this.renderBlink(progress);
              break;
            case 'pulse':
              this.renderPulse(progress);
              break;
            case 'slide':
              this.renderSlide(progress);
              break;
            case 'typewriter':
              this.renderTypewriter(progress);
              break;
            case 'fade':
              this.renderFade(progress);
              break;
          }
          return true;
        }
        return false;
      }, false);

      if (!success) {
        this.stop();
        return;
      }

      frame++;

      // Fix: Reset frame when it reaches totalFrames (not totalFrames + 1)
      if (frame >= totalFrames) {
        iteration++;
        frame = 0;

        if (
          this.options.iterations !== Infinity &&
          this.options.iterations !== undefined &&
          iteration >= this.options.iterations
        ) {
          this.stop();
          // onComplete runs from the timer, where nobody can catch its error:
          // report it (or its rejected promise) instead of crashing or dropping it.
          if (this.options.onComplete) {
            const report = (error: unknown): void => {
              if (typeof console !== 'undefined' && console.error) {
                console.error('[TermStyle] Error in onComplete callback:', error);
              }
            };
            try {
              const result: unknown = this.options.onComplete();
              if (
                result !== null &&
                typeof result === 'object' &&
                typeof (result as PromiseLike<unknown>).then === 'function'
              ) {
                (result as PromiseLike<unknown>).then(undefined, report);
              }
            } catch (error) {
              report(error);
            }
          }
        }
      }

      // Update paused state in case of pause
      this.pausedFrame = frame;
      this.pausedIteration = iteration;
    }, this.options.interval);
    // An animation must never be the only thing keeping the process alive.
    this.intervalId.unref?.();
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
    this.running = false;
    ResourceManager.unregister(this);

    // Reset paused state on stop
    this.pausedFrame = 0;
    this.pausedIteration = 0;

    // Show cursor using cursor manager
    if (!this.isDisposed) {
      cursorManager.show(this.componentId);
    }
  }

  pause(frame?: number, iteration?: number): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
    this.running = false;

    // Save current state if provided
    if (frame !== undefined) {
      this.pausedFrame = frame;
    }
    if (iteration !== undefined) {
      this.pausedIteration = iteration;
    }
  }

  resume(): void {
    if (!this.running && !this.isDisposed) {
      this.start();
    }
  }

  dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;

    // Unregister from ResourceManager
    ResourceManager.unregister(this);

    // Stop animation
    this.stop();

    // Ensure cursor is shown by this component
    cursorManager.show(this.componentId);
  }

  private renderBlink(progress: number): void {
    if (progress <= 0.5) {
      process.stdout.write(this.text);
    } else {
      process.stdout.write(' '.repeat(this.text.length));
    }
  }

  private renderPulse(progress: number): void {
    const intensity = Math.sin(progress * Math.PI) * 128 + 127;
    const color: [number, number, number] = [intensity, intensity, intensity];
    const styled = new Style().color(color).apply(this.text);
    process.stdout.write(styled);
  }

  private renderSlide(progress: number): void {
    const offset = Math.floor(progress * this.text.length);
    const visible = this.text.slice(0, offset) + ' '.repeat(this.text.length - offset);
    process.stdout.write(visible);
  }

  private renderTypewriter(progress: number): void {
    const chars = Math.floor(progress * this.text.length);
    const visible = this.text.slice(0, chars);
    process.stdout.write(visible + '█');
  }

  private renderFade(progress: number): void {
    const opacity = progress < 0.5 ? progress * 2 : (1 - progress) * 2;
    const intensity = Math.floor(opacity * 255);
    const color: [number, number, number] = [intensity, intensity, intensity];
    const styled = new Style().color(color).apply(this.text);
    process.stdout.write(styled);
  }
}

export function animate(text: string, type: AnimationType, options?: AnimationOptions): Animation {
  const animation = new Animation(text, type, options);
  animation.start();
  return animation;
}

export const spinners = {
  dots: { frames: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'], interval: 80 },
  dots2: { frames: ['⣾', '⣽', '⣻', '⢿', '⡿', '⣟', '⣯', '⣷'], interval: 80 },
  dots3: { frames: ['⠋', '⠙', '⠚', '⠞', '⠖', '⠦', '⠴', '⠲', '⠳', '⠓'], interval: 80 },
  line: { frames: ['-', '\\', '|', '/'], interval: 130 },
  line2: { frames: ['⠂', '-', '–', '—', '–', '-'], interval: 100 },
  pipe: { frames: ['┤', '┘', '┴', '└', '├', '┌', '┬', '┐'], interval: 100 },
  star: { frames: ['✶', '✸', '✹', '✺', '✹', '✷'], interval: 70 },
  toggle: { frames: ['⊶', '⊷'], interval: 250 },
  box: { frames: ['◰', '◳', '◲', '◱'], interval: 120 },
  circle: { frames: ['◐', '◓', '◑', '◒'], interval: 120 },
  arrow: { frames: ['←', '↖', '↑', '↗', '→', '↘', '↓', '↙'], interval: 100 },
  bounce: { frames: ['⠁', '⠂', '⠄', '⠂'], interval: 120 },
  bar: { frames: ['▁', '▃', '▄', '▅', '▆', '▇', '█', '▇', '▆', '▅', '▄', '▃'], interval: 80 },
  earth: { frames: ['🌍', '🌎', '🌏'], interval: 180 },
  moon: { frames: ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'], interval: 80 },
  clock: {
    frames: ['🕐', '🕑', '🕒', '🕓', '🕔', '🕕', '🕖', '🕗', '🕘', '🕙', '🕚', '🕛'],
    interval: 100
  },
  balloon: { frames: [' ', '.', 'o', 'O', '@', '*', ' '], interval: 140 },
  noise: { frames: ['▓', '▒', '░'], interval: 100 },
  boxBounce: { frames: ['▖', '▘', '▝', '▗'], interval: 120 },
  triangle: { frames: ['◢', '◣', '◤', '◥'], interval: 50 },
  binary: { frames: ['010010', '101101', '010010', '101010'], interval: 120 },
  runner: { frames: ['🚶', '🏃'], interval: 140 },
  pong: {
    frames: [
      '▐⠂       ▌',
      '▐⠈       ▌',
      '▐ ⠂      ▌',
      '▐ ⠠      ▌',
      '▐  ⡀     ▌',
      '▐  ⠠     ▌',
      '▐   ⠂    ▌',
      '▐   ⠈    ▌',
      '▐    ⠂   ▌',
      '▐    ⠠   ▌',
      '▐     ⡀  ▌',
      '▐     ⠠  ▌',
      '▐      ⠂ ▌',
      '▐      ⠈ ▌',
      '▐       ⠂▌',
      '▐       ⠠▌',
      '▐       ⡀▌',
      '▐      ⠠ ▌',
      '▐      ⠂ ▌',
      '▐     ⠈  ▌',
      '▐     ⠂  ▌',
      '▐    ⠠   ▌',
      '▐    ⡀   ▌',
      '▐   ⠠    ▌',
      '▐   ⠂    ▌',
      '▐  ⠈     ▌',
      '▐  ⠂     ▌',
      '▐ ⠠      ▌',
      '▐ ⡀      ▌',
      '▐⠠       ▌'
    ],
    interval: 80
  },
  shark: {
    frames: [
      '▐|\\____________▌',
      '▐_|\\___________▌',
      '▐__|\\__________▌',
      '▐___|\\_________▌',
      '▐____|\\________▌',
      '▐_____|\\_______▌',
      '▐______|\\______▌',
      '▐_______|\\_____▌',
      '▐________|\\____▌',
      '▐_________|\\___▌',
      '▐__________|\\__▌',
      '▐___________|\\_▌',
      '▐____________|\\▌',
      '▐____________/|▌',
      '▐___________/|_▌',
      '▐__________/|__▌',
      '▐_________/|___▌',
      '▐________/|____▌',
      '▐_______/|_____▌',
      '▐______/|______▌',
      '▐_____/|_______▌',
      '▐____/|________▌',
      '▐___/|_________▌',
      '▐__/|__________▌',
      '▐_/|___________▌',
      '▐/|____________▌'
    ],
    interval: 120
  },
  dqpb: { frames: ['d', 'q', 'p', 'b'], interval: 100 },
  weather: { frames: ['☀️ ', '⛅ ', '🌤 ', '⛈ ', '🌧 ', '🌦 ', '☀️ '], interval: 100 },
  christmas: { frames: ['🌲', '🎄'], interval: 400 }
} as const;

export type SpinnerName = keyof typeof spinners;

export interface SpinnerOptions {
  /** Text shown next to the spinner. */
  text?: string;
  /** Name of a built-in spinner (see `spinners`). Unknown names fall back to `dots`. */
  // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents -- SpinnerName documents the built-in names
  spinner?: SpinnerName | string;
  /** Colour of the spinner frame: a colour name, hex string, ANSI-256 index or RGB tuple. */
  color?: string | number | [number, number, number];
  /** Frame interval in milliseconds (defaults to the spinner's own interval). */
  interval?: number;
}

const isTTYOutput = (): boolean =>
  typeof process !== 'undefined' && Boolean(process.stdout) && Boolean(process.stdout.isTTY);

export class Spinner implements Disposable {
  private frames: string[];
  private currentFrame = 0;
  private intervalId?: NodeJS.Timeout;
  private running = false;
  private interval: number;
  private isDisposed = false;
  private componentId: string;
  private _text = '';
  private frameStyle?: Style;

  constructor(
    textOrOptions: string | SpinnerOptions,
    spinnerOrOptions?: SpinnerName | SpinnerOptions,
    interval?: number
  ) {
    let options: SpinnerOptions = {};
    let rawText: unknown = textOrOptions;
    if (textOrOptions && typeof textOrOptions === 'object') {
      options = { ...textOrOptions };
      rawText = textOrOptions.text ?? '';
    }
    if (typeof spinnerOrOptions === 'string') {
      options.spinner = spinnerOrOptions;
    } else if (spinnerOrOptions && typeof spinnerOrOptions === 'object') {
      options = { ...options, ...spinnerOrOptions };
      if (spinnerOrOptions.text !== undefined) rawText = spinnerOrOptions.text;
    }
    if (interval !== undefined) options.interval = interval;

    this.text = rawText as string;

    const requested = options.spinner ?? 'dots';
    const spinnerName: SpinnerName = requested in spinners ? (requested as SpinnerName) : 'dots';
    const finalInterval = options.interval ?? spinners[spinnerName].interval;

    // Validate interval
    const intervalValidation = InputValidator.validatePositiveNumber(finalInterval, 'interval');
    if (!intervalValidation.valid) {
      throw new AnimationError(intervalValidation.error!, ErrorCode.INVALID_NUMBER_INPUT, {
        interval: finalInterval
      });
    }

    this.frames = [...spinners[spinnerName].frames];
    this.interval = finalInterval;
    if (options.color !== undefined) this.updateColor(options.color);

    // Generate unique component ID for cursor management
    this.componentId = `spinner-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  }

  /** Text shown next to the spinner; assigning it updates the next frame. */
  get text(): string {
    return this._text;
  }

  set text(value: string) {
    const textValidation = InputValidator.validateText(value);
    if (!textValidation.valid) {
      throw new AnimationError(textValidation.error!, ErrorCode.INVALID_TEXT_INPUT, {
        text: value
      });
    }
    this._text = textValidation.value!.text;
  }

  get isSpinning(): boolean {
    return this.running;
  }

  start(): this {
    if (this.running || this.isDisposed) return this;

    this.running = true;
    // Tracked for cleanup at exit only while spinning, so stopped spinners are
    // not kept alive by the ResourceManager.
    ResourceManager.register(this);

    // Animating with carriage returns only makes sense on a terminal; in pipes,
    // CI logs and files only the final succeed/fail/stop line is written.
    if (!isTTYOutput()) return this;

    // Hide cursor using cursor manager
    cursorManager.hide(this.componentId);

    this.intervalId = setInterval(() => {
      if (this.isDisposed) {
        this.stop();
        return;
      }

      const success = safeExecute(() => {
        const frame = this.frames[this.currentFrame]!;
        const styled = this.frameStyle ? this.frameStyle.apply(frame) : frame;
        // Erase the whole line so a shorter text leaves no residue behind.
        process.stdout.write(`\r${eraseLine()}${styled} ${this._text}`);
        this.currentFrame = (this.currentFrame + 1) % this.frames.length;
        return true;
      }, false);

      if (!success) {
        this.stop();
      }
    }, this.interval);
    // A spinner must never be the only thing keeping the process alive.
    this.intervalId.unref?.();
    return this;
  }

  stop(finalText?: string): this {
    const wasAnimating = this.intervalId !== undefined;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
    this.running = false;
    ResourceManager.unregister(this);

    if (!this.isDisposed) {
      safeExecute(() => {
        if (typeof process !== 'undefined' && process.stdout) {
          if (wasAnimating || isTTYOutput()) {
            process.stdout.write('\r' + eraseLine());
            process.stdout.write((finalText ?? '') + '\n');
          } else if (finalText) {
            process.stdout.write(finalText + '\n');
          }
        }
        // Show cursor using cursor manager
        cursorManager.show(this.componentId);
      }, undefined);
    }
    return this;
  }

  update(text: string): this {
    this.text = text;
    return this;
  }

  updateColor(color: string | number | [number, number, number]): this {
    this.frameStyle = new Style().color(color);
    return this;
  }

  succeed(text?: string): this {
    return this.stop(`✓ ${text || this._text}`);
  }

  fail(text?: string): this {
    return this.stop(`✗ ${text || this._text}`);
  }

  warn(text?: string): this {
    return this.stop(`⚠ ${text || this._text}`);
  }

  info(text?: string): this {
    return this.stop(`ℹ ${text || this._text}`);
  }

  clear(): this {
    const wasAnimating = this.intervalId !== undefined;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
    this.running = false;
    ResourceManager.unregister(this);

    if (!this.isDisposed) {
      safeExecute(() => {
        if (wasAnimating && typeof process !== 'undefined' && process.stdout) {
          process.stdout.write('\r' + eraseLine());
        }
        // Show cursor using cursor manager
        cursorManager.show(this.componentId);
      }, undefined);
    }
    return this;
  }

  dispose(): void {
    if (this.isDisposed) return;

    // Unregister from ResourceManager
    ResourceManager.unregister(this);

    // Clear the spinner line (only if it was animating) and release the cursor
    this.clear();
    this.isDisposed = true;

    // Ensure cursor is shown by this component
    cursorManager.show(this.componentId);
  }
}

export function spinner(
  textOrOptions: string | SpinnerOptions,
  options?: SpinnerName | SpinnerOptions
): Spinner {
  const s = new Spinner(textOrOptions, options);
  s.start();
  return s;
}

// Add pulse animation function for backward compatibility
export function pulse(text: string, options: { color?: string; duration?: number } = {}): string[] {
  const frames: string[] = [];
  // Ensure totalFrames is at least 1 to prevent empty array
  const totalFrames = Math.max(1, Math.floor((options.duration || 1000) / 100)); // 100ms per frame

  for (let i = 0; i < totalFrames; i++) {
    let styledText = text;
    if (options.color) {
      const style = new Style([], [], { force: true });
      styledText = style.color(options.color).apply(text);
    }

    frames.push(styledText);
  }

  return frames;
}
