import type {
  EmailMessage,
  EmailSender,
} from '@/shared/application/email/email-sender.interface.js';

export class FakeEmailSender implements EmailSender {
  sent: EmailMessage[] = [];
  failure: Error | undefined = undefined;

  send(message: EmailMessage): Promise<void> {
    if (this.failure !== undefined) {
      return Promise.reject(this.failure);
    }

    this.sent.push(message);

    return Promise.resolve();
  }
}
