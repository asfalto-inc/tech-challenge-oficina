import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  APP_ORIGIN,
  startApp,
  stopApp,
  type TestApp,
} from '../../../../setup/app.js';
import { cookieOf, seedUser } from '../../../../setup/auth.js';
import { truncateAll } from '../../../../setup/prisma.js';

const PASSWORD = 'strong-password-123';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp({
    NODE_ENV: 'development',
    TRUSTED_PROXIES: '127.0.0.1,::1',
  });
  await truncateAll(testApp.prismaService);
});

afterAll(async () => {
  await stopApp(testApp);
});

function postFrom(ip: string, path: string, body: unknown, cookie?: string) {
  return fetch(`${testApp.baseUrl}${path}`, {
    method: path === '/account/password' ? 'PATCH' : 'POST',
    headers: {
      'content-type': 'application/json',
      origin: APP_ORIGIN,
      'x-forwarded-for': ip,
      ...(cookie === undefined ? {} : { cookie }),
    },
    body: JSON.stringify(body),
  });
}

async function signedInCustomer(email: string, ip: string): Promise<string> {
  await seedUser(testApp, { email, password: PASSWORD, role: 'customer' });
  const signIn = await postFrom(ip, '/api/auth/sign-in/email', {
    email,
    password: PASSWORD,
  });

  return cookieOf(signIn);
}

async function wrongPasswordChange(
  cookie: string,
  ip: string,
): Promise<number> {
  const response = await postFrom(
    ip,
    '/account/password',
    {
      currentPassword: 'wrong-password-123',
      newPassword: 'new-password-12345',
    },
    cookie,
  );

  return response.status;
}

describe('AccountController rate limit', () => {
  it('should block the fourth password change of the same user within 10 seconds, even from a new IP each time', async () => {
    const cookie = await signedInCustomer('moving@oficina.com', '192.0.2.10');
    const statuses: number[] = [];

    for (const ip of [
      '198.51.100.1',
      '198.51.100.2',
      '198.51.100.3',
      '198.51.100.4',
    ]) {
      statuses.push(await wrongPasswordChange(cookie, ip));
    }

    expect(statuses).toEqual([400, 400, 400, 429]);
  });

  it('should not count the attempts of another user behind the same IP', async () => {
    const sharedIp = '203.0.113.50';
    const firstCookie = await signedInCustomer(
      'first@oficina.com',
      '192.0.2.20',
    );
    const secondCookie = await signedInCustomer(
      'second@oficina.com',
      '192.0.2.21',
    );
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await wrongPasswordChange(firstCookie, sharedIp);
    }

    const secondUserStatus = await wrongPasswordChange(secondCookie, sharedIp);

    expect(secondUserStatus).toBe(400);
  });
});
