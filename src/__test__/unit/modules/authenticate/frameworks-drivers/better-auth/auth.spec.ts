import { beforeEach, describe, expect, it } from 'vitest';
import {
  type BetterAuth,
  BetterAuthOptionsFactory,
} from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { ROLES, type Role } from '@/shared/application/auth/roles.js';
import { FakeEmailSender } from '../../../../../fakes/shared/fake-email-sender.js';
import { FakeErrorReporter } from '../../../../../fakes/shared/fake-error-reporter.js';
import {
  BETTER_AUTH_CONFIG,
  makeBetterAuthOptionsFactory,
} from '../../../../../utils/modules/authenticate/make-better-auth.js';

type PermissionRule = {
  rule: string;
  permissions: NonNullable<
    Parameters<BetterAuth['api']['userHasPermission']>[0]
  >['body']['permissions'];
  allowed: Role[];
};

let sut: BetterAuthOptionsFactory;
let emailSender: FakeEmailSender;
let errorReporter: FakeErrorReporter;

beforeEach(() => {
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
    'should set the rate limit and the leaked password check enabled to $enabled in $env',
    ({ env, enabled }) => {
      const factory = factoryWith({ ...BETTER_AUTH_CONFIG, app: { env } });

      const { auth } = factory.create();
      const leakedPasswordCheck = auth.options.plugins.find(
        ({ id }) => id === 'have-i-been-pwned',
      );

      expect(auth.options.rateLimit).toEqual({ enabled });
      expect(leakedPasswordCheck?.options).toEqual({ enabled });
    },
  );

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
});

function factoryWith(
  config: Record<string, unknown>,
): BetterAuthOptionsFactory {
  return makeBetterAuthOptionsFactory({
    config,
    emailSender,
    errorReporter,
  });
}
