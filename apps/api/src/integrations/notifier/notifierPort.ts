type NotifierButton = { text: string; url: string };
type SendOptions = { button?: NotifierButton | undefined };
// blocked: the chat will never receive messages again. failed: worth retrying.
type SendResult = { ok: true } | { ok: false; reason: 'blocked' | 'failed' };

// What the services know about notices. Telegram when configured, an in-memory stub otherwise.
type NotifierPort = {
  send: (chatId: string, text: string, options?: SendOptions) => Promise<SendResult>;
};

export type { NotifierButton, NotifierPort, SendOptions, SendResult };
