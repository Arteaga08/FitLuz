import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { APP_TIMEZONE } from '../../src/config/tracking';
import { createVideoKey } from '../../src/integrations/videoStorage/videoStoragePort';
import { AuditLog } from '../../src/models/AuditLog';
import { Patient } from '../../src/models/Patient';
import { WorkoutLog } from '../../src/models/WorkoutLog';
import { WorkoutVideo } from '../../src/models/WorkoutVideo';
import { WorkoutVideoUpload } from '../../src/models/WorkoutVideoUpload';
import { todayInZone } from '../../src/utils/calendarDay';
import { addCalendarDays } from '../../src/utils/zonedTime';
import { BASE, PORTAL, enroll } from '../helpers/portalHttp';
import { ENTRY_A, ENTRY_B, MP4_BYTES, WEBM_BYTES, buildVideoApp, seedVideo, seedVideoLog } from '../helpers/videoHttp';
import type { VideoContext } from '../helpers/videoHttp';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('workout_video_routes_test');

const TODAY = todayInZone(new Date(), APP_TIMEZONE);
const daysAgo = (days: number) => addCalendarDays(TODAY, -days);
const DAY_MS = 24 * 60 * 60 * 1000;

const ask = (ctx: VideoContext, cookie: string, logId: string, body: object = {}) =>
  request(ctx.app)
    .post(`${PORTAL}/workout-logs/${logId}/videos`)
    .set('Cookie', cookie)
    .send({ entryId: ENTRY_A, contentType: 'video/mp4', sizeBytes: MP4_BYTES.length, ...body });
const confirm = (ctx: VideoContext, cookie: string, videoId: string) =>
  request(ctx.app).post(`${PORTAL}/workout-videos/${videoId}/confirm`).set('Cookie', cookie);
const readUrl = (ctx: VideoContext, cookie: string, videoId: string) =>
  request(ctx.app).get(`${PORTAL}/workout-videos/${videoId}/url`).set('Cookie', cookie);
const drop = (ctx: VideoContext, cookie: string, videoId: string) =>
  request(ctx.app).delete(`${PORTAL}/workout-videos/${videoId}`).set('Cookie', cookie);

// The patient asks, the browser PUTs to the bucket, the patient confirms. The bucket write is the fake one.
const upload = async (ctx: VideoContext, cookie: string, logId: string, entryId = ENTRY_A, bytes: Buffer = MP4_BYTES) => {
  const contentType = bytes === WEBM_BYTES ? 'video/webm' : 'video/mp4';
  const res = await ask(ctx, cookie, logId, { entryId, contentType, sizeBytes: bytes.length });
  expect(res.status).toBe(201);
  const video = await WorkoutVideo.findById(res.body.data.videoId).lean();
  ctx.storage.bucket.put(video!.key, bytes, contentType);
  return { videoId: res.body.data.videoId as string, key: video!.key };
};

// Requests already made, as the daily limit counts them.
const seedRequests = (patientId: string, createdAt = new Date()) =>
  WorkoutVideoUpload.insertMany(Array.from({ length: 30 }, () => ({ patientId, createdAt })));

const patientWithLog = async (ctx: VideoContext, email = 'uno@example.com', date = TODAY) => {
  const session = await enroll(ctx, { email });
  return { ...session, logId: await seedVideoLog(ctx, session.patient.id, date) };
};

