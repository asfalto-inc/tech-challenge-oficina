import { describe, expect, it } from 'vitest';
import { validate } from '@/configuration/env.js';
import { InvalidEnvironmentError } from '@/configuration/errors/invalid-environment.error.js';

const SECRET_32_CHARS = 's'.repeat(32);
const PEPPER_32_CHARS = 'p'.repeat(32);

const VALID_CONFIG = {
  NODE_ENV: 'development',
  PORT: '4001',
  POSTGRES_PORT: '5499',
  DATABASE_URL: 'postgresql://oficina:secret@localhost:5499/oficina',
  POSTGRES_USER: 'oficina',
  POSTGRES_PASSWORD: 'secret',
  POSTGRES_DB: 'oficina',
  OBSERVE_APP_KEY: 'observe-app-key',
  OBSERVE_APP_SECRET: 'observe-app-secret',
  BETTER_AUTH_SECRET: SECRET_32_CHARS,
  BETTER_AUTH_URL: 'http://localhost:4001',
  PASSWORD_PEPPER: PEPPER_32_CHARS,
  EMAIL_FROM: 'Oficina <nao-responda@oficina.com.br>',
  SMTP_HOST: 'smtp.example.com',
  SMTP_PORT: '465',
  SMTP_USER: 'oficina@example.com',
  SMTP_PASSWORD: 'app-password',
};

const VALIDATED_CONFIG = {
  ...VALID_CONFIG,
  TRUSTED_PROXIES: [],
  PORT: 4001,
  POSTGRES_PORT: 5499,
  SMTP_PORT: 465,
};

