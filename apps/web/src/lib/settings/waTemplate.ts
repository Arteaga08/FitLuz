// Same text and limit as the API (apps/api/src/config/reminders.ts and validators/settingsValidators.ts).
const GREETING = 'Hola {nombre},';
const TEMPLATE_MAX = 500;

/** What she edits: the message without the greeting, which the API keeps fixed. */
const bodyOfTemplate = (template: string) =>
  template.startsWith(GREETING) ? template.slice(GREETING.length).trim() : template.trim();

/** An empty body means "the usual message", which the API stores as an empty text. */
const templateOfBody = (body: string) => (body.trim() === '' ? '' : `${GREETING} ${body.trim()}`);

const templateTooLong = (body: string) => templateOfBody(body).length > TEMPLATE_MAX;

export { bodyOfTemplate, GREETING, templateOfBody, templateTooLong };
