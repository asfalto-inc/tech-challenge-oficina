import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  APP_ORIGIN,
  startApp,
  stopApp,
  type TestApp,
} from '../../../../setup/app.js';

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
            'content-type': 'application/json',
            origin: APP_ORIGIN,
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

    expect(statuses.slice(0, 3)).not.toContain(429);
    expect(statuses[3]).toBe(429);
  });
});
