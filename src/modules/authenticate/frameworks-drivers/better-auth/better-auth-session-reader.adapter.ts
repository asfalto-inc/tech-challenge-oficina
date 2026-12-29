import type { IncomingHttpHeaders } from 'node:http';
import { Inject, Injectable } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import { ROLES, type Role } from '@/shared/application/auth/roles.js';
import type {
  AuthenticatedUser,
  SessionReader,
} from '@/shared/application/auth/session-reader.interface.js';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';

@Injectable()
export class BetterAuthSessionReaderAdapter implements SessionReader {
  constructor(
    @Inject(AuthService) private readonly authService: AuthService<BetterAuth>,
  ) {}

  async read(headers: IncomingHttpHeaders): Promise<AuthenticatedUser | null> {
    const session = await this.authService.api.getSession({
      headers: fromNodeHeaders(headers),
    });

    if (!session) {
      return null;
    }

    const { id, name, email, role } = session.user;

    return { id, name, email, role: this.toRole(role) };
  }

  private toRole(role: unknown): Role {
    return (
      Object.values(ROLES).find((known) => known === role) ?? ROLES.customer
    );
  }
}
