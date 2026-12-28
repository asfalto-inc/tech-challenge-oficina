import type { Request } from 'express';
import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { PasswordAlreadySetError } from '@/modules/authenticate/domain/errors/password-already-set.error.js';
import { ProfileController } from '@/modules/authenticate/interface-adapters/controllers/profile.controller.js';
import { FakePasswordSetter } from '../../../../../fakes/modules/authenticate/fake-password-setter.js';
import { makeAuthenticatedUser } from '../../../../../utils/shared/make-authenticated-user.js';

const REQUEST = {
  headers: { cookie: 'better-auth.session_token=session-token' },
} as Request;

let sut: ProfileController;
let passwordSetter: FakePasswordSetter;

beforeEach(() => {
  passwordSetter = new FakePasswordSetter();
  sut = new ProfileController(passwordSetter);
});

describe('ProfileController', () => {
  it('should return only the profile fields of the current user', () => {
    const user = makeAuthenticatedUser({ role: 'employee' });
    const userWithExtraField = { ...user, extra: 'not part of the profile' };

    const profile = sut.profile(userWithExtraField);

    expect(profile).toStrictEqual(user);
  });

  it('should set the password with the headers of the request', async () => {
    await sut.setPassword(REQUEST, { password: 'strong-password-123' });

    expect(passwordSetter.calls).toEqual([
      { headers: REQUEST.headers, password: 'strong-password-123' },
    ]);
  });

  it('should answer 400 with the code when the user already has a password', async () => {
    passwordSetter.failure = new PasswordAlreadySetError();

    const setting = sut.setPassword(REQUEST, {
      password: 'strong-password-123',
    });

    await expect(setting).rejects.toThrow(BadRequestException);
    await expect(setting).rejects.toMatchObject({
      response: {
        code: 'PASSWORD_ALREADY_SET',
        message: 'User already has a password set',
      },
    });
  });

  it('should propagate any other error untouched', async () => {
    const connectionLost = new Error('connection lost');
    passwordSetter.failure = connectionLost;

    const setting = sut.setPassword(REQUEST, {
      password: 'strong-password-123',
    });

    await expect(setting).rejects.toBe(connectionLost);
  });
});
