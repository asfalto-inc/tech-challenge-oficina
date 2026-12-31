#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/657ccfc3f8a0772e47d8d8a356579bea3caabba9a3b34704d8d1e3f55be5fadb/contract';
import startContract from '../../snapshots/657ccfc3f8a0772e47d8d8a356579bea3caabba9a3b34704d8d1e3f55be5fadb/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/da827b131f1cd160ffcf0bcdd2b9d1393b2141346e9164c05660d87ad6322f14/contract';
import endContract from '../../snapshots/da827b131f1cd160ffcf0bcdd2b9d1393b2141346e9164c05660d87ad6322f14/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'auth',
        table: 'jwks',
        columns: [
          col('alg', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('crv', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('expires_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('private_key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('public_key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
