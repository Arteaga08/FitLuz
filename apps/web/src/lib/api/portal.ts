import type { PortalWeekDto, WorkoutLogDto } from '@app/shared';
import type { SaveWorkoutBody } from '@/lib/workout/sessionDraft';
import { api, ApiError } from './client';

// A log is told by its day and by its session: a patient can do more than one session the same day.
const logUrl = (date: string, session: string) =>
  `/portal/workout-logs/${encodeURIComponent(date)}?session=${encodeURIComponent(session)}`;

const portalApi = {
  /** The week of the active plan with today's date; null when she has no active plan yet (404). */
  week: async (): Promise<PortalWeekDto | null> => {
    try {
      return await api.get<PortalWeekDto>('/portal/week');
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  },
  /** Every log of the days asked for, newest first. */
  workoutLogs: (from: string, to: string): Promise<WorkoutLogDto[]> =>
    api.get<WorkoutLogDto[]>(`/portal/workout-logs?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  /** Saves the log of one session of one day. */
  saveWorkoutLog: (date: string, session: string, body: SaveWorkoutBody) => api.put<WorkoutLogDto>(logUrl(date, session), body),
};

export { portalApi };
