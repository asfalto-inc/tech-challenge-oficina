import type { PrismaService } from '@/shared/frameworks-drivers/database/prisma.service.js';

export async function truncateAll({ db }: PrismaService): Promise<void> {
  await db.execute(
    db.raw.sql`TRUNCATE TABLE "auth"."users", "auth"."verifications" CASCADE`
      .affectedCount()
      .build(),
  );
}
