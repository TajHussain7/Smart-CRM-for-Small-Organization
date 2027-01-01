import { createSessionSchema } from '../../src/modules/school/gym/sessions/session.validation';

const session = {
  studentId: '64b000000000000000000001', scheduledAt: '2026-12-10T10:00:00.000Z',
};

describe('Gym training session validation', () => {
  test('TC-UT-07: accepts a training session with optional fields omitted or supplied', () => {
    expect(createSessionSchema.parse(session)).toEqual(session);
    const withOptional = { ...session, staffName: 'Unit Trainer', notes: 'Supervised school fitness session' };
    expect(createSessionSchema.parse(withOptional)).toEqual(withOptional);
  });

  test('TC-UT-08: rejects an invalid student ID and a non-ISO session date', () => {
    const result = createSessionSchema.safeParse({ studentId: '', scheduledAt: '2026-12-10' });
    expect(result.success).toBe(false);
    expect(result.error?.issues).toHaveLength(2);
    expect(result.error?.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: ['studentId'], message: 'Invalid student ID' }),
      expect.objectContaining({ path: ['scheduledAt'], message: 'Invalid date format, use ISO format' }),
    ]));
  });
});
