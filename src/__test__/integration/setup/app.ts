import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { inject, vi } from 'vitest';
import { setupSwagger } from '@/configuration/swagger.js';
import { EMAIL_SENDER } from '@/shared/application/email/email-sender.interface.js';
import { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js';
import { FakeEmailSender } from '../../fakes/shared/fake-email-sender.js';

export const APP_ORIGIN = 'http://localhost:3000';

export type TestApp = {
  app: INestApplication;
  baseUrl: string;
  emailSender: FakeEmailSender;
  prismaService: PrismaService;
};

export async function startApp(
  env: Record<string, string> = {},
): Promise<TestApp> {
  stubAppEnv(env);
  const { AppModule } = await import('@/app.module.js');
  const emailSender = new FakeEmailSender();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(EMAIL_SENDER)
    .useValue(emailSender)
    .compile();
  const app = moduleRef.createNestApplication({
    bodyParser: false,
    logger: false,
  });
  setupSwagger(app);
  await app.listen(0);

  return {
    app,
    baseUrl: await app.getUrl(),
    emailSender,
    prismaService: app.get(PrismaService),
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
