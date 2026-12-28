import type { ExecutionContext } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants.js';
import { describe, expect, it } from 'vitest';
import { CurrentUser } from '@/shared/interface-adapters/auth/current-user.decorator.js';
import { makeAuthenticatedUser } from '../../../../utils/shared/make-authenticated-user.js';

class ProbeController {
  handler(@CurrentUser() _user: unknown): void {}
}

describe('CurrentUser', () => {
  it('should resolve to the user the guard put on the request', () => {
    const user = makeAuthenticatedUser();
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;

    const resolved = factoryOf(ProbeController, 'handler')(undefined, context);

    expect(resolved).toBe(user);
  });
});

function factoryOf(
  controller: object,
  method: string,
): (data: unknown, context: ExecutionContext) => unknown {
  const args = Reflect.getMetadata(
    ROUTE_ARGS_METADATA,
    controller,
    method,
  ) as Record<
    string,
    { factory: (d: unknown, c: ExecutionContext) => unknown }
  >;

  return Object.values(args)[0]!.factory;
}
