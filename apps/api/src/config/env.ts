import * as dotenv from 'dotenv';
import * as path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  HOST: z.string().default('0.0.0.0'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  APP_SECRET: z.string().default('dev-secret-jwt-key-minimum-32-chars-long-12345'),
  DATABASE_URL: z.string().default('postgresql://crm_user:crm_password@localhost:5432/crm_db'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:5174,http://localhost:5175'),
  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  META_VERIFY_TOKEN: z.string().default('dev_verify_token_123'),
  NOVA_POSHTA_API_KEY: z.string().optional().default(''),
  MONO_TOKEN: z.string().optional().default(''),
  
  // Checkbox (ПРРО)
  CHECKBOX_LICENSE_KEY: z.string().optional().default(''),
  CHECKBOX_CASHIER_LOGIN: z.string().optional().default(''),
  CHECKBOX_CASHIER_PIN: z.string().optional().default(''),
  
  // Сповіщення про заявки та зворотний зв'язок (Email / Telegram)
  ADMIN_EMAIL: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional().default('DirectCRM <noreply@indirect.biz>'),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_ADMIN_CHAT_ID: z.string().optional(),

  // Автопілот: етап розгортання (off | early_access | all) — також аварійний вимикач (ADR-0005)
  AUTOPILOT_ROLLOUT: z.enum(['off', 'early_access', 'all']).default('off'),

  // Середовище розгортання (staging задається в Coolify; NODE_ENV там теж production)
  APP_ENV: z.enum(['development', 'staging', 'production']).default('development'),
});

export const env = envSchema.parse(process.env);
