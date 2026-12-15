import type { WorkoutLogDto } from '@app/shared';

const COMMENT_MAX = 1000;

/** What the API takes: exerciseIndex and setIndex are positions in the stored log; null setIndex = the exercise itself. */
type CommentBody = {
  exerciseIndex: number;
  setIndex: number | null;
  coachComment: string;
};
type CommentsBody = { version: number; comments: CommentBody[] };

/** What she typed, by place: "e1" for the exercise at index 1, "e1s2" for its set at index 2. */
type CommentDrafts = Record<string, string>;

const exerciseKey = (exerciseIndex: number): string => `e${exerciseIndex}`;
const setKey = (exerciseIndex: number, setIndex: number): string => `e${exerciseIndex}s${setIndex}`;

/** What is shown in a box: what she typed, or the comment that is already there. */
const commentValue = (drafts: CommentDrafts, key: string, saved: string | undefined): string => drafts[key] ?? saved ?? '';

/** Only what changed: an empty text takes a comment away. Null when there is nothing to send. */
const commentsToSend = (log: Pick<WorkoutLogDto, 'version' | 'exercises'>, drafts: CommentDrafts): CommentsBody | null => {
  const comments: CommentBody[] = [];
  const consider = (key: string, saved: string | undefined, exerciseIndex: number, setIndex: number | null) => {
    const typed = drafts[key];
    if (typed === undefined) return;
    const next = typed.trim();
    if (next !== (saved ?? '')) comments.push({ exerciseIndex, setIndex, coachComment: next });
  };
  log.exercises.forEach((exercise, exerciseIndex) => {
    consider(exerciseKey(exerciseIndex), exercise.coachComment, exerciseIndex, null);
    exercise.sets.forEach((set, setIndex) => consider(setKey(exerciseIndex, setIndex), set.coachComment, exerciseIndex, setIndex));
  });
  return comments.length === 0 ? null : { version: log.version, comments };
};

export { COMMENT_MAX, commentValue, commentsToSend, exerciseKey, setKey };
export type { CommentBody, CommentDrafts, CommentsBody };
