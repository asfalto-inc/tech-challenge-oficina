import { beforeEach, describe, expect, it } from 'vitest';
import { SetPasswordUseCase } from '@/modules/authenticate/application/use-cases/set-password.use-case.js';
import { PasswordAlreadySetError } from '@/modules/authenticate/domain/errors/password-already-set.error.js';
import { FakePasswordSetter } from '../../../../../fakes/modules/authenticate/fake-password-setter.js';

const HEADERS = { cookie: 'better-auth.session_token=session-token' };

let sut: SetPasswordUseCase;
let passwordSetter: FakePasswordSetter;

beforeEach(() => {
  passwordSetter = new FakePasswordSetter();
  sut = new SetPasswordUseCase(passwordSetter);
});

describe('SetPasswordUseCase', () => {
  it('should set the password for the session in the headers', async () => {
    await sut.execute({ headers: HEADERS, password: 'strong-password-123' });

    expect(passwordSetter.calls).toEqual([
      { headers: HEADERS, password: 'strong-password-123' },
    ]);
  });

  it('should propagate PasswordAlreadySetError untouched', async () => {
    const passwordAlreadySet = new PasswordAlreadySetError();
    passwordSetter.failure = passwordAlreadySet;

    const setting = sut.execute({
      headers: HEADERS,
      password: 'strong-password-123',
    });

    await expect(setting).rejects.toBe(passwordAlreadySet);
    expect(passwordSetter.calls).toEqual([]);
  });
});
