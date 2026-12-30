import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  PERMISSION_CHECKER,
  type PermissionChecker,
} from '@/shared/application/auth/permission-checker.interface.js';
import type { Permissions } from '@/shared/application/auth/permissions.js';
import type { AuthenticatedRequest } from '@/shared/interface-adapters/auth/authenticated-request.js';
import { REQUIRED_PERMISSIONS_KEY } from '@/shared/interface-adapters/auth/require-permissions.decorator.js';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(PERMISSION_CHECKER)
    private readonly permissionChecker: PermissionChecker,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<
      Permissions | undefined
    >(REQUIRED_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    if (!requiredPermissions) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!user) {
      throw new UnauthorizedException();
    }

    const allowed = await this.permissionChecker.hasPermission(
      user.role,
      requiredPermissions,
    );

    if (!allowed) {
      throw new ForbiddenException();
    }

    return true;
  }
}
