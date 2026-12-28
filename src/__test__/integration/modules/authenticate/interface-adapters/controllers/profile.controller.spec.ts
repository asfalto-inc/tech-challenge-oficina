import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startApp, stopApp, type TestApp } from '../../../../setup/app.js';
import {
  getWithCookie,
  postJson,
  signInWithOtp,
} from '../../../../setup/auth.js';
import { truncateAll } from '../../../../setup/prisma.js';

const CUSTOMER_EMAIL = 'cliente@oficina.com';
const PASSWORD = 'strong-password-123';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp();
});

beforeEach(async () => {
  await truncateAll(testApp.prismaService);
  testApp.emailSender.sent = [];
});

afterAll(async () => {
  await stopApp(testApp);
});

function countPasswordAccounts(): Promise<number> {
  return testApp.prismaService.account.count({
    where: { providerId: 'credential' },
  });
}

describe('ProfileController', () => {
  it('should answer 401 to GET /profile without a session', async () => {
    const response = await getWithCookie(testApp, '/profile');

    expect(response.status).toBe(401);
  });

  it('should answer 401 to POST /profile/password without a session', async () => {
    const response = await postJson(testApp, '/profile/password', {
      password: PASSWORD,
    });

    expect(response.status).toBe(401);
    expect(await countPasswordAccounts()).toBe(0);
  });

  it('should answer the profile of a customer who signed in with a code', async () => {
    const cookie = await signInWithOtp(testApp, CUSTOMER_EMAIL);

    const response = await getWithCookie(testApp, '/profile', cookie);
    const profile: unknown = await response.json();
    const storedUser = await testApp.prismaService.user.findUniqueOrThrow({
      where: { email: CUSTOMER_EMAIL },
      select: { id: true, name: true, role: true },
    });

    expect(response.status).toBe(200);
    expect(profile).toEqual({
      id: storedUser.id,
      name: storedUser.name,
      email: CUSTOMER_EMAIL,
      role: 'customer',
    });
    expect(storedUser.role).toBe('customer');
  });

  it('should set a password the customer can then sign in with', async () => {
    const cookie = await signInWithOtp(testApp, CUSTOMER_EMAIL);

    const response = await postJson(
      testApp,
      '/profile/password',
      { password: PASSWORD },
      cookie,
    );
    const signIn = await postJson(testApp, '/api/auth/sign-in/email', {
      email: CUSTOMER_EMAIL,
      password: PASSWORD,
    });

    expect(response.status).toBe(204);
    expect(signIn.status).toBe(200);
    expect(await countPasswordAccounts()).toBe(1);
  });

  it('should answer 400 with PASSWORD_ALREADY_SET to a second password', async () => {
    const cookie = await signInWithOtp(testApp, CUSTOMER_EMAIL);
    await postJson(
      testApp,
      '/profile/password',
      { password: PASSWORD },
      cookie,
    );

    const response = await postJson(
      testApp,
      '/profile/password',
      { password: 'another-password-123' },
      cookie,
    );
    const responseBody: unknown = await response.json();
    const signInWithFirstPassword = await postJson(
      testApp,
      '/api/auth/sign-in/email',
      { email: CUSTOMER_EMAIL, password: PASSWORD },
    );

    expect(response.status).toBe(400);
    expect(responseBody).toEqual({
      code: 'PASSWORD_ALREADY_SET',
      message: 'User already has a password set',
    });
    expect(await countPasswordAccounts()).toBe(1);
    expect(signInWithFirstPassword.status).toBe(200);
  });
});
