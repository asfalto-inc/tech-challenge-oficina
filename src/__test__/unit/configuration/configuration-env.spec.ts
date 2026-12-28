import { afterEach, describe, expect, it, vi } from 'vitest';
import configurationEnv from '@/configuration/configuration-env.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('configurationEnv', () => {
  it('should group the environment variables by namespace with the ports as numbers', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('PORT', '4001');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://oficina:secret@localhost:5499/oficina',
    );
    vi.stubEnv('POSTGRES_USER', 'oficina');
    vi.stubEnv('POSTGRES_PASSWORD', 'secret');
    vi.stubEnv('POSTGRES_DB', 'oficina');
    vi.stubEnv('POSTGRES_PORT', '5499');
    vi.stubEnv('BETTER_AUTH_SECRET', 'better-auth-secret');
    vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:4001');
    vi.stubEnv('PASSWORD_PEPPER', 'password-pepper');
    vi.stubEnv('EMAIL_FROM', 'Oficina <nao-responda@oficina.com.br>');
    vi.stubEnv('AWS_REGION', 'us-east-1');

    const configuration = configurationEnv();

    expect(configuration).toStrictEqual({
      app: {
        port: 4001,
        env: 'production',
      },
      database: {
        url: 'postgresql://oficina:secret@localhost:5499/oficina',
        user: 'oficina',
        password: 'secret',
        dbName: 'oficina',
        port: 5499,
      },
      auth: {
        secret: 'better-auth-secret',
        url: 'http://localhost:4001',
        passwordPepper: 'password-pepper',
      },
      email: {
        from: 'Oficina <nao-responda@oficina.com.br>',
        region: 'us-east-1',
      },
    });
  });

  it('should leave the auth values undefined when their variables are unset', () => {
    vi.stubEnv('BETTER_AUTH_SECRET', undefined);
    vi.stubEnv('BETTER_AUTH_URL', undefined);
    vi.stubEnv('PASSWORD_PEPPER', undefined);

    const configuration = configurationEnv();

    expect(configuration.auth).toStrictEqual({
      secret: undefined,
      url: undefined,
      passwordPepper: undefined,
    });
  });

  it.each([
    { case: 'unset', value: undefined },
    { case: 'empty', value: '' },
  ])(
    'should default the app port to 3000 and the database port to 5436 when they are $case',
    ({ value }) => {
      vi.stubEnv('PORT', value);
      vi.stubEnv('POSTGRES_PORT', value);

      const configuration = configurationEnv();

      expect(configuration.app.port).toBe(3000);
      expect(configuration.database.port).toBe(5436);
    },
  );
});
