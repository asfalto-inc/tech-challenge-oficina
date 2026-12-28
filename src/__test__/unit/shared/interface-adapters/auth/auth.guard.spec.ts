import type { ExecutionContext } from '@nestjs/common';
import {
  Controller,
  ForbiddenException,
  Get,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { ROLES } from '@/shared/application/auth/roles.js';
import { AuthGuard } from '@/shared/interface-adapters/auth/auth.guard.js';
import type { AuthenticatedRequest } from '@/shared/interface-adapters/auth/authenticated-request.js';
import { Public } from '@/shared/interface-adapters/auth/public.decorator.js';
import { RequireRoles } from '@/shared/interface-adapters/auth/require-roles.decorator.js';
import { FakeSessionReader } from '../../../../fakes/shared/fake-session-reader.js';
import { makeAuthenticatedUser } from '../../../../utils/shared/make-authenticated-user.js';

const EMPLOYEE = makeAuthenticatedUser({ role: ROLES.employee });

@Controller()
class OpenRoutesController {
  @Get()
  protectedRoute(): void {}

  @Public()
  @Get('public')
  publicRoute(): void {}

  @RequireRoles(ROLES.admin)
  @Get('admin')
  adminRoute(): void {}
}

@RequireRoles(ROLES.employee, ROLES.admin)
@Controller('staff')
class StaffController {
  @Get()
  staffRoute(): void {}

  @RequireRoles(ROLES.admin)
  @Get('admin')
  adminRoute(): void {}
}

let sut: AuthGuard;
let sessionReader: FakeSessionReader;
let request: AuthenticatedRequest;

beforeEach(() => {
  sessionReader = new FakeSessionReader();
  sut = new AuthGuard(new Reflector(), sessionReader);
  request = {
    headers: { cookie: 'better-auth.session_token=token' },
  } as AuthenticatedRequest;
});

describe('AuthGuard', () => {
  it('should refuse a protected route without a session', async () => {
    const activation = sut.canActivate(
      contextFor(OpenRoutesController, 'protectedRoute'),
    );

    await expect(activation).rejects.toThrow(UnauthorizedException);
    expect(request.user).toBeUndefined();
  });

  it('should let a session in and put its user on the request', async () => {
    sessionReader.user = EMPLOYEE;

    const allowed = await sut.canActivate(
      contextFor(OpenRoutesController, 'protectedRoute'),
    );

    expect(allowed).toBe(true);
    expect(request.user).toEqual(EMPLOYEE);
    expect(sessionReader.readHeaders).toEqual([request.headers]);
  });

  it('should open a public route without a session', async () => {
    const allowed = await sut.canActivate(
      contextFor(OpenRoutesController, 'publicRoute'),
    );

    expect(allowed).toBe(true);
    expect(request.user).toBeUndefined();
  });

  it('should still put the user on the request of a public route', async () => {
    sessionReader.user = EMPLOYEE;

    await sut.canActivate(contextFor(OpenRoutesController, 'publicRoute'));

    expect(request.user).toEqual(EMPLOYEE);
  });

  it.each([
    { route: 'adminRoute', controller: OpenRoutesController, role: 'employee' },
    { route: 'adminRoute', controller: StaffController, role: 'employee' },
    { route: 'staffRoute', controller: StaffController, role: 'customer' },
  ] as const)(
    'should refuse $route of $controller.name to a $role',
    async ({ route, controller, role }) => {
      sessionReader.user = { ...EMPLOYEE, role };

      const activation = sut.canActivate(contextFor(controller, route));

      await expect(activation).rejects.toThrow(ForbiddenException);
    },
  );

  it.each([
    { route: 'staffRoute', role: 'employee' },
    { route: 'staffRoute', role: 'admin' },
    { route: 'adminRoute', role: 'admin' },
  ] as const)(
    'should let a $role into $route of the staff controller',
    async ({ route, role }) => {
      sessionReader.user = { ...EMPLOYEE, role };

      const allowed = await sut.canActivate(contextFor(StaffController, route));

      expect(allowed).toBe(true);
    },
  );

  it('should refuse a role check without a session with 401, not 403', async () => {
    const activation = sut.canActivate(
      contextFor(StaffController, 'staffRoute'),
    );

    await expect(activation).rejects.toThrow(UnauthorizedException);
  });
});

function contextFor(
  controller: abstract new () => object,
  handler: string,
): ExecutionContext {
  const handlers = controller.prototype as Record<string, unknown>;

  return {
    getClass: () => controller,
    getHandler: () => handlers[handler],
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}
