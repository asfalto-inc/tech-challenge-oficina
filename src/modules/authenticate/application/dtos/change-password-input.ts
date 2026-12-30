import type { IncomingHttpHeaders } from 'node:http';

export type ChangePasswordInput = {
  headers: IncomingHttpHeaders;
  currentPassword: string;
  newPassword: string;
};
