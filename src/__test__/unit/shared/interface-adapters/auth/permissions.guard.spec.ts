import {
  Controller,
  ForbiddenException,
  Get,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Permissions } from '@/shared/application/auth/permissions.js';
import { ROLES } from '@/shared/application/auth/roles.js';
import type { AuthenticatedRequest } from '@/shared/interface-adapters/auth/authenticated-request.js';
import { PermissionsGuard } from '@/shared/interface-adapters/auth/permissions.guard.js';
import { RequirePermissions } from '@/shared/interface-adapters/auth/require-permissions.decorator.js';
import { FakePermissionChecker } from '../../../../fakes/shared/fake-permission-checker.js';
import { makeAuthenticatedUser } from '../../../../utils/shared/make-authenticated-user.js';
import { makeExecutionContext } from '../../../../utils/shared/make-execution-context.js';

const MECHANIC = makeAuthenticatedUser({ role: ROLES.mechanic });

@Controller('supplies')
class SuppliesController {
  @Get('list')
  openRoute(): void {}

  @RequirePermissions({ supply: ['create'] })
  @Get()
  createRoute(): void {}
}

@RequirePermissions({ workOrder: ['read'] })
@Controller('work-orders')
class WorkOrdersController {
  @Get()
  readRoute(): void {}

  @RequirePermissions({ workOrder: ['cancel'] })
  @Get('cancel')
  cancelRoute(): void {}
}

type PermissionCase = {
  case: string;
  controller: typeof SuppliesController | typeof WorkOrdersController;
  route: 'createRoute' | 'readRoute' | 'cancelRoute';
  grant: Permissions;
};

let sut: PermissionsGuard;
let permissionChecker: FakePermissionChecker;
let request: AuthenticatedRequest;

beforeEach(() => {
  permissionChecker = new FakePermissionChecker();
  sut = new PermissionsGuard(new Reflector(), permissionChecker);
  request = { headers: {}, user: MECHANIC } as AuthenticatedRequest;
});

describe('PermissionsGuard', () => {
  it('should let any request into a route that requires no permission', async () => {
    request.user = undefined;

    const allowed = await sut.canActivate(
      makeExecutionContext(SuppliesController, 'openRoute', request),
    );

    expect(allowed).toBe(true);
  });

  it.each([
    {
      case: 'the route lacks',
      controller: SuppliesController,
      route: 'createRoute',
      grant: { supply: ['read'] },
    },
    {
      case: 'only another role has',
      controller: SuppliesController,
      route: 'createRoute',
      grant: {},
    },
    {
      case: 'the class lacks',
      controller: WorkOrdersController,
      route: 'readRoute',
      grant: { workOrder: ['cancel'] },
    },
    {
      case: 'the method lacks, even with the class permission',
      controller: WorkOrdersController,
      route: 'cancelRoute',
      grant: { workOrder: ['read'] },
    },
  ] satisfies PermissionCase[])(
    'should refuse with 403 when $case',
    async ({ controller, route, grant }) => {
      permissionChecker.grant(ROLES.manager, { supply: ['create'] });
      permissionChecker.grant(ROLES.mechanic, grant);

      const activation = sut.canActivate(
        makeExecutionContext(controller, route, request),
      );

      await expect(activation).rejects.toThrow(ForbiddenException);
    },
  );

  it.each([
    {
      case: 'the method permission',
      controller: SuppliesController,
      route: 'createRoute',
      grant: { supply: ['create'] },
    },
    {
      case: 'the class permission',
      controller: WorkOrdersController,
      route: 'readRoute',
      grant: { workOrder: ['read'] },
    },
    {
      case: 'the method permission that overrides the class one',
      controller: WorkOrdersController,
      route: 'cancelRoute',
      grant: { workOrder: ['cancel'] },
    },
  ] satisfies PermissionCase[])(
    'should let in a role that has $case',
    async ({ controller, route, grant }) => {
      permissionChecker.grant(ROLES.mechanic, grant);

      const allowed = await sut.canActivate(
        makeExecutionContext(controller, route, request),
      );

      expect(allowed).toBe(true);
    },
  );

  it('should refuse a permission check without a user with 401, not 403', async () => {
    request.user = undefined;

    const activation = sut.canActivate(
      makeExecutionContext(SuppliesController, 'createRoute', request),
    );

    await expect(activation).rejects.toThrow(UnauthorizedException);
  });
});