describe('asking for an upload', () => {
  it('creates a pending video and signs a PUT without leaking the key', async () => {
    const ctx = await buildVideoApp();
    const { access, logId, patient } = await patientWithLog(ctx);
    const res = await ask(ctx, access, logId);
    expect(res.status).toBe(201);
    expect(Object.keys(res.body.data).sort()).toEqual(['expiresAt', 'uploadUrl', 'videoId']);
    const video = await WorkoutVideo.findById(res.body.data.videoId).lean();
    expect(video).toMatchObject({ status: 'pending', entryId: ENTRY_A, contentType: 'video/mp4', sizeBytes: MP4_BYTES.length });
    expect(String(video!.patientId)).toBe(patient.id);
    expect(String(video!.logId)).toBe(logId);
    expect(video!.key).toMatch(/^workout-videos\/[0-9a-f-]{36}$/);
    expect(JSON.stringify(res.body)).not.toContain(video!.key);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('needs the patient session, not the owner one', async () => {
    const ctx = await buildVideoApp();
    const { logId } = await patientWithLog(ctx);
    expect((await request(ctx.app).post(`${PORTAL}/workout-logs/${logId}/videos`).send({})).status).toBe(401);
    const asOwner = await request(ctx.app).post(`${PORTAL}/workout-logs/${logId}/videos`).set('Cookie', ctx.owner).send({});
    expect(asOwner.status).toBe(401);
  });

  it('refuses what is not a recording of the allowed kind or size', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    for (const bad of [
      { contentType: 'video/quicktime' },
      { contentType: 'text/html' },
      { sizeBytes: 100 * 1024 * 1024 + 1 },
      { sizeBytes: 0 },
      { sizeBytes: 1.5 },
      { entryId: 'zz' },
      { entryId: undefined },
    ]) {
      expect((await ask(ctx, access, logId, bad)).status).toBe(400);
    }
    expect(await WorkoutVideo.countDocuments()).toBe(0);
  });

  it('takes the patient from the session and drops what it does not know', async () => {
    const ctx = await buildVideoApp();
    const mine = await patientWithLog(ctx, 'uno@example.com');
    const other = await patientWithLog(ctx, 'dos@example.com');
    const res = await ask(ctx, mine.access, mine.logId, { patientId: other.patient.id, status: 'ready', key: 'workout-videos/x' });
    expect(res.status).toBe(201);
    const video = await WorkoutVideo.findById(res.body.data.videoId).lean();
    expect(String(video!.patientId)).toBe(mine.patient.id);
    expect(video!.status).toBe('pending');
  });

  it("treats another patient's log, a malformed id and a missing log alike: 404, nothing created", async () => {
    const ctx = await buildVideoApp();
    const mine = await patientWithLog(ctx, 'uno@example.com');
    const other = await patientWithLog(ctx, 'dos@example.com');
    expect((await ask(ctx, mine.access, other.logId)).status).toBe(404);
    expect((await ask(ctx, mine.access, 'nope')).status).toBe(404);
    expect((await ask(ctx, mine.access, 'f'.repeat(24))).status).toBe(404);
    expect(await WorkoutVideo.countDocuments()).toBe(0);
  });

  it('allows the last 7 days and nothing older', async () => {
    const ctx = await buildVideoApp();
    const session = await enroll(ctx);
    const edge = await seedVideoLog(ctx, session.patient.id, daysAgo(6));
    const old = await seedVideoLog(ctx, session.patient.id, daysAgo(7));
    expect((await ask(ctx, session.access, edge)).status).toBe(201);
    const res = await ask(ctx, session.access, old);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Solo puedes agregar o cambiar videos de los últimos 7 días.');
  });

  it('refuses an exercise that is not in the log', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const res = await ask(ctx, access, logId, { entryId: 'e'.repeat(16) });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Ese ejercicio no está en tu registro.');
  });

  it('stops at 30 requests a day for one patient without touching the others', async () => {
    const ctx = await buildVideoApp();
    const mine = await patientWithLog(ctx, 'uno@example.com');
    const other = await patientWithLog(ctx, 'dos@example.com');
    await seedRequests(mine.patient.id);
    const res = await ask(ctx, mine.access, mine.logId);
    expect(res.status).toBe(429);
    expect(res.body.message).toBe('Llegaste al máximo de videos por hoy. Intenta mañana.');
    expect((await ask(ctx, other.access, other.logId)).status).toBe(201);
  });

  it('does not count what was asked more than a day ago', async () => {
    const ctx = await buildVideoApp();
    const { access, logId, patient } = await patientWithLog(ctx);
    await seedRequests(patient.id, new Date(Date.now() - 25 * 60 * 60 * 1000));
    expect((await ask(ctx, access, logId)).status).toBe(201);
  });

  it('keeps counting the requests she deletes before uploading', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    for (let i = 0; i < 30; i += 1) {
      const res = await ask(ctx, access, logId);
      expect((await drop(ctx, access, res.body.data.videoId)).status).toBe(200);
    }
    expect((await ask(ctx, access, logId)).status).toBe(429);
  });

  it('lets no more than 30 through when the requests arrive together', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const results = await Promise.all(Array.from({ length: 35 }, () => ask(ctx, access, logId)));
    expect(results.filter((res) => res.status === 201).length).toBeLessThanOrEqual(30);
    expect(await WorkoutVideo.countDocuments()).toBeLessThanOrEqual(30);
  });

  it('has its own limit of 20 requests every 15 minutes', async () => {
    const ctx = await buildVideoApp({ RATE_LIMIT_ENABLED: 'true' });
    const { access, logId } = await patientWithLog(ctx);
    const statuses: number[] = [];
    for (let i = 0; i < 21; i += 1) statuses.push((await ask(ctx, access, logId, { sizeBytes: 0 })).status);
    expect(statuses.slice(0, 20).every((status) => status === 400)).toBe(true);
    expect(statuses[20]).toBe(429);
  });
});

