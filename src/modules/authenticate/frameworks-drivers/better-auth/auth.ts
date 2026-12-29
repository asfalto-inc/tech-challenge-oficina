import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { admin as adminPlugin, emailOTP, openAPI } from 'better-auth/plugins';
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
} from '@/modules/authenticate/frameworks-drivers/better-auth/permissions.js';
import {
  CLIENT_IP_HEADER,
  clientIpMiddleware,
} from '@/modules/authenticate/frameworks-drivers/better-auth/client-ip.middleware.js';
import { DISABLED_PATHS } from '@/modules/authenticate/frameworks-drivers/better-auth/disabled-paths.js';

const OTP_SUBJECTS = {
  'sign-in': 'Seu código de acesso',
  'email-verification': 'Confirme seu e-mail',
  'forget-password': 'Redefinição de senha',
  'change-email': 'Confirme o novo e-mail',
} as const;

type OtpType = keyof typeof OTP_SUBJECTS;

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
        rateLimit: this.rateLimit(),
        advanced: this.advanced(),
        emailAndPassword: this.emailAndPassword(),
        disabledPaths: DISABLED_PATHS,
        plugins: [
          this.emailOtp(),
          this.accessControl(),
          openAPI({ disableDefaultReference: true }),
        ],
      }),
      middleware: clientIpMiddleware,
    };
  }

  private database() {
    return prismaAdapter(this.prisma, { provider: 'postgresql' });
  }

  private rateLimit() {
    return {
      enabled: this.config.getOrThrow<string>('app.env') !== 'test',
    } satisfies BetterAuthOptions['rateLimit'];
  }

  private advanced() {
    return {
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
