import { Inject, Injectable } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { isAPIError } from 'better-auth/api';
import { fromNodeHeaders } from 'better-auth/node';
import type { ChangePasswordInput } from '@/modules/authenticate/application/dtos/change-password-input.js';
import type { ChangePasswordOutput } from '@/modules/authenticate/application/dtos/change-password-output.js';
import type { PasswordChanger } from '@/modules/authenticate/application/ports/password-changer.interface.js';
import { InvalidCurrentPasswordError } from '@/modules/authenticate/domain/errors/invalid-current-password.error.js';
import { PasswordNotSetError } from '@/modules/authenticate/domain/errors/password-not-set.error.js';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { BETTER_AUTH_ERROR_CODES } from '@/modules/authenticate/frameworks-drivers/better-auth/better-auth-error-codes.js';

@Injectable()
export class BetterAuthPasswordChangerAdapter implements PasswordChanger {
  constructor(
    @Inject(AuthService) private readonly authService: AuthService<BetterAuth>,
  ) {}

  async change({
    headers,
    currentPassword,
    newPassword,
  }: ChangePasswordInput): Promise<ChangePasswordOutput> {
    try {
      const result = await this.authService.api.changePassword({
        body: { currentPassword, newPassword, revokeOtherSessions: true },
        headers: fromNodeHeaders(headers),
        returnHeaders: true,
        returnStatus: false,
      });

      return { sessionCookies: result.headers.getSetCookie() };
    } catch (error) {
      throw this.toDomainError(error);
    }
  }

  private toDomainError(error: unknown): unknown {
    if (!isAPIError(error)) {
      return error;
    }

    switch (error.body?.code) {
      case BETTER_AUTH_ERROR_CODES.password.INVALID:
        return new InvalidCurrentPasswordError();
      case BETTER_AUTH_ERROR_CODES.password.NOT_SET:
        return new PasswordNotSetError();
      default:
        return error;
    }
  }
}
