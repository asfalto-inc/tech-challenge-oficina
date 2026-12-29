import { Inject, Injectable } from '@nestjs/common';
import type { SetPasswordInput } from '@/modules/authenticate/application/dtos/set-password-input.js';
import {
  PASSWORD_SETTER,
  type PasswordSetter,
} from '@/modules/authenticate/application/ports/password-setter.interface.js';

@Injectable()
export class SetPasswordUseCase {
  constructor(
    @Inject(PASSWORD_SETTER) private readonly passwordSetter: PasswordSetter,
  ) {}

  async execute(input: SetPasswordInput): Promise<void> {
    await this.passwordSetter.set(input);
  }
}
