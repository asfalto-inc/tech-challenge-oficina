import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';

export function setupTrustProxy(app: NestExpressApplication): void {
  const trustedProxies = app
    .get(ConfigService)
    .getOrThrow<string[]>('app.trustedProxies');

  app.set('trust proxy', trustedProxies);
}
