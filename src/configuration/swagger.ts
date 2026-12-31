import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { HttpErrorResponseDto } from '@/shared/interface-adapters/http/dtos/http-error-response.dto.js';

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Tech Challenge Oficina API')
    .setDescription('API do Tech Challenge da fase 1 da Postech FIAP')
    .setVersion('1.0')
    .addCookieAuth(
      'better-auth.session_token',
      {
        type: 'apiKey',
        description:
          'Para o navegador. O login grava o JWT e o refresh token em cookies HttpOnly, e o navegador os envia sozinho: não precisa preencher aqui',
      },
      'cookies',
    )
    .addBearerAuth(
      {
        type: 'http',
        description:
          'Para quem não usa cookie, como um app em React Native. É o JWT de GET /api/auth/token e vale 15 minutos',
      },
      'accessToken',
    )
    .addSecurityRequirements('cookies')
    .addSecurityRequirements('accessToken')
    .addGlobalResponse({
      status: 401,
      description: 'Não autenticado',
      type: HttpErrorResponseDto,
    })
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('docs', app, document, {
    explorer: true,
    swaggerOptions: {
      urls: [
        { url: '/api/auth/open-api/generate-schema', name: 'Login e usuários' },
        { url: '/docs-json', name: 'Oficina' },
      ],
    },
  });
}
