import type { PlanContent } from '@app/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { PDF_RATE_LIMIT } from '../../src/config/pdf';
import { AuditLog } from '../../src/models/AuditLog';
import { createTestPlan } from '../helpers/planFixtures';
import { PORTAL, buildTestApp, enroll } from '../helpers/portalHttp';
import type { Context } from '../helpers/portalHttp';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('portal_plan_routes_test');

const NO_PLAN = 'Todavía no tienes un plan activo.';

const exercise = (nameSnapshot: string) => ({
  exerciseId: 'aaaaaaaaaaaaaaaaaaaaaaaa',
  nameSnapshot,
  categoryNameSnapshot: 'Pierna',
  equipmentNameSnapshot: 'Barra',
  measure: 'reps_weight' as const,
  series: [{ type: 'working' as const, reps: '10', load: '20', durationSeconds: null }],
  rest: 90,
  notes: 'Espalda recta',
});

const planContent = (name: string): PlanContent => ({
  routine: {
    baseWeek: [{ weekday: 'mon', title: `Pierna de ${name}`, exercises: [exercise('Sentadilla')] }],
    overrides: [
      { weekNumber: 2, weekday: 'mon', session: { title: 'Descarga', exercises: [exercise('Prensa')] } },
      { weekNumber: 2, weekday: 'tue', session: null },
    ],
  },
  diet: {
    days: [{ weekday: 'mon', meals: [{ name: 'Desayuno', items: [{ foodName: `Avena de ${name}`, portion: '1 taza' }], notes: 'Sin azúcar' }] }],
    notes: 'Dos litros de agua',
  },
});

const seed = (ctx: Context, patientId: string, name: string, extra: Record<string, unknown> = {}) =>
  createTestPlan(patientId, {
    encryptionKey: ctx.env.encryptionKey,
    title: `Plan de ${name}`,
    status: 'active',
    content: planContent(name),
    ...extra,
  });

const keys = (value: object) => Object.keys(value).sort();

describe('GET /portal/plan', () => {
  it('gives the diet and the routine of the active plan', async () => {
    const ctx = await buildTestApp();
    const { patient, access } = await enroll(ctx);
    await seed(ctx, patient.id, 'Ana');
    const res = await request(ctx.app).get(`${PORTAL}/plan`).set('Cookie', access);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data).toEqual({ title: 'Plan de Ana', startDate: '2026-12-07', endDate: '2026-12-20', ...planContent('Ana') });
  });

  it('picks every field: whatever else is stored never leaves', async () => {
    const ctx = await buildTestApp();
    const { patient, access } = await enroll(ctx);
    // Extra keys at every level, as a future field or a bad write would leave them.
    const content = JSON.parse(JSON.stringify(planContent('Ana')), (_key, value: unknown) =>
      value && typeof value === 'object' && !Array.isArray(value) ? { ...value, ownerOnly: 'secreto' } : value,
    ) as PlanContent;
    await seed(ctx, patient.id, 'Ana', { content });
    const { data } = (await request(ctx.app).get(`${PORTAL}/plan`).set('Cookie', access)).body;

    expect(JSON.stringify(data)).not.toContain('secreto');
    expect(keys(data)).toEqual(['diet', 'endDate', 'routine', 'startDate', 'title']);
    expect(keys(data.routine)).toEqual(['baseWeek', 'overrides']);
    expect(keys(data.routine.baseWeek[0])).toEqual(['exercises', 'title', 'weekday']);
    expect(keys(data.routine.baseWeek[0].exercises[0])).toEqual([
      'categoryNameSnapshot', 'equipmentNameSnapshot', 'exerciseId', 'measure', 'nameSnapshot', 'notes', 'rest', 'series',
    ]);
    expect(keys(data.routine.baseWeek[0].exercises[0].series[0])).toEqual(['durationSeconds', 'load', 'reps', 'type']);
    expect(keys(data.routine.overrides[0])).toEqual(['session', 'weekNumber', 'weekday']);
    expect(keys(data.routine.overrides[0].session)).toEqual(['exercises', 'title']);
    expect(data.routine.overrides[1].session).toBeNull();
    expect(keys(data.diet)).toEqual(['days', 'notes']);
    expect(keys(data.diet.days[0])).toEqual(['meals', 'weekday']);
    expect(keys(data.diet.days[0].meals[0])).toEqual(['items', 'name', 'notes']);
    expect(keys(data.diet.days[0].meals[0].items[0])).toEqual(['foodName', 'portion']);
  });

  it('does not show a draft or an archived plan', async () => {
    const ctx = await buildTestApp();
    const { patient, access } = await enroll(ctx);
    await seed(ctx, patient.id, 'Ana', { status: 'draft' });
    await seed(ctx, patient.id, 'Ana', { status: 'archived' });
    const res = await request(ctx.app).get(`${PORTAL}/plan`).set('Cookie', access);
    expect(res.status).toBe(404);
    expect(res.body.message).toBe(NO_PLAN);
  });

  it('only ever gives the own plan', async () => {
    const ctx = await buildTestApp();
    const ana = await enroll(ctx, { firstName: 'Ana' });
    const eva = await enroll(ctx, { firstName: 'Eva', email: 'eva@example.com' });
    await seed(ctx, eva.patient.id, 'Eva');
    // Ana has no plan: Eva's is never a fallback, not even when asked for.
    expect((await request(ctx.app).get(`${PORTAL}/plan?patientId=${eva.patient.id}`).set('Cookie', ana.access)).status).toBe(404);
    await seed(ctx, ana.patient.id, 'Ana');
    const res = await request(ctx.app).get(`${PORTAL}/plan?patientId=${eva.patient.id}`).set('Cookie', ana.access);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).toContain('Avena de Ana');
    expect(JSON.stringify(res.body)).not.toContain('Eva');
  });

  it('needs the patient session: nothing or the owner cookie gives 401', async () => {
    const ctx = await buildTestApp();
    expect((await request(ctx.app).get(`${PORTAL}/plan`)).status).toBe(401);
    expect((await request(ctx.app).get(`${PORTAL}/plan`).set('Cookie', ctx.owner)).status).toBe(401);
  });
});

