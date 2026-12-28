import { SESv2Client } from '@aws-sdk/client-sesv2';
import type { ConfigService } from '@nestjs/config';
import type { EmailSender } from '@/shared/application/email/email-sender.interface.js';
import { SesEmailSender } from '@/shared/frameworks-drivers/email/ses-email-sender.adapter.js';

export function createEmailSender(config: ConfigService): EmailSender {
  return new SesEmailSender(
    new SESv2Client({ region: config.getOrThrow<string>('email.region') }),
    config.getOrThrow<string>('email.from'),
  );
}
