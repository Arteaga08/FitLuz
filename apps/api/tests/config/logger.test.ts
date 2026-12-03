import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createLogger } from '../../src/config/logger';

const captureLogs = () => {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString());
      callback();
    },
  });
  return { lines, stream };
};

describe('createLogger', () => {
  it('redacts secrets and personal data', () => {
    const { lines, stream } = captureLogs();
    const logger = createLogger({ nodeEnv: 'production', appName: 'Test App' }, stream);

    logger.info(
      {
        password: 'p4ss',
        token: 't0k',
        patient: { email: 'ana@example.com', phone: '+525512345678', password: 'x' },
        req: { headers: { authorization: 'Bearer abc', cookie: 'jwt=abc' } },
      },
      'event',
    );

    const output = lines.join('');
    expect(output).toContain('[REDACTED]');
    for (const secret of ['p4ss', 't0k', 'ana@example.com', '+525512345678', 'Bearer abc', 'jwt=abc']) {
      expect(output).not.toContain(secret);
    }
    expect(output).toContain('Test App');
  });

  it('silences debug in production and everything in test', () => {
    const production = captureLogs();
    createLogger({ nodeEnv: 'production', appName: 'A' }, production.stream).debug('hidden');
    expect(production.lines).toHaveLength(0);

    const test = captureLogs();
    createLogger({ nodeEnv: 'test', appName: 'A' }, test.stream).error('hidden');
    expect(test.lines).toHaveLength(0);
  });
});
