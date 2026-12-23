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
