import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { APP_ORIGIN, startApp, stopApp, type TestApp } from '../setup/app.js';
import { seedUser } from '../setup/auth.js';
import { truncateAll } from '../setup/prisma.js';

const PASSWORD = 'strong-password-123';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp({ TRUSTED_PROXIES: '127.0.0.1,::1' });
  await truncateAll(testApp.prismaService);
});

afterAll(async () => {
  await stopApp(testApp);
});

async function sessionIpAfterSignIn(
  email: string,
  forwardedFor: string,
): Promise<string | null> {
  await seedUser(testApp, { email, password: PASSWORD, role: 'customer' });
  await fetch(`${testApp.baseUrl}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: APP_ORIGIN,
      'x-forwarded-for': forwardedFor,
    },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const session = await testApp.prismaService.session.findFirstOrThrow({
    where: { user: { email } },
  });

  return session.ipAddress;
}

describe('setupTrustProxy', () => {
  it.each([
    {
      case: 'the address forwarded by the trusted proxy',
      email: 'forwarded@oficina.com',
      forwardedFor: '203.0.113.7',
      clientIp: '203.0.113.7',
    },
    {
      case: 'the rightmost address, ignoring the one the client forged on the left',
      email: 'forged@oficina.com',
      forwardedFor: '1.2.3.4, 203.0.113.8',
      clientIp: '203.0.113.8',
    },
    {
      case: 'the first address that is not a trusted proxy',
      email: 'chain@oficina.com',
      forwardedFor: '203.0.113.9, 127.0.0.1',
      clientIp: '203.0.113.9',
    },
  ])(
    'should record $case as the client IP',
    async ({ email, forwardedFor, clientIp }) => {
      const sessionIp = await sessionIpAfterSignIn(email, forwardedFor);

      expect(sessionIp).toBe(clientIp);
    },
  );
});
