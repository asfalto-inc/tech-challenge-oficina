import { AuthService } from '@thallesp/nestjs-better-auth';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import type { Role } from '@/shared/application/auth/roles.js';
import { APP_ORIGIN, type TestApp } from './app.js';

export const JWT_COOKIE = 'better-auth.session_data';
export const REFRESH_TOKEN_COOKIE = 'better-auth.session_token';

export const BROWSER_HEADERS = {
  'content-type': 'application/json',
  origin: APP_ORIGIN,
  'sec-fetch-site': 'same-origin',
};

const OTP_PATTERN = /\d{6}/;
const DELETED_COOKIE = /; Max-Age=0(;|$)/;

export function postJson(
  testApp: TestApp,
  path: string,
  body: unknown,
  cookie?: string,
): Promise<Response> {
  return fetch(`${testApp.baseUrl}${path}`, {
    method: 'POST',
    headers: {
      ...BROWSER_HEADERS,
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
    .filter((setCookie) => !DELETED_COOKIE.test(setCookie))
    .map((setCookie) => setCookie.split(';')[0])
    .join('; ');
}

export function setCookieNamed(
  response: Response,
  name: string,
): string | undefined {
  return response.headers
    .getSetCookie()
    .find((setCookie) => setCookie.startsWith(`${name}=`));
}

export function withoutJwt(cookie: string): string {
  return cookie
    .split('; ')
    .filter((pair) => !pair.startsWith(`${JWT_COOKIE}=`))
    .join('; ');
}

export function sendFromMobileApp(
  testApp: TestApp,
  method: 'GET' | 'POST',
  path: string,
  { bearerToken, body }: { bearerToken?: string; body?: unknown } = {},
): Promise<Response> {
  return fetch(`${testApp.baseUrl}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(bearerToken === undefined
        ? {}
        : { authorization: `Bearer ${bearerToken}` }),
    },
    body: JSON.stringify(body),
  });
}

export function refreshTokenOf(response: Response): string {
  const refreshToken = response.headers.get('set-auth-token');

  if (refreshToken === null) {
    throw new Error('The response has no refresh token');
  }

  return refreshToken;
}

export async function accessTokenFor(
  testApp: TestApp,
  refreshToken: string,
): Promise<string> {
  const response = await sendFromMobileApp(testApp, 'GET', '/api/auth/token', {
    bearerToken: refreshToken,
  });
  const { token } = (await response.json()) as { token: string };

  return token;
}

async function settleBackgroundTasks(testApp: TestApp): Promise<void> {
  const tasks = testApp.backgroundTasks.mock.calls.map(([task]) => task);

  if (tasks.length === 0) {
    throw new Error('No background task was scheduled');
  }

  await Promise.all(tasks);
}

export async function lastOtpSentTo(
  testApp: TestApp,
  email: string,
): Promise<string> {
  await settleBackgroundTasks(testApp);
  const message = testApp.emailSender.sent.findLast(
    (sent) => sent.to === email,
  );
  const otp = message?.text.match(OTP_PATTERN)?.[0];

  if (otp === undefined) {
    throw new Error(`No code was emailed to ${email}`);
  }

  return otp;
}

export async function seedUser(
  testApp: TestApp,
  { email, password, role }: { email: string; password?: string; role: Role },
): Promise<void> {
  const authService: AuthService<BetterAuth> = testApp.app.get(AuthService);

  await authService.api.createUser({
    body: { name: 'Usuário', email, password, role },
  });
}
