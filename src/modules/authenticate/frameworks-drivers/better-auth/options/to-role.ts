import { ROLES, type Role } from '@/shared/application/auth/roles.js';

export function toRole(role: unknown): Role {
  return Object.values(ROLES).find((known) => known === role) ?? ROLES.customer;
}
