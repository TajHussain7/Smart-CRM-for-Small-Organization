import { createSessionSchema } from '../../src/modules/gym/sessions/session.validation';

// The current training API calls its participant field memberId, even in the in-school UI.
const session = {
  memberId: 'unit-participant', trainerId: 'unit-trainer', scheduledAt: '2026-12-10T10:00:00.000Z',
};

describe('Gym training session validation', () => {
  test('TC-UT-07: accepts a training session with optional notes omitted or supplied', () => {
    expect(createSessionSchema.parse(session)).toEqual(session);
    const withNotes = { ...session, notes: 'Supervised school fitness session' };
    expect(createSessionSchema.parse(withNotes)).toEqual(withNotes);
  });

  test('TC-UT-08: rejects empty participant/trainer IDs and a non-ISO session date', () => {
    const result = createSessionSchema.safeParse({ memberId: '', trainerId: '', scheduledAt: '2026-12-10' });
    expect(result.success).toBe(false);
    expect(result.error?.issues).toHaveLength(3);
    expect(result.error?.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: ['memberId'], message: 'Member ID is required' }),
      expect.objectContaining({ path: ['trainerId'], message: 'Trainer ID is required' }),
      expect.objectContaining({ path: ['scheduledAt'], message: 'Invalid date format, use ISO format' }),
    ]));
  });
});
