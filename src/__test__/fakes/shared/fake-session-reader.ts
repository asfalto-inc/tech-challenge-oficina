import type { IncomingHttpHeaders } from 'node:http';
import type {
  AuthenticatedUser,
  SessionReader,
} from '@/shared/application/auth/session-reader.interface.js';

export class FakeSessionReader implements SessionReader {
  readHeaders: IncomingHttpHeaders[] = [];
  user: AuthenticatedUser | null = null;

  read(headers: IncomingHttpHeaders): Promise<AuthenticatedUser | null> {
    this.readHeaders.push(headers);

    return Promise.resolve(this.user);
  }
}
