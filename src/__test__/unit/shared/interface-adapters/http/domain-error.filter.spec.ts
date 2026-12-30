import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host.js';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DomainError,
  ERROR_KIND,
  type ErrorKind,
} from '@/shared/domain/errors/domain-error.js';
import { DomainErrorFilter } from '@/shared/interface-adapters/http/domain-error.filter.js';

class SampleError extends DomainError {
  readonly code = 'SAMPLE_ERROR';

  constructor(readonly kind: ErrorKind) {
    super('Sample message');
  }
}

class CapturedResponse {
  statusCode: number | undefined = undefined;
  body: unknown = undefined;

  status(statusCode: number): this {
    this.statusCode = statusCode;

    return this;
  }

  json(body: unknown): this {
    this.body = body;

    return this;
  }
}

let sut: DomainErrorFilter;
let response: CapturedResponse;

beforeEach(() => {
  sut = new DomainErrorFilter();
  response = new CapturedResponse();
});

describe('DomainErrorFilter', () => {
  it.each([
    { kind: ERROR_KIND.INVALID_INPUT, statusCode: 400 },
    { kind: ERROR_KIND.UNAUTHORIZED, statusCode: 401 },
    { kind: ERROR_KIND.FORBIDDEN, statusCode: 403 },
    { kind: ERROR_KIND.NOT_FOUND, statusCode: 404 },
    { kind: ERROR_KIND.CONFLICT, statusCode: 409 },
  ])(
    'should answer $statusCode with the code and message for $kind',
    ({ kind, statusCode }) => {
      sut.catch(
        new SampleError(kind),
        new ExecutionContextHost([{}, response]),
      );

      expect(response.statusCode).toBe(statusCode);
      expect(response.body).toEqual({
        statusCode,
        code: 'SAMPLE_ERROR',
        message: 'Sample message',
      });
    },
  );

  it('should name each error after its own class', () => {
    expect(new SampleError(ERROR_KIND.NOT_FOUND).name).toBe('SampleError');
  });
});
