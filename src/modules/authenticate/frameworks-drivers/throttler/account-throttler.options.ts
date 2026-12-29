import type { ThrottlerModuleOptions } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '@/shared/interface-adapters/auth/authenticated-request.js';

export function accountThrottlerOptions(env: string) {
  return {
    throttlers: [{ ttl: 10_000, limit: 3 }],
    skipIf: () => env === 'test',
    getTracker: (
      request: Partial<Pick<AuthenticatedRequest, 'ip' | 'user'>>,
    ) =>
      request.user === undefined
        ? (request.ip ?? '')
        : `user:${request.user.id}`,
    errorMessage: 'Too Many Requests',
  } satisfies ThrottlerModuleOptions;
}
