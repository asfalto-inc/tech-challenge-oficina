import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startApp, stopApp, type TestApp } from '../../../../setup/app.js';
import {
  cookieOf,
  getWithCookie,
  lastOtpSentTo,
  postJson,
  seedStaff,
} from '../../../../setup/auth.js';
import { truncateAll } from '../../../../setup/prisma.js';

const CUSTOMER_EMAIL = 'cliente@oficina.com';
const STAFF_EMAIL = 'funcionario@oficina.com';
const STAFF_PASSWORD = 'staff-password-123';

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

describe('BetterAuthOptionsFactory', () => {
  it('should email the sign-in code and store only its hash', async () => {
    const response = await requestSignInCode(CUSTOMER_EMAIL);
    const otp = lastOtpSentTo(testApp, CUSTOMER_EMAIL);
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

  it('should create the customer with a session on the first sign-in with a code', async () => {
    await requestSignInCode(CUSTOMER_EMAIL);

    const response = await postJson(testApp, '/api/auth/sign-in/email-otp', {
      email: CUSTOMER_EMAIL,
      otp: lastOtpSentTo(testApp, CUSTOMER_EMAIL),
    });
    const storedUser = await testApp.prismaService.user.findUniqueOrThrow({
      where: { email: CUSTOMER_EMAIL },
      select: { role: true, emailVerified: true },
    });

    expect(response.status).toBe(200);
    expect(cookieOf(response)).toMatch(/better-auth\.session_token=/);
    expect(storedUser).toEqual({ role: 'customer', emailVerified: true });
    expect(await testApp.prismaService.session.count()).toBe(1);
  });

  it.each([{ role: 'employee' }, { role: 'admin' }] as const)(
    'should refuse the sign-in code to a $role with 403 and send no email',
    async ({ role }) => {
      await seedStaff(testApp, {
        email: STAFF_EMAIL,
        password: STAFF_PASSWORD,
        role,
      });

      const response = await requestSignInCode(STAFF_EMAIL);
      const responseBody: unknown = await response.json();

      expect(response.status).toBe(403);
      expect(responseBody).toMatchObject({ code: 'STAFF_PASSWORD_ONLY' });
      expect(testApp.emailSender.sent).toEqual([]);
      expect(await testApp.prismaService.verification.count()).toBe(0);
    },
  );

  it('should sign an employee in with email and password', async () => {
    await seedStaff(testApp, {
      email: STAFF_EMAIL,
      password: STAFF_PASSWORD,
      role: 'employee',
    });

    const response = await postJson(testApp, '/api/auth/sign-in/email', {
      email: STAFF_EMAIL,
      password: STAFF_PASSWORD,
    });
    const profile = await getWithCookie(
      testApp,
      '/profile',
      cookieOf(response),
    );
    const profileBody: unknown = await profile.json();

    expect(response.status).toBe(200);
    expect(profileBody).toMatchObject({
      email: STAFF_EMAIL,
      role: 'employee',
    });
  });
});
