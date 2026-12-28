import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, stopApp, type TestApp } from '../setup/app.js';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await startApp();
});

afterAll(async () => {
  await stopApp(testApp);
});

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
});
