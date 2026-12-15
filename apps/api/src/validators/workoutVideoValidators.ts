import Joi from 'joi';
import { WORKOUT_VIDEO_CONTENT_TYPES, WORKOUT_VIDEO_MAX_BYTES } from '../config/workoutVideo';
import { WORKOUT_ENTRY_ID_PATTERN } from '../config/workoutLog';

const BAD_VIDEO = 'Revisa los datos del video.';
const TOO_BIG = `El video pesa más de ${WORKOUT_VIDEO_MAX_BYTES / (1024 * 1024)} MB.`;

// Nothing else is read from the body: the patient comes from the session and the log from the url.
const requestVideoUploadSchema = Joi.object({
  entryId: Joi.string().pattern(WORKOUT_ENTRY_ID_PATTERN).required().messages({ '*': BAD_VIDEO }),
  contentType: Joi.string()
    .valid(...WORKOUT_VIDEO_CONTENT_TYPES)
    .required()
    .messages({ '*': 'Solo se aceptan videos MP4 o WebM.' }),
  sizeBytes: Joi.number().integer().min(1).max(WORKOUT_VIDEO_MAX_BYTES).required().messages({ '*': BAD_VIDEO, 'number.max': TOO_BIG }),
});

export { requestVideoUploadSchema };
