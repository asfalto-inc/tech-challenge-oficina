import { Controller, Get, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { ROLES } from '@/shared/application/auth/roles.js';
import { AuthGuard } from '@/shared/interface-adapters/auth/auth.guard.js';
import type { AuthenticatedRequest } from '@/shared/interface-adapters/auth/authenticated-request.js';
import { Public } from '@/shared/interface-adapters/auth/public.decorator.js';
import { FakeSessionReader } from '../../../../fakes/shared/fake-session-reader.js';
import { makeAuthenticatedUser } from '../../../../utils/shared/make-authenticated-user.js';
import { makeExecutionContext } from '../../../../utils/shared/make-execution-context.js';

const ATTENDANT = makeAuthenticatedUser({ role: ROLES.attendant });

@Controller()
class RoutesController {
  @Get()
  protectedRoute(): void {}

  @Public()
  @Get('public')
  publicRoute(): void {}
}

@Public()
@Controller('open')
class PublicController {
  @Get()
  route(): void {}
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
      makeExecutionContext(RoutesController, 'protectedRoute', request),
    );

    await expect(activation).rejects.toThrow(UnauthorizedException);
    expect(request.user).toBeUndefined();
  });

  it('should let a session in and put its user on the request', async () => {
    sessionReader.user = ATTENDANT;

    const allowed = await sut.canActivate(
      makeExecutionContext(RoutesController, 'protectedRoute', request),
    );

    expect(allowed).toBe(true);
    expect(request.user).toEqual(ATTENDANT);
    expect(sessionReader.readHeaders).toEqual([request.headers]);
  });

  it.each([
    { route: 'publicRoute', controller: RoutesController },
    { route: 'route', controller: PublicController },
  ])(
    'should open $route of $controller.name without a session',
    async ({ route, controller }) => {
      const allowed = await sut.canActivate(
        makeExecutionContext(controller, route, request),
      );

      expect(allowed).toBe(true);
      expect(request.user).toBeUndefined();
    },
  );

  it('should still put the user on the request of a public route', async () => {
    sessionReader.user = ATTENDANT;

    await sut.canActivate(
      makeExecutionContext(RoutesController, 'publicRoute', request),
    );

    expect(request.user).toEqual(ATTENDANT);
  });
});