describe('confirming an upload', () => {
  it('marks the video ready for 14 days, audits it without key or url, and keeps no url', async () => {
    const ctx = await buildVideoApp();
    const { access, logId, patient } = await patientWithLog(ctx);
    const { videoId, key } = await upload(ctx, access, logId);
    const res = await confirm(ctx, access, videoId);
    expect(res.status).toBe(200);
    const { video } = res.body.data;
    expect(video).toMatchObject({ id: videoId, entryId: ENTRY_A, status: 'ready' });
    expect(Object.keys(video).sort()).toEqual(['entryId', 'expiresAt', 'id', 'readyAt', 'status']);
    expect(Date.parse(video.expiresAt) - Date.parse(video.readyAt)).toBe(14 * DAY_MS);
    const stored = await WorkoutVideo.findById(videoId).lean();
    expect(stored!.status).toBe('ready');
    expect(JSON.stringify(stored)).not.toMatch(/https?:/);
    const audit = await AuditLog.find({ action: 'workout_video.uploaded' }).lean();
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ module: 'workouts', actorType: 'patient', targetId: videoId });
    expect(String(audit[0]!.actorId)).toBe(patient.id);
    expect(JSON.stringify(audit)).not.toContain(key);
    expect(JSON.stringify(audit)).not.toContain('Sentadilla');
  });

  it('accepts a WebM by its EBML header', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const { videoId } = await upload(ctx, access, logId, ENTRY_A, WEBM_BYTES);
    expect((await confirm(ctx, access, videoId)).status).toBe(200);
  });

  it('is the same call again once confirmed', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const { videoId } = await upload(ctx, access, logId);
    const first = await confirm(ctx, access, videoId);
    const second = await confirm(ctx, access, videoId);
    expect(second.status).toBe(200);
    expect(second.body.data.video.readyAt).toBe(first.body.data.video.readyAt);
    expect(await AuditLog.countDocuments({ action: 'workout_video.uploaded' })).toBe(1);
  });

  it('refuses when nothing was uploaded and clears the pending record', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const res = await ask(ctx, access, logId);
    const out = await confirm(ctx, access, res.body.data.videoId);
    expect(out.status).toBe(400);
    expect(out.body.message).toBe('No recibimos tu video. Intenta subirlo de nuevo.');
    expect(await WorkoutVideo.countDocuments()).toBe(0);
  });

  it('refuses a size that is not the one announced, and deletes object and record', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const res = await ask(ctx, access, logId);
    const video = await WorkoutVideo.findById(res.body.data.videoId).lean();
    ctx.storage.bucket.put(video!.key, Buffer.concat([MP4_BYTES, Buffer.alloc(5)]), 'video/mp4');
    const out = await confirm(ctx, access, res.body.data.videoId);
    expect(out.status).toBe(400);
    expect(out.body.message).toBe('El video no se subió bien. Grábalo e intenta de nuevo.');
    expect(ctx.storage.bucket.keys()).toEqual([]);
    expect(await WorkoutVideo.countDocuments()).toBe(0);
  });

  it('refuses another content type than the announced one', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const res = await ask(ctx, access, logId);
    const video = await WorkoutVideo.findById(res.body.data.videoId).lean();
    ctx.storage.bucket.put(video!.key, MP4_BYTES, 'text/html');
    expect((await confirm(ctx, access, res.body.data.videoId)).status).toBe(400);
    expect(ctx.storage.bucket.keys()).toEqual([]);
  });

  it.each([
    ['text with the right size', Buffer.alloc(MP4_BYTES.length, 'x')],
    ['a WebM announced as MP4', Buffer.concat([WEBM_BYTES.subarray(0, 4), Buffer.alloc(MP4_BYTES.length - 4)])],
    ['a file shorter than the header it announced', MP4_BYTES.subarray(0, 8)],
  ])('refuses %s', async (_name, bytes) => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const res = await ask(ctx, access, logId, { sizeBytes: bytes.length });
    const video = await WorkoutVideo.findById(res.body.data.videoId).lean();
    ctx.storage.bucket.put(video!.key, bytes, 'video/mp4');
    expect((await confirm(ctx, access, res.body.data.videoId)).status).toBe(400);
    expect(ctx.storage.bucket.keys()).toEqual([]);
    expect(await WorkoutVideo.countDocuments()).toBe(0);
  });

  it("is a 404 for another patient's video, and leaves it untouched", async () => {
    const ctx = await buildVideoApp();
    const mine = await patientWithLog(ctx, 'uno@example.com');
    const other = await patientWithLog(ctx, 'dos@example.com');
    const theirs = await upload(ctx, other.access, other.logId);
    expect((await confirm(ctx, mine.access, theirs.videoId)).status).toBe(404);
    expect((await confirm(ctx, mine.access, 'nope')).status).toBe(404);
    expect((await WorkoutVideo.findById(theirs.videoId).lean())!.status).toBe('pending');
    expect(ctx.storage.bucket.keys()).toEqual([theirs.key]);
  });

  it('refuses when the 7 days closed in between', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const { videoId } = await upload(ctx, access, logId);
    await WorkoutLog.collection.updateOne({}, { $set: { date: new Date(daysAgo(9)) } });
    expect((await confirm(ctx, access, videoId)).status).toBe(400);
    expect(ctx.storage.bucket.keys()).toEqual([]);
    expect(await WorkoutVideo.countDocuments()).toBe(0);
  });

  it('replaces the previous video of the same exercise: object deleted, record expired', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const first = await upload(ctx, access, logId, ENTRY_A);
    const otherExercise = await upload(ctx, access, logId, ENTRY_B);
    await confirm(ctx, access, first.videoId);
    await confirm(ctx, access, otherExercise.videoId);
    const second = await upload(ctx, access, logId, ENTRY_A);
    expect((await confirm(ctx, access, second.videoId)).status).toBe(200);
    expect((await WorkoutVideo.findById(first.videoId).lean())!.status).toBe('expired');
    expect((await WorkoutVideo.findById(second.videoId).lean())!.status).toBe('ready');
    expect((await WorkoutVideo.findById(otherExercise.videoId).lean())!.status).toBe('ready');
    expect(ctx.storage.removed).toEqual([first.key]);
    expect(ctx.storage.bucket.keys().sort()).toEqual([otherExercise.key, second.key].sort());
  });

  it('does not replace anything until the new one is confirmed', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const first = await upload(ctx, access, logId);
    await confirm(ctx, access, first.videoId);
    await upload(ctx, access, logId);
    expect((await WorkoutVideo.findById(first.videoId).lean())!.status).toBe('ready');
    expect(ctx.storage.removed).toEqual([]);
  });

  it('leaves exactly one ready video when two confirms of the same exercise race', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const one = await upload(ctx, access, logId);
    const two = await upload(ctx, access, logId);
    await Promise.all([confirm(ctx, access, one.videoId), confirm(ctx, access, two.videoId)]);
    expect(await WorkoutVideo.countDocuments({ status: 'ready' })).toBe(1);
    expect(await WorkoutVideo.countDocuments({ status: 'expired' })).toBe(1);
    expect(ctx.storage.bucket.keys()).toHaveLength(1);
  });

  it('refuses when the exercise is no longer in the log', async () => {
    const ctx = await buildVideoApp();
    const { access, logId, patient } = await patientWithLog(ctx);
    const { videoId } = await upload(ctx, access, logId, ENTRY_B);
    await WorkoutLog.deleteMany({});
    await seedVideoLog(ctx, patient.id, TODAY, [ENTRY_A]);
    expect((await confirm(ctx, access, videoId)).status).toBe(404);
  });
});

