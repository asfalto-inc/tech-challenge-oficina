import { beforeEach, describe, expect, it } from 'vitest';
import { ChangePasswordUseCase } from '@/modules/authenticate/application/use-cases/change-password.use-case.js';
import { InvalidCurrentPasswordError } from '@/modules/authenticate/domain/errors/invalid-current-password.error.js';
import { FakePasswordChanger } from '../../../../../fakes/modules/authenticate/fake-password-changer.js';

const INPUT = {
  headers: { cookie: 'better-auth.session_token=session-token' },
  currentPassword: 'strong-password-123',
  newPassword: 'new-password-12345',
};

let sut: ChangePasswordUseCase;
let passwordChanger: FakePasswordChanger;

beforeEach(() => {
  passwordChanger = new FakePasswordChanger();
  sut = new ChangePasswordUseCase(passwordChanger);
});

describe('ChangePasswordUseCase', () => {
  it('should change the password and return the cookies of the new session', async () => {
    passwordChanger.sessionCookies = ['session=new; Path=/'];

    const output = await sut.execute(INPUT);

    expect(output).toEqual({ sessionCookies: ['session=new; Path=/'] });
    expect(passwordChanger.calls).toEqual([INPUT]);
  });

  it('should propagate InvalidCurrentPasswordError untouched', async () => {
    const invalidCurrentPassword = new InvalidCurrentPasswordError();
    passwordChanger.failure = invalidCurrentPassword;

    const changing = sut.execute(INPUT);

    await expect(changing).rejects.toBe(invalidCurrentPassword);
    expect(passwordChanger.calls).toEqual([]);
  });
});
