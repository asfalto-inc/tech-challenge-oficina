import { AuthService } from '@thallesp/nestjs-better-auth';
import {
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { BetterAuthSessionReaderAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/better-auth-session-reader.adapter.js';
import { makeAuthenticatedUser } from '../../../../../utils/shared/make-authenticated-user.js';
import { makeBetterAuth } from '../../../../../utils/modules/authenticate/make-better-auth.js';

const COOKIE = 'better-auth.session_token=session-token';
const HEADERS = { cookie: COOKIE, authorization: 'Bearer token.signature' };

let sut: BetterAuthSessionReaderAdapter;
let getSessionSpy: MockInstance<BetterAuth['api']['getSession']>;

beforeEach(() => {
  const auth = makeBetterAuth();
  getSessionSpy = vi.spyOn(auth.api, 'getSession');
  stubSession(null);
  sut = new BetterAuthSessionReaderAdapter(new AuthService({ auth }));
});

const READINGS = [
  { reading: 'read', readSession: () => sut.read(HEADERS) },
  { reading: 'readCookies', readSession: () => sut.readCookies(COOKIE) },
];

describe('BetterAuthSessionReaderAdapter', () => {
  it('should read the session from the database with the credentials of the request', async () => {
    await sut.read(HEADERS);

    expect(getSessionSpy).toHaveBeenCalledExactlyOnceWith({
      headers: new Headers(HEADERS),
      query: { disableCookieCache: true },
      returnHeaders: true,
    });
  });

  it('should trust the JWT when it reads the cookies', async () => {
    await sut.readCookies(COOKIE);

    expect(getSessionSpy).toHaveBeenCalledExactlyOnceWith({
      headers: new Headers({ cookie: COOKIE }),
      returnHeaders: true,
    });
  });

  it.each(READINGS)(
    'should return no user when $reading finds no session',
    async ({ readSession }) => {
      const session = await readSession();

      expect(session).toStrictEqual({ user: null, cookiesToSet: [] });
    },
  );

  it.each(READINGS)(
    'should return from $reading only the user fields the application knows',
    async ({ readSession }) => {
      stubSession({ role: 'mechanic' });

      const { user } = await readSession();

      expect(user).toStrictEqual(makeAuthenticatedUser({ role: 'mechanic' }));
    },
  );

  it.each([{ role: null }, { role: undefined }, { role: 'superuser' }])(
    'should treat the role $role as customer',
    async ({ role }) => {
      stubSession({ role });

      const { user } = await sut.readCookies(COOKIE);

      expect(user?.role).toBe('customer');
    },
  );

  it.each(READINGS)(
    'should return from $reading every cookie Better Auth wants to set',
    async ({ readSession }) => {
      const headers = new Headers({ 'set-auth-token': 'token.signature' });
      headers.append('set-cookie', 'session_token=token; HttpOnly');
      headers.append('set-cookie', 'session_data=jwt; HttpOnly');
      stubSession({ role: 'mechanic' }, headers);

      const { cookiesToSet } = await readSession();

      expect(cookiesToSet).toEqual([
        'session_token=token; HttpOnly',
        'session_data=jwt; HttpOnly',
      ]);
    },
  );
});

function stubSession(
  user: { role: string | null | undefined } | null,
  headers = new Headers(),
): void {
  getSessionSpy.mockResolvedValue({
    headers,
    response: user && {
      user: {
        id: 'user-1',
        name: 'Lucas',
        email: 'lucas@oficina.com',
        role: user.role,
      },
      session: { id: 'session-1', token: 'session-token' },
    },
  } as never);
}
