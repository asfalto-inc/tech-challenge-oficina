import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js';

let sut: PrismaService;

beforeEach(() => {
  sut = new PrismaService(
    new ConfigService({
      database: { url: 'postgresql://oficina:secret@localhost:5499/oficina' },
    }),
  );
});

describe('PrismaService', () => {
  it('should disconnect from the database when the module is destroyed', async () => {
    const disconnectSpy = vi
      .spyOn(sut, '$disconnect')
      .mockResolvedValue(undefined);

    await sut.onModuleDestroy();

    expect(disconnectSpy).toHaveBeenCalledExactlyOnceWith();
  });
});
