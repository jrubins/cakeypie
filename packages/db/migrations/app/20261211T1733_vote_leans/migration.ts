#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/4cc54f1348dfc4cc388c53d8bb9761f7d3b0a59570a49ecf339c1774c5be8981/contract';
import startContract from '../../snapshots/4cc54f1348dfc4cc388c53d8bb9761f7d3b0a59570a49ecf339c1774c5be8981/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/bcea4c5a081b81e3da5144996a4ea4f50f84b04b5ea503f14dc00af39bcdd8ac/contract';
import endContract from '../../snapshots/bcea4c5a081b81e3da5144996a4ea4f50f84b04b5ea503f14dc00af39bcdd8ac/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Vote',
        column: col('sure', 'bool', {
          notNull: true,
          default: lit(true),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.dropNotNull({ schema: 'public', table: 'Vote', column: 'side' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
