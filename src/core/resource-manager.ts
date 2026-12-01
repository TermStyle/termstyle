/**
 * Global Resource Manager for tracking and disposing resources
 * Prevents memory leaks by ensuring all resources are properly cleaned up
 */

import { cursorManager } from './cursor-manager';

export interface Disposable {
  dispose(): void;
}

export class ResourceManager {
  private static resources = new Set<Disposable>();
  private static initialized = false;
  private static isDisposing = false;

  static register(resource: Disposable): void {
    this.ensureInitialized();
    this.resources.add(resource);
  }

  static unregister(resource: Disposable): void {
    this.resources.delete(resource);
  }

  static disposeAll(): void {
    // Atomic check-and-set to prevent race conditions
    const wasDisposing = this.isDisposing;
    this.isDisposing = true;
    
    // If already disposing, wait and return
    if (wasDisposing) return;
    
    const resources = Array.from(this.resources);
    this.resources.clear();
    
    // Dispose resources with error isolation
    for (const resource of resources) {
      try {
        resource.dispose();
      } catch (error) {
        // Log error but continue cleanup to prevent cascading failures
        if (typeof console !== 'undefined' && console.warn) {
          console.warn('Error disposing resource:', error);
        }
      }
    }
    
    this.isDisposing = false;
  }

  static getResourceCount(): number {
    return this.resources.size;
  }

  private static ensureInitialized(): void {
    if (this.initialized) return;
    this.initialized = true;

    if (typeof process === 'undefined' || typeof process.once !== 'function') return;

    // Restore the terminal (cursor, spinner line) however the process ends.
    // 'exit' also fires after an uncaught exception or unhandled rejection has
    // crashed the process, so no handler is installed for those: installing one
    // would stop Node from crashing and leave the program running.
    process.once('exit', () => {
      this.disposeAll();
      cursorManager.forceShow();
    });

    // A signal listener replaces Node's default "terminate" action. Clean up,
    // then re-raise the signal unless the application installed its own
    // handler, so Ctrl+C still ends the process with the usual exit status.
    for (const signal of ['SIGINT', 'SIGTERM'] as const) {
      const onSignal = () => {
        this.disposeAll();
        cursorManager.forceShow();
        if (process.listenerCount(signal) === 0) {
          process.kill(process.pid, signal);
        }
      };
      process.once(signal, onSignal);
    }
  }
}

/**
 * Helper decorator for auto-registering disposable classes
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a mixin constructor must take `...args: any[]`
export function autoDispose<T extends new (...args: any[]) => Disposable>(
  constructor: T
) {
  return class extends constructor {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a mixin constructor must take `...args: any[]`
    constructor(...args: any[]) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument -- forwarded unchanged
      super(...args);
      ResourceManager.register(this);
    }

    override dispose(): void {
      ResourceManager.unregister(this);
      super.dispose();
    }
  };
}

/**
 * Utility for creating disposable resources with automatic cleanup
 */
export function createDisposable<T>(
  resource: T,
  disposeFn: (resource: T) => void
): Disposable & { resource: T } {
  const disposable = {
    resource,
    dispose(): void {
      try {
        disposeFn(resource);
      } catch (error) {
        console.warn('Error in dispose function:', error);
      }
    }
  };

  ResourceManager.register(disposable);
  return disposable;
}