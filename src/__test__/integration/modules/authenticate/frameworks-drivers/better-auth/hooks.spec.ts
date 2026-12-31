import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Role } from '@/shared/application/auth/roles.js';
import { startApp, stopApp, type TestApp } from '../../../../setup/app.js';
import {
  cookieOf,
  getWithCookie,
  postJson,
  refreshTokenOf,
  seedUser,
  sendFromMobileApp,
  withoutJwt,
} from '../../../../setup/auth.js';
import { truncateAll } from '../../../../setup/prisma.js';

const MANAGER_EMAIL = 'gestor@oficina.com';
const USER_EMAIL = 'usuario@oficina.com';
const PASSWORD = 'strong-password-123';
const NEW_PASSWORD = 'new-password-12345';
const ONE_MINUTE_MS = 60 * 1000;

let testApp: TestApp;
let managerCookie: string;

beforeAll(async () => {
  testApp = await startApp();
});

beforeEach(async () => {
  await truncateAll(testApp.prismaService);
  managerCookie = await signedInAs(MANAGER_EMAIL, 'manager');
});

afterAll(async () => {
  await stopApp(testApp);
});

function signIn(email: string, password: string): Promise<Response> {
  return postJson(testApp, '/api/auth/sign-in/email', { email, password });
}

async function signedInAs(email: string, role: Role): Promise<string> {
  await seedUser(testApp, { email, password: PASSWORD, role });

  return cookieOf(await signIn(email, PASSWORD));
}

async function idOf(email: string): Promise<string> {
  const user = await testApp.orm.auth.User.firstOrThrow({ email });

  return user.id;
}

async function countOpenSessionsOf(email: string): Promise<number> {
  const sessions = await testApp.orm.auth.Session.where((session) =>
    session.user.some({ email }),
  ).all();

  return sessions.length;
}

async function managerCookieAfter(minutes: number): Promise<string> {
  await signedInMinutesAgo(MANAGER_EMAIL, minutes);

  return withoutJwt(managerCookie);
}

async function signedInMinutesAgo(
  email: string,
  minutes: number,
): Promise<void> {
  await testApp.orm.auth.Session.where({
    userId: await idOf(email),
  }).updateAll({ createdAt: new Date(Date.now() - minutes * ONE_MINUTE_MS) });
}

async function everythingStored(): Promise<unknown> {
  const { User, Account, Session } = testApp.orm.auth;

  return {
    users: await User.all(),
    accounts: await Account.all(),
    sessions: await Session.all(),
  };
}

function createManager(email: string, cookie: string): Promise<Response> {
  return postJson(
    testApp,
    '/api/auth/admin/create-user',
    { name: 'Gestor', email, role: 'manager' },
    cookie,
  );
}

async function setPasswordOfUser(
  newPassword: string,
  cookie: string,
): Promise<Response> {
  return postJson(
    testApp,
    '/api/auth/admin/set-user-password',
    { userId: await idOf(USER_EMAIL), newPassword },
    cookie,
  );
}

