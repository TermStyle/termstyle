// The error classes are exported and are the ones termstyle throws (CommonJS entry).
const assert = require('node:assert/strict');
const {
  AnimationError,
  ErrorCode,
  Spinner,
  TermStyleError,
  ValidationError
} = require('@oxog/termstyle');

assert.ok(ValidationError.prototype instanceof TermStyleError);
assert.throws(
  () => new Spinner('x', { interval: -1 }),
  error => {
    assert.ok(error instanceof AnimationError);
    assert.equal(error.code, ErrorCode.INVALID_NUMBER_INPUT);
    return true;
  }
);

console.log('error exports (CJS) ok');
