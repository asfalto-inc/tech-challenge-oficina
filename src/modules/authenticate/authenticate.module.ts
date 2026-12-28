// src/modules/authenticate/authenticate.module.ts
import { Module } from '@nestjs/common';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { BetterAuthOptionsFactory } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { PasswordHasherModule } from '@/modules/authenticate/frameworks-drivers/crypto/password-hasher.module.js';
import { ProfileController } from '@/modules/authenticate/interface-adapters/controllers/profile.controller.js';
import { SharedModule } from '@/shared/shared.module.js';

@Module({
  imports: [
    AuthModule.forRootAsync({
      imports: [SharedModule, PasswordHasherModule],
      useClass: BetterAuthOptionsFactory,
    }),
  ],
  controllers: [ProfileController],
})
export class AuthenticateModule {}