describe('validate', () => {
  it('should return every variable with the ports as numbers', () => {
    const validatedConfig = validate(VALID_CONFIG);

    expect(validatedConfig).toStrictEqual({
      NODE_ENV: 'development',
      PORT: 4001,
      TRUSTED_PROXIES: [],
      POSTGRES_PORT: 5499,
      DATABASE_URL: 'postgresql://oficina:secret@localhost:5499/oficina',
      POSTGRES_USER: 'oficina',
      POSTGRES_PASSWORD: 'secret',
      POSTGRES_DB: 'oficina',
      OBSERVE_APP_KEY: 'observe-app-key',
      OBSERVE_APP_SECRET: 'observe-app-secret',
      BETTER_AUTH_SECRET: SECRET_32_CHARS,
      BETTER_AUTH_URL: 'http://localhost:4001',
      PASSWORD_PEPPER: PEPPER_32_CHARS,
      EMAIL_FROM: 'Oficina <nao-responda@oficina.com.br>',
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: 465,
      SMTP_USER: 'oficina@example.com',
      SMTP_PASSWORD: 'app-password',
    });
  });

  it('should drop the variables the schema does not declare', () => {
    const config = { ...VALID_CONFIG, HOME: '/home/oficina', PATH: '/usr/bin' };

    const validatedConfig = validate(config);

    expect(validatedConfig).toStrictEqual(VALIDATED_CONFIG);
  });

  it.each([
    { case: 'absent', value: undefined },
    { case: 'empty', value: '' },
  ])('should default the ports when they are $case', ({ value }) => {
    const config = {
      ...VALID_CONFIG,
      PORT: value,
      POSTGRES_PORT: value,
      SMTP_PORT: value,
    };

    const validatedConfig = validate(config);

    expect(validatedConfig).toStrictEqual({
      ...VALIDATED_CONFIG,
      PORT: 3000,
      POSTGRES_PORT: 5436,
      SMTP_PORT: 587,
    });
  });

  it.each([
    { case: 'absent', value: undefined },
    { case: 'empty', value: '' },
  ])(
    'should accept the Observe keys when they are $case and leave them undefined',
    ({ value }) => {
      const config = {
        ...VALID_CONFIG,
        OBSERVE_APP_KEY: value,
        OBSERVE_APP_SECRET: value,
      };

      const validatedConfig = validate(config);

      expect(validatedConfig.OBSERVE_APP_KEY).toBeUndefined();
      expect(validatedConfig.OBSERVE_APP_SECRET).toBeUndefined();
    },
  );

  it('should turn TRUSTED_PROXIES into a list of IP addresses and CIDR ranges', () => {
    const config = {
      ...VALID_CONFIG,
      TRUSTED_PROXIES: '10.0.1.0/24, 10.0.2.15,,2001:db8::/32 , ::1',
    };

    const validatedConfig = validate(config);

    expect(validatedConfig.TRUSTED_PROXIES).toStrictEqual([
      '10.0.1.0/24',
      '10.0.2.15',
      '2001:db8::/32',
      '::1',
    ]);
  });

  it.each([
    { case: 'absent', value: undefined },
    { case: 'empty', value: '' },
  ])('should trust no proxy when TRUSTED_PROXIES is $case', ({ value }) => {
    const config = { ...VALID_CONFIG, TRUSTED_PROXIES: value };

    const validatedConfig = validate(config);

    expect(validatedConfig.TRUSTED_PROXIES).toStrictEqual([]);
  });

  it.each([
    { value: 'loopback' },
    { value: 'true' },
    { value: '10.0.0.0/33' },
    { value: '10.0.0.256' },
  ])(
    'should reject a TRUSTED_PROXIES entry that is not an IP or CIDR ($value) and name its position',
    ({ value }) => {
      const config = { ...VALID_CONFIG, TRUSTED_PROXIES: `10.0.0.1,${value}` };

      expect(() => validate(config)).toThrow(InvalidEnvironmentError);
      expect(failedVariablesOf(config)).toEqual(['TRUSTED_PROXIES.1']);
    },
  );

  it.each([
    { variable: 'NODE_ENV' },
    { variable: 'DATABASE_URL' },
    { variable: 'POSTGRES_USER' },
    { variable: 'POSTGRES_PASSWORD' },
    { variable: 'POSTGRES_DB' },
    { variable: 'BETTER_AUTH_SECRET' },
    { variable: 'BETTER_AUTH_URL' },
    { variable: 'PASSWORD_PEPPER' },
    { variable: 'EMAIL_FROM' },
    { variable: 'SMTP_HOST' },
    { variable: 'SMTP_USER' },
    { variable: 'SMTP_PASSWORD' },
  ])('should reject only $variable when it is missing', ({ variable }) => {
    const config = { ...VALID_CONFIG, [variable]: undefined };

    expect(() => validate(config)).toThrow(InvalidEnvironmentError);
    expect(failedVariablesOf(config)).toEqual([variable]);
  });

  it.each([
    { variable: 'NODE_ENV', value: 'staging' },
    { variable: 'PORT', value: 'abc' },
    { variable: 'PORT', value: '-1' },
    { variable: 'PORT', value: '65536' },
    { variable: 'PORT', value: '3000.5' },
    { variable: 'POSTGRES_PORT', value: 'abc' },
    { variable: 'POSTGRES_PORT', value: '-1' },
    { variable: 'POSTGRES_PORT', value: '65536' },
    { variable: 'DATABASE_URL', value: 'not-a-url' },
    { variable: 'DATABASE_URL', value: 'mysql://oficina:secret@localhost/x' },
    {
      variable: 'DATABASE_URL',
      value: 'xpostgres://oficina:secret@localhost/x',
    },
    {
      variable: 'DATABASE_URL',
      value: 'postgresqlx://oficina:secret@localhost/x',
    },
    { variable: 'POSTGRES_USER', value: '' },
    { variable: 'BETTER_AUTH_SECRET', value: 's'.repeat(31) },
    { variable: 'BETTER_AUTH_URL', value: 'not-a-url' },
    { variable: 'BETTER_AUTH_URL', value: 'localhost:3000' },
    { variable: 'BETTER_AUTH_URL', value: 'ftp://localhost:3000' },
    { variable: 'BETTER_AUTH_URL', value: 'xhttp://localhost:3000' },
    { variable: 'BETTER_AUTH_URL', value: 'httpsx://localhost:3000' },
    { variable: 'PASSWORD_PEPPER', value: 'p'.repeat(31) },
    { variable: 'EMAIL_FROM', value: '' },
    { variable: 'SMTP_HOST', value: '' },
    { variable: 'SMTP_PORT', value: 'abc' },
    { variable: 'SMTP_PORT', value: '65536' },
    { variable: 'SMTP_USER', value: '' },
    { variable: 'SMTP_PASSWORD', value: '' },
  ])(
    'should reject only $variable when its value is $value',
    ({ variable, value }) => {
      const config = { ...VALID_CONFIG, [variable]: value };

      expect(() => validate(config)).toThrow(InvalidEnvironmentError);
      expect(failedVariablesOf(config)).toEqual([variable]);
    },
  );

  it('should report every invalid variable at once', () => {
    const config = { ...VALID_CONFIG, NODE_ENV: 'staging', PORT: 'abc' };

    const failedVariables = failedVariablesOf(config);

    expect(failedVariables).toEqual(['NODE_ENV', 'PORT']);
  });

  it('should explain what a TRUSTED_PROXIES entry must be', () => {
    const config = { ...VALID_CONFIG, TRUSTED_PROXIES: 'loopback' };

    expect(() => validate(config)).toThrow(
      '- TRUSTED_PROXIES.0: Expected an IP address or CIDR range',
    );
  });

  it('should name each invalid variable in the error message', () => {
    const config = { ...VALID_CONFIG, DATABASE_URL: undefined };

    expect(() => validate(config)).toThrow(/- DATABASE_URL: /);
  });

  it.each([
    { variable: 'NODE_ENV', value: 'production' },
    { variable: 'NODE_ENV', value: 'test' },
    { variable: 'DATABASE_URL', value: 'postgres://oficina@db:5432/oficina' },
    { variable: 'BETTER_AUTH_URL', value: 'https://api.oficina.com.br' },
  ])('should accept $variable set to $value', ({ variable, value }) => {
    const config = { ...VALID_CONFIG, [variable]: value };

    const validatedConfig = validate(config);

    expect(validatedConfig).toStrictEqual({
      ...VALIDATED_CONFIG,
      [variable]: value,
    });
  });

  it.each([
    { port: '0', expected: 0 },
    { port: '65535', expected: 65535 },
  ])(
    'should accept the port $port at the range boundary',
    ({ port, expected }) => {
      const config = { ...VALID_CONFIG, PORT: port };

      const validatedConfig = validate(config);

      expect(validatedConfig.PORT).toBe(expected);
    },
  );
});

function failedVariablesOf(config: Record<string, unknown>): string[] {
  try {
    validate(config);
  } catch (error) {
    if (error instanceof InvalidEnvironmentError) {
      return error.issues.map((issue) => issue.variable);
    }

    throw error;
  }

  return [];
}
