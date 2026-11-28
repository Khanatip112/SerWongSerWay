import { PrismaClient } from '@prisma/client';
import { config, getValidatedTestDatabaseUrl } from '../config/index.js';

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

const databaseUrl =
  config.NODE_ENV === 'test' ? getValidatedTestDatabaseUrl() : config.DATABASE_URL;

export const prisma =
  (config.NODE_ENV !== 'test' && global.__prisma) ||
  new PrismaClient({
    datasources: {
      db: {
        url: databaseUrl,
      },
    },
  });

if (config.NODE_ENV === 'development') {
  global.__prisma = prisma;
}

export default prisma;
