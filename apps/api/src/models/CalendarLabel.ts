import { Schema, model } from 'mongoose';
import { LABEL_NAME_MAX } from '../config/calendar';
import { DEFAULT_TAG_COLOR, HEX_COLOR_PATTERN } from '../config/patients';
import { normalizeText } from '../utils/normalizeText';

// Labels classify events ("Primera consulta", "Seguimiento"...). They are archived, never deleted, because
// events keep a reference to them.
const calendarLabelSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: LABEL_NAME_MAX },
    // Unique key without case or accents.
    nameKey: { type: String, required: true, unique: true },
    color: { type: String, default: DEFAULT_TAG_COLOR, match: HEX_COLOR_PATTERN },
    active: { type: Boolean, default: true },
    // Only on the ones created by seed-defaults: the seed matches on it and never touches her edits.
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true },
);

calendarLabelSchema.pre('validate', function () {
  if (typeof this.name === 'string') this.nameKey = normalizeText(this.name);
});

const CalendarLabel = model('CalendarLabel', calendarLabelSchema);

export { CalendarLabel };
