import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startApp, stopApp, type TestApp } from '../../setup/app.js';
import { postJson } from '../../setup/auth.js';
import { truncateAll } from '../../setup/prisma.js';

const runCommand = promisify(execFile);
const EMAIL = 'gestor@oficina.com';
const PASSWORD = 'senha-do-gestor';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp();
});

afterAll(async () => {
  await stopApp(testApp);
});

beforeEach(async () => {
  await truncateAll(testApp.prismaService);
});

describe('auth:create-manager', () => {
  it('should create a manager who signs in with the given password', async () => {
    const { stdout } = await runCommand('pnpm', [
      'auth:create-manager',
      '--name',
      'Gestor',
      '--email',
      EMAIL,
      '--password',
      PASSWORD,
    ]);
    const signIn = await postJson(testApp, '/api/auth/sign-in/email', {
      email: EMAIL,
      password: PASSWORD,
    });
    const manager = await testApp.orm.auth.User.select(
      'name',
      'role',
    ).firstOrThrow({ email: EMAIL });

    expect(stdout).toContain(`Gestor criado: ${EMAIL}`);
    expect(signIn.status).toBe(200);
    expect(manager).toEqual({ name: 'Gestor', role: 'manager' });
  });
});
