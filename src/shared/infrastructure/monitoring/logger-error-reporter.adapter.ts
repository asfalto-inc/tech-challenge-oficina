import { inspect } from 'node:util';
import { Injectable, Logger } from '@nestjs/common';
import type { ErrorReporter } from '@/shared/application/monitoring/error-reporter.interface.js';

@Injectable()
export class LoggerErrorReporter implements ErrorReporter {
  private readonly logger = new Logger('ErrorReporter');

  report(error: unknown): void {
    if (error instanceof Error) {
      this.logger.error(error.message, error.stack);

      return;
    }

    this.logger.error(inspect(error));
  }
}
