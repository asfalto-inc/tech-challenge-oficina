import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';
import { AuthService } from '@thallesp/nestjs-better-auth';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { HttpErrorResponseDto } from '@/shared/interface-adapters/http/dtos/http-error-response.dto.js';

type PathItem = OpenAPIObject['paths'][string];

const BETTER_AUTH_TAG = 'better-auth';

export async function setupSwagger(app: INestApplication): Promise<void> {
  const config = new DocumentBuilder()
    .setTitle('Tech Challenge Oficina API')
    .setDescription('API do Tech Challenge da fase 1 da Postech FIAP')
    .setVersion('1.0')
    .addGlobalResponse({
      status: 401,
      description: 'Sem sessão',
      type: HttpErrorResponseDto,
    })
    .build();

  const document = SwaggerModule.createDocument(app, config);
  document.paths['/docs-json'] = {
    get: {
      summary: 'Este documento OpenAPI',
      responses: { '200': { description: 'O documento' } },
    },
  };
  await addBetterAuthRoutes(app, document);

  SwaggerModule.setup('docs', app, document);
}

async function addBetterAuthRoutes(
  app: INestApplication,
  document: OpenAPIObject,
): Promise<void> {
  const { api, options } =
    app.get<AuthService<BetterAuth>>(AuthService).instance;
  const authDocument = await api.generateOpenAPISchema();

  for (const [path, pathItem] of Object.entries(authDocument.paths)) {
    document.paths[`${options.basePath}${path}`] = asBetterAuthPathItem(
      pathItem as PathItem,
    );
  }
  document.components = {
    ...document.components,
    schemas: {
      ...authDocument.components.schemas,
      ...document.components?.schemas,
    },
  };
  document.tags = [
    ...(document.tags ?? []),
    ...authDocument.tags.map((tag) => ({
      ...tag,
      name: betterAuthTag(tag.name),
    })),
  ];
}

function asBetterAuthPathItem(pathItem: PathItem): PathItem {
  return Object.fromEntries(
    Object.entries(pathItem).map(([method, operation]) => {
      const {
        security: _bearerAuth,
        tags = [],
        ...rest
      } = operation as { security?: unknown; tags?: string[] };

      return [method, { ...rest, tags: tags.map(betterAuthTag) }];
    }),
  );
}

function betterAuthTag(tag: string): string {
  return tag === 'Default'
    ? BETTER_AUTH_TAG
    : `${BETTER_AUTH_TAG}/${tag.toLowerCase()}`;
}
