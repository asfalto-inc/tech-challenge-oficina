import { Controller, Get } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '@/shared/application/auth/session-reader.interface.js';
import { CurrentUser } from '@/shared/interface-adapters/auth/current-user.decorator.js';
import { startApp, stopApp, type TestApp } from '../../../../setup/app.js';
import {
  cookieOf,
  getWithCookie,
  JWT_COOKIE,
  postJson,
  REFRESH_TOKEN_COOKIE,
  seedUser,
  setCookieNamed,
  withoutJwt,
} from '../../../../setup/auth.js';
import { truncateAll } from '../../../../setup/prisma.js';

const EMAIL = 'mecanico@oficina.com';
const PASSWORD = 'staff-password-123';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

@Controller('test-me')
class MeTestController {
  @Get()
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp({}, [MeTestController]);
});

beforeEach(async () => {
  await truncateAll(testApp.prismaService);
  await seedUser(testApp, {
    email: EMAIL,
    password: PASSWORD,
    role: 'mechanic',
  });
});

afterAll(async () => {
  await stopApp(testApp);
});

function signIn(): Promise<Response> {
  return postJson(testApp, '/api/auth/sign-in/email', {
    email: EMAIL,
    password: PASSWORD,
  });
}

function getMe(cookie: string): Promise<Response> {
  return getWithCookie(testApp, '/test-me', cookie);
}

async function userId(): Promise<string> {
  const { id } = await testApp.orm.auth.User.firstOrThrow({ email: EMAIL });

  return id;
}

async function endEverySession(): Promise<void> {
  await testApp.orm.auth.Session.where({ userId: await userId() }).deleteAll();
}

describe('JWT and refresh token in the cookies of a browser', () => {
  it('should let the browser in by the JWT, without looking for the session in the database', async () => {
    const cookie = cookieOf(await signIn());
    await endEverySession();

    const response = await getMe(cookie);

    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({
      id: await userId(),
      role: 'mechanic',
    });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('should renew the JWT from the refresh token once it expires, with the role the user has by then', async () => {
    const cookieWithExpiredJwt = withoutJwt(cookieOf(await signIn()));
    await testApp.orm.auth.User.where({ email: EMAIL }).updateFirst({
      role: 'manager',
    });

    const renewal = await getMe(cookieWithExpiredJwt);
    const renewedCookie = `${cookieWithExpiredJwt}; ${cookieOf(renewal)}`;
    await endEverySession();
    const afterRenewal = await getMe(renewedCookie);

    expect(renewal.status).toBe(200);
    expect(await renewal.json()).toMatchObject({ role: 'manager' });
    expect(renewal.headers.get('cache-control')).toBe('no-store');
    expect(setCookieNamed(renewal, JWT_COOKIE)).toMatch(
      /; HttpOnly; SameSite=Lax$/,
    );
    expect(await afterRenewal.json()).toMatchObject({ role: 'manager' });
  });

  it('should not extend the 7 days of the refresh token when it is used', async () => {
    const cookie = withoutJwt(cookieOf(await signIn()));
    const { Session } = testApp.orm.auth;
    const endOfSession = new Date(Date.now() + ONE_DAY_MS);
    await Session.where({ userId: await userId() }).updateAll({
      expiresAt: endOfSession,
    });

    const response = await getMe(cookie);
    const { expiresAt } = await Session.firstOrThrow({
      userId: await userId(),
    });

    expect(response.status).toBe(200);
    expect(expiresAt).toEqual(endOfSession);
    expect(setCookieNamed(response, REFRESH_TOKEN_COOKIE)).toBeUndefined();
  });

  it('should not trade the cookies of an ended session for another JWT, even while their own JWT is still valid', async () => {
    const cookie = cookieOf(await signIn());
    const beforeEnding = await getWithCookie(
      testApp,
      '/api/auth/token',
      cookie,
    );
    await endEverySession();

    const afterEnding = await getWithCookie(testApp, '/api/auth/token', cookie);

    expect(beforeEnding.status).toBe(200);
    expect(afterEnding.status).toBe(401);
  });
});
