import type { ImageType } from '../config/library';

const startsWith = (buffer: Buffer, signature: readonly number[], offset = 0): boolean =>
  buffer.length >= offset + signature.length && signature.every((byte, index) => buffer[offset + index] === byte);

const ascii = (text: string): number[] => [...Buffer.from(text, 'ascii')];

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const GIF_SIGNATURES = [ascii('GIF87a'), ascii('GIF89a')];
const RIFF = ascii('RIFF');
const WEBP = ascii('WEBP');
const WEBP_FORMAT_OFFSET = 8;

// Reads the real bytes of an upload. The declared MIME type and the file name come from the client and prove nothing.
const detectImageType = (buffer: Buffer): ImageType | null => {
  if (startsWith(buffer, JPEG_SIGNATURE)) return 'jpeg';
  if (startsWith(buffer, PNG_SIGNATURE)) return 'png';
  if (GIF_SIGNATURES.some((signature) => startsWith(buffer, signature))) return 'gif';
  if (startsWith(buffer, RIFF) && startsWith(buffer, WEBP, WEBP_FORMAT_OFFSET)) return 'webp';
  return null;
};

export { detectImageType };
