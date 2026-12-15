import type { WorkoutLogDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { commentsToSend, commentValue } from './fileComments';

const log = {
  version: 3,
  exercises: [
    {
      sets: [{ coachComment: 'Buen ritmo' }, {}],
      coachComment: 'Cuida la rodilla',
    },
    { sets: [{}] },
  ],
} as unknown as Pick<WorkoutLogDto, 'version' | 'exercises'>;

describe('commentsToSend', () => {
  it('sends nothing when nothing was typed', () => {
    expect(commentsToSend(log, {})).toBeNull();
  });

  it('sends nothing when the text is the one already there', () => {
    expect(commentsToSend(log, { e0: ' Cuida la rodilla ', e0s0: 'Buen ritmo' })).toBeNull();
  });

  it('sends only what changed, with the version and the stored positions', () => {
    expect(
      commentsToSend(log, {
        e0: 'Cuida la rodilla',
        e0s1: ' Más peso ',
        e1: 'Bien',
      }),
    ).toEqual({
      version: 3,
      comments: [
        { exerciseIndex: 0, setIndex: 1, coachComment: 'Más peso' },
        { exerciseIndex: 1, setIndex: null, coachComment: 'Bien' },
      ],
    });
  });

  it('sends an empty text to take a comment away', () => {
    expect(commentsToSend(log, { e0s0: '  ' })).toEqual({
      version: 3,
      comments: [{ exerciseIndex: 0, setIndex: 0, coachComment: '' }],
    });
  });

  it('ignores an empty box that had no comment', () => {
    expect(commentsToSend(log, { e1s0: '' })).toBeNull();
  });
});

describe('commentValue', () => {
  it('prefers what she typed, even an empty text', () => {
    expect(commentValue({ e0: '' }, 'e0', 'Hola')).toBe('');
    expect(commentValue({}, 'e0', 'Hola')).toBe('Hola');
    expect(commentValue({}, 'e0', undefined)).toBe('');
  });
});
