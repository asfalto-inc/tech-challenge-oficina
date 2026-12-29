import type { INestApplication, Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { inject, type MockInstance, vi } from 'vitest';
import { setupSwagger } from '@/configuration/swagger.js';
import { setupTrustProxy } from '@/configuration/trust-proxy.js';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { EMAIL_SENDER } from '@/shared/application/email/email-sender.interface.js';
import { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js';
import { FakeEmailSender } from '../../fakes/shared/fake-email-sender.js';

export const APP_ORIGIN = 'http://localhost:3000';

export type TestApp = {
  app: INestApplication;
  backgroundTasks: MockInstance<(task: Promise<unknown>) => void>;
  baseUrl: string;
  emailSender: FakeEmailSender;
  orm: PrismaService['db']['orm'];
  prismaService: PrismaService;
};

export async function startApp(
  env: Record<string, string> = {},
  controllers: Type[] = [],
): Promise<TestApp> {
  stubAppEnv(env);
  const { AppModule } = await import('@/app.module.js');
  const emailSender = new FakeEmailSender();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers,
  })
    .overrideProvider(EMAIL_SENDER)
    .useValue(emailSender)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    logger: false,
  });
  setupTrustProxy(app);
  await setupSwagger(app);
  await app.listen(0);

  const { options } = app.get<AuthService<BetterAuth>>(AuthService).instance;
  const prismaService = app.get(PrismaService);

  return {
    app,
    backgroundTasks: vi.spyOn(options.advanced.backgroundTasks, 'handler'),
    baseUrl: await app.getUrl(),
    emailSender,
    orm: prismaService.db.orm,
    prismaService,
  };
}

export async function stopApp({ app }: TestApp): Promise<void> {
  await app.close();
  vi.unstubAllEnvs();
}

function stubAppEnv(env: Record<string, string>): void {
  const appEnv = {
    NODE_ENV: 'test',
    PORT: '0',
    DATABASE_URL: inject('databaseUrl'),
    POSTGRES_USER: 'test',
    POSTGRES_PASSWORD: 'test',
    POSTGRES_DB: 'test',
    BETTER_AUTH_SECRET: 'integration-better-auth-secret-0123',
    BETTER_AUTH_URL: APP_ORIGIN,
    PASSWORD_PEPPER: 'integration-password-pepper-01234',
    EMAIL_FROM: 'Oficina <nao-responda@oficina.com.br>',
    SMTP_HOST: 'smtp.invalid',
    SMTP_USER: 'test',
    SMTP_PASSWORD: 'test',
    ...env,
  };

  for (const [variable, value] of Object.entries(appEnv)) {
    vi.stubEnv(variable, value);
  }
}
