import type { Request } from 'express';
import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { APIError } from 'better-auth/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type BetterAuth,
  BetterAuthOptionsFactory,
} from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { ProfileController } from '@/modules/authenticate/interface-adapters/controllers/profile.controller.js';
import { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js';
import { FakePasswordHasher } from '../../../../../fakes/modules/authenticate/fake-password-hasher.js';
import { FakeEmailSender } from '../../../../../fakes/shared/fake-email-sender.js';
import { FakeErrorReporter } from '../../../../../fakes/shared/fake-error-reporter.js';

const SESSION_COOKIE = 'better-auth.session_token=session-token';
const REQUEST = { headers: { cookie: SESSION_COOKIE } } as Request;

let sut: ProfileController;
let auth: BetterAuth;

beforeEach(() => {
  const config = new ConfigService({
    app: { env: 'test' },
    auth: { secret: 's'.repeat(32), url: 'http://localhost:3000' },
    database: { url: 'postgresql://oficina:oficina@localhost:5436/oficina' },
  });
  auth = new BetterAuthOptionsFactory(
    new PrismaService(config),
    config,
    new FakePasswordHasher(),
    new FakeEmailSender(),
    new FakeErrorReporter(),
  ).create().auth;
  sut = new ProfileController(new AuthService({ auth }));
});

describe('ProfileController', () => {
  it('should set the new password for the session sent in the request', async () => {
    const setPasswordSpy = vi
      .spyOn(auth.api, 'setPassword')
      .mockResolvedValue({ status: true });

    await sut.setPassword(REQUEST, { password: 'strong-password-123' });

    expect(setPasswordSpy).toHaveBeenCalledExactlyOnceWith({
      body: { newPassword: 'strong-password-123' },
      headers: expect.any(Headers),
    });
    const sentHeaders = setPasswordSpy.mock.lastCall?.[0]?.headers;
    expect(new Headers(sentHeaders).get('cookie')).toBe(SESSION_COOKIE);
  });

  it('should turn a Better Auth error into an HTTP error with the same status and body', async () => {
    vi.spyOn(auth.api, 'setPassword').mockRejectedValue(
      new APIError('BAD_REQUEST', {
        message: 'User already has a password set',
        code: 'PASSWORD_ALREADY_SET',
      }),
    );

    const setting = sut.setPassword(REQUEST, {
      password: 'strong-password-123',
    });

    await expect(setting).rejects.toThrow(HttpException);
    await expect(setting).rejects.toMatchObject({
      status: 400,
      response: {
        message: 'User already has a password set',
        code: 'PASSWORD_ALREADY_SET',
      },
    });
  });

  it('should propagate an error that does not come from Better Auth untouched', async () => {
    const connectionLost = new Error('connection lost');
    vi.spyOn(auth.api, 'setPassword').mockRejectedValue(connectionLost);

    const setting = sut.setPassword(REQUEST, {
      password: 'strong-password-123',
    });

    await expect(setting).rejects.toBe(connectionLost);
  });
});
