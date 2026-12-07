import { AppError } from '../utils/AppError';
import { buildWebhookRequest, describeWebhookInfo } from '../utils/telegramWebhookRequest';
import type { WebhookInfo } from '../utils/telegramWebhookRequest';
import { runScript } from './runScript';

type TelegramAnswer = { ok: boolean; description?: string; result?: unknown };

// Registers, removes or shows the Telegram webhook. Never prints the bot token nor the secret.
void runScript(async ({ env }) => {
  if (!env.telegram) {
    throw new AppError('Faltan TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET y TELEGRAM_BOT_USERNAME en el entorno.', 400);
  }
  // pnpm may forward a literal "--" before the arguments.
  const args = process.argv.slice(2).filter((arg) => arg !== '--');
  const { command, method, body } = buildWebhookRequest(args, env.telegram.webhookSecret);
  const response = await fetch(`https://api.telegram.org/bot${env.telegram.botToken}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const answer = (await response.json()) as TelegramAnswer;
  if (!answer.ok) throw new AppError(`Telegram rechazó la solicitud: ${answer.description ?? response.status}.`, 502);
  if (command === 'info') return describeWebhookInfo(answer.result as WebhookInfo);
  return command === 'set' ? 'Webhook registrado.' : 'Webhook eliminado.';
});
