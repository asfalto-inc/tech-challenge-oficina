import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiTooManyRequestsResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { DomainErrorResponseDto } from '@/shared/interface-adapters/http/dtos/domain-error-response.dto.js';
import { HttpErrorResponseDto } from '@/shared/interface-adapters/http/dtos/http-error-response.dto.js';

export const ApiSetPassword = (): MethodDecorator =>
  applyDecorators(
    ApiExtraModels(DomainErrorResponseDto, HttpErrorResponseDto),
    ApiNoContentResponse({ description: 'Senha definida' }),
    ApiBadRequestResponse({
      description:
        'Senha fora das regras (formato do ValidationPipe) ou usuário que já tem senha (PASSWORD_ALREADY_SET)',
      schema: {
        oneOf: [
          { $ref: getSchemaPath(HttpErrorResponseDto) },
          { $ref: getSchemaPath(DomainErrorResponseDto) },
        ],
      },
    }),
    ApiTooManyRequestsResponse({
      description:
        'Mais de 3 tentativas em 10 segundos pelo mesmo IP. O header Retry-After diz quantos segundos esperar',
      type: HttpErrorResponseDto,
    }),
  );
