import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startApp, stopApp, type TestApp } from '../../../../setup/app.js';
import {
  cookieOf,
  getWithCookie,
  lastOtpSentTo,
  postJson,
  seedUser,
} from '../../../../setup/auth.js';
import { truncateAll } from '../../../../setup/prisma.js';

const CUSTOMER_EMAIL = 'cliente@oficina.com';
const STAFF_EMAIL = 'funcionario@oficina.com';
const STAFF_PASSWORD = 'staff-password-123';
const USER_EMAIL = 'usuario@oficina.com';
const USER_PASSWORD = 'user-password-123';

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

function requestSignInCode(email: string): Promise<Response> {
  return postJson(testApp, '/api/auth/email-otp/send-verification-otp', {
    email,
    type: 'sign-in',
  });
}

function requestPasswordReset(email: string): Promise<Response> {
  return postJson(testApp, '/api/auth/email-otp/request-password-reset', {
    email,
  });
}

async function signInWithCode(email: string): Promise<Response> {
  await requestSignInCode(email);

  return postJson(testApp, '/api/auth/sign-in/email-otp', {
    email,
    otp: await lastOtpSentTo(testApp, email),
  });
}

describe('BetterAuthOptionsFactory', () => {
  it('should email the sign-in code and store only its hash', async () => {
    await seedUser(testApp, { email: CUSTOMER_EMAIL, role: 'customer' });

    const response = await requestSignInCode(CUSTOMER_EMAIL);
    const otp = await lastOtpSentTo(testApp, CUSTOMER_EMAIL);
    const verifications = await testApp.prismaService.verification.findMany({
      select: { value: true },
    });

    expect(response.status).toBe(200);
    expect(testApp.emailSender.sent).toEqual([
      {
        to: CUSTOMER_EMAIL,
        subject: 'Seu código de acesso',
        text: `Seu código: ${otp}`,
      },
    ]);
    expect(verifications).toHaveLength(1);
    expect(verifications[0]?.value).not.toContain(otp);
  });

  it('should not send a code to an unknown email nor create the user', async () => {
    const response = await requestSignInCode(CUSTOMER_EMAIL);

    expect(response.status).toBe(200);
    expect(testApp.backgroundTasks).not.toHaveBeenCalled();
    expect(testApp.emailSender.sent).toEqual([]);
    expect(await testApp.prismaService.user.count()).toBe(0);
    expect(await testApp.prismaService.verification.count()).toBe(0);
  });

  it.each([
    { role: 'customer' },
    { role: 'attendant' },
    { role: 'mechanic' },
    { role: 'manager' },
  ] as const)(
    'should sign a registered $role in with a code and verify the email',
    async ({ role }) => {
      await seedUser(testApp, { email: USER_EMAIL, role });

      const response = await signInWithCode(USER_EMAIL);
      const storedUser = await testApp.prismaService.user.findUniqueOrThrow({
        where: { email: USER_EMAIL },
        select: { role: true, emailVerified: true },
      });

      expect(response.status).toBe(200);
      expect(cookieOf(response)).toMatch(/better-auth\.session_token=/);
      expect(storedUser).toEqual({ role, emailVerified: true });
      expect(await testApp.prismaService.session.count()).toBe(1);
    },
  );

  it.each([
    { role: 'customer' },
    { role: 'attendant' },
    { role: 'mechanic' },
    { role: 'manager' },
  ] as const)(
    'should email the password reset code to a $role',
    async ({ role }) => {
      await seedUser(testApp, {
        email: USER_EMAIL,
        password: USER_PASSWORD,
        role,
      });

      const response = await requestPasswordReset(USER_EMAIL);
      const otp = await lastOtpSentTo(testApp, USER_EMAIL);

      expect(response.status).toBe(200);
      expect(testApp.emailSender.sent).toEqual([
        {
          to: USER_EMAIL,
          subject: 'Redefinição de senha',
          text: `Seu código: ${otp}`,
        },
      ]);
    },
  );

  it.each([
    { role: 'attendant' },
    { role: 'mechanic' },
    { role: 'manager' },
  ] as const)(
    'should sign a $role in with email and password',
    async ({ role }) => {
      await seedUser(testApp, {
        email: STAFF_EMAIL,
        password: STAFF_PASSWORD,
        role,
      });

      const response = await postJson(testApp, '/api/auth/sign-in/email', {
        email: STAFF_EMAIL,
        password: STAFF_PASSWORD,
      });
      const session = await getWithCookie(
        testApp,
        '/api/auth/get-session',
        cookieOf(response),
      );
      const sessionBody: unknown = await session.json();

      expect(response.status).toBe(200);
      expect(sessionBody).toMatchObject({
        user: { email: STAFF_EMAIL, role },
      });
    },
  );

  it.each([
    {
      path: '/api/auth/change-password',
      body: {
        currentPassword: STAFF_PASSWORD,
        newPassword: 'new-password-12345',
      },
    },
    {
      path: '/api/auth/change-email',
      body: { newEmail: 'outro@oficina.com' },
    },
    {
      path: '/api/auth/email-otp/change-email',
      body: { email: 'outro@oficina.com', otp: '123456' },
    },
    { path: '/api/auth/update-user', body: { name: 'Outro nome' } },
  ])(
    'should answer 404 on $path, turned off in disabledPaths, and leave the user untouched',
    async ({ path, body }) => {
      await seedUser(testApp, {
        email: STAFF_EMAIL,
        password: STAFF_PASSWORD,
        role: 'attendant',
      });
      const signIn = await postJson(testApp, '/api/auth/sign-in/email', {
        email: STAFF_EMAIL,
        password: STAFF_PASSWORD,
      });

      const response = await postJson(testApp, path, body, cookieOf(signIn));

      expect(response.status).toBe(404);
      expect(
        await testApp.prismaService.user.findUniqueOrThrow({
          where: { email: STAFF_EMAIL },
          select: { name: true, email: true },
        }),
      ).toEqual({ name: 'Usuário', email: STAFF_EMAIL });
    },
  );
});
