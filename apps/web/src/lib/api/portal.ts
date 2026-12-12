import type { PortalWeekDto, WorkoutLogDto } from '@app/shared';
import type { SaveWorkoutBody } from '@/lib/workout/sessionDraft';
import { api, ApiError } from './client';

const day = (date: string) => `/portal/workout-logs/${encodeURIComponent(date)}`;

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
  /** The log of one day; null when nothing was saved. */
  workoutLog: async (date: string): Promise<WorkoutLogDto | null> => (await api.get<{ log: WorkoutLogDto | null }>(day(date))).log,
  saveWorkoutLog: (date: string, body: SaveWorkoutBody) => api.put<WorkoutLogDto>(day(date), body),
};

export { portalApi };
