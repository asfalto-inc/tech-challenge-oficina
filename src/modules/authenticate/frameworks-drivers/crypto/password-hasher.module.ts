import { Module } from '@nestjs/common';
import { PASSWORD_HASHER } from '@/modules/authenticate/application/ports/password-hasher.interface.js';
import { Argon2PasswordHasherAdapter } from '@/modules/authenticate/frameworks-drivers/crypto/argon2-password-hasher.adapter.js';

@Module({
  providers: [
    { provide: PASSWORD_HASHER, useClass: Argon2PasswordHasherAdapter },
  ],
  exports: [PASSWORD_HASHER],
})
export class PasswordHasherModule {}
