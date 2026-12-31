import type { AccessTokenVerifier } from '@/shared/application/auth/access-token-verifier.interface.js';
import type { AuthenticatedUser } from '@/shared/application/auth/session-reader.interface.js';

export class FakeAccessTokenVerifier implements AccessTokenVerifier {
  private readonly usersByToken = new Map<string, AuthenticatedUser>();

  seed(accessToken: string, user: AuthenticatedUser): void {
    this.usersByToken.set(accessToken, { ...user });
  }

  verify(accessToken: string): Promise<AuthenticatedUser | null> {
    const user = this.usersByToken.get(accessToken);

    return Promise.resolve(user === undefined ? null : { ...user });
  }
}
