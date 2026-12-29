import { ApiProperty } from '@nestjs/swagger';

/**
 * Descreve no Swagger o corpo que o `DomainErrorFilter` responde quando um
 * caso de uso lança um `DomainError`. O status vem do `kind` do erro
 * (`INVALID_INPUT` vira 400, `NOT_FOUND` vira 404...), e o `code` diz qual
 * regra foi quebrada, para o front tratar cada caso sem depender da mensagem.
 *
 * Só documenta: o filtro monta o corpo direto, sem criar esta classe.
 *
 * @example
 * // 400 de POST /account/password para quem já tem senha
 * { "statusCode": 400, "code": "PASSWORD_ALREADY_SET", "message": "User already has a password set" }
 *
 * @see HttpErrorResponseDto para o formato dos erros que o próprio Nest monta.
 */
export class DomainErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: 'PASSWORD_ALREADY_SET' })
  code: string;

  @ApiProperty({ example: 'User already has a password set' })
  message: string;
}
