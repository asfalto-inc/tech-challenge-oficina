import 'dotenv/config';
import {
  defineConfig,
  postgres18,
  postgresDriver,
  prisma7Schema,
} from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

export default definePrismaConfig({
  orm: defineConfig({
    contract: prisma7Schema('prisma/schema', {
      requiredCapabilities: [...postgres18, ...postgresDriver],
    }),
    output: 'src/shared/frameworks-drivers/database/generated',
    db: { connection: process.env['DATABASE_URL'] },
  }),
});
