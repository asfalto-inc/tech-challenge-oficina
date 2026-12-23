export interface ErrorReporter {
  report: (error: unknown) => void;
}

export const ERROR_REPORTER = Symbol('ERROR_REPORTER');
