import type { PortalPlanDto, PortalSummaryDto, PortalWeekDto, WorkoutLogDto } from '@app/shared';
import type { SaveWorkoutBody } from '@/lib/workout/sessionDraft';
import { api, ApiError } from './client';

// A log is told by its day and by its session: a patient can do more than one session the same day.
const logUrl = (date: string, session: string) =>
  `/portal/workout-logs/${encodeURIComponent(date)}?session=${encodeURIComponent(session)}`;

const portalApi = {
  /** A week of the active plan (the current one without a number) with today's date; null when she has no active plan yet (404). */
  week: async (weekNumber?: number): Promise<PortalWeekDto | null> => {
    try {
      return await api.get<PortalWeekDto>(weekNumber === undefined ? '/portal/week' : `/portal/week?week=${weekNumber}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  },
  /** Every log of the days asked for, newest first. */
  workoutLogs: (from: string, to: string): Promise<WorkoutLogDto[]> =>
    api.get<WorkoutLogDto[]>(`/portal/workout-logs?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  /** The active plan, read only; null when she has none yet (404). */
  plan: async (): Promise<PortalPlanDto | null> => {
    try {
      return await api.get<PortalPlanDto>('/portal/plan');
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  },
  /** The PDF of the active plan. */
  planPdf: (): Promise<Blob> => api.file('/portal/plan/pdf'),
  /** Next and last appointment, measurements and the last 30 days of training. */
  summary: (): Promise<PortalSummaryDto> => api.get<PortalSummaryDto>('/portal/summary'),
  /** Saves the log of one session of one day. */
  saveWorkoutLog: (date: string, session: string, body: SaveWorkoutBody) => api.put<WorkoutLogDto>(logUrl(date, session), body),
};

export { portalApi };
