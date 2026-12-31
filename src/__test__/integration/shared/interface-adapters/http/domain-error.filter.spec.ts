import { Controller, Get } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  DomainError,
  ERROR_KIND,
} from '@/shared/domain/errors/domain-error.js';
import { Public } from '@/shared/interface-adapters/auth/public.decorator.js';
import { startApp, stopApp, type TestApp } from '../../../setup/app.js';

class SupplyNotFoundError extends DomainError {
  readonly code = 'SUPPLY_NOT_FOUND';
  readonly kind = ERROR_KIND.NOT_FOUND;

  constructor() {
    super('Supply not found');
  }
}

@Public()
@Controller('test-supplies')
class SuppliesTestController {
  @Get()
  find(): never {
    throw new SupplyNotFoundError();
  }
}

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp({}, [SuppliesTestController]);
});

afterAll(async () => {
  await stopApp(testApp);
});

describe('DomainErrorFilter', () => {
  it('should answer the domain error of any route with its status, code and message', async () => {
    const response = await fetch(`${testApp.baseUrl}/test-supplies`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      statusCode: 404,
      code: 'SUPPLY_NOT_FOUND',
      message: 'Supply not found',
    });
  });
});
