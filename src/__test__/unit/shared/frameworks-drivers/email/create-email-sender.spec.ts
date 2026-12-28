import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmailSender } from '@/shared/frameworks-drivers/email/create-email-sender.js';
import { SesEmailSender } from '@/shared/frameworks-drivers/email/ses-email-sender.adapter.js';

const SES_EMAIL_CONFIG = {
  from: 'Oficina <nao-responda@oficina.com.br>',
  region: 'sa-east-1',
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createEmailSender', () => {
  it('should send through SES from the configured address and region', async () => {
    const sendSpy = vi
      .spyOn(SESv2Client.prototype, 'send')
      .mockResolvedValue({} as never);
    const config = new ConfigService({ email: SES_EMAIL_CONFIG });

    const emailSender = createEmailSender(config);
    await emailSender.send({
      to: 'cliente@exemplo.com',
      subject: 'S',
      text: 'T',
    });

    expect(emailSender).toBeInstanceOf(SesEmailSender);
    const command = sendSpy.mock.calls[0]?.[0] as SendEmailCommand;
    expect(command.input.FromEmailAddress).toBe(SES_EMAIL_CONFIG.from);
    const client = sendSpy.mock.contexts[0] as SESv2Client;
    expect(await client.config.region()).toBe('sa-east-1');
  });

  it.each([{ key: 'region' }, { key: 'from' }])(
    'should refuse to build the SES sender without email.$key',
    ({ key }) => {
      const config = new ConfigService({
        email: { ...SES_EMAIL_CONFIG, [key]: undefined },
      });

      expect(() => createEmailSender(config)).toThrow(`email.${key}`);
    },
  );
});
