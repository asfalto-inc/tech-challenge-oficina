import type { IncomingHttpHeaders } from 'node:http';
import type {
  SessionReader,
  SessionReading,
} from '@/shared/application/auth/session-reader.interface.js';

const NO_SESSION: SessionReading = { user: null, cookiesToSet: [] };

export class FakeSessionReader implements SessionReader {
  private readonly jwtCookies = new Map<string, SessionReading>();
  private readonly sessions = new Map<string, SessionReading>();

  seedJwtCookie(cookie: string, reading: Partial<SessionReading>): void {
    this.jwtCookies.set(cookie, { ...NO_SESSION, ...reading });
  }

  seedSession(credential: string, reading: Partial<SessionReading>): void {
    this.sessions.set(credential, { ...NO_SESSION, ...reading });
  }

  read({
    authorization,
    cookie,
  }: IncomingHttpHeaders): Promise<SessionReading> {
    return Promise.resolve(
      this.sessions.get(authorization ?? cookie ?? '') ?? NO_SESSION,
    );
  }

  readCookies(cookie: string | undefined): Promise<SessionReading> {
    return Promise.resolve(this.jwtCookies.get(cookie ?? '') ?? NO_SESSION);
  }
}
