import { Schema } from 'mongoose';
import { LIBRARY_TERM_NAME_MAX } from '../config/library';
import { normalizeText } from '../utils/normalizeText';

// Categories (muscle groups) and equipment share this shape: lists the practitioner edits. They are archived,
// never deleted, because exercises keep a reference to them.
const createLibraryTermSchema = () => {
  const schema = new Schema(
    {
      name: { type: String, required: true, trim: true, maxlength: LIBRARY_TERM_NAME_MAX },
      // Unique key without case or accents.
      nameKey: { type: String, required: true, unique: true },
      active: { type: Boolean, default: true },
      // Only on the ones created by seed-defaults: the seed upserts by it and never touches her edits.
      seedKey: { type: String, unique: true, sparse: true },
    },
    { timestamps: true },
  );
  schema.pre('validate', function () {
    if (typeof this.name === 'string') this.nameKey = normalizeText(this.name);
  });
  return schema;
};

export { createLibraryTermSchema };
