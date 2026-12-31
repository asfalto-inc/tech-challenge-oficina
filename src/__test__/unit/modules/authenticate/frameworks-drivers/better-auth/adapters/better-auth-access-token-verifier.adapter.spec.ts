import { AuthService } from '@thallesp/nestjs-better-auth';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import {
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import type { BetterAuth } from '@/modules/authenticate/frameworks-drivers/better-auth/auth.js';
import { BetterAuthAccessTokenVerifierAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/adapters/better-auth-access-token-verifier.adapter.js';
import {
  BETTER_AUTH_CONFIG,
  makeBetterAuthOptionsFactory,
} from '../../../../../../utils/modules/authenticate/make-better-auth.js';

const API_URL = BETTER_AUTH_CONFIG.auth.url;

type SigningKey = Awaited<ReturnType<typeof makeSigningKey>>;

type TokenOverrides = {
  key?: SigningKey;
  issuer?: string;
  audience?: string;
  expiresAt?: string;
};

let sut: BetterAuthAccessTokenVerifierAdapter;
let auth: BetterAuth;
let currentKey: SigningKey;
let getJwksSpy: MockInstance<BetterAuth['api']['getJwks']>;

beforeEach(async () => {
  currentKey = await makeSigningKey('key-1');
  setUpFor(API_URL);
});

describe('BetterAuthAccessTokenVerifierAdapter', () => {
  it('should return only the id and the role of the user', async () => {
    const user = await sut.verify(await signToken());

    expect(user).toStrictEqual({ id: 'user-1', role: 'mechanic' });
  });

  it.each<{ case: string; overrides: TokenOverrides }>([
    { case: 'expired', overrides: { expiresAt: '1 second ago' } },
    {
      case: 'issued by another API',
      overrides: { issuer: 'https://outra-api.com' },
    },
    {
      case: 'meant for another API',
      overrides: { audience: 'https://outra-api.com' },
    },
  ])('should return null given a token $case', async ({ overrides }) => {
    const user = await sut.verify(await signToken(overrides));

    expect(user).toBeNull();
  });

  it('should return null given a token signed by a stranger that claims to use our key', async () => {
    const strangerKey = await makeSigningKey('key-1');

    const user = await sut.verify(await signToken({ key: strangerKey }));

    expect(user).toBeNull();
  });

  it('should return null given something that is not a JWT', async () => {
    const user = await sut.verify('session-token.signature');

    expect(user).toBeNull();
  });

  it('should accept what Better Auth signs when its URL ends with a slash', async () => {
    setUpFor(`${API_URL}/`);
    const { options } = await auth.$context;
    const signer = String(options.baseURL);

    const user = await sut.verify(
      await signToken({ issuer: signer, audience: signer }),
    );

    expect(user).toEqual({ id: 'user-1', role: 'mechanic' });
  });

  it('should fetch the public keys only once for many tokens', async () => {
    await sut.verify(await signToken());

    await sut.verify(await signToken());

    expect(getJwksSpy).toHaveBeenCalledOnce();
  });

  it('should not turn a failure to fetch the keys into an invalid token', async () => {
    const connectionLost = new Error('connection lost');
    getJwksSpy.mockRejectedValue(connectionLost);

    const verification = sut.verify(await signToken());

    await expect(verification).rejects.toBe(connectionLost);
  });
});

function setUpFor(url: string): void {
  auth = makeBetterAuthOptionsFactory({
    config: {
      ...BETTER_AUTH_CONFIG,
      auth: { ...BETTER_AUTH_CONFIG.auth, url },
    },
  }).create().auth;
  sut = new BetterAuthAccessTokenVerifierAdapter(new AuthService({ auth }));
  getJwksSpy = vi
    .spyOn(auth.api, 'getJwks')
    .mockResolvedValue({ keys: [currentKey.publicJwk] });
}

async function makeSigningKey(kid: string) {
  const { privateKey, publicKey } = await generateKeyPair('EdDSA');

  return {
    kid,
    privateKey,
    publicJwk: { ...(await exportJWK(publicKey)), alg: 'EdDSA', kid },
  };
}

function signToken({
  key = currentKey,
  issuer = API_URL,
  audience = API_URL,
  expiresAt = '15 minutes',
}: TokenOverrides = {}): Promise<string> {
  return new SignJWT({ role: 'mechanic' })
    .setProtectedHeader({ alg: 'EdDSA', kid: key.kid })
    .setSubject('user-1')
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(key.privateKey);
}
