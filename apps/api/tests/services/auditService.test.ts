import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { createAuditService, redactSnapshot } from '../../src/services/auditService';

let mongod: MongoMemoryServer;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri('audit_test'));
  await AuditLog.init();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  // Native driver: bypasses the append-only Mongoose hooks, which this cleanup must not trigger.
  await AuditLog.collection.deleteMany({});
});

describe('redactSnapshot', () => {
  it('drops secrets, personal data and clinical fields at any depth', () => {
    const snapshot = {
      status: 'active',
      password: 'x',
      patient: { firstName: 'Ana', allergies: 'penicilina', heightCm: 170, tags: [{ notes: 'n', name: 'vip' }] },
    };
    expect(redactSnapshot(snapshot)).toEqual({
      status: 'active',
      patient: { heightCm: 170, tags: [{ name: 'vip' }] },
    });
  });

  it('keeps dates and ObjectIds intact while still redacting sensitive keys', () => {
    const at = new Date();
    const id = new mongoose.Types.ObjectId();
    const result = redactSnapshot({ at, id, n: 1, notes: 'x' }) as Record<string, unknown>;
    expect(result.at).toBe(at);
    expect(result.id).toBe(id);
    expect(result.n).toBe(1);
    expect(result).not.toHaveProperty('notes');
  });

  it('passes primitives and undefined through', () => {
    expect(redactSnapshot(undefined)).toBeUndefined();
    expect(redactSnapshot('ok')).toBe('ok');
  });
});

describe('auditService.record', () => {
  const logger = { error: vi.fn() };

  it('persists an entry with a timestamp and redacted snapshots', async () => {
    const service = createAuditService({ write: (doc) => AuditLog.create(doc), logger });
    await service.record({
      actorId: new mongoose.Types.ObjectId().toString(),
      actorType: 'user',
      action: 'patient.update',
      module: 'patients',
      targetId: 'abc123',
      before: { status: 'active', allergies: 'secreto' },
      after: { status: 'inactive' },
      ip: '127.0.0.1',
    });
    const saved = await AuditLog.findOne({ action: 'patient.update' }).lean();
    expect(saved?.module).toBe('patients');
    expect(saved?.createdAt).toBeInstanceOf(Date);
    expect(saved?.before).toEqual({ status: 'active' });
  });

  it('never throws when the write fails, it only logs without personal data', async () => {
    const failing = createAuditService({ write: () => Promise.reject(new Error('db down: ana@example.com')), logger });
    await expect(failing.record({ actorType: 'system', action: 'x.y', module: 'm' })).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('ana@example.com');
  });
});

describe('AuditLog model', () => {
  it('is append-only: updates and deletes are rejected', async () => {
    const entry = await AuditLog.create({ actorType: 'system', action: 'a.b', module: 'm' });
    await expect(AuditLog.updateOne({ _id: entry._id }, { action: 'changed' })).rejects.toThrow(/append-only/);
    await expect(AuditLog.findOneAndUpdate({ _id: entry._id }, { action: 'changed' })).rejects.toThrow(/append-only/);
    await expect(AuditLog.deleteOne({ _id: entry._id })).rejects.toThrow(/append-only/);
    await expect(AuditLog.deleteMany({})).rejects.toThrow(/append-only/);
    expect(await AuditLog.countDocuments()).toBe(1);
  });

  it('rejects modifying a loaded entry through save()', async () => {
    const entry = await AuditLog.create({ actorType: 'system', action: 'a.b', module: 'm' });
    const loaded = await AuditLog.findById(entry._id);
    loaded!.action = 'tampered';
    await expect(loaded!.save()).rejects.toThrow(/append-only/);
    expect((await AuditLog.findById(entry._id))?.action).toBe('a.b');
  });

  it('rejects bulkWrite operations other than insertOne', async () => {
    const entry = await AuditLog.create({ actorType: 'system', action: 'a.b', module: 'm' });
    await expect(
      AuditLog.bulkWrite([{ updateOne: { filter: { _id: entry._id }, update: { $set: { action: 'x' } } } }]),
    ).rejects.toThrow(/append-only/);
    await expect(AuditLog.bulkWrite([{ deleteMany: { filter: {} } }])).rejects.toThrow(/append-only/);
    expect(await AuditLog.countDocuments()).toBe(1);
    expect((await AuditLog.findById(entry._id))?.action).toBe('a.b');
  });

  it('declares the indexes used by the audit panel', async () => {
    const indexes = await AuditLog.collection.indexes();
    const keys = indexes.map((index) => JSON.stringify(index.key));
    expect(keys).toContain(JSON.stringify({ actorId: 1, createdAt: -1 }));
    expect(keys).toContain(JSON.stringify({ module: 1, createdAt: -1 }));
  });
});
