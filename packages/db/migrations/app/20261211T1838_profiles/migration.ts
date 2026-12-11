#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/a107680fd384e9b1445da0f0feff82193dcf1b05c97f818d9cf7790580eba5f6/contract';
import endContract from '../../snapshots/a107680fd384e9b1445da0f0feff82193dcf1b05c97f818d9cf7790580eba5f6/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/bcea4c5a081b81e3da5144996a4ea4f50f84b04b5ea503f14dc00af39bcdd8ac/contract';
import startContract from '../../snapshots/bcea4c5a081b81e3da5144996a4ea4f50f84b04b5ea503f14dc00af39bcdd8ac/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'Profile',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
