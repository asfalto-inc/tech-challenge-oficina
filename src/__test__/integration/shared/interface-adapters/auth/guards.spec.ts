import { Controller, Get } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import type { Role } from '@/shared/application/auth/roles.js';
import { RequirePermissions } from '@/shared/interface-adapters/auth/require-permissions.decorator.js';
import { RequireSession } from '@/shared/interface-adapters/auth/require-session.decorator.js';
import { startApp, stopApp, type TestApp } from '../../../setup/app.js';
import {
  accessTokenFor,
  cookieOf,
  getWithCookie,
  refreshTokenOf,
  seedUser,
  sendFromMobileApp,
} from '../../../setup/auth.js';
import { truncateAll } from '../../../setup/prisma.js';

const EMAIL = 'funcionario@oficina.com';
const PASSWORD = 'staff-password-123';
const SESSION_PATH = '/test-supplies/with-session';

@Controller('test-supplies')
class SuppliesTestController {
  @RequirePermissions({ supply: ['create'] })
  @Get()
  create(): { created: boolean } {
    return { created: true };
  }

  @RequireSession()
  @Get('with-session')
  checkSession(): { checked: boolean } {
    return { checked: true };
  }
}

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp({}, [SuppliesTestController]);
});

beforeEach(async () => {
  await truncateAll(testApp.prismaService);
});

afterAll(async () => {
  await stopApp(testApp);
});

async function signInAs(role: Role): Promise<Response> {
  await seedUser(testApp, { email: EMAIL, password: PASSWORD, role });

  return sendFromMobileApp(testApp, 'POST', '/api/auth/sign-in/email', {
    body: { email: EMAIL, password: PASSWORD },
  });
}

function getSupplies(bearerToken?: string): Promise<Response> {
  return sendFromMobileApp(testApp, 'GET', '/test-supplies', { bearerToken });
}

async function getSuppliesFromMobileApp(role: Role): Promise<Response> {
  const signIn = await signInAs(role);

  return getSupplies(await accessTokenFor(testApp, refreshTokenOf(signIn)));
}

async function getSuppliesFromBrowser(role: Role): Promise<Response> {
  const signIn = await signInAs(role);

  return getWithCookie(testApp, '/test-supplies', cookieOf(signIn));
}

async function managerTokenExpiringAt(exp: number): Promise<string> {
  const authService: AuthService<BetterAuth> = testApp.app.get(AuthService);
  const { token } = await authService.api.signJWT({
    body: { payload: { sub: 'user-1', role: 'manager', exp } },
  });

  return token;
}

const CLIENTS = [
  { client: 'a mobile app', getSuppliesAs: getSuppliesFromMobileApp },
  { client: 'a browser', getSuppliesAs: getSuppliesFromBrowser },
];

describe('AuthGuard and PermissionsGuard', () => {
  it('should refuse a request without a credential with 401', async () => {
    const response = await getSupplies();

    expect(response.status).toBe(401);
  });

  it('should refuse the refresh token itself with 401, since it only serves to get a JWT', async () => {
    const signIn = await signInAs('manager');

    const response = await getSupplies(refreshTokenOf(signIn));

    expect(response.status).toBe(401);
  });

  it('should refuse an access token with 401 only once it expires', async () => {
    const now = Math.floor(Date.now() / 1000);

    const beforeExpiring = await getSupplies(
      await managerTokenExpiringAt(now + 60),
    );
    const afterExpiring = await getSupplies(
      await managerTokenExpiringAt(now - 1),
    );

    expect(beforeExpiring.status).toBe(200);
    expect(afterExpiring.status).toBe(401);
  });

  it.each(CLIENTS)(
    'should refuse $client with 403 when its role lacks the permission',
    async ({ getSuppliesAs }) => {
      const response = await getSuppliesAs('mechanic');

      expect(response.status).toBe(403);
    },
  );

  it.each(CLIENTS)(
    'should let $client in when its role has the permission',
    async ({ getSuppliesAs }) => {
      const response = await getSuppliesAs('manager');

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ created: true });
    },
  );

  it('should refuse a browser whose session has ended on a route with @RequireSession, even while its JWT is still valid', async () => {
    const cookie = cookieOf(await signInAs('mechanic'));
    const beforeEnding = await getWithCookie(testApp, SESSION_PATH, cookie);
    await testApp.orm.auth.Session.where((session) =>
      session.user.some({ email: EMAIL }),
    ).deleteAll();

    const afterEnding = await getWithCookie(testApp, SESSION_PATH, cookie);

    expect(beforeEnding.status).toBe(200);
    expect(afterEnding.status).toBe(401);
  });

  it('should take the refresh token of a mobile app, not its JWT, on a route with @RequireSession', async () => {
    const refreshToken = refreshTokenOf(await signInAs('mechanic'));
    const accessToken = await accessTokenFor(testApp, refreshToken);

    const withAccessToken = await sendFromMobileApp(
      testApp,
      'GET',
      SESSION_PATH,
      { bearerToken: accessToken },
    );
    const withRefreshToken = await sendFromMobileApp(
      testApp,
      'GET',
      SESSION_PATH,
      { bearerToken: refreshToken },
    );

    expect(withAccessToken.status).toBe(401);
    expect(withRefreshToken.status).toBe(200);
  });
});
