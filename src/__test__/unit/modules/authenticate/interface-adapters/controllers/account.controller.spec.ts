import { beforeEach, describe, expect, it } from 'vitest';
import { ChangePasswordUseCase } from '@/modules/authenticate/application/use-cases/change-password.use-case.js';
import { SetPasswordUseCase } from '@/modules/authenticate/application/use-cases/set-password.use-case.js';
import { InvalidCurrentPasswordError } from '@/modules/authenticate/domain/errors/invalid-current-password.error.js';
import { PasswordAlreadySetError } from '@/modules/authenticate/domain/errors/password-already-set.error.js';
import { AccountController } from '@/modules/authenticate/interface-adapters/controllers/account.controller.js';
import { FakePasswordChanger } from '../../../../../fakes/modules/authenticate/fake-password-changer.js';
import { FakePasswordSetter } from '../../../../../fakes/modules/authenticate/fake-password-setter.js';

const HEADERS = { cookie: 'better-auth.session_token=session-token' };
const CHANGE_PASSWORD_BODY = {
  currentPassword: 'strong-password-123',
  newPassword: 'new-password-12345',
};

class CapturedResponse {
  headers: Record<string, unknown> = {};

  setHeader(name: string, value: number | string | readonly string[]): this {
    this.headers[name] = value;

    return this;
  }
}

let sut: AccountController;
let passwordSetter: FakePasswordSetter;
let passwordChanger: FakePasswordChanger;
let response: CapturedResponse;

beforeEach(() => {
  passwordSetter = new FakePasswordSetter();
  passwordChanger = new FakePasswordChanger();
  response = new CapturedResponse();
  sut = new AccountController(
    new SetPasswordUseCase(passwordSetter),
    new ChangePasswordUseCase(passwordChanger),
  );
});

describe('AccountController', () => {
  it('should set the password with the headers of the request', async () => {
    await sut.setPassword(HEADERS, { password: 'strong-password-123' });

    expect(passwordSetter.calls).toEqual([
      { headers: HEADERS, password: 'strong-password-123' },
    ]);
  });

  it('should let PasswordAlreadySetError reach the exception filter', async () => {
    passwordSetter.failure = new PasswordAlreadySetError();

    const setting = sut.setPassword(HEADERS, {
      password: 'strong-password-123',
    });

    await expect(setting).rejects.toThrow(PasswordAlreadySetError);
    expect(passwordSetter.calls).toEqual([]);
  });

  it('should change the password and send the cookie of the new session', async () => {
    passwordChanger.sessionCookies = ['session=new; Path=/; HttpOnly'];

    await sut.changePassword(HEADERS, CHANGE_PASSWORD_BODY, response);

    expect(passwordChanger.calls).toEqual([
      { headers: HEADERS, ...CHANGE_PASSWORD_BODY },
    ]);
    expect(response.headers).toEqual({
      'Set-Cookie': ['session=new; Path=/; HttpOnly'],
    });
  });

  it('should let InvalidCurrentPasswordError reach the filter without a new cookie', async () => {
    passwordChanger.failure = new InvalidCurrentPasswordError();

    const changing = sut.changePassword(
      HEADERS,
      CHANGE_PASSWORD_BODY,
      response,
    );

    await expect(changing).rejects.toThrow(InvalidCurrentPasswordError);
    expect(response.headers).toEqual({});
  });
});
