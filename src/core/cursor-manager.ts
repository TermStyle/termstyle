/**
 * Global Cursor State Manager
 * Prevents cursor state corruption when multiple components control cursor visibility
 */

import { hideCursor, showCursor } from './ansi';
import { safeExecute } from './safe-utils';

/**
 * Cursor escape codes only make sense on an interactive terminal; written to a
 * pipe or log file they are just garbage, so they are skipped there.
 */
function writeToTerminal(sequence: string): boolean {
  if (typeof process === 'undefined' || !process.stdout || !process.stdout.isTTY) return false;
  process.stdout.write(sequence);
  return true;
}

export class CursorManager {
  private static instance: CursorManager;
  private hiddenBy = new Set<string>();
  private isHidden = false;

  static getInstance(): CursorManager {
    if (!this.instance) {
      this.instance = new CursorManager();
    }
    return this.instance;
  }

  /**
   * Hide cursor with reference tracking
   */
  hide(componentId: string): void {
    this.hiddenBy.add(componentId);
    
    if (!this.isHidden) {
      safeExecute(() => {
        if (writeToTerminal(hideCursor())) {
          this.isHidden = true;
        }
      }, undefined);
    }
  }

  /**
   * Show cursor only when no components need it hidden
   */
  show(componentId: string): void {
    this.hiddenBy.delete(componentId);
    
    // Only show cursor if no other components need it hidden
    if (this.hiddenBy.size === 0 && this.isHidden) {
      safeExecute(() => {
        writeToTerminal(showCursor());
        this.isHidden = false;
      }, undefined);
    }
  }

  /**
   * Force show cursor (emergency cleanup)
   */
  forceShow(): void {
    this.hiddenBy.clear();
    if (this.isHidden) {
      safeExecute(() => {
        writeToTerminal(showCursor());
        this.isHidden = false;
      }, undefined);
    }
  }

  /**
   * Get current cursor state
   */
  get isCurrentlyHidden(): boolean {
    return this.isHidden;
  }

  /**
   * Get list of components that have hidden the cursor
   */
  get hiddenByComponents(): string[] {
    return Array.from(this.hiddenBy);
  }
}

// Export singleton instance
export const cursorManager = CursorManager.getInstance();