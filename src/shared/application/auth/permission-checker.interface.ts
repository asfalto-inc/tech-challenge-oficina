import type { Permissions } from '@/shared/application/auth/permissions.js';
import type { Role } from '@/shared/application/auth/roles.js';

export interface PermissionChecker {
  hasPermission: (role: Role, permissions: Permissions) => Promise<boolean>;
}

export const PERMISSION_CHECKER = Symbol('PERMISSION_CHECKER');
