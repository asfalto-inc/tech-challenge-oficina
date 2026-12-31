import { decodeJwt } from 'jose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  APP_ORIGIN,
  startApp,
  stopApp,
  type TestApp,
} from '../../../../setup/app.js';
import {
  accessTokenFor,
  refreshTokenOf,
  seedUser,
  sendFromMobileApp,
} from '../../../../setup/auth.js';
import { truncateAll } from '../../../../setup/prisma.js';

const EMAIL = 'mecanico@oficina.com';
const PASSWORD = 'staff-password-123';
const FIFTEEN_MINUTES = 15 * 60;

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp();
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

function signInWithPassword(): Promise<Response> {
  return sendFromMobileApp(testApp, 'POST', '/api/auth/sign-in/email', {
    body: { email: EMAIL, password: PASSWORD },
  });
}

function requestAccessToken(bearerToken?: string): Promise<Response> {
  return sendFromMobileApp(testApp, 'GET', '/api/auth/token', { bearerToken });
}

describe('Access token and refresh token', () => {
  it('should trade the refresh token of a mobile sign-in for a 15 minute JWT with only the id and the role', async () => {
    const refreshToken = refreshTokenOf(await signInWithPassword());

    const claims = decodeJwt(await accessTokenFor(testApp, refreshToken));
    const user = await testApp.orm.auth.User.firstOrThrow({ email: EMAIL });

    expect(claims).toStrictEqual({
      sub: user.id,
      role: 'mechanic',
      iss: APP_ORIGIN,
      aud: APP_ORIGIN,
      iat: expect.any(Number),
      exp: Number(claims.iat) + FIFTEEN_MINUTES,
    });
  });

  it('should not trade anything but a signed refresh token', async () => {
    const signIn = await signInWithPassword();
    const refreshToken = refreshTokenOf(signIn);
    const { token: unsignedToken } = (await signIn.json()) as { token: string };
    const accessToken = await accessTokenFor(testApp, refreshToken);

    const responses = await Promise.all([
      requestAccessToken(),
      requestAccessToken(unsignedToken),
      requestAccessToken(`${unsignedToken}.forged-signature`),
      requestAccessToken(accessToken),
    ]);

    expect(refreshToken).toContain(unsignedToken);
    expect(responses.map(({ status }) => status)).toEqual([401, 401, 401, 401]);
  });
});
