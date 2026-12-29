import type { ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from '@/shared/interface-adapters/auth/authenticated-request.js';

export function makeExecutionContext(
  controller: abstract new () => object,
  handler: string,
  request: AuthenticatedRequest,
): ExecutionContext {
  const handlers = controller.prototype as Record<string, unknown>;

  return {
    getClass: () => controller,
    getHandler: () => handlers[handler],
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}
