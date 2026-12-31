import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { Controller, Get, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { ROLES } from '@/shared/application/auth/roles.js';
import { AuthGuard } from '@/shared/interface-adapters/auth/auth.guard.js';
import type { AuthenticatedRequest } from '@/shared/interface-adapters/auth/authenticated-request.js';
import { Public } from '@/shared/interface-adapters/auth/public.decorator.js';
import { RequireSession } from '@/shared/interface-adapters/auth/require-session.decorator.js';
import { FakeAccessTokenVerifier } from '../../../../fakes/shared/fake-access-token-verifier.js';
import { FakeSessionReader } from '../../../../fakes/shared/fake-session-reader.js';
import { makeAuthenticatedUser } from '../../../../utils/shared/make-authenticated-user.js';
import { makeExecutionContext } from '../../../../utils/shared/make-execution-context.js';

const ACCESS_TOKEN = 'header.payload.signature';
const REFRESH_TOKEN = 'token.signature';
const COOKIE =
  'better-auth.session_data=jwt; better-auth.session_token=token.signature';
const RENEWED_COOKIES = [
  'better-auth.session_token=token.signature; HttpOnly',
  'better-auth.session_data=new-jwt; HttpOnly',
];
const ATTENDANT = makeAuthenticatedUser({ role: ROLES.attendant });

@Controller()
class RoutesController {
  @Get()
  protectedRoute(): void {}

  @Public()
  @Get('public')
  publicRoute(): void {}

  @RequireSession()
  @Get('session')
  sessionRoute(): void {}
}

@Public()
@Controller('open')
class PublicController {
  @Get()
  route(): void {}
}

@RequireSession()
@Controller('account')
class SessionController {
  @Get()
  route(): void {}
}

let sut: AuthGuard;
let accessTokenVerifier: FakeAccessTokenVerifier;
let sessionReader: FakeSessionReader;
let response: ServerResponse;

beforeEach(() => {
  accessTokenVerifier = new FakeAccessTokenVerifier();
  sessionReader = new FakeSessionReader();
  response = new ServerResponse(new IncomingMessage(new Socket()));
  sut = new AuthGuard(new Reflector(), accessTokenVerifier, sessionReader);
});

describe('AuthGuard', () => {
  it.each([
    { authorization: undefined },
    { authorization: 'Bearer' },
    { authorization: ACCESS_TOKEN },
    { authorization: `Basic ${ACCESS_TOKEN}` },
    { authorization: `Basic Bearer ${ACCESS_TOKEN}` },
    { authorization: `Bearer ${ACCESS_TOKEN} extra` },
    { authorization: 'Bearer another.access.token' },
  ])(
    'should refuse a protected route given the authorization $authorization and no cookie',
    async ({ authorization }) => {
      accessTokenVerifier.seed(ACCESS_TOKEN, ATTENDANT);
      const request = requestWith({ authorization });

      const activation = activate(RoutesController, 'protectedRoute', request);

      await expect(activation).rejects.toThrow(UnauthorizedException);
      expect(request.user).toBeUndefined();
    },
  );

  it.each([{ scheme: 'Bearer' }, { scheme: 'bearer' }])(
    'should let the access token in with the scheme $scheme and put its user on the request',
    async ({ scheme }) => {
      accessTokenVerifier.seed(ACCESS_TOKEN, ATTENDANT);
      const request = requestWith({
        authorization: `${scheme} ${ACCESS_TOKEN}`,
      });

      const allowed = await activate(
        RoutesController,
        'protectedRoute',
        request,
      );

      expect(allowed).toBe(true);
      expect(request.user).toEqual(ATTENDANT);
      expect({ ...response.getHeaders() }).toEqual({});
    },
  );

  it.each([
    { authorization: undefined },
    { authorization: 'Basic cHJveHk6c2VuaGE=' },
  ])(
    'should let the cookies of a browser in given the authorization $authorization and put their user on the request',
    async ({ authorization }) => {
      sessionReader.seedJwtCookie(COOKIE, { user: ATTENDANT });
      const request = requestWith({ authorization, cookie: COOKIE });

      const allowed = await activate(
        RoutesController,
        'protectedRoute',
        request,
      );

      expect(allowed).toBe(true);
      expect(request.user).toEqual(ATTENDANT);
    },
  );

  it('should follow the access token and not the cookies when both come', async () => {
    sessionReader.seedJwtCookie(COOKIE, { user: ATTENDANT });
    const request = requestWith({
      authorization: 'Bearer expired.access.token',
      cookie: COOKIE,
    });

    const activation = activate(RoutesController, 'protectedRoute', request);

    await expect(activation).rejects.toThrow(UnauthorizedException);
    expect(request.user).toBeUndefined();
  });

  it('should refuse the refresh token on a protected route', async () => {
    sessionReader.seedSession(`Bearer ${REFRESH_TOKEN}`, { user: ATTENDANT });
    const request = requestWith({ authorization: `Bearer ${REFRESH_TOKEN}` });

    const activation = activate(RoutesController, 'protectedRoute', request);

    await expect(activation).rejects.toThrow(UnauthorizedException);
    expect(request.user).toBeUndefined();
  });

  it('should send the renewed cookies in a response that no cache may store', async () => {
    sessionReader.seedJwtCookie(COOKIE, {
      user: ATTENDANT,
      cookiesToSet: RENEWED_COOKIES,
    });

    await activate(
      RoutesController,
      'protectedRoute',
      requestWith({ cookie: COOKIE }),
    );

    expect({ ...response.getHeaders() }).toEqual({
      'set-cookie': RENEWED_COOKIES,
      'cache-control': 'no-store',
    });
  });

  it('should leave the response alone when the cookies need no renewal', async () => {
    sessionReader.seedJwtCookie(COOKIE, { user: ATTENDANT });

    await activate(
      RoutesController,
      'protectedRoute',
      requestWith({ cookie: COOKIE }),
    );

    expect({ ...response.getHeaders() }).toEqual({});
  });

  it('should clear the cookies of an ended session along with the refusal', async () => {
    const clearedCookies = ['better-auth.session_token=; Max-Age=0'];
    sessionReader.seedJwtCookie(COOKIE, { cookiesToSet: clearedCookies });

    const activation = activate(
      RoutesController,
      'protectedRoute',
      requestWith({ cookie: COOKIE }),
    );

    await expect(activation).rejects.toThrow(UnauthorizedException);
    expect(response.getHeader('set-cookie')).toEqual(clearedCookies);
  });

  it.each([
    { route: 'publicRoute', controller: RoutesController },
    { route: 'route', controller: PublicController },
  ])(
    'should open $route of $controller.name without a credential',
    async ({ route, controller }) => {
      const request = requestWith({});

      const allowed = await activate(controller, route, request);

      expect(allowed).toBe(true);
      expect(request.user).toBeUndefined();
    },
  );

  it.each([
    {
      credential: 'access token',
      headers: { authorization: `Bearer ${ACCESS_TOKEN}` },
    },
    { credential: 'cookies', headers: { cookie: COOKIE } },
  ])(
    'should still put the user of the $credential on the request of a public route',
    async ({ headers }) => {
      accessTokenVerifier.seed(ACCESS_TOKEN, ATTENDANT);
      sessionReader.seedJwtCookie(COOKIE, { user: ATTENDANT });
      const request = requestWith(headers);

      await activate(RoutesController, 'publicRoute', request);

      expect(request.user).toEqual(ATTENDANT);
    },
  );

  it.each([
    { route: 'sessionRoute', controller: RoutesController },
    { route: 'route', controller: SessionController },
  ])(
    'should read the session itself on $route of $controller.name, by cookie or by refresh token',
    async ({ route, controller }) => {
      const authorization = `Bearer ${REFRESH_TOKEN}`;
      sessionReader.seedSession(COOKIE, { user: ATTENDANT });
      sessionReader.seedSession(authorization, { user: ATTENDANT });
      const fromBrowser = requestWith({ cookie: COOKIE });
      const fromApp = requestWith({ authorization });

      await activate(controller, route, fromBrowser);
      await activate(controller, route, fromApp);

      expect(fromBrowser.user).toEqual(ATTENDANT);
      expect(fromApp.user).toEqual(ATTENDANT);
    },
  );

  it.each([
    {
      credential: 'access token',
      headers: { authorization: `Bearer ${ACCESS_TOKEN}` },
    },
    { credential: 'JWT cookie', headers: { cookie: COOKIE } },
  ])(
    'should refuse a valid $credential on a route that requires the session, once that session has ended',
    async ({ headers }) => {
      accessTokenVerifier.seed(ACCESS_TOKEN, ATTENDANT);
      sessionReader.seedJwtCookie(COOKIE, { user: ATTENDANT });
      const request = requestWith(headers);

      const activation = activate(RoutesController, 'sessionRoute', request);

      await expect(activation).rejects.toThrow(UnauthorizedException);
      expect(request.user).toBeUndefined();
    },
  );

  it('should also send the renewed cookies on a route that requires the session', async () => {
    sessionReader.seedSession(COOKIE, {
      user: ATTENDANT,
      cookiesToSet: RENEWED_COOKIES,
    });

    await activate(
      RoutesController,
      'sessionRoute',
      requestWith({ cookie: COOKIE }),
    );

    expect(response.getHeader('set-cookie')).toEqual(RENEWED_COOKIES);
  });
});

function requestWith(
  headers: AuthenticatedRequest['headers'],
): AuthenticatedRequest {
  return { headers } as AuthenticatedRequest;
}

function activate(
  controller: abstract new () => object,
  route: string,
  request: AuthenticatedRequest,
): Promise<boolean> {
  return sut.canActivate(
    makeExecutionContext(controller, route, request, response),
  );
}
