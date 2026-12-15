import type { OwnerRoutineDto, OwnerRoutineListDto, OwnerWorkoutLogDto, RoutineSet, Weekday } from '@app/shared';
import type { SaveWorkoutBody } from '@/lib/workout/sessionDraft';
import { api } from './client';

// The names of the exercises are copied again by the server: only the id goes.
type RoutineExerciseBody = { exerciseId: string; series: RoutineSet[]; rest: number | null; notes: string };
type RoutineBody = { name: string; weekdays: Weekday[]; exercises: RoutineExerciseBody[] };

const logPath = (routineId: string, date: string) => `/me/routines/${routineId}/workout-logs/${encodeURIComponent(date)}`;

// The owner's private notebook. Nothing here is the patient's portal: they have separate sessions.
const meApi = {
  /** Her routines, oldest first, and the calendar day of the practice (to tell which ones are for today). */
  routines: (): Promise<OwnerRoutineListDto> => api.get<OwnerRoutineListDto>('/me/routines'),
  createRoutine: (body: RoutineBody): Promise<OwnerRoutineDto> => api.post<OwnerRoutineDto>('/me/routines', body),
  updateRoutine: (id: string, body: RoutineBody): Promise<OwnerRoutineDto> => api.patch<OwnerRoutineDto>(`/me/routines/${id}`, body),
  removeRoutine: (id: string): Promise<void> => api.delete(`/me/routines/${id}`),
  /** What she logged of a routine on a day, or null if she did not. */
  routineLog: async (routineId: string, date: string): Promise<OwnerWorkoutLogDto | null> =>
    (await api.get<{ log: OwnerWorkoutLogDto | null }>(logPath(routineId, date))).log,
  saveRoutineLog: (routineId: string, date: string, body: SaveWorkoutBody): Promise<OwnerWorkoutLogDto> =>
    api.put<OwnerWorkoutLogDto>(logPath(routineId, date), body),
  /** Every log of the days asked for, newest first. */
  workoutLogs: (from: string, to: string): Promise<OwnerWorkoutLogDto[]> =>
    api.get<OwnerWorkoutLogDto[]>(`/me/workout-logs?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
};

export { meApi };
export type { RoutineBody };
