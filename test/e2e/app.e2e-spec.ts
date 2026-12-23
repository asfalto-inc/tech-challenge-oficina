import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '@/app.module.js';
import { setupSwagger } from '@/configuration/swagger.js';

let app: INestApplication<App>;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = moduleRef.createNestApplication();
  setupSwagger(app);
  await app.init();
});

afterAll(async () => {
  await app.close();
});

describe('App (e2e)', () => {
  it('should serve the OpenAPI document with the API info and its own route', async () => {
    const response = await request(app.getHttpServer()).get('/docs-json');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      openapi: expect.stringMatching(/^3\./),
      info: { title: 'Tech Challenge Oficina API', version: '1.0' },
    });
    expect(response.body).toHaveProperty(['paths', '/docs-json', 'get']);
  });

  it('should serve the Swagger UI at /docs', async () => {
    const response = await request(app.getHttpServer()).get('/docs');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/text\/html/);
    expect(response.text).toContain('swagger-ui');
  });
});
