import type { PatientStatus } from '@app/shared';
import type { ConsentService } from '../services/consentService';
import type { PatientExportService } from '../services/patientExportService';
import type { PatientInput, PatientService } from '../services/patientService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendCsv } from '../utils/sendCsv';
import { sendResponse } from '../utils/sendResponse';

type PatientControllerDeps = {
  patientService: PatientService;
  consentService: ConsentService;
  patientExportService: PatientExportService;
};

const createPatientController = ({ patientService, consentService, patientExportService }: PatientControllerDeps) => ({
  exportCsv: asyncHandler(async (req, res) => {
    const { csv, filename } = await patientExportService.exportCsv(req.query as Record<string, unknown>, getActor(req));
    sendCsv(res, filename, csv);
  }),
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await patientService.list(req.query as Record<string, unknown>);
    sendResponse(res, { message: 'Pacientes cargados.', data: items, meta });
  }),
  create: asyncHandler(async (req, res) => {
    const data = await patientService.create(req.body as PatientInput, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Paciente creado.', data });
  }),
  get: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Expediente cargado.', data: await patientService.get(String(req.params.id)) });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await patientService.update(String(req.params.id), req.body as PatientInput, getActor(req));
    sendResponse(res, { message: 'Cambios guardados.', data });
  }),
  setStatus: asyncHandler(async (req, res) => {
    const { status } = req.body as { status: PatientStatus };
    const data = await patientService.setStatus(String(req.params.id), status, getActor(req));
    sendResponse(res, { message: status === 'active' ? 'Paciente activado.' : 'Paciente inactivado.', data });
  }),
  remove: asyncHandler(async (req, res) => {
    await patientService.remove(String(req.params.id), getActor(req));
    sendResponse(res, { message: 'Paciente eliminado.' });
  }),
  createConsentLink: asyncHandler(async (req, res) => {
    const data = await consentService.createLink(String(req.params.id), getActor(req));
    sendResponse(res, { message: 'Enlace de consentimiento listo.', data });
  }),
  listConsents: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Consentimientos cargados.', data: await consentService.listConsents(String(req.params.id)) });
  }),
});

export { createPatientController };
