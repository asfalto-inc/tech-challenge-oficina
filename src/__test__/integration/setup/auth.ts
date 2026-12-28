import { AuthService } from '@thallesp/nestjs-better-auth';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import type { Role } from '@/shared/application/auth/roles.js';
import { APP_ORIGIN, type TestApp } from './app.js';

const OTP_PATTERN = /\d{6}/;

export function postJson(
  testApp: TestApp,
  path: string,
  body: unknown,
  cookie?: string,
): Promise<Response> {
  return fetch(`${testApp.baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: APP_ORIGIN,
      ...(cookie === undefined ? {} : { cookie }),
    },
    body: JSON.stringify(body),
  });
}

export function getWithCookie(
  testApp: TestApp,
  path: string,
  cookie?: string,
): Promise<Response> {
  return fetch(`${testApp.baseUrl}${path}`, {
    headers: cookie === undefined ? {} : { cookie },
  });
}

export function cookieOf(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((setCookie) => setCookie.split(';')[0])
    .join('; ');
}

export function lastOtpSentTo(testApp: TestApp, email: string): string {
  const message = testApp.emailSender.sent.findLast(
    (sent) => sent.to === email,
  );
  const otp = message?.text.match(OTP_PATTERN)?.[0];

  if (otp === undefined) {
    throw new Error(`No code was emailed to ${email}`);
  }

  return otp;
}

export async function signInWithOtp(
  testApp: TestApp,
  email: string,
): Promise<string> {
  await postJson(testApp, '/api/auth/email-otp/send-verification-otp', {
    email,
    type: 'sign-in',
  });
  const response = await postJson(testApp, '/api/auth/sign-in/email-otp', {
    email,
    otp: lastOtpSentTo(testApp, email),
  });

  return cookieOf(response);
}

export async function seedStaff(
  testApp: TestApp,
  { email, password, role }: { email: string; password: string; role: Role },
): Promise<void> {
  const authService: AuthService<BetterAuth> = testApp.app.get(AuthService);

  await authService.api.createUser({
    body: { name: 'Funcionário', email, password, role },
  });
}
