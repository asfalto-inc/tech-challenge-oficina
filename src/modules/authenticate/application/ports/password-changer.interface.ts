import type { ChangePasswordInput } from '@/modules/authenticate/application/dtos/change-password-input.js';
import type { ChangePasswordOutput } from '@/modules/authenticate/application/dtos/change-password-output.js';

export interface PasswordChanger {
  change: (input: ChangePasswordInput) => Promise<ChangePasswordOutput>;
}

export const PASSWORD_CHANGER = Symbol('PASSWORD_CHANGER');
