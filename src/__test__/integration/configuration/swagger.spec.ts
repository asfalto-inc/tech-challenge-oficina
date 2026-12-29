import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, stopApp, type TestApp } from '../setup/app.js';

type OpenApiOperation = { responses: Record<string, unknown> };

type OpenApiDocument = {
  paths: Record<string, Record<string, OpenApiOperation>>;
  components: { schemas: Record<string, unknown> };
};

const SESSION_REQUIRED_RESPONSE = {
  description: 'Sem sessão',
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/HttpErrorResponseDto' },
    },
  },
};

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp();
});

afterAll(async () => {
  await stopApp(testApp);
});

async function fetchDocument(): Promise<OpenApiDocument> {
  const response = await fetch(`${testApp.baseUrl}/docs-json`);

  return (await response.json()) as OpenApiDocument;
}

describe('setupSwagger', () => {
  it('should serve the OpenAPI document with the API info and its own route', async () => {
    const response = await fetch(`${testApp.baseUrl}/docs-json`);
    const document: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(document).toMatchObject({
      openapi: expect.stringMatching(/^3\./),
      info: { title: 'Tech Challenge Oficina API', version: '1.0' },
      paths: { '/docs-json': { get: expect.any(Object) } },
    });
  });

  it('should serve the Swagger UI at /docs', async () => {
    const response = await fetch(`${testApp.baseUrl}/docs`);
    const page = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/text\/html/);
    expect(page).toContain('swagger-ui');
  });

  it('should document the 401 with the HTTP error body on every API operation', async () => {
    const document = await fetchDocument();
    const apiOperations = Object.entries(document.paths)
      .filter(([path]) => path !== '/docs-json')
      .flatMap(([, operations]) => Object.values(operations));

    const unauthorizedResponses = apiOperations.map(
      (operation) => operation.responses['401'],
    );

    expect(apiOperations.length).toBeGreaterThan(0);
    expect(unauthorizedResponses).toEqual(
      apiOperations.map(() => SESSION_REQUIRED_RESPONSE),
    );
    expect(document.components.schemas['HttpErrorResponseDto']).toMatchObject({
      properties: {
        statusCode: { type: 'number' },
        message: { oneOf: [{ type: 'string' }, { type: 'array' }] },
        error: { type: 'string' },
      },
      required: ['statusCode', 'message'],
    });
  });
});
