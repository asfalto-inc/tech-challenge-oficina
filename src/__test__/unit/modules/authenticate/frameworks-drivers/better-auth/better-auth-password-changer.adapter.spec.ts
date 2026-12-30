import { AuthService } from '@thallesp/nestjs-better-auth';
import { APIError } from 'better-auth/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InvalidCurrentPasswordError } from '@/modules/authenticate/domain/errors/invalid-current-password.error.js';
import { PasswordNotSetError } from '@/modules/authenticate/domain/errors/password-not-set.error.js';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { BetterAuthPasswordChangerAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/better-auth-password-changer.adapter.js';
import { makeBetterAuth } from '../../../../../utils/modules/authenticate/make-better-auth.js';

const INPUT = {
  headers: { cookie: 'better-auth.session_token=session-token' },
  currentPassword: 'strong-password-123',
  newPassword: 'new-password-12345',
};

let sut: BetterAuthPasswordChangerAdapter;
let auth: BetterAuth;

beforeEach(() => {
  auth = makeBetterAuth();
  sut = new BetterAuthPasswordChangerAdapter(new AuthService({ auth }));
});

function rejectWith(code: string): void {
  vi.spyOn(auth.api, 'changePassword').mockRejectedValue(
    new APIError('BAD_REQUEST', { message: 'rejected', code }),
  );
}

describe('BetterAuthPasswordChangerAdapter', () => {
  it('should change the password revoking the other sessions and return the new cookies', async () => {
    const responseHeaders = new Headers();
    responseHeaders.append('set-cookie', 'session=new; Path=/; HttpOnly');
    responseHeaders.append('set-cookie', 'other=value; Path=/');
    const changePasswordSpy = vi
      .spyOn(auth.api, 'changePassword')
      .mockResolvedValue({
        headers: responseHeaders,
        response: { token: 'new-token', user: {} },
      } as never);

    const output = await sut.change(INPUT);

    expect(output).toEqual({
      sessionCookies: ['session=new; Path=/; HttpOnly', 'other=value; Path=/'],
    });
    expect(changePasswordSpy).toHaveBeenCalledExactlyOnceWith({
      body: {
        currentPassword: 'strong-password-123',
        newPassword: 'new-password-12345',
        revokeOtherSessions: true,
      },
      headers: expect.any(Headers),
      returnHeaders: true,
      returnStatus: false,
    });
    const sentHeaders = changePasswordSpy.mock.lastCall?.[0]?.headers;
    expect(new Headers(sentHeaders).get('cookie')).toBe(INPUT.headers.cookie);
  });

  it.each([
    { code: 'INVALID_PASSWORD', domainError: InvalidCurrentPasswordError },
    { code: 'CREDENTIAL_ACCOUNT_NOT_FOUND', domainError: PasswordNotSetError },
  ])(
    'should turn $code into its domain error',
    async ({ code, domainError }) => {
      rejectWith(code);

      const changing = sut.change(INPUT);

      await expect(changing).rejects.toThrow(domainError);
    },
  );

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
        body: { code: 'INVALID_PASSWORD' },
      }),
    },
    { case: 'an infrastructure error', error: new Error('connection lost') },
  ])('should propagate $case untouched', async ({ error }) => {
    vi.spyOn(auth.api, 'changePassword').mockRejectedValue(error);

    const changing = sut.change(INPUT);

    await expect(changing).rejects.toBe(error);
  });
});
