import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hash, type Options, verify } from '@node-rs/argon2';
import type { PasswordHasher } from '@/modules/authenticate/application/ports/password-hasher.interface.js';

const ARGON2_OPTIONS = {
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 4,
} as const satisfies Options;

@Injectable()
export class Argon2PasswordHasherAdapter implements PasswordHasher {
  private readonly options: Options;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.options = {
      ...ARGON2_OPTIONS,
      secret: Buffer.from(
        config.getOrThrow<string>('auth.passwordPepper'),
        'utf8',
      ),
    };
  }

  hash(password: string): Promise<string> {
    return hash(password, this.options);
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    try {
      return await verify(passwordHash, password, this.options);
    } catch {
      return false;
    }
  }
}
