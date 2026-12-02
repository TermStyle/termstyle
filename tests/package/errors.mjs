// The error classes are exported and are the ones termstyle throws (ESM entry).
import assert from 'node:assert/strict';
import {
  AnimationError,
  ConfigurationError,
  ErrorCode,
  ProgressBar,
  ResourceError,
  Spinner,
  TermStyleError,
  TerminalError,
  ValidationError
} from '@oxog/termstyle';

for (const ErrorClass of [
  ValidationError,
  TerminalError,
  ResourceError,
  AnimationError,
  ConfigurationError
]) {
  assert.equal(typeof ErrorClass, 'function');
  assert.ok(ErrorClass.prototype instanceof TermStyleError);
}

assert.throws(
  () => new Spinner('x', { interval: -1 }),
  error => {
    assert.ok(error instanceof AnimationError);
    assert.ok(error instanceof TermStyleError);
    assert.equal(error.code, ErrorCode.INVALID_NUMBER_INPUT);
    return true;
  }
);
assert.throws(() => new ProgressBar({ renderThrottle: 0 }), ConfigurationError);

console.log('error exports (ESM) ok');
