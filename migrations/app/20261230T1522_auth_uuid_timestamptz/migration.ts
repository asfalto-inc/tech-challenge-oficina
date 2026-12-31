#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/4673dbf4d6e33a0a6db7dd8295b79a00e95133085f9af6932145c11e657240c4/contract';
import endContract from '../../snapshots/4673dbf4d6e33a0a6db7dd8295b79a00e95133085f9af6932145c11e657240c4/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/da827b131f1cd160ffcf0bcdd2b9d1393b2141346e9164c05660d87ad6322f14/contract';
import startContract from '../../snapshots/da827b131f1cd160ffcf0bcdd2b9d1393b2141346e9164c05660d87ad6322f14/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

const idAsUuid = (column: string) =>
  `overlay(overlay(md5("${column}") placing '4' from 13) placing '8' from 17)::uuid`;
const utcDate = (column: string) => `"${column}" AT TIME ZONE 'UTC'`;

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'auth',
        table: 'accounts',
        constraint: 'accounts_user_id_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'auth',
        table: 'sessions',
        constraint: 'sessions_user_id_fkey',
        kind: 'foreignKey',
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'accounts',
        column: 'access_token_expires_at',
        type: 'timestamptz(3)',
        using: utcDate('access_token_expires_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'accounts',
        column: 'created_at',
        type: 'timestamptz(3)',
        using: utcDate('created_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'accounts',
        column: 'id',
        type: 'uuid',
        using: idAsUuid('id'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'accounts',
        column: 'refresh_token_expires_at',
        type: 'timestamptz(3)',
        using: utcDate('refresh_token_expires_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'accounts',
        column: 'updated_at',
        type: 'timestamptz(3)',
        using: utcDate('updated_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'accounts',
        column: 'user_id',
        type: 'uuid',
        using: idAsUuid('user_id'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'jwks',
        column: 'created_at',
        type: 'timestamptz(3)',
        using: utcDate('created_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'jwks',
        column: 'expires_at',
        type: 'timestamptz(3)',
        using: utcDate('expires_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'jwks',
        column: 'id',
        type: 'uuid',
        using: idAsUuid('id'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'sessions',
        column: 'created_at',
        type: 'timestamptz(3)',
        using: utcDate('created_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'sessions',
        column: 'expires_at',
        type: 'timestamptz(3)',
        using: utcDate('expires_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'sessions',
        column: 'id',
        type: 'uuid',
        using: idAsUuid('id'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'sessions',
        column: 'updated_at',
        type: 'timestamptz(3)',
        using: utcDate('updated_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'sessions',
        column: 'user_id',
        type: 'uuid',
        using: idAsUuid('user_id'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'users',
        column: 'ban_expires',
        type: 'timestamptz(3)',
        using: utcDate('ban_expires'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'users',
        column: 'created_at',
        type: 'timestamptz(3)',
        using: utcDate('created_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'users',
        column: 'id',
        type: 'uuid',
        using: idAsUuid('id'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'users',
        column: 'updated_at',
        type: 'timestamptz(3)',
        using: utcDate('updated_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'verifications',
        column: 'created_at',
        type: 'timestamptz(3)',
        using: utcDate('created_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'verifications',
        column: 'expires_at',
        type: 'timestamptz(3)',
        using: utcDate('expires_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'verifications',
        column: 'id',
        type: 'uuid',
        using: idAsUuid('id'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'verifications',
        column: 'updated_at',
        type: 'timestamptz(3)',
        using: utcDate('updated_at'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'accounts',
        column: 'account_id',
        type: 'uuid',
        using: idAsUuid('account_id'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'accounts',
        column: 'account_id',
        type: 'text',
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'sessions',
        column: 'impersonated_by',
        type: 'uuid',
        using: idAsUuid('impersonated_by'),
      }),
      this.alterColumnType({
        schema: 'auth',
        table: 'sessions',
        column: 'impersonated_by',
        type: 'text',
      }),
      this.addForeignKey({
        schema: 'auth',
        table: 'accounts',
        foreignKey: {
          name: 'accounts_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'auth', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'auth',
        table: 'sessions',
        foreignKey: {
          name: 'sessions_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'auth', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
