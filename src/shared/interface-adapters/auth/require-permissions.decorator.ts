import { SetMetadata } from '@nestjs/common';
import type { Permissions } from '@/shared/application/auth/permissions.js';

export const REQUIRED_PERMISSIONS_KEY = 'auth:required-permissions';

export const RequirePermissions = (permissions: Permissions) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);
