import { inspect } from 'node:util';
import { Injectable, Logger } from '@nestjs/common';
import type {
  ErrorContext,
  ErrorReporter,
} from '@/shared/application/monitoring/error-reporter.interface.js';

@Injectable()
export class LoggerErrorReporterAdapter implements ErrorReporter {
  private readonly logger = new Logger('ErrorReporter');

  report(error: unknown, context?: ErrorContext): void {
    const details = context === undefined ? '' : ` ${inspect(context)}`;

    if (error instanceof Error) {
      this.logger.error(`${error.message}${details}`, error.stack);

      return;
    }

    this.logger.error(`${inspect(error)}${details}`);
  }
}
