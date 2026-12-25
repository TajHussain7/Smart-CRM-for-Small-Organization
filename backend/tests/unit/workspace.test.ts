import { createWorkspaceSchema, updateWorkspaceSchema } from '../../src/modules/workspaces/workspace.validation';

describe('Workspace validation', () => {
  test('TC-UT-03: rejects an organization name shorter than two characters', () => {
    const result = createWorkspaceSchema.safeParse({ name: 'A' });
    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: ['name'], message: 'Organization name must be at least 2 characters' }),
    ]);
  });

  test('TC-UT-04: rejects a non-string feature list entry', () => {
    const result = updateWorkspaceSchema.safeParse({ schoolFeatures: ['students', 123] });
    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ code: 'invalid_type', path: ['schoolFeatures', 1] }),
    ]);
  });
});
