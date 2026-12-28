import type { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js';

export async function truncateAll(prismaService: PrismaService): Promise<void> {
  await prismaService.$executeRaw`TRUNCATE TABLE "auth"."users", "auth"."verifications" CASCADE`;
}
