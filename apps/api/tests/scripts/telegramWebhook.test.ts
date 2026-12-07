import { describe, expect, it } from 'vitest';
import { buildWebhookRequest, describeWebhookInfo } from '../../src/utils/telegramWebhookRequest';

const SECRET = 'w'.repeat(32);

describe('buildWebhookRequest', () => {
  it('registers an https url with the secret and only messages', () => {
    expect(buildWebhookRequest(['set', 'https://api.example.com/api/v1/telegram/webhook'], SECRET)).toEqual({
      command: 'set',
      method: 'setWebhook',
      body: { url: 'https://api.example.com/api/v1/telegram/webhook', secret_token: SECRET, allowed_updates: ['message'] },
    });
  });

  it('deletes and reads the webhook without a body', () => {
    expect(buildWebhookRequest(['delete'], SECRET)).toEqual({ command: 'delete', method: 'deleteWebhook', body: {} });
    expect(buildWebhookRequest(['info'], SECRET)).toEqual({ command: 'info', method: 'getWebhookInfo', body: {} });
  });

  it.each([[[]], [['nope']], [['set']], [['set', 'http://example.com']], [['set', 'not a url']]])('rejects %o', (args) => {
    expect(() => buildWebhookRequest(args, SECRET)).toThrow(/telegram-webhook|https/);
  });
});

describe('describeWebhookInfo', () => {
  it('shows only the url, the pending updates and the last error', () => {
    const info = {
      url: 'https://api.example.com/hook',
      pending_update_count: 2,
      last_error_message: 'Wrong response',
      ip_address: '10.0.0.1',
    };
    expect(describeWebhookInfo(info)).toBe('url: https://api.example.com/hook\npending_update_count: 2\nlast_error_message: Wrong response');
  });

  it('says when nothing is registered', () => {
    expect(describeWebhookInfo({ url: '', pending_update_count: 0 })).toBe(
      'url: (sin registrar)\npending_update_count: 0\nlast_error_message: (ninguno)',
    );
  });
});
