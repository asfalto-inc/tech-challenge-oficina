import type { NextFunction, Request, Response } from 'express';

export const CLIENT_IP_HEADER = 'x-client-ip';

export function clientIpMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  req.headers[CLIENT_IP_HEADER] = req.ip ?? '';
  next();
}
