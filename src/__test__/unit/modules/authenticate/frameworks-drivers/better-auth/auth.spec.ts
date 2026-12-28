import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it } from 'vitest';
import { BetterAuthOptionsFactory } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import {
  CLIENT_IP_HEADER,
  clientIpMiddleware,
} from '@/modules/authenticate/frameworks-drivers/better-auth/client-ip.middleware.js';
import { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js';
import { FakePasswordHasher } from '../../../../../fakes/modules/authenticate/fake-password-hasher.js';
import { FakeEmailSender } from '../../../../../fakes/shared/fake-email-sender.js';
import { FakeErrorReporter } from '../../../../../fakes/shared/fake-error-reporter.js';

const CONFIG = {
  app: { env: 'test' },
  auth: { secret: 's'.repeat(32), url: 'http://localhost:3000' },
  database: { url: 'postgresql://oficina:oficina@localhost:5436/oficina' },
};

let sut: BetterAuthOptionsFactory;
let emailSender: FakeEmailSender;
let errorReporter: FakeErrorReporter;

beforeEach(() => {
  emailSender = new FakeEmailSender();
  errorReporter = new FakeErrorReporter();
  sut = _factoryWith(new ConfigService(CONFIG));
});

describe('BetterAuthOptionsFactory', () => {
  it.each([
    { env: 'development', enabled: true },
    { env: 'production', enabled: true },
    { env: 'test', enabled: false },
  ])(
    'should set the rate limit enabled to $enabled in $env',
    ({ env, enabled }) => {
      const factory = _factoryWith(
        new ConfigService({ ...CONFIG, app: { env } }),
      );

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
    expect(errorReporter.reported).toHaveLength(1);
    expect(errorReporter.reported[0]?.error).toBe(failure);
    expect(errorReporter.reported[0]?.context).toEqual({
      email: 'client@oficina.com',
      type: 'sign-in',
    });
    expect(emailSender.sent).toEqual([]);
  });

  it.each([{ key: 'secret' }, { key: 'url' }])(
    'should refuse to build without auth.$key',
    ({ key }) => {
      const config = new ConfigService({
        ...CONFIG,
        auth: { ...CONFIG.auth, [key]: undefined },
      });
      const factoryWithoutKey = _factoryWith(config);

      expect(() => factoryWithoutKey.create()).toThrow(`auth.${key}`);
    },
  );
});

function _factoryWith(config: ConfigService): BetterAuthOptionsFactory {
  return new BetterAuthOptionsFactory(
    new PrismaService(config),
    config,
    new FakePasswordHasher(),
    emailSender,
    errorReporter,
  );
}
