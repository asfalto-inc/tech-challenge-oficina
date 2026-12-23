import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Sem DATABASE_URL, só os comandos que acessam o banco (migrate, studio) falham;
    // o `prisma generate` continua funcionando, inclusive no `pnpm install`.
    url: process.env.DATABASE_URL,
  },
});
