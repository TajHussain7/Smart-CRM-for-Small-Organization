import { registerSchema } from '../../src/modules/auth/auth.validation';

// Workspaces are created only through registration; there is no create or update endpoint.
const registration = {
  name: 'FYP Test User', email: 'unit@example.com', password: 'Unit-only-fixture1', businessName: 'Unit School',
};

describe('Workspace validation', () => {
  test('TC-UT-03: rejects an organization name shorter than two characters', () => {
    const result = registerSchema.safeParse({ ...registration, businessName: 'A' });
    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: ['businessName'], message: 'Business / Organization name is required' }),
    ]);
  });

  test('TC-UT-04: ignores feature lists and subscriptions sent by the client', () => {
    const result = registerSchema.parse({
      ...registration, schoolFeatures: ['students', 123], subscription: { plan: 'PREMIUM' },
    });
    expect(result).toEqual(registration);
  });
});
