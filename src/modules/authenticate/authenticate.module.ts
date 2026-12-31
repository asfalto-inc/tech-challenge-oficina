import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { BetterAuthOptionsFactory } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { BetterAuthAccessTokenVerifierAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/adapters/better-auth-access-token-verifier.adapter.js';
import { BetterAuthPermissionCheckerAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/adapters/better-auth-permission-checker.adapter.js';
import { BetterAuthSessionReaderAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/adapters/better-auth-session-reader.adapter.js';
import { PasswordHasherModule } from '@/modules/authenticate/frameworks-drivers/crypto/password-hasher.module.js';
import { ACCESS_TOKEN_VERIFIER } from '@/shared/application/auth/access-token-verifier.interface.js';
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
  ],
  providers: [
    {
      provide: ACCESS_TOKEN_VERIFIER,
      useClass: BetterAuthAccessTokenVerifierAdapter,
    },
    { provide: SESSION_READER, useClass: BetterAuthSessionReaderAdapter },
    {
      provide: PERMISSION_CHECKER,
      useClass: BetterAuthPermissionCheckerAdapter,
    },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AuthenticateModule {}
