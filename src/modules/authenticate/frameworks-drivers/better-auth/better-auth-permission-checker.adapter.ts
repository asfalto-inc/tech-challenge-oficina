import { Inject, Injectable } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import type { PermissionChecker } from '@/shared/application/auth/permission-checker.interface.js';
import type { Permissions } from '@/shared/application/auth/permissions.js';
import type { Role } from '@/shared/application/auth/roles.js';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';

@Injectable()
export class BetterAuthPermissionCheckerAdapter implements PermissionChecker {
  constructor(
    @Inject(AuthService) private readonly authService: AuthService<BetterAuth>,
  ) {}

  async hasPermission(role: Role, permissions: Permissions): Promise<boolean> {
    const { success } = await this.authService.api.userHasPermission({
      body: { role, permissions },
    });

    return success;
  }
}
