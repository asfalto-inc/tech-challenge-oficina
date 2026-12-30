import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startApp, stopApp, type TestApp } from '../../../../setup/app.js';
import {
  cookieOf,
  getWithCookie,
  patchJson,
  postJson,
  seedUser,
  signInWithOtp,
} from '../../../../setup/auth.js';
import { truncateAll } from '../../../../setup/prisma.js';

const CUSTOMER_EMAIL = 'cliente@oficina.com';
const PASSWORD = 'strong-password-123';
const NEW_PASSWORD = 'new-password-12345';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp();
});

beforeEach(async () => {
  await truncateAll(testApp.prismaService);
  testApp.emailSender.sent = [];
  await seedUser(testApp, { email: CUSTOMER_EMAIL, role: 'customer' });
});

afterAll(async () => {
  await stopApp(testApp);
});

async function countPasswordAccounts(): Promise<number> {
  const accounts = await testApp.orm.auth.Account.where({
    providerId: 'credential',
  }).all();

  return accounts.length;
}

function signInWithPassword(password: string): Promise<Response> {
  return postJson(testApp, '/api/auth/sign-in/email', {
    email: CUSTOMER_EMAIL,
    password,
  });
}

async function customerWithPassword(): Promise<string> {
  const cookie = await signInWithOtp(testApp, CUSTOMER_EMAIL);
  await postJson(testApp, '/account/password', { password: PASSWORD }, cookie);

  return cookie;
}

async function sessionUserOf(cookie: string): Promise<unknown> {
  const response = await getWithCookie(
    testApp,
    '/api/auth/get-session',
    cookie,
  );
  const session = (await response.json()) as { user: unknown } | null;

  return session?.user ?? null;
}

describe('AccountController', () => {
  it('should answer 401 to POST /account/password without a session', async () => {
    const response = await postJson(testApp, '/account/password', {
      password: PASSWORD,
    });

    expect(response.status).toBe(401);
    expect(await countPasswordAccounts()).toBe(0);
  });

  it('should set a password the customer can then sign in with', async () => {
    const cookie = await signInWithOtp(testApp, CUSTOMER_EMAIL);

    const response = await postJson(
      testApp,
      '/account/password',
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
      '/account/password',
      { password: PASSWORD },
      cookie,
    );

    const response = await postJson(
      testApp,
      '/account/password',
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
      statusCode: 400,
      code: 'PASSWORD_ALREADY_SET',
      message: 'User already has a password set',
    });
    expect(await countPasswordAccounts()).toBe(1);
    expect(signInWithFirstPassword.status).toBe(200);
  });

  it.each(['post', 'patch'])(
    'should document both error bodies of the 400 of %s /account/password',
    async (method) => {
      const response = await fetch(`${testApp.baseUrl}/docs-json`);
      const document = (await response.json()) as {
        paths: Record<
          string,
          Record<string, { responses: Record<string, unknown> }>
        >;
        components: { schemas: Record<string, unknown> };
      };

      expect(
        document.paths['/account/password']?.[method]?.responses['400'],
      ).toEqual({
        description: expect.any(String),
        content: {
          'application/json': {
            schema: {
              oneOf: [
                { $ref: '#/components/schemas/HttpErrorResponseDto' },
                { $ref: '#/components/schemas/DomainErrorResponseDto' },
              ],
            },
          },
        },
      });
      expect(
        document.components.schemas['DomainErrorResponseDto'],
      ).toMatchObject({
        properties: {
          statusCode: { type: 'number' },
          code: { type: 'string' },
          message: { type: 'string' },
        },
        required: ['statusCode', 'code', 'message'],
      });
    },
  );

  it('should answer 401 to PATCH /account/password without a session', async () => {
    const response = await patchJson(testApp, '/account/password', {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
    });

    expect(response.status).toBe(401);
  });

  it('should change the password, end every session and send a new one', async () => {
    const firstSession = await customerWithPassword();
    const otherSession = cookieOf(await signInWithPassword(PASSWORD));

    const response = await patchJson(
      testApp,
      '/account/password',
      { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
      firstSession,
    );
    const newSession = cookieOf(response);

    expect(response.status).toBe(204);
    expect(await testApp.orm.auth.Session.all()).toHaveLength(1);
    expect(await sessionUserOf(firstSession)).toBeNull();
    expect(await sessionUserOf(otherSession)).toBeNull();
    expect(await sessionUserOf(newSession)).toMatchObject({
      email: CUSTOMER_EMAIL,
    });
    expect((await signInWithPassword(NEW_PASSWORD)).status).toBe(200);
    expect((await signInWithPassword(PASSWORD)).status).toBe(401);
  });

  it('should answer 400 with INVALID_CURRENT_PASSWORD and change nothing', async () => {
    const session = await customerWithPassword();

    const response = await patchJson(
      testApp,
      '/account/password',
      { currentPassword: 'wrong-password-123', newPassword: NEW_PASSWORD },
      session,
    );
    const responseBody: unknown = await response.json();

    expect(response.status).toBe(400);
    expect(responseBody).toEqual({
      statusCode: 400,
      code: 'INVALID_CURRENT_PASSWORD',
      message: 'Current password is invalid',
    });
    expect(await sessionUserOf(session)).toMatchObject({
      email: CUSTOMER_EMAIL,
    });
    expect((await signInWithPassword(PASSWORD)).status).toBe(200);
  });

  it('should answer 400 with PASSWORD_NOT_SET to a customer without a password', async () => {
    const session = await signInWithOtp(testApp, CUSTOMER_EMAIL);

    const response = await patchJson(
      testApp,
      '/account/password',
      { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
      session,
    );
    const responseBody: unknown = await response.json();

    expect(response.status).toBe(400);
    expect(responseBody).toEqual({
      statusCode: 400,
      code: 'PASSWORD_NOT_SET',
      message: 'User has no password set',
    });
    expect(await countPasswordAccounts()).toBe(0);
  });
});
