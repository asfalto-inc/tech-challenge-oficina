import { Logger } from '@nestjs/common';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { LoggerErrorReporter } from '@/shared/frameworks-drivers/monitoring/logger-error-reporter.adapter.js';

let sut: LoggerErrorReporter;
let errorSpy: MockInstance;

beforeEach(() => {
  errorSpy = vi
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);
  sut = new LoggerErrorReporter();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('LoggerErrorReporter', () => {
  it('should log the message and the stack of an Error', () => {
    const failure = new Error('database is down');

    sut.report(failure);

    expect(errorSpy).toHaveBeenCalledExactlyOnceWith(
      'database is down',
      failure.stack,
    );
  });

  it('should log a readable representation of a value that is not an Error', () => {
    sut.report({ code: 'TIMEOUT', attempts: 3 });

    expect(errorSpy).toHaveBeenCalledExactlyOnceWith(
      "{ code: 'TIMEOUT', attempts: 3 }",
    );
  });

  it('should append the context to the message of an Error', () => {
    const failure = new Error('stock broke');

    sut.report(failure, { eventName: 'work-orders.service-estimate-approved' });

    expect(errorSpy).toHaveBeenCalledExactlyOnceWith(
      "stock broke { eventName: 'work-orders.service-estimate-approved' }",
      failure.stack,
    );
  });

  it('should append the context to a value that is not an Error', () => {
    sut.report('timeout', { attempt: 2 });

    expect(errorSpy).toHaveBeenCalledExactlyOnceWith(
      "'timeout' { attempt: 2 }",
    );
  });
});
