import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { PASSWORD_CHANGER } from '@/modules/authenticate/application/ports/password-changer.interface.js';
import { PASSWORD_SETTER } from '@/modules/authenticate/application/ports/password-setter.interface.js';
import { ChangePasswordUseCase } from '@/modules/authenticate/application/use-cases/change-password.use-case.js';
import { SetPasswordUseCase } from '@/modules/authenticate/application/use-cases/set-password.use-case.js';
import { BetterAuthOptionsFactory } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { BetterAuthPermissionCheckerAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/better-auth-permission-checker.adapter.js';
import { BetterAuthPasswordChangerAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/better-auth-password-changer.adapter.js';
import { BetterAuthPasswordSetterAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/better-auth-password-setter.adapter.js';
import { BetterAuthSessionReaderAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/better-auth-session-reader.adapter.js';
import { PasswordHasherModule } from '@/modules/authenticate/frameworks-drivers/crypto/password-hasher.module.js';
import { accountThrottlerOptions } from '@/modules/authenticate/frameworks-drivers/throttler/account-throttler.options.js';
import { AccountController } from '@/modules/authenticate/interface-adapters/controllers/account.controller.js';
import { PERMISSION_CHECKER } from '@/shared/application/auth/permission-checker.interface.js';
import { SESSION_READER } from '@/shared/application/auth/session-reader.interface.js';
import { AuthGuard } from '@/shared/interface-adapters/auth/auth.guard.js';
import { PermissionsGuard } from '@/shared/interface-adapters/auth/permissions.guard.js';
import { SharedModule } from '@/shared/shared.module.js';

@Module({
  imports: [
    AuthModule.forRootAsync({
      imports: [SharedModule, PasswordHasherModule],
      useClass: BetterAuthOptionsFactory,
      disableGlobalAuthGuard: true,
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        accountThrottlerOptions(config.getOrThrow<string>('app.env')),
    }),
  ],
  controllers: [AccountController],
  providers: [
    { provide: SESSION_READER, useClass: BetterAuthSessionReaderAdapter },
    {
      provide: PERMISSION_CHECKER,
      useClass: BetterAuthPermissionCheckerAdapter,
    },
    { provide: PASSWORD_SETTER, useClass: BetterAuthPasswordSetterAdapter },
    { provide: PASSWORD_CHANGER, useClass: BetterAuthPasswordChangerAdapter },
    ChangePasswordUseCase,
    SetPasswordUseCase,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AuthenticateModule {}
