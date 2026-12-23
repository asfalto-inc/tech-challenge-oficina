import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Tech Challenge Oficina API')
    .setDescription('API do Tech Challenge da fase 1 da Postech FIAP')
    .setVersion('1.0')
    .build();

  const documentFactory = () => {
    const document = SwaggerModule.createDocument(app, config);
    document.paths['/docs-json'] = {
      get: {
        summary: 'Este documento OpenAPI',
        responses: { '200': { description: 'O documento' } },
      },
    };

    return document;
  };

  SwaggerModule.setup('docs', app, documentFactory);
}
