import { describe, expect, it } from 'vitest';
import { accountThrottlerOptions } from '@/modules/authenticate/frameworks-drivers/throttler/account-throttler.options.js';

describe('accountThrottlerOptions', () => {
  it('should allow 3 attempts every 10 seconds and answer Too Many Requests after that', () => {
    const options = accountThrottlerOptions('production');

    expect({
      throttlers: options.throttlers,
      errorMessage: options.errorMessage,
    }).toStrictEqual({
      throttlers: [{ ttl: 10_000, limit: 3 }],
      errorMessage: 'Too Many Requests',
    });
  });

  it.each([
    { env: 'development', skipped: false },
    { env: 'production', skipped: false },
    { env: 'test', skipped: true },
  ])('should skip the limit only in test ($env)', ({ env, skipped }) => {
    const options = accountThrottlerOptions(env);

    expect(options.skipIf()).toBe(skipped);
  });

  it('should count the attempts by user, whatever IP they come from', () => {
    const options = accountThrottlerOptions('production');

    const trackers = ['198.51.100.1', '198.51.100.2'].map((ip) =>
      options.getTracker({
        ip,
        user: {
          id: 'user-1',
          name: 'Usuário',
          email: 'cliente@oficina.com',
          role: 'customer',
        },
      }),
    );

    expect(trackers).toStrictEqual(['user:user-1', 'user:user-1']);
  });

  it('should fall back to the IP when the request has no user', () => {
    const options = accountThrottlerOptions('production');

    const tracker = options.getTracker({ ip: '198.51.100.1' });

    expect(tracker).toBe('198.51.100.1');
  });

  it('should track an empty key when the request has neither user nor IP', () => {
    const options = accountThrottlerOptions('production');

    const tracker = options.getTracker({});

    expect(tracker).toBe('');
  });
});
