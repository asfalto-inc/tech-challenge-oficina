import {
  type SESv2Client,
  SendEmailCommand,
  type SendEmailCommandInput,
} from '@aws-sdk/client-sesv2';
import type {
  EmailMessage,
  EmailSender,
} from '@/shared/application/email/email-sender.interface.js';

export class SesEmailSender implements EmailSender {
  constructor(
    private readonly sesClient: SESv2Client,
    private readonly emailFrom: string,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    await this.sesClient.send(
      new SendEmailCommand(this.toSendEmailInput(message)),
    );
  }

  private toSendEmailInput(message: EmailMessage): SendEmailCommandInput {
    return {
      FromEmailAddress: this.emailFrom,
      Destination: { ToAddresses: [message.to] },
      Content: {
        Simple: {
          Subject: { Data: message.subject, Charset: 'UTF-8' },
          Body: {
            Text: { Data: message.text, Charset: 'UTF-8' },
            ...(message.html === undefined
              ? {}
              : { Html: { Data: message.html, Charset: 'UTF-8' } }),
          },
        },
      },
    };
  }
}
