#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/a3c1fc1208a263cd29ea12f20db292f5dad3d97329cdd4a11fa918714b6c5a0e/contract';
import startContract from '../../snapshots/a3c1fc1208a263cd29ea12f20db292f5dad3d97329cdd4a11fa918714b6c5a0e/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/bb63d74cae4c817a56d7cb26e4a30354f2c639620e72754af61a3d7e81ad951f/contract';
import endContract from '../../snapshots/bb63d74cae4c817a56d7cb26e4a30354f2c639620e72754af61a3d7e81ad951f/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Thing',
        column: col('imageUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Thing',
        column: col('sourceUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
