import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, stopApp, type TestApp } from '../../../../setup/app.js';
import { BROWSER_HEADERS } from '../../../../setup/auth.js';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp({ NODE_ENV: 'development' });
});

afterAll(async () => {
  await stopApp(testApp);
});

describe('BetterAuthOptionsFactory rate limit', () => {
  it('should block the fourth sign-in within 10 seconds even when X-Forwarded-For changes', async () => {
    const statuses: number[] = [];

    for (const attempt of [1, 2, 3, 4]) {
      const response = await fetch(
        `${testApp.baseUrl}/api/auth/sign-in/email`,
        {
          method: 'POST',
          headers: {
            ...BROWSER_HEADERS,
            'x-forwarded-for': `198.51.100.${attempt}`,
          },
          body: JSON.stringify({
            email: 'nobody@oficina.com',
            password: 'wrong-password-123',
          }),
        },
      );
      statuses.push(response.status);
    }

    expect(statuses).toEqual([401, 401, 401, 429]);
  });
});
