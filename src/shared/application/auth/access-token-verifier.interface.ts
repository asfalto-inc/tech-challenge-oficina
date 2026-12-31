import type { AuthenticatedUser } from '@/shared/application/auth/session-reader.interface.js';

export interface AccessTokenVerifier {
  verify: (accessToken: string) => Promise<AuthenticatedUser | null>;
}

export const ACCESS_TOKEN_VERIFIER = Symbol('ACCESS_TOKEN_VERIFIER');
