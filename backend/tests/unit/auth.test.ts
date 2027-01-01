import { loginSchema, registerSchema } from '../../src/modules/auth/auth.validation';

describe('Authentication validation', () => {
  test('TC-UT-01: rejects registration without businessName', () => {
    const result = registerSchema.safeParse({
      name: 'FYP Test User', email: 'unit@example.com', password: 'Unit-only-fixture1',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ code: 'invalid_type', path: ['businessName'] }),
    ]);
  });

  test('TC-UT-02: rejects an empty login password', () => {
    const result = loginSchema.safeParse({ email: 'unit@example.com', password: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: ['password'], message: 'Password is required' }),
    ]);
  });
});
