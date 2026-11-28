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

function resolveDatabaseUrl(): string {
  if (process.env.NODE_ENV === 'test') {
    const testDatabaseUrl = process.env.TEST_DATABASE_URL;
    if (!testDatabaseUrl) {
      throw new Error('TEST_DATABASE_URL is required in test mode; refusing unsafe database fallback.');
    }

    let parsedTestDatabaseUrl: URL;
    try {
      parsedTestDatabaseUrl = new URL(testDatabaseUrl);
    } catch {
      throw new Error('TEST_DATABASE_URL must be a valid PostgreSQL URL for a dedicated local test database.');
    }

    const databaseName = decodeURIComponent(parsedTestDatabaseUrl.pathname.slice(1));
    if (
      !['postgres:', 'postgresql:'].includes(parsedTestDatabaseUrl.protocol) ||
      !['localhost', '127.0.0.1'].includes(parsedTestDatabaseUrl.hostname) ||
      !parsedTestDatabaseUrl.port ||
      Number(parsedTestDatabaseUrl.port) <= 5434 ||
      parsedTestDatabaseUrl.username !== 'pastelpulse_test_user' ||
      databaseName !== 'pastelpulse_test'
    ) {
      throw new Error(
        'TEST_DATABASE_URL must use localhost on an unused port above 5434 with database pastelpulse_test and user pastelpulse_test_user.'
      );
    }

    if (process.env.DATABASE_URL && process.env.DATABASE_URL !== testDatabaseUrl) {
      throw new Error('DATABASE_URL must match TEST_DATABASE_URL in test mode.');
    }

    return testDatabaseUrl;
  }

  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;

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
