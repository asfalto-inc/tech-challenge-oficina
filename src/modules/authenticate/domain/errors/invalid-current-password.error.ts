import {
  DomainError,
  ERROR_KIND,
} from '@/shared/domain/errors/domain-error.js';

export class InvalidCurrentPasswordError extends DomainError {
  readonly code = 'INVALID_CURRENT_PASSWORD';
  readonly kind = ERROR_KIND.INVALID_INPUT;

  constructor() {
    super('Current password is invalid');
  }
}
