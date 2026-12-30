import { describe, expect, it } from 'vitest';
import { PasswordNotSetError } from '@/modules/authenticate/domain/errors/password-not-set.error.js';
import { DomainError } from '@/shared/domain/errors/domain-error.js';

describe('PasswordNotSetError', () => {
  it('should be an invalid input domain error with its code and message', () => {
    const error = new PasswordNotSetError();

    expect(error).toBeInstanceOf(DomainError);
    expect({
      name: error.name,
      code: error.code,
      kind: error.kind,
      message: error.message,
    }).toStrictEqual({
      name: 'PasswordNotSetError',
      code: 'PASSWORD_NOT_SET',
      kind: 'INVALID_INPUT',
      message: 'User has no password set',
    });
  });
});
