import { AppError } from '../../utils/AppError';
import { isVideoKey } from './videoStoragePort';

// A bad key or range is a bug of ours, never user input: it fails loudly before anything is signed or sent.
const assertVideoKey = (key: string): void => {
  if (!isVideoKey(key)) throw new AppError('Invalid video key', 500, false);
};

const assertByteRange = (start: number, end: number): void => {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start) {
    throw new AppError('Invalid byte range', 500, false);
  }
};

export { assertByteRange, assertVideoKey };
