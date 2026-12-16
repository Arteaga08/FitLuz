import { BODY_TOO_DEEP_MESSAGE, MAX_BODY_DEPTH } from '../config/requestLimits';
import { AppError } from './AppError';

// Call it on every container while walking a value; `depth` starts at 1 for the root.
const assertDepth = (depth: number): void => {
  if (depth > MAX_BODY_DEPTH) throw new AppError(BODY_TOO_DEEP_MESSAGE, 400);
};

export { assertDepth };
