import { AppError } from './AppError';

type WebhookRequest =
  | { command: 'set'; method: 'setWebhook'; body: { url: string; secret_token: string; allowed_updates: string[] } }
  | { command: 'delete'; method: 'deleteWebhook'; body: Record<string, never> }
  | { command: 'info'; method: 'getWebhookInfo'; body: Record<string, never> };

type WebhookInfo = { url?: string; pending_update_count?: number; last_error_message?: string };

const USAGE = 'Uso: telegram-webhook set <https-url> | delete | info';

const isHttps = (url: string): boolean => URL.canParse(url) && new URL(url).protocol === 'https:';

const buildWebhookRequest = (args: readonly string[], webhookSecret: string): WebhookRequest => {
  const [command, url] = args;
  if (command === 'delete') return { command, method: 'deleteWebhook', body: {} };
  if (command === 'info') return { command, method: 'getWebhookInfo', body: {} };
  if (command !== 'set' || !url) throw new AppError(USAGE, 400);
  if (!isHttps(url)) throw new AppError('La dirección del webhook debe ser https.', 400);
  return { command, method: 'setWebhook', body: { url, secret_token: webhookSecret, allowed_updates: ['message'] } };
};

// Only these three: the rest of getWebhookInfo is not useful to whoever runs the script.
const describeWebhookInfo = ({ url, pending_update_count, last_error_message }: WebhookInfo): string =>
  [
    `url: ${url || '(sin registrar)'}`,
    `pending_update_count: ${pending_update_count ?? 0}`,
    `last_error_message: ${last_error_message ?? '(ninguno)'}`,
  ].join('\n');

export { buildWebhookRequest, describeWebhookInfo };
export type { WebhookInfo };
