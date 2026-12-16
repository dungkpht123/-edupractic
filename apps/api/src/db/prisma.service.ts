import { Global, Injectable, Module, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from '../config.ts';
import { Prisma, PrismaClient } from '../generated/prisma/client.ts';

/** The client, or the transaction that the caller is in. */
export type Db = Prisma.TransactionClient;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({ adapter: new PrismaPg({ connectionString: config.databaseUrl }) });
  }

  /** All or nothing. Audit entries and notifications belong in the same transaction as the change they describe. */
  write<T>(work: (tx: Db) => Promise<T>): Promise<T> {
    return this.$transaction(work, { maxWait: 10_000, timeout: 20_000 });
  }

  onModuleDestroy() {
    return this.$disconnect();
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
