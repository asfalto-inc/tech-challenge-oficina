import { Inject, Injectable } from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { createRemoteJWKSet, customFetch, errors, jwtVerify } from 'jose';
import type { AccessTokenVerifier } from '@/shared/application/auth/access-token-verifier.interface.js';
import type { Role } from '@/shared/application/auth/roles.js';
import type { AuthenticatedUser } from '@/shared/application/auth/session-reader.interface.js';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';

type AccessTokenClaims = { sub: string; role: Role };

@Injectable()
export class BetterAuthAccessTokenVerifierAdapter implements AccessTokenVerifier {
  private readonly issuer: string;
  private readonly publicKeys: ReturnType<typeof createRemoteJWKSet>;

  constructor(@Inject(AuthService) authService: AuthService<BetterAuth>) {
    const { api, options } = authService.instance;

    this.issuer = new URL(options.baseURL).origin;
    this.publicKeys = createRemoteJWKSet(new URL(this.issuer), {
      [customFetch]: async () => Response.json(await api.getJwks()),
    });
  }

  async verify(accessToken: string): Promise<AuthenticatedUser | null> {
    try {
      const { payload } = await jwtVerify<AccessTokenClaims>(
        accessToken,
        this.publicKeys,
        { issuer: this.issuer, audience: this.issuer },
      );

      return { id: payload.sub, role: payload.role };
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        return null;
      }

      throw error;
    }
  }
}
