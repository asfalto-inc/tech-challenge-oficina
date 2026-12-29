import type { IncomingHttpHeaders } from 'node:http';
import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ChangePasswordUseCase } from '@/modules/authenticate/application/use-cases/change-password.use-case.js';
import { SetPasswordUseCase } from '@/modules/authenticate/application/use-cases/set-password.use-case.js';
import { ApiChangePassword } from '@/modules/authenticate/interface-adapters/controllers/docs/change-password.docs.js';
import { ApiSetPassword } from '@/modules/authenticate/interface-adapters/controllers/docs/set-password.docs.js';
import { ChangePasswordDto } from '@/modules/authenticate/interface-adapters/controllers/dtos/change-password.dto.js';
import { SetPasswordDto } from '@/modules/authenticate/interface-adapters/controllers/dtos/set-password.dto.js';

type SessionCookieWriter = {
  setHeader: (name: 'Set-Cookie', value: string[]) => unknown;
};

@ApiTags('account')
@Controller('account')
@UseGuards(ThrottlerGuard)
export class AccountController {
  constructor(
    @Inject(SetPasswordUseCase)
    private readonly setPasswordUseCase: SetPasswordUseCase,
    @Inject(ChangePasswordUseCase)
    private readonly changePasswordUseCase: ChangePasswordUseCase,
  ) {}

  @Post('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiSetPassword()
  async setPassword(
    @Headers() headers: IncomingHttpHeaders,
    @Body() setPasswordDto: SetPasswordDto,
  ): Promise<void> {
    await this.setPasswordUseCase.execute({
      headers,
      password: setPasswordDto.password,
    });
  }

  @Patch('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiChangePassword()
  async changePassword(
    @Headers() headers: IncomingHttpHeaders,
    @Body() changePasswordDto: ChangePasswordDto,
    @Res({ passthrough: true }) response: SessionCookieWriter,
  ): Promise<void> {
    const { sessionCookies } = await this.changePasswordUseCase.execute({
      headers,
      currentPassword: changePasswordDto.currentPassword,
      newPassword: changePasswordDto.newPassword,
    });

    response.setHeader('Set-Cookie', sessionCookies);
  }
}
