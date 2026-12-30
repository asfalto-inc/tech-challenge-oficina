import { afterEach, describe, expect, it, vi } from 'vitest';
import configurationEnv from '@/configuration/configuration-env.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('configurationEnv', () => {
  it('should group the environment variables by namespace with the ports as numbers', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('PORT', '4001');
    vi.stubEnv('TRUSTED_PROXIES', '10.0.1.0/24, 10.0.2.15');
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
    vi.stubEnv('SMTP_HOST', 'smtp.example.com');
    vi.stubEnv('SMTP_PORT', '465');
    vi.stubEnv('SMTP_USER', 'oficina@example.com');
    vi.stubEnv('SMTP_PASSWORD', 'app-password');

    const configuration = configurationEnv();

    expect(configuration).toStrictEqual({
      app: {
        port: 4001,
        env: 'production',
        trustedProxies: ['10.0.1.0/24', '10.0.2.15'],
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
        smtp: {
          host: 'smtp.example.com',
          port: 465,
          user: 'oficina@example.com',
          password: 'app-password',
        },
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
    'should default the app, database and SMTP ports when they are $case',
    ({ value }) => {
      vi.stubEnv('PORT', value);
      vi.stubEnv('POSTGRES_PORT', value);
      vi.stubEnv('SMTP_PORT', value);

      const configuration = configurationEnv();

      expect(configuration.app.port).toBe(3000);
      expect(configuration.database.port).toBe(5436);
      expect(configuration.email.smtp.port).toBe(587);
    },
  );

  it.each([
    { case: 'unset', value: undefined },
    { case: 'empty', value: '' },
    { case: 'only commas and spaces', value: ' , ,' },
  ])('should trust no proxy when TRUSTED_PROXIES is $case', ({ value }) => {
    vi.stubEnv('TRUSTED_PROXIES', value);

    const configuration = configurationEnv();

    expect(configuration.app.trustedProxies).toStrictEqual([]);
  });
});
