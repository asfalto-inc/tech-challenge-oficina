import {
  DomainError,
  ERROR_KIND,
} from '@/shared/domain/errors/domain-error.js';

export class PasswordAlreadySetError extends DomainError {
  readonly code = 'PASSWORD_ALREADY_SET';
  readonly kind = ERROR_KIND.INVALID_INPUT;

  constructor() {
    super('User already has a password set');
  }
}
