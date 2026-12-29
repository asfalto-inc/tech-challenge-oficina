import { defaultStatements } from 'better-auth/plugins/admin/access';
import { describe, expect, it } from 'vitest';
import { ac } from '@/modules/authenticate/frameworks-drivers/better-auth/permissions.js';
import { PERMISSIONS } from '@/shared/application/auth/permissions.js';

describe('ac', () => {
  it('should declare the Better Auth admin resources and every resource of the permission catalog', () => {
    expect(ac.statements).toStrictEqual({
      ...defaultStatements,
      ...PERMISSIONS,
    });
  });
});