describe('reading a video', () => {
  const ready = async (ctx: VideoContext, email = 'uno@example.com') => {
    const session = await patientWithLog(ctx, email);
    const { videoId, key } = await upload(ctx, session.access, session.logId);
    await confirm(ctx, session.access, videoId);
    return { ...session, videoId, key };
  };

  it('gives the patient a short-lived url for her own video, audited without the url', async () => {
    const ctx = await buildVideoApp();
    const { access, videoId, key } = await ready(ctx);
    const res = await readUrl(ctx, access, videoId);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(Object.keys(res.body.data).sort()).toEqual(['expiresAt', 'url']);
    expect(res.body.data.url).toContain(key.split('/')[1]);
    const audit = await AuditLog.find({ action: 'workout_video.viewed' }).lean();
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actorType: 'patient', targetId: videoId });
    expect(JSON.stringify(audit)).not.toContain(key);
    expect(JSON.stringify(audit)).not.toContain(res.body.data.url);
  });

  it("is a 404 for another patient's video", async () => {
    const ctx = await buildVideoApp();
    const mine = await ready(ctx, 'uno@example.com');
    const other = await ready(ctx, 'dos@example.com');
    expect((await readUrl(ctx, mine.access, other.videoId)).status).toBe(404);
    expect((await readUrl(ctx, mine.access, 'nope')).status).toBe(404);
    expect(await AuditLog.countDocuments({ action: 'workout_video.viewed' })).toBe(0);
  });

  it('does not sign a pending, expired or past-due video', async () => {
    const ctx = await buildVideoApp();
    const { access, logId, patient } = await patientWithLog(ctx);
    const pending = await seedVideo(patient.id, logId);
    const expired = await seedVideo(patient.id, logId, { status: 'expired' });
    const pastDue = await seedVideo(patient.id, logId, { status: 'ready', readyAt: new Date(Date.now() - 15 * DAY_MS), expiresAt: new Date(Date.now() - DAY_MS) });
    expect((await readUrl(ctx, access, pending.id)).status).toBe(404);
    const gone = await readUrl(ctx, access, expired.id);
    expect(gone.status).toBe(404);
    expect(gone.body.message).toBe('El video ya no está disponible.');
    expect((await readUrl(ctx, access, pastDue.id)).status).toBe(404);
  });

  it('gives her the url of a video of that patient, and a 404 for any other pairing', async () => {
    const ctx = await buildVideoApp();
    const mine = await ready(ctx, 'uno@example.com');
    const other = await ready(ctx, 'dos@example.com');
    const url = (patientId: string, videoId: string, cookie: string | null = ctx.owner) => {
      const req = request(ctx.app).get(`${BASE}/patients/${patientId}/workout-videos/${videoId}/url`);
      return cookie ? req.set('Cookie', cookie) : req;
    };
    const res = await url(mine.patient.id, mine.videoId);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(Object.keys(res.body.data).sort()).toEqual(['expiresAt', 'url']);
    expect((await url(mine.patient.id, other.videoId)).status).toBe(404);
    expect((await url(other.patient.id, mine.videoId)).status).toBe(404);
    expect((await url('nope', mine.videoId)).status).toBe(404);
    expect((await url(mine.patient.id, 'nope')).status).toBe(404);
    expect((await url(mine.patient.id, mine.videoId, null)).status).toBe(401);
    // The patient cookie is not hers.
    expect((await url(mine.patient.id, mine.videoId, mine.access)).status).toBe(401);
    const audit = await AuditLog.find({ action: 'workout_video.viewed', actorType: 'user' }).lean();
    expect(audit).toHaveLength(1);
    expect(JSON.stringify(audit)).not.toContain(mine.key);
  });

  it('tells her a video is gone with a plain message', async () => {
    const ctx = await buildVideoApp();
    const { patient, logId } = await patientWithLog(ctx);
    const expired = await seedVideo(patient.id, logId, { status: 'expired' });
    const res = await request(ctx.app).get(`${BASE}/patients/${patient.id}/workout-videos/${expired.id}/url`).set('Cookie', ctx.owner);
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('El video ya no está disponible.');
  });
});

