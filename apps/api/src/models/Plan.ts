import { Schema, model } from 'mongoose';
import { PLAN_TITLE_MAX } from '../config/plans';

// Plain: what the history, Home (B8) and the one-active-plan rule need without decrypting.
// Encrypted: the routine, the exceptions, the diet and the notes, all in `content` (see planCodec).
const planSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    title: { type: String, required: true, trim: true, maxlength: PLAN_TITLE_MAX },
    // Calendar days stored as midnight UTC.
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: ['draft', 'active', 'archived'], default: 'draft' },
    content: { type: String, required: true, match: /^v1:/ },
    copiedFromPlanId: { type: Schema.Types.ObjectId, ref: 'Plan', default: null },
    // Informational only: the plan owns a copy of the template content.
    templateRefs: {
      type: new Schema(
        {
          routineTemplateId: { type: Schema.Types.ObjectId, default: null },
          dietTemplateId: { type: Schema.Types.ObjectId, default: null },
        },
        { _id: false },
      ),
      default: () => ({}),
    },
  },
  { timestamps: true },
);

// Patient history, newest first (also serves the purge by patient).
planSchema.index({ patientId: 1, startDate: -1 });
// At most one active plan per patient, enforced by the database.
planSchema.index({ patientId: 1 }, { unique: true, partialFilterExpression: { status: 'active' }, name: 'one_active_per_patient' });
// Plans to renew (B8).
planSchema.index({ status: 1, endDate: 1 });

const Plan = model('Plan', planSchema);

export { Plan };
