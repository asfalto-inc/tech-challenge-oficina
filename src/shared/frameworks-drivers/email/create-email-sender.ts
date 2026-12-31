import type { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import type { EmailSender } from '@/shared/application/email/email-sender.interface.js';
import { NodemailerEmailSenderAdapter } from '@/shared/frameworks-drivers/email/nodemailer-email-sender.adapter.js';

const IMPLICIT_TLS_PORT = 465;

export function createEmailSender(config: ConfigService): EmailSender {
  const port = config.getOrThrow<number>('email.smtp.port');
  const transporter = createTransport({
    host: config.getOrThrow<string>('email.smtp.host'),
    port,
    secure: port === IMPLICIT_TLS_PORT,
    requireTLS: true,
    auth: {
      user: config.getOrThrow<string>('email.smtp.user'),
      pass: config.getOrThrow<string>('email.smtp.password'),
    },
  });

  return new NodemailerEmailSenderAdapter(
    transporter,
    config.getOrThrow<string>('email.from'),
  );
}
