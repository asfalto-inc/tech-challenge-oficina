import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import {
  ACCESS_TOKEN_VERIFIER,
  type AccessTokenVerifier,
} from '@/shared/application/auth/access-token-verifier.interface.js';
import {
  SESSION_READER,
  type SessionReader,
  type SessionReading,
} from '@/shared/application/auth/session-reader.interface.js';
import type { AuthenticatedRequest } from '@/shared/interface-adapters/auth/authenticated-request.js';
import { IS_PUBLIC_KEY } from '@/shared/interface-adapters/auth/public.decorator.js';

const BEARER_TOKEN = /^Bearer (\S+)$/i;

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(ACCESS_TOKEN_VERIFIER)
    private readonly accessTokenVerifier: AccessTokenVerifier,
    @Inject(SESSION_READER) private readonly sessionReader: SessionReader,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.isPublic(context)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const { user, cookiesToSet } = await this.authenticate(request);

    this.sendCookies(cookiesToSet, context);

    if (!user) {
      throw new UnauthorizedException();
    }

    request.user = user;

    return true;
  }

  private async authenticate({
    headers,
  }: AuthenticatedRequest): Promise<SessionReading> {
    const accessToken = BEARER_TOKEN.exec(headers.authorization ?? '')?.[1];

    if (accessToken === undefined) {
      return await this.sessionReader.readCookies(headers.cookie);
    }

    const user = await this.accessTokenVerifier.verify(accessToken);

    return {
      user: user,
      cookiesToSet: [],
    };
  }

  private sendCookies(cookies: string[], context: ExecutionContext): void {
    if (cookies.length === 0) {
      return;
    }

    const response = context.switchToHttp().getResponse<Response>();

    response.setHeader('Set-Cookie', cookies);
    response.setHeader('Cache-Control', 'no-store');
  }

  private isPublic(context: ExecutionContext): boolean {
    return (
      this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false
    );
  }
}
