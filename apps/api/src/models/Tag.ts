import { Schema, model } from 'mongoose';
import { DEFAULT_TAG_COLOR, HEX_COLOR_PATTERN } from '../config/patients';
import { normalizeText } from '../utils/normalizeText';

const tagSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    // Unique key without case or accents: "Diabetes" and "DIÁBETES" are the same tag.
    nameKey: { type: String, required: true, unique: true },
    color: { type: String, default: DEFAULT_TAG_COLOR, match: HEX_COLOR_PATTERN },
  },
  { timestamps: true },
);

tagSchema.pre('validate', function () {
  if (typeof this.name === 'string') this.nameKey = normalizeText(this.name);
});

const Tag = model('Tag', tagSchema);

export { Tag };
