import { AuthService } from '@thallesp/nestjs-better-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { BetterAuthSessionReaderAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/better-auth-session-reader.adapter.js';
import { makeAuthenticatedUser } from '../../../../../utils/shared/make-authenticated-user.js';
import { makeBetterAuth } from '../../../../../utils/modules/authenticate/make-better-auth.js';

const HEADERS = { cookie: 'better-auth.session_token=session-token' };

let sut: BetterAuthSessionReaderAdapter;
let auth: BetterAuth;

beforeEach(() => {
  auth = makeBetterAuth();
  sut = new BetterAuthSessionReaderAdapter(new AuthService({ auth }));
});

describe('BetterAuthSessionReaderAdapter', () => {
  it('should read the session from the cookie of the request', async () => {
    const getSessionSpy = vi
      .spyOn(auth.api, 'getSession')
      .mockResolvedValue(null);

    await sut.read(HEADERS);

    const sentHeaders = getSessionSpy.mock.lastCall?.[0]?.headers;
    expect(new Headers(sentHeaders).get('cookie')).toBe(HEADERS.cookie);
  });

  it('should return null when there is no session', async () => {
    vi.spyOn(auth.api, 'getSession').mockResolvedValue(null);

    const user = await sut.read(HEADERS);

    expect(user).toBeNull();
  });

  it('should return only the user fields the application knows', async () => {
    stubSessionWithRole('mechanic');

    const user = await sut.read(HEADERS);

    expect(user).toStrictEqual(makeAuthenticatedUser({ role: 'mechanic' }));
  });

  it.each([{ role: null }, { role: undefined }, { role: 'superuser' }])(
    'should treat the role $role as customer',
    async ({ role }) => {
      stubSessionWithRole(role);

      const user = await sut.read(HEADERS);

      expect(user?.role).toBe('customer');
    },
  );
});

function stubSessionWithRole(role: string | null | undefined): void {
  const now = new Date();

  vi.spyOn(auth.api, 'getSession').mockResolvedValue({
    user: {
      id: 'user-1',
      name: 'Lucas',
      email: 'lucas@oficina.com',
      emailVerified: true,
      image: null,
      createdAt: now,
      updatedAt: now,
      role,
      banned: false,
      banReason: null,
      banExpires: null,
    },
    session: {
      id: 'session-1',
      token: 'session-token',
      userId: 'user-1',
      expiresAt: now,
      createdAt: now,
      updatedAt: now,
      ipAddress: null,
      userAgent: null,
      impersonatedBy: null,
    },
  });
}
