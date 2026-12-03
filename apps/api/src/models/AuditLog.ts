import { Schema, model } from 'mongoose';
import type { MongooseQueryMiddleware } from 'mongoose';

const APPEND_ONLY_OPERATIONS: MongooseQueryMiddleware[] = [
  'updateOne',
  'updateMany',
  'replaceOne',
  'findOneAndUpdate',
  'findOneAndReplace',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
];

const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId },
    actorType: { type: String, enum: ['user', 'system'], required: true },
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
auditLogSchema.pre(APPEND_ONLY_OPERATIONS, () => {
  throw new Error('AuditLog is append-only');
});

// save() writes through the native driver and skips query hooks, so block it for existing documents.
auditLogSchema.pre('save', function () {
  if (!this.isNew) throw new Error('AuditLog is append-only');
});

// bulkWrite also skips query hooks: only inserts are allowed.
auditLogSchema.pre('bulkWrite', (operations) => {
  if (operations.some((operation) => !('insertOne' in operation))) {
    throw new Error('AuditLog is append-only');
  }
});

const AuditLog = model('AuditLog', auditLogSchema);

export { AuditLog };
