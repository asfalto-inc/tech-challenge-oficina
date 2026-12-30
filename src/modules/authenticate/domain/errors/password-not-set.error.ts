import {
  DomainError,
  ERROR_KIND,
} from '@/shared/domain/errors/domain-error.js';

export class PasswordNotSetError extends DomainError {
  readonly code = 'PASSWORD_NOT_SET';
  readonly kind = ERROR_KIND.INVALID_INPUT;

  constructor() {
    super('User has no password set');
  }
}
