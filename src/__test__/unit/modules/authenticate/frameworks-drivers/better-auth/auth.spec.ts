import { beforeEach, describe, expect, it } from 'vitest';
import {
  type BetterAuth,
  BetterAuthOptionsFactory,
} from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import {
  CLIENT_IP_HEADER,
  clientIpMiddleware,
} from '@/modules/authenticate/frameworks-drivers/better-auth/client-ip.middleware.js';
import { ROLES, type Role } from '@/shared/application/auth/roles.js';
import type { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js';
import { FakeEmailSender } from '../../../../../fakes/shared/fake-email-sender.js';
import { FakeErrorReporter } from '../../../../../fakes/shared/fake-error-reporter.js';
import {
  BETTER_AUTH_CONFIG,
  makeBetterAuthOptionsFactory,
  makeUnconnectedPrismaService,
} from '../../../../../utils/modules/authenticate/make-better-auth.js';

type PermissionRule = {
  rule: string;
  permissions: NonNullable<
    Parameters<BetterAuth['api']['userHasPermission']>[0]
  >['body']['permissions'];
  allowed: Role[];
};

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

  it('should store the data in Postgres through the Prisma adapter', async () => {
    const { auth } = sut.create();

    const { adapter } = await auth.$context;

    expect({ id: adapter.id, provider: adapter.options?.provider }).toEqual({
      id: 'prisma',
      provider: 'postgresql',
    });
  });

  it('should turn off the routes that would let users change their own password, e-mail or account', () => {
    const { auth } = sut.create();

    expect(auth.options.disabledPaths).toEqual(
      expect.arrayContaining([
        '/change-password',
        '/change-email',
        '/email-otp/change-email',
        '/email-otp/request-email-change',
        '/update-user',
        '/delete-user',
        '/sign-up/email',
      ]),
    );
  });

  it('should serve the routes under /api/auth', () => {
    const { auth } = sut.create();

    expect(auth.options.basePath).toBe('/api/auth');
  });

  it('should generate the OpenAPI schema without its own reference page', () => {
    const { auth } = sut.create();

    const [, , openApiPlugin] = auth.options.plugins;

    expect({
      id: openApiPlugin.id,
      options: openApiPlugin.options,
    }).toStrictEqual({
      id: 'open-api',
      options: { disableDefaultReference: true },
    });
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

  it('should keep the codes hashed, send them only to registered users and use them for email verification', () => {
    const { auth } = sut.create();

    const [emailOtp] = auth.options.plugins;

    expect(emailOtp.options).toMatchObject({
      storeOTP: 'hashed',
      disableSignUp: true,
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
      'attendant',
      'mechanic',
      'manager',
    ]);
    expect(adminPlugin.options.adminRoles).toEqual(['manager']);
  });

  it.each<PermissionRule>([
    {
      rule: 'manage users',
      permissions: { user: ['create', 'set-role'] },
      allowed: ['manager'],
    },
    {
      rule: 'impersonate admins',
      permissions: { user: ['impersonate-admins'] },
      allowed: [],
    },
    {
      rule: 'revoke sessions',
      permissions: { session: ['revoke'] },
      allowed: ['manager'],
    },
  ])(
    'should let only $allowed $rule in the admin plugin',
    async ({ permissions, allowed }) => {
      const { auth } = sut.create();

      const allowedRoles: Role[] = [];

      for (const role of Object.values(ROLES)) {
        const { success } = await auth.api.userHasPermission({
          body: { role, permissions },
        });

        if (success) {
          allowedRoles.push(role);
        }
      }

      expect(allowedRoles).toEqual(allowed);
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
