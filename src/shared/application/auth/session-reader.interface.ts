import type { Role } from '@/shared/application/auth/roles.js';

export type AuthenticatedUser = {
  id: string;
  role: Role;
};

export type SessionReading = {
  user: AuthenticatedUser | null;
  cookiesToSet: string[];
};

export interface SessionReader {
  readCookies: (cookie: string | undefined) => Promise<SessionReading>;
}

export const SESSION_READER = Symbol('SESSION_READER');
