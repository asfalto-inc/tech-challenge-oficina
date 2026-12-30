import { ROLES } from '@/shared/application/auth/roles.js';
import type { AuthenticatedUser } from '@/shared/application/auth/session-reader.interface.js';

export function makeAuthenticatedUser(
  overrides: Partial<AuthenticatedUser> = {},
): AuthenticatedUser {
  return {
    id: 'user-1',
    name: 'Lucas',
    email: 'lucas@oficina.com',
    role: ROLES.customer,
    ...overrides,
  };
}
