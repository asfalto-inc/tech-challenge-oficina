import { parseArgs } from 'node:util';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { AppModule } from '@/app.module.js';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { ROLES } from '@/shared/application/auth/roles.js';

const logger = new Logger('CreateManager');

async function createManager(): Promise<void> {
  const { values } = parseArgs({
    options: {
      name: { type: 'string' },
      email: { type: 'string' },
      password: { type: 'string' },
    },
  });
  const { name, email, password } = values;

  if (!name || !email || !password) {
    throw new Error(
      'Uso: pnpm auth:create-manager --name "Nome" --email gestor@oficina.com --password "uma-senha-so-sua"',
    );
  }

  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    logger: ['error', 'warn'],
  });
  app.useLogger(['error', 'warn', 'log']);

  try {
    const authService = app.get<AuthService<BetterAuth>>(AuthService);
    const { user } = await authService.api.createUser({
      body: {
        name,
        email,
        password,
        role: ROLES.manager,
        data: { emailVerified: true },
      },
    });

    logger.log(`Gestor criado: ${user.email}`);
  } finally {
    await app.close();
  }
}

createManager().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
