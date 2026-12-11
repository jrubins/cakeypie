#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/4cc54f1348dfc4cc388c53d8bb9761f7d3b0a59570a49ecf339c1774c5be8981/contract';
import endContract from '../../snapshots/4cc54f1348dfc4cc388c53d8bb9761f7d3b0a59570a49ecf339c1774c5be8981/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/bb63d74cae4c817a56d7cb26e4a30354f2c639620e72754af61a3d7e81ad951f/contract';
import startContract from '../../snapshots/bb63d74cae4c817a56d7cb26e4a30354f2c639620e72754af61a3d7e81ad951f/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Vote',
        column: col('reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'Vote',
        index: 'Vote_thingId_updatedAt_idx_8b80caa3',
        columns: ['thingId', 'updatedAt'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
