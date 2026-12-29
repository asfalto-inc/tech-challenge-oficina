import { Inject, Injectable } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { isAPIError } from 'better-auth/api';
import { fromNodeHeaders } from 'better-auth/node';
import type { SetPasswordInput } from '@/modules/authenticate/application/dtos/set-password-input.js';
import type { PasswordSetter } from '@/modules/authenticate/application/ports/password-setter.interface.js';
import { PasswordAlreadySetError } from '@/modules/authenticate/domain/errors/password-already-set.error.js';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { BETTER_AUTH_ERROR_CODES } from '@/modules/authenticate/frameworks-drivers/better-auth/better-auth-error-codes.js';

@Injectable()
export class BetterAuthPasswordSetterAdapter implements PasswordSetter {
  constructor(
    @Inject(AuthService) private readonly authService: AuthService<BetterAuth>,
  ) {}

  async set({ headers, password }: SetPasswordInput): Promise<void> {
    try {
      await this.authService.api.setPassword({
        body: { newPassword: password },
        headers: fromNodeHeaders(headers),
      });
    } catch (error) {
      if (
        isAPIError(error) &&
        error.body?.code === BETTER_AUTH_ERROR_CODES.password.ALREADY_SET
      ) {
        throw new PasswordAlreadySetError();
      }

      throw error;
    }
  }
}
