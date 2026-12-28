import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { SesEmailSender } from '@/shared/frameworks-drivers/email/ses-email-sender.adapter.js';

const EMAIL_FROM = 'Oficina <nao-responda@oficina.com.br>';
const MESSAGE = {
  to: 'cliente@exemplo.com',
  subject: 'Seu código de acesso',
  text: 'Seu código: 123456',
};

let sut: SesEmailSender;
let sendSpy: MockInstance;

beforeEach(() => {
  const sesClient = new SESv2Client({ region: 'us-east-1' });
  sendSpy = vi.spyOn(sesClient, 'send').mockResolvedValue({} as never);
  sut = new SesEmailSender(sesClient, EMAIL_FROM);
});

describe('SesEmailSender', () => {
  it('should send one SendEmailCommand from the configured address with only the text body', async () => {
    await sut.send(MESSAGE);

    expect(sendSpy).toHaveBeenCalledOnce();
    const command = sendSpy.mock.calls[0]?.[0] as SendEmailCommand;
    expect(command).toBeInstanceOf(SendEmailCommand);
    expect(command.input).toStrictEqual({
      FromEmailAddress: EMAIL_FROM,
      Destination: { ToAddresses: ['cliente@exemplo.com'] },
      Content: {
        Simple: {
          Subject: { Data: 'Seu código de acesso', Charset: 'UTF-8' },
          Body: { Text: { Data: 'Seu código: 123456', Charset: 'UTF-8' } },
        },
      },
    });
  });

  it('should add the html body when the message has one', async () => {
    await sut.send({ ...MESSAGE, html: '<p>Seu código: 123456</p>' });

    const command = sendSpy.mock.calls[0]?.[0] as SendEmailCommand;
    expect(command.input.Content?.Simple?.Body).toStrictEqual({
      Text: { Data: 'Seu código: 123456', Charset: 'UTF-8' },
      Html: { Data: '<p>Seu código: 123456</p>', Charset: 'UTF-8' },
    });
  });

  it('should propagate an SES failure untranslated', async () => {
    const sesError = new Error(
      'MessageRejected: Email address is not verified.',
    );
    sendSpy.mockRejectedValue(sesError);

    await expect(sut.send(MESSAGE)).rejects.toBe(sesError);
  });
});
