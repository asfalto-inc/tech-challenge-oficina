import type { IncomingHttpHeaders } from 'node:http';

export type SetPasswordInput = {
  headers: IncomingHttpHeaders;
  password: string;
};