describe('deleting a video', () => {
  it('deletes the object and leaves the record expired, audited without key', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const { videoId, key } = await upload(ctx, access, logId);
    await confirm(ctx, access, videoId);
    expect((await drop(ctx, access, videoId)).status).toBe(200);
    expect(ctx.storage.bucket.keys()).toEqual([]);
    expect((await WorkoutVideo.findById(videoId).lean())!.status).toBe('expired');
    const audit = await AuditLog.find({ action: 'workout_video.deleted' }).lean();
    expect(audit).toHaveLength(1);
    expect(JSON.stringify(audit)).not.toContain(key);
  });

  it('removes a pending one altogether', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const { videoId } = await upload(ctx, access, logId);
    expect((await drop(ctx, access, videoId)).status).toBe(200);
    expect(ctx.storage.bucket.keys()).toEqual([]);
    expect(await WorkoutVideo.countDocuments()).toBe(0);
  });

  it("is a 404 for another patient's video, which stays", async () => {
    const ctx = await buildVideoApp();
    const mine = await patientWithLog(ctx, 'uno@example.com');
    const other = await patientWithLog(ctx, 'dos@example.com');
    const theirs = await upload(ctx, other.access, other.logId);
    await confirm(ctx, other.access, theirs.videoId);
    expect((await drop(ctx, mine.access, theirs.videoId)).status).toBe(404);
    expect((await WorkoutVideo.findById(theirs.videoId).lean())!.status).toBe('ready');
    expect(ctx.storage.bucket.keys()).toEqual([theirs.key]);
  });

  it('only inside the 7 days', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const { videoId } = await upload(ctx, access, logId);
    await confirm(ctx, access, videoId);
    await WorkoutLog.collection.updateOne({}, { $set: { date: new Date(daysAgo(8)) } });
    const res = await drop(ctx, access, videoId);
    expect(res.status).toBe(400);
    expect((await WorkoutVideo.findById(videoId).lean())!.status).toBe('ready');
  });

  it('is not an error to delete what already expired', async () => {
    const ctx = await buildVideoApp();
    const { access, logId, patient } = await patientWithLog(ctx);
    const expired = await seedVideo(patient.id, logId, { status: 'expired' });
    expect((await drop(ctx, access, expired.id)).status).toBe(200);
  });
});

