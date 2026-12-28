import type { Request } from 'express';
import {
  Body,
  Controller,
  HttpCode,
  HttpException,
  Inject,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { isAPIError } from 'better-auth/api';
import { fromNodeHeaders } from 'better-auth/node';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { SetPasswordDto } from '@/modules/authenticate/interface-adapters/controllers/dtos/set-password.dto.js';

@ApiTags('profile')
@Controller('profile')
export class ProfileController {
  constructor(
    @Inject(AuthService) private readonly authService: AuthService<BetterAuth>,
  ) {}

  @Post('password')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Senha definida' })
  @ApiBadRequestResponse({
    description: 'Senha fora das regras ou usuário que já tem senha',
  })
  @ApiUnauthorizedResponse({ description: 'Sem sessão' })
  async setPassword(
    @Req() req: Request,
    @Body() body: SetPasswordDto,
  ): Promise<void> {
    try {
      await this.authService.api.setPassword({
        body: { newPassword: body.password },
        headers: fromNodeHeaders(req.headers),
      });
    } catch (error) {
      if (isAPIError(error)) {
        throw new HttpException(error.body ?? error.message, error.statusCode);
      }

      throw error;
    }
  }
}
