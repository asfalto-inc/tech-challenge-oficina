import type {
  ErrorContext,
  ErrorReporter,
} from '@/shared/application/monitoring/error-reporter.interface.js';

export class FakeErrorReporter implements ErrorReporter {
  reported: { error: unknown; context?: ErrorContext }[] = [];

  report(error: unknown, context?: ErrorContext): void {
    this.reported.push(context === undefined ? { error } : { error, context });
  }
}
