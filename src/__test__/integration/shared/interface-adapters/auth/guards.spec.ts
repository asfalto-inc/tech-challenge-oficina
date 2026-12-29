import { Controller, Get } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Role } from '@/shared/application/auth/roles.js';
import { RequirePermissions } from '@/shared/interface-adapters/auth/require-permissions.decorator.js';
import { startApp, stopApp, type TestApp } from '../../../setup/app.js';
import {
  cookieOf,
  getWithCookie,
  postJson,
  seedUser,
} from '../../../setup/auth.js';
import { truncateAll } from '../../../setup/prisma.js';

const EMAIL = 'funcionario@oficina.com';
const PASSWORD = 'staff-password-123';

@Controller('test-supplies')
class SuppliesTestController {
  @RequirePermissions({ supply: ['create'] })
  @Get()
  create(): { created: boolean } {
    return { created: true };
  }
}

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp({}, [SuppliesTestController]);
});

beforeEach(async () => {
  await truncateAll(testApp.prismaService);
});

afterAll(async () => {
  await stopApp(testApp);
});

async function signedInAs(role: Role): Promise<string> {
  await seedUser(testApp, { email: EMAIL, password: PASSWORD, role });
  const response = await postJson(testApp, '/api/auth/sign-in/email', {
    email: EMAIL,
    password: PASSWORD,
  });

  return cookieOf(response);
}

describe('AuthGuard and PermissionsGuard', () => {
  it('should refuse a route with a permission without a session with 401', async () => {
    const response = await fetch(`${testApp.baseUrl}/test-supplies`);

    expect(response.status).toBe(401);
  });

  it('should refuse a role without the permission with 403', async () => {
    const cookie = await signedInAs('mechanic');

    const response = await getWithCookie(testApp, '/test-supplies', cookie);

    expect(response.status).toBe(403);
  });

  it('should let in a role with the permission', async () => {
    const cookie = await signedInAs('manager');

    const response = await getWithCookie(testApp, '/test-supplies', cookie);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ created: true });
  });
});
