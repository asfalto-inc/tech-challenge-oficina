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
import { BetterAuthSessionReaderAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/adapters/better-auth-session-reader.adapter.js';
import { makeAuthenticatedUser } from '../../../../../../utils/shared/make-authenticated-user.js';
import { makeBetterAuth } from '../../../../../../utils/modules/authenticate/make-better-auth.js';

const COOKIE = 'better-auth.session_token=session-token';

let sut: BetterAuthSessionReaderAdapter;
let getSessionSpy: MockInstance<BetterAuth['api']['getSession']>;

beforeEach(() => {
  const auth = makeBetterAuth();
  getSessionSpy = vi.spyOn(auth.api, 'getSession');
  stubSession(null);
  sut = new BetterAuthSessionReaderAdapter(new AuthService({ auth }));
});

describe('BetterAuthSessionReaderAdapter', () => {
  it('should trust the JWT when it reads the cookies', async () => {
    await sut.readCookies(COOKIE);

    expect(getSessionSpy).toHaveBeenCalledExactlyOnceWith({
      headers: new Headers({ cookie: COOKIE }),
      returnHeaders: true,
    });
  });

  it('should return no user when it finds no session', async () => {
    const session = await sut.readCookies(COOKIE);

    expect(session).toStrictEqual({ user: null, cookiesToSet: [] });
  });

  it('should return only the user fields the application knows', async () => {
    stubSession({ role: 'mechanic' });

    const { user } = await sut.readCookies(COOKIE);

    expect(user).toStrictEqual(makeAuthenticatedUser({ role: 'mechanic' }));
  });

  it.each([{ role: null }, { role: undefined }, { role: 'superuser' }])(
    'should treat the role $role as customer',
    async ({ role }) => {
      stubSession({ role });

      const { user } = await sut.readCookies(COOKIE);

      expect(user?.role).toBe('customer');
    },
  );

  it('should return every cookie Better Auth wants to set', async () => {
    const headers = new Headers({ 'set-auth-token': 'token.signature' });
    headers.append('set-cookie', 'session_token=token; HttpOnly');
    headers.append('set-cookie', 'session_data=jwt; HttpOnly');
    stubSession({ role: 'mechanic' }, headers);

    const { cookiesToSet } = await sut.readCookies(COOKIE);

    expect(cookiesToSet).toEqual([
      'session_token=token; HttpOnly',
      'session_data=jwt; HttpOnly',
    ]);
  });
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
