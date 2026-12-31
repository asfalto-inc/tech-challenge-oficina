import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { admin as adminPlugin } from 'better-auth/plugins/admin';
import { bearer } from 'better-auth/plugins/bearer';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { haveIBeenPwned } from 'better-auth/plugins/haveibeenpwned';
import { jwt } from 'better-auth/plugins/jwt';
import { openAPI } from 'better-auth/plugins/open-api';
import { prismaAdapter } from '@prisma/orm-better-auth';
import {
  PASSWORD_HASHER,
  type PasswordHasher,
} from '@/modules/authenticate/application/ports/password-hasher.interface.js';
import { ROLES } from '@/shared/application/auth/roles.js';
import {
  EMAIL_SENDER,
  type EmailSender,
} from '@/shared/application/email/email-sender.interface.js';
import {
  ERROR_REPORTER,
  type ErrorReporter,
} from '@/shared/application/monitoring/error-reporter.interface.js';
import { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js';
import {
  ac,
  roles,
} from '@/modules/authenticate/frameworks-drivers/better-auth/options/permissions.js';
import {
  CLIENT_IP_HEADER,
  clientIpMiddleware,
} from '@/modules/authenticate/frameworks-drivers/better-auth/options/client-ip.middleware.js';
import { DISABLED_PATHS } from '@/modules/authenticate/frameworks-drivers/better-auth/options/disabled-paths.js';
import { hooks } from '@/modules/authenticate/frameworks-drivers/better-auth/options/hooks.js';
import { toRole } from '@/modules/authenticate/frameworks-drivers/better-auth/options/to-role.js';

const OTP_SUBJECTS = {
  'sign-in': 'Seu código de acesso',
  'email-verification': 'Confirme seu e-mail',
  'forget-password': 'Redefinição de senha',
  'change-email': 'Confirme o novo e-mail',
} as const;

type OtpType = keyof typeof OTP_SUBJECTS;

const JWT_COOKIE_MAX_AGE_SECONDS = 5 * 60;
const FRESH_SESSION_MAX_AGE_SECONDS = 15 * 60;

@Injectable()
export class BetterAuthOptionsFactory {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
    @Inject(EMAIL_SENDER) private readonly emailSender: EmailSender,
    @Inject(ERROR_REPORTER) private readonly errorReporter: ErrorReporter,
  ) {}

  create() {
    return {
      auth: betterAuth({
        secret: this.config.getOrThrow<string>('auth.secret'),
        baseURL: this.config.getOrThrow<string>('auth.url'),
        basePath: '/api/auth',
        database: this.database(),
        session: this.session(),
        hooks,
        rateLimit: this.rateLimit(),
        advanced: this.advanced(),
        emailAndPassword: this.emailAndPassword(),
        disabledPaths: DISABLED_PATHS,
        plugins: [
          this.emailOtp(),
          this.accessControl(),
          openAPI({ disableDefaultReference: true }),
          this.accessToken(),
          this.refreshToken(),
          this.leakedPasswordCheck(),
        ],
      }),
      middleware: clientIpMiddleware,
    };
  }

  private database() {
    return prismaAdapter(this.prisma.db, { transaction: true });
  }

  private session() {
    return {
      disableSessionRefresh: true,
      freshAge: FRESH_SESSION_MAX_AGE_SECONDS,
      cookieCache: {
        enabled: true,
        strategy: 'jwt',
        maxAge: JWT_COOKIE_MAX_AGE_SECONDS,
      },
    } satisfies BetterAuthOptions['session'];
  }

  private rateLimit() {
    return {
      enabled: this.config.getOrThrow<string>('app.env') !== 'test',
    } satisfies BetterAuthOptions['rateLimit'];
  }

  private advanced() {
    return {
      database: { generateId: 'uuid' },
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
      backgroundTasks: {
        handler: (task) => {
          void task;
        },
      },
    } satisfies BetterAuthOptions['advanced'];
  }

  private emailAndPassword() {
    return {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      password: {
        hash: (password) => this.passwordHasher.hash(password),
        verify: ({ hash, password }) =>
          this.passwordHasher.verify(password, hash),
      },
    } satisfies BetterAuthOptions['emailAndPassword'];
  }

  private emailOtp() {
    return emailOTP({
      storeOTP: 'hashed',
      disableSignUp: true,
      overrideDefaultEmailVerification: true,
      sendVerificationOTP: (data) => this.sendOtp(data),
    });
  }

  private accessControl() {
    return adminPlugin({
      ac,
      roles,
      defaultRole: ROLES.customer,
      adminRoles: [ROLES.manager],
    });
  }

  private accessToken() {
    return jwt({
      disableSettingJwtHeader: true,
      jwt: { definePayload: ({ user }) => ({ role: toRole(user['role']) }) },
    });
  }

  private refreshToken() {
    return bearer({ requireSignature: true });
  }

  private leakedPasswordCheck() {
    return haveIBeenPwned({
      enabled: this.config.getOrThrow<string>('app.env') !== 'test',
    });
  }

  private async sendOtp({
    email,
    otp,
    type,
  }: {
    email: string;
    otp: string;
    type: OtpType;
  }): Promise<void> {
    try {
      await this.emailSender.send({
        to: email,
        subject: OTP_SUBJECTS[type],
        text: `Seu código: ${otp}`,
      });
    } catch (error) {
      this.errorReporter.report(error, { email, type });
    }
  }
}

export type BetterAuth = ReturnType<BetterAuthOptionsFactory['create']>['auth'];
