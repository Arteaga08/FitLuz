import { Schema, model } from 'mongoose';
import { METRIC_LABEL_MAX, METRIC_UNIT_MAX } from '../config/tracking';
import { normalizeText } from '../utils/normalizeText';

// Custom metrics only: the built-in ones live in config/tracking.ts. They are archived, never deleted,
// because their values live inside encrypted measurements and cannot be queried or cleaned up.
const metricDefinitionSchema = new Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: METRIC_LABEL_MAX },
    // Unique key without case or accents.
    labelKey: { type: String, required: true, unique: true },
    unit: { type: String, required: true, trim: true, maxlength: METRIC_UNIT_MAX },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

metricDefinitionSchema.pre('validate', function () {
  if (typeof this.label === 'string') this.labelKey = normalizeText(this.label);
});

const MetricDefinition = model('MetricDefinition', metricDefinitionSchema);

export { MetricDefinition };
