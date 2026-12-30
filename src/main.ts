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
  setupTrustProxy(app);
  await setupSwagger(app);
  await app.listen(process.env.PORT ?? 3000);
}

await bootstrap();
