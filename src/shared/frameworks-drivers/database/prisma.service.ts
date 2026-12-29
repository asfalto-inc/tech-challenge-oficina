import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import postgres, { type PostgresClient } from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './generated/contract.js';
import contractJson from './generated/contract.json' with { type: 'json' };

@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly db: PostgresClient<Contract>;

  constructor(@Inject(ConfigService) configService: ConfigService) {
    this.db = postgres({
      contract: contractFromJson<Contract>(contractJson),
      url: configService.get<string>('database.url'),
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.db.close();
  }
}
