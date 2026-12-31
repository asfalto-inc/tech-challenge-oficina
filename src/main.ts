import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, ObserveInstrument } from './app.module.js';
import { setupSwagger } from './configuration/swagger.js';
import { setupTrustProxy } from './configuration/trust-proxy.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
    bodyParser: false,
  });
  app.enableCsrfProtection();
  setupTrustProxy(app);
  await setupSwagger(app);
  await app.listen(app.get(ConfigService).getOrThrow<number>('app.port'));
}

await bootstrap();
