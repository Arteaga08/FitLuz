import Joi from 'joi';

// The minimum we read from a Telegram update. A shape that does not match is ignored, never answered with a 400.
const telegramUpdateSchema = Joi.object({
  message: Joi.object({
    chat: Joi.object({ id: Joi.alternatives(Joi.number(), Joi.string().max(32)), type: Joi.string().max(20) }),
    // The service ignores long texts; this only bounds what a single message can be (Telegram's own maximum is 4096).
    text: Joi.string().allow('').max(40_000),
  }),
});

export { telegramUpdateSchema };
