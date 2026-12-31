import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, stopApp, type TestApp } from '../setup/app.js';
import { BROWSER_HEADERS, seedUser } from '../setup/auth.js';
import { truncateAll } from '../setup/prisma.js';

const EMAIL = 'cliente@oficina.com';
const PASSWORD = 'strong-password-123';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp({ TRUSTED_PROXIES: '127.0.0.1,::1' });
  await truncateAll(testApp.prismaService);
});

afterAll(async () => {
  await stopApp(testApp);
});

describe('setupTrustProxy', () => {
  it('should record the client IP the trusted proxy forwarded, ignoring the one the client forged', async () => {
    await seedUser(testApp, {
      email: EMAIL,
      password: PASSWORD,
      role: 'customer',
    });

    await fetch(`${testApp.baseUrl}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: {
        ...BROWSER_HEADERS,
        'x-forwarded-for': '1.2.3.4, 203.0.113.8',
      },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });

    const session = await testApp.orm.auth.Session.firstOrThrow((row) =>
      row.user.some({ email: EMAIL }),
    );
    expect(session.ipAddress).toBe('203.0.113.8');
  });
});
