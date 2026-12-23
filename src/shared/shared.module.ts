import { Module } from '@nestjs/common';
import { PrismaService } from './frameworks-drivers/database/prisma.service.js';

@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class SharedModule {}
