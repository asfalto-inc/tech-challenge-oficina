import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  DomainError,
  ERROR_KIND,
  type ErrorKind,
} from '@/shared/domain/errors/domain-error.js';

const STATUS_BY_KIND: Record<ErrorKind, HttpStatus> = {
  [ERROR_KIND.INVALID_INPUT]: HttpStatus.BAD_REQUEST,
  [ERROR_KIND.UNAUTHORIZED]: HttpStatus.UNAUTHORIZED,
  [ERROR_KIND.FORBIDDEN]: HttpStatus.FORBIDDEN,
  [ERROR_KIND.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [ERROR_KIND.CONFLICT]: HttpStatus.CONFLICT,
};

@Catch(DomainError)
export class DomainErrorFilter implements ExceptionFilter<DomainError> {
  catch(error: DomainError, host: ArgumentsHost): void {
    const statusCode = STATUS_BY_KIND[error.kind];

    host.switchToHttp().getResponse<Response>().status(statusCode).json({
      statusCode,
      code: error.code,
      message: error.message,
    });
  }
}
