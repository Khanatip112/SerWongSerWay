import dotenv from 'dotenv';
import { z } from 'zod';

// Load environment variables from .env file
dotenv.config();

// 1. บังคับเช็กทันทีหากเป็น Production และไม่ได้ตั้งค่า SESSION_SECRET
if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  throw new Error('FATAL: SESSION_SECRET must be set in production');
}

const envSchema = z.object({
  PORT: z
    .string()
    .default('4000')
    .transform((val) => parseInt(val, 10)),
  DATABASE_URL: z
    .string()
    .default('postgresql://postgres:postgres@localhost:5432/pastelpulse?schema=public'),
  // 2. กำหนดค่า fallback เฉพาะตอนที่ไม่ใช่ production (เช่น development / test)
  SESSION_SECRET: z
    .string()
    .min(1)
    .default(
      process.env.NODE_ENV === 'production'
        ? ''
        : 'pastelpulse_default_development_secret_key_12345'
    ),
  CLIENT_ORIGIN: z
    .string()
    .default('http://localhost:5173'),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ Invalid environment configuration:', parsedEnv.error.format());
  throw new Error('Environment configuration validation failed');
}

function parsePostgresDatabaseUrl(
  value: string,
  variableName: string
): { databaseName: string; hostname: string } {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error(`${variableName} must be a valid PostgreSQL URL.`);
  }

  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error(`${variableName} must use the postgres: or postgresql: protocol.`);
  }
  if (!url.hostname) {
    throw new Error(`${variableName} must include a database host.`);
  }

  let databaseName: string;
  try {
    databaseName = decodeURIComponent(url.pathname.slice(1));
  } catch {
    throw new Error(`${variableName} must include a valid database name.`);
  }
  if (!databaseName || databaseName.includes('/')) {
    throw new Error(`${variableName} must include a valid database name.`);
  }

  return {
    databaseName,
    hostname: url.hostname.toLowerCase().replace(/^\[|\]$/g, ''),
  };
}

function resolveTestDatabaseUrl(): string {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();
  if (!testDatabaseUrl) {
    throw new Error('TEST_DATABASE_URL is required when NODE_ENV=test.');
  }

  const testDatabase = parsePostgresDatabaseUrl(testDatabaseUrl, 'TEST_DATABASE_URL');
  if (!['localhost', '127.0.0.1', '::1'].includes(testDatabase.hostname)) {
    throw new Error('TEST_DATABASE_URL must use localhost, 127.0.0.1, or ::1 as its host.');
  }
  if (!testDatabase.databaseName.toLowerCase().endsWith('_test')) {
    throw new Error('The TEST_DATABASE_URL database name must end with "_test".');
  }
  const applicationDatabaseUrl = process.env.DATABASE_URL ?? parsedEnv.data.DATABASE_URL;
  const applicationDatabase = parsePostgresDatabaseUrl(
    applicationDatabaseUrl,
    'DATABASE_URL'
  );
  if (testDatabase.databaseName.toLowerCase() === applicationDatabase.databaseName.toLowerCase()) {
    throw new Error('TEST_DATABASE_URL must target a different database than DATABASE_URL.');
  }

  process.env.TEST_DATABASE_URL = testDatabaseUrl;
  return testDatabaseUrl;
}

function resolveDatabaseUrl(): string {
  if (process.env.NODE_ENV === 'test') {
    return resolveTestDatabaseUrl();
  }
  return (
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/pastelpulse?schema=public'
  );
}

export const config = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : parsedEnv.data.PORT,
  DATABASE_URL: resolveDatabaseUrl(),
  SESSION_SECRET: process.env.SESSION_SECRET || parsedEnv.data.SESSION_SECRET,
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || parsedEnv.data.CLIENT_ORIGIN,
  NODE_ENV: (process.env.NODE_ENV as 'development' | 'test' | 'production') || parsedEnv.data.NODE_ENV,
};

export function getValidatedTestDatabaseUrl(): string {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();
  if (
    config.NODE_ENV !== 'test' ||
    !testDatabaseUrl ||
    testDatabaseUrl !== config.DATABASE_URL
  ) {
    throw new Error('A validated TEST_DATABASE_URL is required before creating a test PrismaClient.');
  }
  return config.DATABASE_URL;
}
