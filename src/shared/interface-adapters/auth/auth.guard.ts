import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  SESSION_READER,
  type SessionReader,
} from '@/shared/application/auth/session-reader.interface.js';
import type { AuthenticatedRequest } from '@/shared/interface-adapters/auth/authenticated-request.js';
import { IS_PUBLIC_KEY } from '@/shared/interface-adapters/auth/public.decorator.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(SESSION_READER) private readonly sessionReader: SessionReader,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.sessionReader.read(request.headers);

    if (user) {
      request.user = user;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isPublic) {
      return true;
    }

    if (!user) {
      throw new UnauthorizedException();
    }

    return true;
  }
}
