import { APIError } from 'better-auth/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type BetterAuth,
  BetterAuthOptionsFactory,
} from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import {
  CLIENT_IP_HEADER,
  clientIpMiddleware,
} from '@/modules/authenticate/frameworks-drivers/better-auth/client-ip.middleware.js';
import type { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js';
import { FakeEmailSender } from '../../../../../fakes/shared/fake-email-sender.js';
import { FakeErrorReporter } from '../../../../../fakes/shared/fake-error-reporter.js';
import {
  BETTER_AUTH_CONFIG,
  makeBetterAuthOptionsFactory,
  makeUnconnectedPrismaService,
} from '../../../../../utils/modules/authenticate/make-better-auth.js';

let sut: BetterAuthOptionsFactory;
let prisma: PrismaService;
let emailSender: FakeEmailSender;
let errorReporter: FakeErrorReporter;

beforeEach(() => {
  prisma = makeUnconnectedPrismaService();
  emailSender = new FakeEmailSender();
  errorReporter = new FakeErrorReporter();
  sut = factoryWith(BETTER_AUTH_CONFIG);
});

describe('BetterAuthOptionsFactory', () => {
  it.each([
    { env: 'development', enabled: true },
    { env: 'production', enabled: true },
    { env: 'test', enabled: false },
  ])(
    'should set the rate limit enabled to $enabled in $env',
    ({ env, enabled }) => {
      const factory = factoryWith({ ...BETTER_AUTH_CONFIG, app: { env } });

      const { auth } = factory.create();

      expect(auth.options.rateLimit).toEqual({ enabled });
    },
  );

  it('should count requests only by the IP header the middleware writes', () => {
    const { auth } = sut.create();

    expect(auth.options.advanced.ipAddress).toEqual({
      ipAddressHeaders: [CLIENT_IP_HEADER],
    });
  });

  it('should hand background tasks off without holding the response', () => {
    const { auth } = sut.create();

    const handled = auth.options.advanced.backgroundTasks.handler(
      new Promise(() => {}),
    );

    expect(handled).toBeUndefined();
  });

  it('should run the client IP middleware before Better Auth', () => {
    const { middleware } = sut.create();

    expect(middleware).toBe(clientIpMiddleware);
  });

  it('should allow email and password sign-in without password sign-up', () => {
    const { auth } = sut.create();

    expect(auth.options.emailAndPassword).toMatchObject({
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    });
  });

  it('should hash passwords with the password hasher', async () => {
    const { auth } = sut.create();

    const passwordHash = auth.options.emailAndPassword.password.hash('secret');

    await expect(passwordHash).resolves.toBe('hashed:secret');
  });

  it.each([
    { password: 'secret', expected: true },
    { password: 'other', expected: false },
  ])(
    'should verify $password against the hash of secret as $expected',
    async ({ password, expected }) => {
      const { auth } = sut.create();

      const matches = auth.options.emailAndPassword.password.verify({
        hash: 'hashed:secret',
        password,
      });

      await expect(matches).resolves.toBe(expected);
    },
  );

  it('should keep the codes hashed and use them for email verification', () => {
    const { auth } = sut.create();

    const [emailOtp] = auth.options.plugins;

    expect(emailOtp.options).toMatchObject({
      storeOTP: 'hashed',
      overrideDefaultEmailVerification: true,
    });
  });

  it.each([
    { type: 'sign-in', subject: 'Seu código de acesso' },
    { type: 'email-verification', subject: 'Confirme seu e-mail' },
    { type: 'forget-password', subject: 'Redefinição de senha' },
    { type: 'change-email', subject: 'Confirme o novo e-mail' },
  ] as const)(
    'should email the $type code with the subject $subject',
    async ({ type, subject }) => {
      const { auth } = sut.create();
      const [emailOtp] = auth.options.plugins;

      await emailOtp.options.sendVerificationOTP({
        email: 'client@oficina.com',
        otp: '123456',
        type,
      });

      expect(emailSender.sent).toEqual([
        { to: 'client@oficina.com', subject, text: 'Seu código: 123456' },
      ]);
    },
  );

  it('should report a failed email with the address and the code type instead of rejecting', async () => {
    const failure = new Error('smtp down');
    emailSender.failure = failure;
    const { auth } = sut.create();
    const [emailOtp] = auth.options.plugins;

    const sending = emailOtp.options.sendVerificationOTP({
      email: 'client@oficina.com',
      otp: '123456',
      type: 'sign-in',
    });

    await expect(sending).resolves.toBeUndefined();
    expect(errorReporter.reported).toEqual([
      {
        error: failure,
        context: { email: 'client@oficina.com', type: 'sign-in' },
      },
    ]);
    expect(errorReporter.reported[0]?.error).toBe(failure);
    expect(emailSender.sent).toEqual([]);
  });

  it('should give new users the customer role', () => {
    const { auth } = sut.create();

    const [, adminPlugin] = auth.options.plugins;

    expect(adminPlugin.options.defaultRole).toBe('customer');
    expect(Object.keys(adminPlugin.options.roles)).toEqual([
      'customer',
      'employee',
      'admin',
    ]);
  });

  it.each([
    { role: 'customer', allowed: false },
    { role: 'employee', allowed: false },
    { role: 'admin', allowed: true },
  ] as const)(
    'should let only admins manage users: $role allowed is $allowed',
    async ({ role, allowed }) => {
      const { auth } = sut.create();

      const result = await auth.api.userHasPermission({
        body: { role, permissions: { user: ['create', 'set-role'] } },
      });

      expect(result.success).toBe(allowed);
    },
  );

  it.each([
    { path: '/email-otp/send-verification-otp', type: 'sign-in' },
    { path: '/email-otp/send-verification-otp', type: 'forget-password' },
    { path: '/email-otp/request-password-reset', type: undefined },
    { path: '/forget-password/email-otp', type: undefined },
    { path: '/sign-in/email-otp', type: undefined },
    { path: '/email-otp/reset-password', type: undefined },
  ])(
    'should refuse $path with type $type to staff members',
    async ({ path, type }) => {
      const { auth } = sut.create();

      const { hookContext } = hookContextFor(
        path,
        { email: 'staff@oficina.com', type },
        'employee',
      );

      const request = auth.options.hooks.before(hookContext);

      await expect(request).rejects.toThrow(APIError);
      await expect(request).rejects.toMatchObject({
        statusCode: 403,
        body: { code: 'STAFF_PASSWORD_ONLY' },
      });
    },
  );

  it.each([{ role: 'employee' }, { role: 'admin' }])(
    'should refuse the sign-in code to a $role without sending any email',
    async ({ role }) => {
      vi.spyOn(prisma.user, 'findFirst').mockResolvedValue({
        id: 'staff-1',
        email: 'staff@oficina.com',
        role,
      } as never);
      const { auth } = sut.create();

      const request = auth.api.sendVerificationOTP({
        body: { email: 'staff@oficina.com', type: 'sign-in' },
      });

      await expect(request).rejects.toThrow(APIError);
      expect(emailSender.sent).toEqual([]);
    },
  );

  it.each([
    { case: 'a customer', role: 'customer' },
    { case: 'a user without a role', role: null },
    { case: 'an email without an account', role: undefined },
  ] as const)('should let $case ask for a sign-in code', async ({ role }) => {
    const { auth } = sut.create();
    const { hookContext, findUserByEmail } = hookContextFor(
      '/email-otp/send-verification-otp',
      { email: 'user@oficina.com', type: 'sign-in' },
      role,
    );

    const request = auth.options.hooks.before(hookContext);

    await expect(request).resolves.toBeUndefined();
    expect(findUserByEmail).toHaveBeenCalledExactlyOnceWith('user@oficina.com');
  });

  it.each([
    { path: '/email-otp/send-verification-otp', type: 'email-verification' },
    { path: '/email-otp/send-verification-otp', type: 'change-email' },
    { path: '/sign-in/email', type: undefined },
  ])(
    'should let staff members use $path with type $type',
    async ({ path, type }) => {
      const { auth } = sut.create();
      const { hookContext, findUserByEmail } = hookContextFor(
        path,
        { email: 'staff@oficina.com', type },
        'employee',
      );

      const request = auth.options.hooks.before(hookContext);

      await expect(request).resolves.toBeUndefined();
      expect(findUserByEmail).not.toHaveBeenCalled();
    },
  );

  it.each([{ key: 'secret' }, { key: 'url' }])(
    'should refuse to build without auth.$key',
    ({ key }) => {
      const factoryWithoutKey = factoryWith({
        ...BETTER_AUTH_CONFIG,
        auth: { ...BETTER_AUTH_CONFIG.auth, [key]: undefined },
      });

      expect(() => factoryWithoutKey.create()).toThrow(`auth.${key}`);
    },
  );
});

function factoryWith(
  config: Record<string, unknown>,
): BetterAuthOptionsFactory {
  return makeBetterAuthOptionsFactory({
    config,
    prisma,
    emailSender,
    errorReporter,
  });
}

function hookContextFor(
  path: string,
  body: Record<string, unknown>,
  role: string | null | undefined,
) {
  const findUserByEmail = vi
    .fn()
    .mockResolvedValue(role === undefined ? null : { user: { role } });
  const hookContext = {
    path,
    body,
    context: { internalAdapter: { findUserByEmail } },
  } as unknown as Parameters<BetterAuth['options']['hooks']['before']>[0];

  return { hookContext, findUserByEmail };
}
