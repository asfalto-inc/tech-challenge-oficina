import type { ErrorReporter } from '@/shared/application/monitoring/error-reporter.interface.js';

export class FakeErrorReporter implements ErrorReporter {
  reported: unknown[] = [];

  report(error: unknown): void {
    this.reported.push(error);
  }
}
