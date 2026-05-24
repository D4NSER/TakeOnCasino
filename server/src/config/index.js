const { z } = require('zod');
require('dotenv').config({ quiet: true });

const envSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1).default('file:./dev.db'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
  STRIPE_SECRET_KEY: z.string().min(1, 'STRIPE_SECRET_KEY is required'),
  STRIPE_PUBLISHABLE_KEY: z.string().min(1, 'STRIPE_PUBLISHABLE_KEY is required'),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  CLIENT_ORIGIN: z.string().default('*'),
  LOG_LEVEL: z.string().default('info'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const first = parsed.error.issues[0];
  const message = first ? `${first.path.join('.')}: ${first.message}` : 'Invalid environment configuration';
  throw new Error(`Configuration error - ${message}`);
}

const config = parsed.data;

module.exports = {
  ...config,
  isProd: config.NODE_ENV === 'production',
};
