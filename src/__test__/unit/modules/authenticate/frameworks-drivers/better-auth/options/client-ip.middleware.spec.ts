import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { clientIpMiddleware } from '@/modules/authenticate/frameworks-drivers/better-auth/options/client-ip.middleware.js';

const CLIENT_IP_HEADER = 'x-client-ip';

describe('clientIpMiddleware', () => {
  it('should replace a client-sent x-client-ip header with the address Express resolved', () => {
    const req = {
      ip: '203.0.113.7',
      headers: { [CLIENT_IP_HEADER]: '198.51.100.1' },
    } as unknown as Request;
    const next = vi.fn();

    clientIpMiddleware(req, {} as Response, next);

    expect(req.headers[CLIENT_IP_HEADER]).toBe('203.0.113.7');
    expect(next).toHaveBeenCalledExactlyOnceWith();
  });

  it('should leave the header empty when Express could not resolve an address', () => {
    const req = {
      ip: undefined,
      headers: { [CLIENT_IP_HEADER]: '198.51.100.1' },
    } as unknown as Request;
    const next = vi.fn();

    clientIpMiddleware(req, {} as Response, next);

    expect(req.headers[CLIENT_IP_HEADER]).toBe('');
    expect(next).toHaveBeenCalledExactlyOnceWith();
  });
});
