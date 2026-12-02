import { describe, it, expect } from 'vitest';
/**
 * The library must restore the cursor on exit without changing how the host
 * process reacts to signals, uncaught exceptions or unhandled rejections.
 */
import { spawnSync } from 'child_process';
import { join } from 'path';

const fixture = join(__dirname, '../fixtures/process-handlers.mts');

function run(mode: string, tty = false) {
  const env = { ...process.env };
  delete env.FORCE_COLOR;
  delete env.NO_COLOR;
  return spawnSync(process.execPath, ['--import', 'tsx', fixture, mode, tty ? 'tty' : ''], {
    encoding: 'utf8',
    timeout: 10_000,
    env
  });
}

describe('process-level behaviour', () => {
  it('an uncaught exception still crashes the process', () => {
    const result = run('uncaught');
    expect(result.stdout).not.toContain('STILL RUNNING');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('boom');
  });

  it('an unhandled rejection still crashes the process', () => {
    const result = run('rejection');
    expect(result.stdout).not.toContain('STILL RUNNING');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('rejected');
  });

  it('SIGINT still terminates the process and the cursor is shown again', () => {
    const result = run('sigint', true);
    expect(result.stdout).not.toContain('STILL RUNNING');
    expect(result.signal).toBe('SIGINT');
    expect(result.stdout).toContain('\u001B[?25l');
    expect(result.stdout.lastIndexOf('\u001B[?25h')).toBeGreaterThan(
      result.stdout.lastIndexOf('\u001B[?25l')
    );
  });

  it('leaves SIGINT to the application when it installed its own handler', () => {
    const result = run('sigint-handled', true);
    expect(result.stdout).toContain('USER HANDLER');
    expect(result.status).toBe(0);
  });

  it('a spinner that is never stopped does not keep the process alive', () => {
    const result = run('forgotten-spinner', true);
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('\u001B[?25h');
  });
});
