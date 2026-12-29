import { AuthService } from '@thallesp/nestjs-better-auth';
import { APIError } from 'better-auth/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PasswordAlreadySetError } from '@/modules/authenticate/domain/errors/password-already-set.error.js';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { BetterAuthPasswordSetterAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/better-auth-password-setter.adapter.js';
import { makeBetterAuth } from '../../../../../utils/modules/authenticate/make-better-auth.js';

const HEADERS = { cookie: 'better-auth.session_token=session-token' };

let sut: BetterAuthPasswordSetterAdapter;
let auth: BetterAuth;

beforeEach(() => {
  auth = makeBetterAuth();
  sut = new BetterAuthPasswordSetterAdapter(new AuthService({ auth }));
});

describe('BetterAuthPasswordSetterAdapter', () => {
  it('should set the new password for the session in the headers', async () => {
    const setPasswordSpy = vi
      .spyOn(auth.api, 'setPassword')
      .mockResolvedValue({ status: true });

    await sut.set({ headers: HEADERS, password: 'strong-password-123' });

    expect(setPasswordSpy).toHaveBeenCalledExactlyOnceWith({
      body: { newPassword: 'strong-password-123' },
      headers: expect.any(Headers),
    });
    const sentHeaders = setPasswordSpy.mock.lastCall?.[0]?.headers;
    expect(new Headers(sentHeaders).get('cookie')).toBe(HEADERS.cookie);
  });

  it('should turn PASSWORD_ALREADY_SET into PasswordAlreadySetError', async () => {
    vi.spyOn(auth.api, 'setPassword').mockRejectedValue(
      new APIError('BAD_REQUEST', {
        message: 'User already has a password set',
        code: 'PASSWORD_ALREADY_SET',
      }),
    );

    const setting = sut.set({
      headers: HEADERS,
      password: 'strong-password-123',
    });

    await expect(setting).rejects.toThrow(PasswordAlreadySetError);
  });

  it.each([
    {
      case: 'another Better Auth error',
      error: new APIError('UNAUTHORIZED', { message: 'Unauthorized' }),
    },
    {
      case: 'a Better Auth error without a body',
      error: new APIError('INTERNAL_SERVER_ERROR'),
    },
    {
      case: 'an error from outside Better Auth carrying the same code',
      error: Object.assign(new Error('proxy rejected'), {
        body: { code: 'PASSWORD_ALREADY_SET' },
      }),
    },
    { case: 'an infrastructure error', error: new Error('connection lost') },
  ])('should propagate $case untouched', async ({ error }) => {
    vi.spyOn(auth.api, 'setPassword').mockRejectedValue(error);

    const setting = sut.set({
      headers: HEADERS,
      password: 'strong-password-123',
    });

    await expect(setting).rejects.toBe(error);
  });
});
