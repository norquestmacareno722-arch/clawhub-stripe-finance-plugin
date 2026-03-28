import dotenv from 'dotenv';
import { z } from 'zod';

// Load environment variables
dotenv.config();

// Environment variable schema validation
const EnvSchema = z.object({
  // Database configuration
  DATABASE_URL: z.string().url().describe('PostgreSQL connection URL'),
  DATABASE_SSL: z.boolean().default(false).describe('Enable SSL for database connections'),
  
  // Stripe configuration
  STRIPE_SECRET_KEY: z.string().min(1).describe('Stripe secret API key'),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).describe('Stripe webhook signing secret'),
  
  // Plugin configuration
  PLUGIN_NAME: z.string().default('clawhub-stripe-finance').describe('Plugin identifier'),
  API_RATE_LIMIT: z.number().int().positive().default(100).describe('API calls per hour per user'),
  USAGE_RETENTION_DAYS: z.number().int().positive().default(30).describe('How long to retain usage records'),
  
  // OAuth-like token configuration
  TOKEN_EXPIRY_HOURS: z.number().int().positive().default(24).describe('API key expiry duration in hours'),
  TOKEN_ROTATION_ENABLED: z.boolean().default(true).describe('Enable automatic token rotation'),
});

export type EnvConfig = z.infer<typeof EnvSchema>;

let envConfig: EnvConfig;

try {
  envConfig = EnvSchema.parse(process.env);
} catch (error) {
  if (error instanceof z.ZodError) {
    const errorMessages = error.errors.map((err) => 
      `${err.path.join('.')}: ${err.message}`
    ).join('\n');
    throw new Error(`Invalid environment configuration:\n${errorMessages}`);
  }
  throw error;
}

export const env = envConfig;