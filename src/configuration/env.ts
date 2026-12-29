import { z } from 'zod';
import { InvalidEnvironmentError } from './errors/invalid-environment.error.js';

export const ENVIRONMENTS = ['development', 'production', 'test'] as const;

const port = z.coerce.number().int().min(0).max(65535);
const requiredString = z.string().min(1);
const ipOrCidr = z.union([z.ipv4(), z.ipv6(), z.cidrv4(), z.cidrv6()], {
  error: 'Expected an IP address or CIDR range',
});
const commaSeparatedList = z.string().transform((value) =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== ''),
);

const envSchema = z.object({
  NODE_ENV: z.enum(ENVIRONMENTS),
  PORT: port.default(3000),
  TRUSTED_PROXIES: commaSeparatedList.pipe(z.array(ipOrCidr)).default([]),
  POSTGRES_PORT: port.default(5436),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  POSTGRES_USER: requiredString,
  POSTGRES_PASSWORD: requiredString,
  POSTGRES_DB: requiredString,
  OBSERVE_APP_KEY: requiredString.optional(),
  OBSERVE_APP_SECRET: requiredString.optional(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
  PASSWORD_PEPPER: z.string().min(32),
  EMAIL_FROM: requiredString,
  SMTP_HOST: requiredString,
  SMTP_PORT: port.default(587),
  SMTP_USER: requiredString,
  SMTP_PASSWORD: requiredString,
});

export type Env = z.infer<typeof envSchema>;

export function validate(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(_emptyAsUndefined(config));

  if (!result.success) {
    throw new InvalidEnvironmentError(
      result.error.issues.map((issue) => ({
        variable: issue.path.map(String).join('.'),
        message: issue.message,
      })),
    );
  }

  return result.data;
}

function _emptyAsUndefined(
  config: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(config).map(([variable, value]) => [
      variable,
      value === '' ? undefined : value,
    ]),
  );
}
