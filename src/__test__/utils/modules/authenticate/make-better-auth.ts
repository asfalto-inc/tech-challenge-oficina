import { ConfigService } from '@nestjs/config';
import {
  type BetterAuth,
  BetterAuthOptionsFactory,
} from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import type { EmailSender } from '@/shared/application/email/email-sender.interface.js';
import type { ErrorReporter } from '@/shared/application/monitoring/error-reporter.interface.js';
import { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js';
import { FakePasswordHasher } from '../../../fakes/modules/authenticate/fake-password-hasher.js';
import { FakeEmailSender } from '../../../fakes/shared/fake-email-sender.js';
import { FakeErrorReporter } from '../../../fakes/shared/fake-error-reporter.js';

type BetterAuthOptionsFactoryOverrides = {
  config?: Record<string, unknown>;
  prisma?: PrismaService;
  emailSender?: EmailSender;
  errorReporter?: ErrorReporter;
};

export const BETTER_AUTH_CONFIG = {
  app: { env: 'test' },
  auth: { secret: 's'.repeat(32), url: 'http://localhost:3000' },
  database: { url: 'postgresql://oficina:oficina@localhost:5436/oficina' },
};

export function makeUnconnectedPrismaService(): PrismaService {
  return new PrismaService(new ConfigService(BETTER_AUTH_CONFIG));
}

export function makeBetterAuthOptionsFactory({
  config = BETTER_AUTH_CONFIG,
  prisma = makeUnconnectedPrismaService(),
  emailSender = new FakeEmailSender(),
  errorReporter = new FakeErrorReporter(),
}: BetterAuthOptionsFactoryOverrides = {}): BetterAuthOptionsFactory {
  return new BetterAuthOptionsFactory(
    prisma,
    new ConfigService(config),
    new FakePasswordHasher(),
    emailSender,
    errorReporter,
  );
}

export function makeBetterAuth(): BetterAuth {
  return makeBetterAuthOptionsFactory().create().auth;
}
