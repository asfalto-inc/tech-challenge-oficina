import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { describe, expect, it, vi } from 'vitest';
import { createEmailSender } from '@/shared/frameworks-drivers/email/create-email-sender.js';
import { NodemailerEmailSenderAdapter } from '@/shared/frameworks-drivers/email/nodemailer-email-sender.adapter.js';

vi.mock('nodemailer', async (importOriginal) => {
  const actual = await importOriginal<typeof nodemailer>();

  return { ...actual, createTransport: vi.fn(actual.createTransport) };
});

const EMAIL_CONFIG = {
  from: 'Oficina <oficina@example.com>',
  smtp: {
    host: 'smtp.example.com',
    port: 587,
    user: 'oficina@example.com',
    password: 'app-password',
  },
};

describe('createEmailSender', () => {
  it.each([
    { port: 587, secure: false },
    { port: 465, secure: true },
  ])(
    'should build an SMTP transport with secure $secure on port $port',
    ({ port, secure }) => {
      const config = new ConfigService({
        email: { ...EMAIL_CONFIG, smtp: { ...EMAIL_CONFIG.smtp, port } },
      });

      const emailSender = createEmailSender(config);

      expect(emailSender).toBeInstanceOf(NodemailerEmailSenderAdapter);
      expect(nodemailer.createTransport).toHaveBeenCalledExactlyOnceWith({
        host: 'smtp.example.com',
        port,
        secure,
        auth: { user: 'oficina@example.com', pass: 'app-password' },
      });
    },
  );

  it('should send from the configured address', async () => {
    const emailSender = createEmailSender(
      new ConfigService({ email: EMAIL_CONFIG }),
    );
    const transporter = vi.mocked(nodemailer.createTransport).mock.results[0]
      ?.value as nodemailer.Transporter;
    const sendMailSpy = vi
      .spyOn(transporter, 'sendMail')
      .mockResolvedValue({} as never);

    await emailSender.send({
      to: 'cliente@exemplo.com',
      subject: 'S',
      text: 'T',
    });

    expect(sendMailSpy).toHaveBeenCalledExactlyOnceWith({
      from: 'Oficina <oficina@example.com>',
      to: 'cliente@exemplo.com',
      subject: 'S',
      text: 'T',
    });
  });

  it.each([
    { key: 'from' },
    { key: 'smtp.host' },
    { key: 'smtp.port' },
    { key: 'smtp.user' },
    { key: 'smtp.password' },
  ])('should refuse to build the sender without email.$key', ({ key }) => {
    const [, field] = key.split('.');
    const email =
      field === undefined
        ? { ...EMAIL_CONFIG, [key]: undefined }
        : {
            ...EMAIL_CONFIG,
            smtp: { ...EMAIL_CONFIG.smtp, [field]: undefined },
          };
    const config = new ConfigService({ email });

    expect(() => createEmailSender(config)).toThrow(`email.${key}`);
  });
});
