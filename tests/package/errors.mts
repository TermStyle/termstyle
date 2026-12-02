// Type fixture: the error classes, ErrorCode and ErrorDetails are exported with types.
import {
  AnimationError,
  ErrorCode,
  TermStyleError,
  ValidationError,
  type ErrorDetails
} from '@oxog/termstyle';

const details: ErrorDetails = { code: ErrorCode.INVALID_COLOR_INPUT, message: 'bad colour' };
const base: TermStyleError = new TermStyleError(details);
const validation: TermStyleError = new ValidationError('bad', ErrorCode.INVALID_COLOR_INPUT, {
  input: 'x'
});
const code: ErrorCode = new AnimationError('stuck').code;
const json: Record<string, unknown> = base.toJSON();
const full: string = validation.getFullMessage();

export { code, json, full };
