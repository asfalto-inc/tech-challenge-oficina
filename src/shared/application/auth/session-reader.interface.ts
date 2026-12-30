import type { IncomingHttpHeaders } from 'node:http';
import type { Role } from '@/shared/application/auth/roles.js';

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export interface SessionReader {
  read: (headers: IncomingHttpHeaders) => Promise<AuthenticatedUser | null>;
}

export const SESSION_READER = Symbol('SESSION_READER');
