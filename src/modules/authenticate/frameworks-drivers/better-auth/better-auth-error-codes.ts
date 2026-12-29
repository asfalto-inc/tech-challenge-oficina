import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';

type LibraryErrorCode = keyof BetterAuth['$ERROR_CODES'];

const PASSWORD_ERROR_CODES = {
  ALREADY_SET: 'PASSWORD_ALREADY_SET',
  INVALID: 'INVALID_PASSWORD',
  NOT_SET: 'CREDENTIAL_ACCOUNT_NOT_FOUND',
} as const satisfies Record<string, LibraryErrorCode>;

export const BETTER_AUTH_ERROR_CODES = {
  password: PASSWORD_ERROR_CODES,
} as const;
