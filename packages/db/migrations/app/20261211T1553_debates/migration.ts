#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/a3c1fc1208a263cd29ea12f20db292f5dad3d97329cdd4a11fa918714b6c5a0e/contract';
import endContract from '../../snapshots/a3c1fc1208a263cd29ea12f20db292f5dad3d97329cdd4a11fa918714b6c5a0e/contract.json' with { type: 'json' };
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
        table: 'Debate',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('sideA', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sideB', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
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
          col('debateId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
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
          col('side', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('thingId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('Vote_side_check_2edba95b', sql`"side" IN ('a', 'b')`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Debate',
        constraint: 'Debate_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Thing',
        constraint: 'Thing_debateId_key_key',
        columns: ['debateId', 'key'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Vote',
        constraint: 'Vote_thingId_userId_key',
        columns: ['thingId', 'userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Debate',
        index: 'Debate_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Thing',
        index: 'Thing_debateId_createdAt_idx_1808f48c',
        columns: ['debateId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Thing',
        index: 'Thing_debateId_idx_474f63c5',
        columns: ['debateId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Vote',
        index: 'Vote_thingId_idx_ef429fb4',
        columns: ['thingId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Thing',
        foreignKey: {
          name: 'Thing_debateId_fkey',
          columns: ['debateId'],
          references: { schema: 'public', table: 'Debate', columns: ['id'] },
          onDelete: 'cascade',
        },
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
