import type { Request } from 'express';
import type { AuthenticatedUser } from '@/shared/application/auth/session-reader.interface.js';

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };
