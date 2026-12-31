import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startApp, stopApp, type TestApp } from '../../../../setup/app.js';
import {
  cookieOf,
  lastOtpSentTo,
  postJson,
  seedUser,
} from '../../../../setup/auth.js';
import { truncateAll } from '../../../../setup/prisma.js';

const EMAIL = 'cliente@oficina.com';
const PASSWORD = 'user-password-123';
const NEW_PASSWORD = 'new-password-12345';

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

function requestSignInCode(): Promise<Response> {
  return postJson(testApp, '/api/auth/email-otp/send-verification-otp', {
    email: EMAIL,
    type: 'sign-in',
  });
}

function signInWithPassword(password: string): Promise<Response> {
  return postJson(testApp, '/api/auth/sign-in/email', {
    email: EMAIL,
    password,
  });
}

describe('BetterAuthOptionsFactory', () => {
  it('should email the sign-in code and store only its hash', async () => {
    await seedUser(testApp, { email: EMAIL, role: 'customer' });

    const response = await requestSignInCode();
    const otp = await lastOtpSentTo(testApp, EMAIL);
    const verifications =
      await testApp.orm.auth.Verification.select('value').all();

    expect(response.status).toBe(200);
    expect(testApp.emailSender.sent).toEqual([
      {
        to: EMAIL,
        subject: 'Seu código de acesso',
        text: `Seu código: ${otp}`,
      },
    ]);
    expect(verifications).toHaveLength(1);
    expect(verifications[0]?.value).not.toContain(otp);
  });

  it('should not send a code to an unknown email nor create the user', async () => {
    const response = await requestSignInCode();

    expect(response.status).toBe(200);
    expect(testApp.backgroundTasks).not.toHaveBeenCalled();
    expect(testApp.emailSender.sent).toEqual([]);
    expect(await testApp.orm.auth.User.all()).toHaveLength(0);
    expect(await testApp.orm.auth.Verification.all()).toHaveLength(0);
  });

  it('should sign a registered user in with the code and verify the email', async () => {
    await seedUser(testApp, { email: EMAIL, role: 'customer' });
    await requestSignInCode();

    const response = await postJson(testApp, '/api/auth/sign-in/email-otp', {
      email: EMAIL,
      otp: await lastOtpSentTo(testApp, EMAIL),
    });
    const storedUser = await testApp.orm.auth.User.select(
      'role',
      'emailVerified',
    ).firstOrThrow({ email: EMAIL });

    expect(response.status).toBe(200);
    expect(cookieOf(response)).toMatch(/better-auth\.session_token=/);
    expect(storedUser).toEqual({ role: 'customer', emailVerified: true });
    expect(await testApp.orm.auth.Session.all()).toHaveLength(1);
  });

  it('should end the open sessions of a user who resets the password with the code', async () => {
    await seedUser(testApp, {
      email: EMAIL,
      password: PASSWORD,
      role: 'customer',
    });
    const signIn = await signInWithPassword(PASSWORD);
    await postJson(testApp, '/api/auth/email-otp/request-password-reset', {
      email: EMAIL,
    });

    const response = await postJson(
      testApp,
      '/api/auth/email-otp/reset-password',
      {
        email: EMAIL,
        otp: await lastOtpSentTo(testApp, EMAIL),
        password: NEW_PASSWORD,
      },
    );

    expect(signIn.status).toBe(200);
    expect(response.status).toBe(200);
    expect(await testApp.orm.auth.Session.all()).toEqual([]);
    expect((await signInWithPassword(NEW_PASSWORD)).status).toBe(200);
  });

  it('should answer 404 on /update-user, turned off in disabledPaths, and leave the user untouched', async () => {
    await seedUser(testApp, {
      email: EMAIL,
      password: PASSWORD,
      role: 'customer',
    });
    const signIn = await signInWithPassword(PASSWORD);

    const response = await postJson(
      testApp,
      '/api/auth/update-user',
      { name: 'Outro nome' },
      cookieOf(signIn),
    );

    expect(response.status).toBe(404);
    expect(
      await testApp.orm.auth.User.select('name').firstOrThrow({ email: EMAIL }),
    ).toEqual({ name: 'Usuário' });
  });
});
