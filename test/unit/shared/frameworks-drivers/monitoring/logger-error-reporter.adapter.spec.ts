import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoggerErrorReporter } from '@/shared/frameworks-drivers/monitoring/logger-error-reporter.adapter.js';

let sut: LoggerErrorReporter;

beforeEach(() => {
  sut = new LoggerErrorReporter();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('LoggerErrorReporter', () => {
  it('should log the message and the stack of an Error', () => {
    const errorSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const failure = new Error('database is down');

    sut.report(failure);

    expect(errorSpy).toHaveBeenCalledExactlyOnceWith(
      'database is down',
      failure.stack,
    );
  });

  it('should log a readable representation of a value that is not an Error', () => {
    const errorSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    sut.report({ code: 'TIMEOUT', attempts: 3 });

    expect(errorSpy).toHaveBeenCalledExactlyOnceWith(
      "{ code: 'TIMEOUT', attempts: 3 }",
    );
  });
});
