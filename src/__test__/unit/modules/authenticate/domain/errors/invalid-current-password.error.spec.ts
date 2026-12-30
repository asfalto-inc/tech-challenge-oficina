import { describe, expect, it } from 'vitest';
import { InvalidCurrentPasswordError } from '@/modules/authenticate/domain/errors/invalid-current-password.error.js';
import { DomainError } from '@/shared/domain/errors/domain-error.js';

describe('InvalidCurrentPasswordError', () => {
  it('should be an invalid input domain error with its code and message', () => {
    const error = new InvalidCurrentPasswordError();

    expect(error).toBeInstanceOf(DomainError);
    expect({
      name: error.name,
      code: error.code,
      kind: error.kind,
      message: error.message,
    }).toStrictEqual({
      name: 'InvalidCurrentPasswordError',
      code: 'INVALID_CURRENT_PASSWORD',
      kind: 'INVALID_INPUT',
      message: 'Current password is invalid',
    });
  });
});
