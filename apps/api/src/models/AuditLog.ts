import { Schema, model } from 'mongoose';
import { makeAppendOnly } from '../utils/appendOnly';

const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId },
    actorType: { type: String, enum: ['user', 'system', 'patient'], required: true },
    action: { type: String, required: true, trim: true, maxlength: 100 },
    module: { type: String, required: true, trim: true, maxlength: 50 },
    targetId: { type: String, trim: true, maxlength: 100 },
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed },
    ip: { type: String, maxlength: 64 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ module: 1, createdAt: -1 });

// The app may only create entries; it can never rewrite or remove history.
makeAppendOnly(auditLogSchema, 'AuditLog');

const AuditLog = model('AuditLog', auditLogSchema);

export { AuditLog };
