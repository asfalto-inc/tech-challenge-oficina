import type { Transporter } from 'nodemailer';
import type {
  EmailMessage,
  EmailSender,
} from '@/shared/application/email/email-sender.interface.js';

export class NodemailerEmailSenderAdapter implements EmailSender {
  constructor(
    private readonly transporter: Transporter,
    private readonly emailFrom: string,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    await this.transporter.sendMail({ from: this.emailFrom, ...message });
  }
}
