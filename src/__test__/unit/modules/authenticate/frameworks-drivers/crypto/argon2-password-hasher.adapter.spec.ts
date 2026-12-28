import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it } from 'vitest';
import { Argon2PasswordHasherAdapter } from '@/modules/authenticate/frameworks-drivers/crypto/argon2-password-hasher.adapter.js';

const PEPPER = 'p'.repeat(32);
const PASSWORD = 'strong-password-123';

let sut: Argon2PasswordHasherAdapter;

beforeEach(() => {
  sut = _hasherWithPepper(PEPPER);
});

describe('Argon2PasswordHasherAdapter', () => {
  it('should hash with Argon2id and the configured costs', async () => {
    const passwordHash = await sut.hash(PASSWORD);

    expect(passwordHash).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=4\$/);
  });

  it('should produce a different hash each time for the same password', async () => {
    const first = await sut.hash(PASSWORD);

    const second = await sut.hash(PASSWORD);

    expect(second).not.toBe(first);
  });

  it('should accept the password that produced the hash', async () => {
    const passwordHash = await sut.hash(PASSWORD);

    const matches = await sut.verify(PASSWORD, passwordHash);

    expect(matches).toBe(true);
  });

  it('should reject a different password', async () => {
    const passwordHash = await sut.hash(PASSWORD);

    const matches = await sut.verify('another-password-123', passwordHash);

    expect(matches).toBe(false);
  });

  it('should reject the right password when the pepper is different', async () => {
    const passwordHash = await sut.hash(PASSWORD);
    const hasherWithOtherPepper = _hasherWithPepper('q'.repeat(32));

    const matches = await hasherWithOtherPepper.verify(PASSWORD, passwordHash);

    expect(matches).toBe(false);
  });

  it('should return false instead of throwing for a hash that is not Argon2', async () => {
    const matches = await sut.verify(PASSWORD, 'not-an-argon2-hash');

    expect(matches).toBe(false);
  });

  it('should refuse to start without a configured pepper', () => {
    const config = new ConfigService({ auth: {} });

    expect(() => new Argon2PasswordHasherAdapter(config)).toThrow(
      /auth\.passwordPepper/,
    );
  });
});

function _hasherWithPepper(pepper: string): Argon2PasswordHasherAdapter {
  return new Argon2PasswordHasherAdapter(
    new ConfigService({ auth: { passwordPepper: pepper } }),
  );
}
