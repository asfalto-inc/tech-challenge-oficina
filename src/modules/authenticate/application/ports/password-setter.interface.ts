import type { SetPasswordInput } from '@/modules/authenticate/application/dtos/set-password-input.js';

export interface PasswordSetter {
  set: (input: SetPasswordInput) => Promise<void>;
}

export const PASSWORD_SETTER = Symbol('PASSWORD_SETTER');
