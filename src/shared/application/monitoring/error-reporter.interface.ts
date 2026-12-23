export type ErrorContext = Record<string, unknown>;

export interface ErrorReporter {
  report: (error: unknown, context?: ErrorContext) => void;
}

export const ERROR_REPORTER = Symbol('ERROR_REPORTER');
