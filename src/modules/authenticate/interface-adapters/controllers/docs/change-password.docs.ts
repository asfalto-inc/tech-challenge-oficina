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

export const ApiChangePassword = (): MethodDecorator =>
  applyDecorators(
    ApiExtraModels(DomainErrorResponseDto, HttpErrorResponseDto),
    ApiNoContentResponse({
      description:
        'Senha trocada. Todas as sessões do usuário são encerradas, e a resposta traz o cookie de uma sessão nova',
    }),
    ApiBadRequestResponse({
      description:
        'Senha fora das regras (formato do ValidationPipe), senha atual errada (INVALID_CURRENT_PASSWORD) ou usuário sem senha (PASSWORD_NOT_SET)',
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
