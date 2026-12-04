import type { MongooseQueryMiddleware, Schema } from 'mongoose';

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

// Makes a collection insert-only: the app can create documents but never rewrite or remove them.
// The label is only for the error message.
const makeAppendOnly = (schema: Schema, label: string): void => {
  const reject = (): never => {
    throw new Error(`${label} is append-only`);
  };
  schema.pre(APPEND_ONLY_OPERATIONS, reject);
  // save() writes through the native driver and skips query hooks, so block it for existing documents.
  schema.pre('save', function () {
    if (!this.isNew) reject();
  });
  // bulkWrite also skips query hooks: only inserts are allowed.
  schema.pre('bulkWrite', (operations) => {
    if (operations.some((operation) => !('insertOne' in operation))) reject();
  });
};

export { makeAppendOnly };
