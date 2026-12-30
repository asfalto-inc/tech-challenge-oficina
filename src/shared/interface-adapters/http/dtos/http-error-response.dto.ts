import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Descreve no Swagger o corpo de erro que o próprio Nest monta, sem passar
 * pelo `DomainErrorFilter`: o 400 do `ValidationPipe` e as exceções HTTP, como
 * o 401 do `AuthGuard`.
 *
 * Só documenta: a aplicação nunca cria esta classe nem responde com ela.
 *
 * @example
 * // 400 do ValidationPipe: `message` em lista e `error` presente
 * { "statusCode": 400, "message": ["password must be longer than or equal to 8 characters"], "error": "Bad Request" }
 *
 * @example
 * // 401 do AuthGuard: `message` em texto e sem `error`
 * { "statusCode": 401, "message": "Unauthorized" }
 *
 * @see DomainErrorResponseDto para o formato dos erros de domínio.
 */
export class HttpErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: ['password must be longer than or equal to 8 characters'],
  })
  message: string | string[];

  @ApiPropertyOptional({ example: 'Bad Request' })
  error?: string;
}
