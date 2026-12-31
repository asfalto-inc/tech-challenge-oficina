import type {
  SessionReader,
  SessionReading,
} from '@/shared/application/auth/session-reader.interface.js';

const NO_SESSION: SessionReading = { user: null, cookiesToSet: [] };

export class FakeSessionReader implements SessionReader {
  private readonly jwtCookies = new Map<string, SessionReading>();

  seedJwtCookie(cookie: string, reading: Partial<SessionReading>): void {
    this.jwtCookies.set(cookie, { ...NO_SESSION, ...reading });
  }

  readCookies(cookie: string | undefined): Promise<SessionReading> {
    return Promise.resolve(this.jwtCookies.get(cookie ?? '') ?? NO_SESSION);
  }
}