describe('GET /portal/plan/pdf', () => {
  const download = (ctx: Context, cookie: string, query = '') =>
    request(ctx.app)
      .get(`${PORTAL}/plan/pdf${query}`)
      .set('Cookie', cookie)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });

  it('downloads the active plan, never cached, and audits it as the patient', async () => {
    const ctx = await buildTestApp();
    const ana = await enroll(ctx, { firstName: 'Ana' });
    const eva = await enroll(ctx, { firstName: 'Eva', email: 'eva@example.com' });
    const plan = await seed(ctx, ana.patient.id, 'Ana');
    await seed(ctx, eva.patient.id, 'Eva');

    const res = await download(ctx, ana.access, `?patientId=${eva.patient.id}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="plan-\d{4}-\d{2}-\d{2}\.pdf"$/);
    expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    const entries = await AuditLog.find({ action: 'export.plan_pdf' }).lean();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ actorType: 'patient', targetId: plan.id, after: { patientId: ana.patient.id } });
  });

  it('answers 404 without an active plan and 401 without the patient session', async () => {
    const ctx = await buildTestApp();
    const { patient, access } = await enroll(ctx);
    await seed(ctx, patient.id, 'Ana', { status: 'draft' });
    const res = await request(ctx.app).get(`${PORTAL}/plan/pdf`).set('Cookie', access);
    expect(res.status).toBe(404);
    expect(res.body.message).toBe(NO_PLAN);
    expect((await request(ctx.app).get(`${PORTAL}/plan/pdf`)).status).toBe(401);
    expect((await request(ctx.app).get(`${PORTAL}/plan/pdf`).set('Cookie', ctx.owner)).status).toBe(401);
    expect(await AuditLog.countDocuments({ module: 'exports' })).toBe(0);
  });

  it('is rate limited like the other PDF downloads', async () => {
    const ctx = await buildTestApp({ RATE_LIMIT_ENABLED: 'true' });
    const { access } = await enroll(ctx);
    // Without a plan nothing is rendered, but the request counts.
    for (let i = 0; i < PDF_RATE_LIMIT.limit; i += 1) {
      expect((await request(ctx.app).get(`${PORTAL}/plan/pdf`).set('Cookie', access)).status).toBe(404);
    }
    expect((await request(ctx.app).get(`${PORTAL}/plan/pdf`).set('Cookie', access)).status).toBe(429);
  });
});
