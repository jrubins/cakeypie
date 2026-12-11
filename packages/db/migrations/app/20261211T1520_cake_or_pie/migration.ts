#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/bfc63ded7cff092bbbde81aaa099a91605285448c046f2ecf0f08fd40f3a9635/contract';
import endContract from '../../snapshots/bfc63ded7cff092bbbde81aaa099a91605285448c046f2ecf0f08fd40f3a9635/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d66c50f1ad3d9edd716db2f69f1e229877832c8c35121487a8f8e43df1253466/contract';
import startContract from '../../snapshots/d66c50f1ad3d9edd716db2f69f1e229877832c8c35121487a8f8e43df1253466/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'Thing',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Vote',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('thingId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('verdict', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('Vote_verdict_check_aaa66b2c', sql`"verdict" IN ('cake', 'pie')`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Thing',
        constraint: 'Thing_key_key',
        columns: ['key'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Vote',
        constraint: 'Vote_thingId_userId_key',
        columns: ['thingId', 'userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Thing',
        index: 'Thing_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Vote',
        index: 'Vote_thingId_idx_ef429fb4',
        columns: ['thingId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Vote',
        foreignKey: {
          name: 'Vote_thingId_fkey',
          columns: ['thingId'],
          references: { schema: 'public', table: 'Thing', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
