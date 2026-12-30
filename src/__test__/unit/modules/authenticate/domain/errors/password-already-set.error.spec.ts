import { describe, expect, it } from 'vitest';
import { PasswordAlreadySetError } from '@/modules/authenticate/domain/errors/password-already-set.error.js';
import { DomainError } from '@/shared/domain/errors/domain-error.js';

describe('PasswordAlreadySetError', () => {
  it('should be an invalid input domain error with its code and message', () => {
    const error = new PasswordAlreadySetError();

    expect(error).toBeInstanceOf(DomainError);
    expect({
      name: error.name,
      code: error.code,
      kind: error.kind,
      message: error.message,
    }).toStrictEqual({
      name: 'PasswordAlreadySetError',
      code: 'PASSWORD_ALREADY_SET',
      kind: 'INVALID_INPUT',
      message: 'User already has a password set',
    });
  });
});
