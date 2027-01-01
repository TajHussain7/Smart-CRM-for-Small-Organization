import { createScheduleSchema } from '../../src/modules/school/schedule/classSchedule.validation';
import { ClassSchedule } from '../../src/modules/school/schedule/classSchedule.model';
import { deleteSchedule, updateSchedule } from '../../src/modules/school/schedule/classSchedule.service';
import { Teacher } from '../../src/modules/school/teachers/teacher.model';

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

describe('Editing and deleting a scheduled class', () => {
  const input = { ...schedule, workspaceId: 'w1' } as Parameters<typeof updateSchedule>[1];
  const setup = (found: unknown, clashes: unknown[] = []) => {
    jest.spyOn(ClassSchedule, 'exists').mockResolvedValue(found as never);
    jest.spyOn(Teacher, 'findOne').mockResolvedValue({ _id: 'unit-teacher' } as never);
    return {
      find: jest.spyOn(ClassSchedule, 'find').mockResolvedValue(clashes as never),
      save: jest.spyOn(ClassSchedule, 'findOneAndUpdate').mockResolvedValue({ _id: 'c1' } as never),
    };
  };
  afterEach(() => jest.restoreAllMocks());

  test('ignores the edited class when checking for clashes and saves only known fields', async () => {
    const { find, save } = setup({ _id: 'c1' });
    await updateSchedule('c1', { ...input, extra: 'x' } as typeof input);
    expect(find).toHaveBeenCalledTimes(2);
    for (const [filter] of find.mock.calls) expect(filter).toMatchObject({ _id: { $ne: 'c1' }, workspaceId: 'w1' });
    expect(save).toHaveBeenCalledWith({ _id: 'c1', workspaceId: 'w1' }, { $set: schedule }, expect.anything());
  });

  test('rejects a time that clashes with another class', async () => {
    const { save } = setup({ _id: 'c1' }, [{ startTime: '09:30', endTime: '10:30' }]);
    await expect(updateSchedule('c1', input)).rejects.toMatchObject({ statusCode: 409 });
    expect(save).not.toHaveBeenCalled();
  });

  test('does not edit or delete a class of another workspace', async () => {
    const { save } = setup(null);
    await expect(updateSchedule('c1', input)).rejects.toMatchObject({ statusCode: 404 });
    expect(save).not.toHaveBeenCalled();
    const remove = jest.spyOn(ClassSchedule, 'findOneAndDelete').mockResolvedValue(null as never);
    await expect(deleteSchedule('w1', 'c1')).rejects.toMatchObject({ statusCode: 404 });
    expect(remove).toHaveBeenCalledWith({ _id: 'c1', workspaceId: 'w1' });
  });
});
