import { APIError } from 'better-auth/api';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { hooks } from '@/modules/authenticate/frameworks-drivers/better-auth/options/hooks.js';
import { makeBetterAuth } from '../../../../../../utils/modules/authenticate/make-better-auth.js';

type AuthContext = Awaited<BetterAuth['$context']>;
type HookContext = Parameters<typeof hooks.before>[0];

const USER_ID = '162f12a0-15c2-4382-b393-06dd1fac9a1a';

let authContext: AuthContext;
let deleteUserSessionsSpy: MockInstance<
  AuthContext['internalAdapter']['deleteUserSessions']
>;

beforeEach(async () => {
  authContext = await makeBetterAuth().$context;
  deleteUserSessionsSpy = vi
    .spyOn(authContext.internalAdapter, 'deleteUserSessions')
    .mockResolvedValue();
});

function runBefore(
  path: string,
  body?: unknown,
  query?: unknown,
): Promise<unknown> {
  return hooks.before({
    path,
    query,
    body,
    context: authContext,
  } as unknown as HookContext);
}

function runAfter(path: string, returned: unknown): Promise<unknown> {
  return hooks.after({
    path,
    body: { userId: 'user-1', newPassword: 'new-password-12345' },
    context: { ...authContext, returned },
  } as unknown as HookContext);
}

describe('hooks', () => {
  it.each([
    {
      path: '/token',
      answer: 'the database',
      change: {
        context: { query: { page: '1', disableCookieCache: true } },
      },
    },
    { path: '/get-session', answer: 'the JWT cookie', change: undefined },
  ])(
    'should let $path trust $answer for the session',
    async ({ path, change }) => {
      const contextChange = await runBefore(path, undefined, { page: '1' });

      expect(contextChange).toEqual(change);
    },
  );

  it.each([
    { case: 'asks to keep the others', asked: { revokeOtherSessions: false } },
    { case: 'does not mention the others', asked: {} },
  ])(
    'should make a password change end every session when the client $case',
    async ({ asked }) => {
      const passwords = {
        currentPassword: 'strong-password-123',
        newPassword: 'new-password-12345',
      };

      const contextChange = await runBefore('/change-password', {
        ...passwords,
        ...asked,
      });

      expect(contextChange).toEqual({
        context: { body: { ...passwords, revokeOtherSessions: true } },
      });
    },
  );

  it.each([
    {
      case: 'a text as body.userId',
      path: '/admin/ban-user',
      body: { userId: 'abc' },
      field: 'body.userId',
    },
    {
      case: 'a number as body.userId',
      path: '/admin/ban-user',
      body: { userId: 123 },
      field: 'body.userId',
    },
    {
      case: 'a text as body.data.id',
      path: '/admin/create-user',
      body: { data: { id: 'abc' } },
      field: 'body.data.id',
    },
    {
      case: 'a text as query.id',
      path: '/admin/get-user',
      query: { id: 'abc' },
      field: 'query.id',
    },
  ])(
    'should refuse $case on $path, because it is not a uuid',
    async ({ path, body, query, field }) => {
      const request = runBefore(path, body, query);

      await expect(request).rejects.toMatchObject({
        status: 'BAD_REQUEST',
        body: {
          code: 'VALIDATION_ERROR',
          message: `[${field}] Invalid UUID`,
        },
      });
    },
  );

  it.each([
    { case: 'a uuid', path: '/admin/ban-user', body: { userId: USER_ID } },
    { case: 'a uuid', path: '/admin/get-user', query: { id: USER_ID } },
    {
      case: 'a uuid',
      path: '/admin/create-user',
      body: { data: { id: USER_ID } },
    },
    { case: 'no user id', path: '/admin/ban-user', body: {} },
    { case: 'no user id', path: '/admin/get-user' },
    { case: 'another id', path: '/admin/list-users', query: { id: 'abc' } },
  ])('should let $case through on $path', async ({ path, body, query }) => {
    const contextChange = await runBefore(path, body, query);

    expect(contextChange).toBeUndefined();
  });

  it('should end the sessions of the user whose password the manager set', async () => {
    await runAfter('/admin/set-user-password', { status: true });

    expect(deleteUserSessionsSpy).toHaveBeenCalledExactlyOnceWith('user-1');
  });

  it.each([
    {
      case: 'the password was refused',
      path: '/admin/set-user-password',
      returned: new APIError('FORBIDDEN'),
    },
    {
      case: 'the route was another one',
      path: '/admin/update-user',
      returned: { status: true },
    },
  ])('should end no session when $case', async ({ path, returned }) => {
    await runAfter(path, returned);

    expect(deleteUserSessionsSpy).not.toHaveBeenCalled();
  });
});
