import { Schema, model } from 'mongoose';
import { EXERCISE_MEASURES, EXERCISE_NAME_MAX } from '../config/library';
import { normalizeText } from '../utils/normalizeText';

// The storage public id stays on the server: the DTO only exposes the url.
const imageSchema = new Schema({ url: { type: String, required: true }, publicId: { type: String, required: true } }, { _id: false });

// Archived, never deleted: plans (B5) will reference exercises by id.
const exerciseSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: EXERCISE_NAME_MAX },
    nameKey: { type: String, required: true, unique: true },
    // How it is logged: reps and weight, or time. Each exercise has its own (the category only suggests it in the form).
    measure: { type: String, enum: EXERCISE_MEASURES, default: 'reps_weight', required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'ExerciseCategory', required: true },
    equipmentId: { type: Schema.Types.ObjectId, ref: 'ExerciseEquipment', required: true },
    image: { type: imageSchema, default: null },
    active: { type: Boolean, default: true },
    // Set only on the sample exercises of seed-defaults; an exercise without it is her own (isCustom).
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true },
);

exerciseSchema.index({ categoryId: 1, nameKey: 1 });

exerciseSchema.pre('validate', function () {
  if (typeof this.name === 'string') this.nameKey = normalizeText(this.name);
});

const Exercise = model('Exercise', exerciseSchema);

export { Exercise };
