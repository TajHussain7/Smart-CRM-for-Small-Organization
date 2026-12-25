import { createScheduleSchema } from '../../src/modules/school/schedule/classSchedule.validation';

const schedule = {
  classLevel: 'FIVE', section: 'A', subject: 'Mathematics',
  teacherId: 'unit-teacher', dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '10:00',
};

describe('School schedule validation', () => {
  test('TC-UT-05: rejects equal schedule start and end times', () => {
    const result = createScheduleSchema.safeParse({ ...schedule, endTime: '09:00' });
    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: ['endTime'], message: 'endTime must be after startTime' }),
    ]);
  });

  test('TC-UT-06: rejects a time outside the 24-hour clock', () => {
    const result = createScheduleSchema.safeParse({ ...schedule, startTime: '25:00' });
    expect(result.success).toBe(false);
    // The ordering refinement may also report an issue; assert the clock-format issue specifically.
    expect(result.error?.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: ['startTime'], message: 'Invalid time format, use HH:mm' }),
    ]));
  });
});
