import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, stopApp, type TestApp } from '../setup/app.js';

type OpenApiOperation = {
  responses: Record<string, unknown>;
  security?: unknown;
  tags?: string[];
};

type OpenApiDocument = {
  paths: Record<string, Record<string, OpenApiOperation>>;
  components: { schemas: Record<string, unknown> };
  tags: { name: string }[];
};

const BETTER_AUTH_PREFIX = '/api/auth/';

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

  it('should document the 401 with the HTTP error body on every route of the Nest controllers', async () => {
    const document = await fetchDocument();
    const apiOperations = Object.entries(document.paths)
      .filter(
        ([path]) =>
          path !== '/docs-json' && !path.startsWith(BETTER_AUTH_PREFIX),
      )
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

  it('should document the Better Auth routes under /api/auth, grouped by plugin', async () => {
    const document = await fetchDocument();

    const tagsOf = (path: string) => document.paths[path]?.['post']?.tags;

    expect({
      signIn: tagsOf('/api/auth/sign-in/email'),
      sendCode: tagsOf('/api/auth/email-otp/send-verification-otp'),
      createUser: tagsOf('/api/auth/admin/create-user'),
    }).toStrictEqual({
      signIn: ['better-auth'],
      sendCode: ['better-auth/email-otp'],
      createUser: ['better-auth/admin'],
    });
    expect(document.tags.map((tag) => tag.name)).toEqual(
      expect.arrayContaining(['better-auth']),
    );
    expect(document.components.schemas).toHaveProperty('User');
  });

  it('should document every route the roles use, and only those', async () => {
    const document = await fetchDocument();

    const documentedRoutes = Object.entries(document.paths)
      .flatMap(([path, operations]) =>
        Object.keys(operations).map(
          (method) => `${method.toUpperCase()} ${path}`,
        ),
      )
      .sort();

    expect(documentedRoutes).toEqual(
      [
        'GET /api/auth/admin/get-user',
        'GET /api/auth/admin/list-users',
        'GET /api/auth/get-session',
        'GET /api/auth/ok',
        'POST /api/auth/admin/ban-user',
        'POST /api/auth/admin/create-user',
        'POST /api/auth/admin/impersonate-user',
        'POST /api/auth/admin/list-user-sessions',
        'POST /api/auth/admin/remove-user',
        'POST /api/auth/admin/revoke-user-session',
        'POST /api/auth/admin/revoke-user-sessions',
        'POST /api/auth/admin/set-role',
        'POST /api/auth/admin/set-user-password',
        'POST /api/auth/admin/stop-impersonating',
        'POST /api/auth/admin/unban-user',
        'POST /api/auth/admin/update-user',
        'POST /api/auth/email-otp/request-password-reset',
        'POST /api/auth/email-otp/reset-password',
        'POST /api/auth/email-otp/send-verification-otp',
        'POST /api/auth/get-session',
        'POST /api/auth/sign-in/email',
        'POST /api/auth/sign-in/email-otp',
        'POST /api/auth/sign-out',
        'GET /docs-json',
        'PATCH /account/password',
        'POST /account/password',
      ].sort(),
    );
  });

  it('should not ask for a bearer token on the Better Auth routes, which use the session cookie', async () => {
    const document = await fetchDocument();
    const betterAuthOperations = Object.entries(document.paths)
      .filter(([path]) => path.startsWith(BETTER_AUTH_PREFIX))
      .flatMap(([, operations]) => Object.values(operations));

    const operationsWithSecurity = betterAuthOperations.filter(
      (operation) => 'security' in operation,
    );

    expect(betterAuthOperations.length).toBeGreaterThan(0);
    expect(operationsWithSecurity).toEqual([]);
  });

  it('should keep the documentation only at /docs, without the Better Auth reference page', async () => {
    const response = await fetch(`${testApp.baseUrl}/api/auth/reference`);

    expect(response.status).toBe(404);
  });
});