describe('hooks', () => {
  it('should answer 400 to a manager who bans a user with an id that is not a uuid', async () => {
    const response = await postJson(
      testApp,
      '/api/auth/admin/ban-user',
      { userId: 'abc' },
      managerCookie,
    );
    const responseBody: unknown = await response.json();

    expect(response.status).toBe(400);
    expect(responseBody).toEqual({
      code: 'VALIDATION_ERROR',
      message: '[body.userId] Invalid UUID',
    });
  });

  it('should end only the sessions of the user whose password the manager sets', async () => {
    await signedInAs(USER_EMAIL, 'customer');

    const response = await setPasswordOfUser(NEW_PASSWORD, managerCookie);

    expect(response.status).toBe(200);
    expect(await countOpenSessionsOf(USER_EMAIL)).toBe(0);
    expect(await countOpenSessionsOf(MANAGER_EMAIL)).toBe(1);
    expect((await signIn(USER_EMAIL, NEW_PASSWORD)).status).toBe(200);
  });

  it('should not let who is not a manager end the sessions of another user', async () => {
    await signedInAs(USER_EMAIL, 'customer');
    const mechanicCookie = await signedInAs('mecanico@oficina.com', 'mechanic');

    const response = await setPasswordOfUser(NEW_PASSWORD, mechanicCookie);

    expect(response.status).toBe(403);
    expect(await countOpenSessionsOf(USER_EMAIL)).toBe(1);
    expect((await signIn(USER_EMAIL, PASSWORD)).status).toBe(200);
  });

  it.each([
    {
      path: '/admin/create-user',
      body: { name: 'Gestor', email: 'intruso@oficina.com', role: 'manager' },
    },
    { path: '/admin/set-role', body: { role: 'manager' } },
    {
      path: '/admin/update-user',
      body: { data: { email: 'intruso@oficina.com' } },
    },
    { path: '/admin/set-user-password', body: { newPassword: NEW_PASSWORD } },
    { path: '/admin/ban-user', body: {} },
    { path: '/admin/unban-user', body: {} },
    { path: '/admin/impersonate-user', body: {} },
    { path: '/admin/remove-user', body: {} },
  ])(
    'should refuse $path once the manager signed in 15 minutes ago, and change nothing',
    async ({ path, body }) => {
      await seedUser(testApp, { email: USER_EMAIL, role: 'customer' });
      const userId = await idOf(USER_EMAIL);
      const cookie = await managerCookieAfter(15);
      const storedBefore = await everythingStored();

      const response = await postJson(
        testApp,
        `/api/auth${path}`,
        { userId, ...body },
        cookie,
      );

      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({
        code: 'SESSION_NOT_FRESH',
      });
      expect(await everythingStored()).toEqual(storedBefore);
    },
  );

  it('should accept a change 14 minutes after the sign-in of the manager', async () => {
    const response = await createManager(
      USER_EMAIL,
      await managerCookieAfter(14),
    );

    expect(response.status).toBe(200);
  });

  it('should accept changes again after a new sign-in, and keep refusing the old cookies', async () => {
    const oldCookie = await managerCookieAfter(15);
    const newCookie = cookieOf(await signIn(MANAGER_EMAIL, PASSWORD));

    const withOldCookie = await createManager(USER_EMAIL, oldCookie);
    const withNewCookie = await createManager(USER_EMAIL, newCookie);

    expect(withOldCookie.status).toBe(403);
    expect(withNewCookie.status).toBe(200);
  });

  it('should hold a manager on a mobile app to the same 15 minutes', async () => {
    const mobileSignIn = await sendFromMobileApp(
      testApp,
      'POST',
      '/api/auth/sign-in/email',
      { body: { email: MANAGER_EMAIL, password: PASSWORD } },
    );
    const createCustomer = (email: string) =>
      sendFromMobileApp(testApp, 'POST', '/api/auth/admin/create-user', {
        bearerToken: refreshTokenOf(mobileSignIn),
        body: { name: 'Cliente', email, role: 'customer' },
      });

    const rightAfter = await createCustomer('primeiro@oficina.com');
    await signedInMinutesAgo(MANAGER_EMAIL, 15);
    const after15Minutes = await createCustomer('segundo@oficina.com');

    expect(rightAfter.status).toBe(200);
    expect(after15Minutes.status).toBe(403);
    expect(await after15Minutes.json()).toMatchObject({
      code: 'SESSION_NOT_FRESH',
    });
  });

  it('should still let the manager look users up and end sessions after those 15 minutes', async () => {
    await signedInAs(USER_EMAIL, 'customer');
    await signIn(USER_EMAIL, PASSWORD);
    const userId = await idOf(USER_EMAIL);
    const { token: sessionToken } = await testApp.orm.auth.Session.firstOrThrow(
      { userId },
    );
    const cookie = await managerCookieAfter(15);
    const get = async (route: string) =>
      (await getWithCookie(testApp, `/api/auth/admin/${route}`, cookie)).status;
    const post = async (route: string, body: unknown) =>
      (await postJson(testApp, `/api/auth/admin/${route}`, body, cookie))
        .status;

    const lookups = [
      await get('list-users'),
      await get(`get-user?id=${userId}`),
      await post('list-user-sessions', { userId }),
    ];
    const endOne = await post('revoke-user-session', { sessionToken });
    const openAfterEndingOne = await countOpenSessionsOf(USER_EMAIL);
    const endAll = await post('revoke-user-sessions', { userId });

    expect(lookups).toEqual([200, 200, 200]);
    expect(endOne).toBe(200);
    expect(openAfterEndingOne).toBe(1);
    expect(endAll).toBe(200);
    expect(await countOpenSessionsOf(USER_EMAIL)).toBe(0);
  });

  it('should let the manager leave the account of another user after those 15 minutes', async () => {
    await seedUser(testApp, { email: USER_EMAIL, role: 'attendant' });
    const impersonation = await postJson(
      testApp,
      '/api/auth/admin/impersonate-user',
      { userId: await idOf(USER_EMAIL) },
      managerCookie,
    );
    await signedInMinutesAgo(USER_EMAIL, 15);

    const response = await postJson(
      testApp,
      '/api/auth/admin/stop-impersonating',
      {},
      withoutJwt(cookieOf(impersonation)),
    );

    expect(impersonation.status).toBe(200);
    expect(response.status).toBe(200);
    expect(await countOpenSessionsOf(USER_EMAIL)).toBe(0);
  });
});
