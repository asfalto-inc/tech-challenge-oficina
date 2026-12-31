import { Inject, Injectable } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type {
  SessionReader,
  SessionReading,
} from '@/shared/application/auth/session-reader.interface.js';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { toRole } from '@/modules/authenticate/frameworks-drivers/better-auth/options/to-role.js';

@Injectable()
export class BetterAuthSessionReaderAdapter implements SessionReader {
  constructor(
    @Inject(AuthService) private readonly authService: AuthService<BetterAuth>,
  ) {}

  async readCookies(cookie: string | undefined): Promise<SessionReading> {
    const { headers, response: session } =
      await this.authService.api.getSession({
        headers: fromNodeHeaders({ cookie }),
        returnHeaders: true,
      });

    return {
      user: session && { id: session.user.id, role: toRole(session.user.role) },
      cookiesToSet: headers.getSetCookie(),
    };
  }
}
