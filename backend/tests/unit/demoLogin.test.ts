import { env } from '../../src/config/env';
import { Admin } from '../../src/modules/auth/admin.model';
import { loginDemoAdmin } from '../../src/modules/auth/auth.service';
import { Workspace } from '../../src/modules/workspaces/workspace.model';

const customer = { _id: '64b000000000000000000001', name: 'Demopolis Academy', isDemo: false };
const demo = { _id: '64b000000000000000000002', name: 'Sample School', isDemo: true };

function mockWorkspaces(rows: (typeof customer)[]) {
  jest.spyOn(Workspace, 'findOne').mockImplementation(((query: { isDemo?: boolean; name?: RegExp }) =>
    Promise.resolve(rows.find(row =>
      (query.isDemo === undefined || row.isDemo === query.isDemo) &&
      (!query.name || query.name.test(row.name))) ?? null)) as any);
}

describe('Demo login', () => {
  beforeEach(() => {
    env.jwtSecret = 'unit-only-secret';
    env.jwtRefreshSecret = 'unit-only-refresh-secret';
  });

  test('never signs in to a customer workspace because of its name', async () => {
    mockWorkspaces([customer]);
    const findAdmin = jest.spyOn(Admin, 'findOne').mockResolvedValue({ _id: 'customer-admin' } as any);
    await expect(loginDemoAdmin()).rejects.toMatchObject({ statusCode: 401 });
    expect(findAdmin).not.toHaveBeenCalled();
  });

  test('signs in to the workspace flagged as demo', async () => {
    mockWorkspaces([customer, demo]);
    const findAdmin = jest.spyOn(Admin, 'findOne').mockResolvedValue({ _id: 'demo-admin' } as any);
    const result = await loginDemoAdmin();
    expect(result.workspace).toBe(demo);
    expect(result.accessToken).toBeTruthy();
    expect(findAdmin).toHaveBeenCalledWith({ workspaceId: demo._id });
  });
});