describe('videos in the log', () => {
  const getLog = (ctx: VideoContext, cookie: string) =>
    request(ctx.app).get(`${PORTAL}/workout-logs/${TODAY}`).query({ session: TODAY }).set('Cookie', cookie);
  const ownerLogs = (ctx: VideoContext, patientId: string) =>
    request(ctx.app).get(`${BASE}/patients/${patientId}/workout-logs`).set('Cookie', ctx.owner);

  it('lists ready and expired videos without urls, for the patient and for her; never pending', async () => {
    const ctx = await buildVideoApp();
    const { access, logId, patient } = await patientWithLog(ctx);
    const first = await upload(ctx, access, logId, ENTRY_A);
    await confirm(ctx, access, first.videoId);
    await seedVideo(patient.id, logId, { entryId: ENTRY_B, status: 'expired' });
    await seedVideo(patient.id, logId, { entryId: ENTRY_B });
    const patientView = await getLog(ctx, access);
    const ownerView = await ownerLogs(ctx, patient.id);
    for (const log of [patientView.body.data.log, ownerView.body.data[0]]) {
      expect(log.videos).toHaveLength(2);
      expect(log.videos.map((video: { status: string }) => video.status).sort()).toEqual(['expired', 'ready']);
      for (const video of log.videos) expect(Object.keys(video).sort()).toEqual(['entryId', 'expiresAt', 'id', 'readyAt', 'status']);
    }
    expect(JSON.stringify([patientView.body, ownerView.body])).not.toMatch(/workout-videos\/|https?:\/\/stub/);
  });

  it("shows only the patient's own videos", async () => {
    const ctx = await buildVideoApp();
    const mine = await patientWithLog(ctx, 'uno@example.com');
    const other = await patientWithLog(ctx, 'dos@example.com');
    await seedVideo(other.patient.id, other.logId, { status: 'ready', readyAt: new Date(), expiresAt: new Date(Date.now() + DAY_MS) });
    // Even a record that points at her log but belongs to someone else stays out.
    await seedVideo(other.patient.id, mine.logId, { status: 'ready', readyAt: new Date(), expiresAt: new Date(Date.now() + DAY_MS) });
    expect((await getLog(ctx, mine.access)).body.data.log.videos).toEqual([]);
  });

  it('reports a past-due video as expired even before the job runs', async () => {
    const ctx = await buildVideoApp();
    const { access, logId, patient } = await patientWithLog(ctx);
    await seedVideo(patient.id, logId, { status: 'ready', readyAt: new Date(Date.now() - 15 * DAY_MS), expiresAt: new Date(Date.now() - DAY_MS) });
    expect((await getLog(ctx, access)).body.data.log.videos[0].status).toBe('expired');
  });

  it('does not let the patient remove an exercise that has a video', async () => {
    const ctx = await buildVideoApp();
    const { access, logId } = await patientWithLog(ctx);
    const { videoId } = await upload(ctx, access, logId, ENTRY_A);
    await confirm(ctx, access, videoId);
    const save = (exercises: object[]) =>
      request(ctx.app).put(`${PORTAL}/workout-logs/${TODAY}`).query({ session: TODAY }).set('Cookie', access).send({ version: 1, exercises });
    const exercise = (id: string) => ({ id, exerciseId: 'c'.repeat(24), sets: [{ id: `d${id.slice(1)}`, reps: 10, weightKg: 40, done: true }] });
    // The session lookup needs a plan; the removal rule must answer before anything else is decided.
    const res = await save([exercise(ENTRY_B)]);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('No puedes quitar un ejercicio que tiene video. Bórralo primero.');
  });
});

describe('deleting the patient', () => {
  it('removes their video objects and records, and not those of another patient', async () => {
    const ctx = await buildVideoApp();
    const gone = await patientWithLog(ctx, 'uno@example.com');
    const other = await patientWithLog(ctx, 'dos@example.com');
    const mine = await upload(ctx, gone.access, gone.logId);
    await confirm(ctx, gone.access, mine.videoId);
    const theirs = await upload(ctx, other.access, other.logId);
    await confirm(ctx, other.access, theirs.videoId);
    await Patient.updateOne({ _id: gone.patient.id }, { status: 'inactive' });

    const res = await request(ctx.app).delete(`${BASE}/patients/${gone.patient.id}`).set('Cookie', ctx.owner);

    expect(res.status).toBe(200);
    expect(await WorkoutVideo.countDocuments({ patientId: gone.patient.id })).toBe(0);
    expect(await WorkoutVideoUpload.countDocuments({ patientId: gone.patient.id })).toBe(0);
    expect(ctx.storage.bucket.keys()).toEqual([theirs.key]);
    expect(await WorkoutVideo.countDocuments({ patientId: other.patient.id })).toBe(1);
  });
});
