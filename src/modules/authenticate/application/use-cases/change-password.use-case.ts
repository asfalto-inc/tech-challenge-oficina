import { Inject, Injectable } from '@nestjs/common';
import type { ChangePasswordInput } from '@/modules/authenticate/application/dtos/change-password-input.js';
import type { ChangePasswordOutput } from '@/modules/authenticate/application/dtos/change-password-output.js';
import {
  PASSWORD_CHANGER,
  type PasswordChanger,
} from '@/modules/authenticate/application/ports/password-changer.interface.js';

@Injectable()
export class ChangePasswordUseCase {
  constructor(
    @Inject(PASSWORD_CHANGER) private readonly passwordChanger: PasswordChanger,
  ) {}

  async execute(input: ChangePasswordInput): Promise<ChangePasswordOutput> {
    return await this.passwordChanger.change(input);
  }
}
