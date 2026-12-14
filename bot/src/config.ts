import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  whatsappProvider: (
    process.env.WHATSAPP_PROVIDER ||
    (process.env.WASENDER_API_KEY ? 'wasender' : process.env.WHAPI_TOKEN ? 'whapi' : 'openwa')
  ).toLowerCase() as 'openwa' | 'whapi' | 'wasender',
  wasenderApiKey: process.env.WASENDER_API_KEY || '',
  wasenderApiUrl: (process.env.WASENDER_API_URL || 'https://www.wasenderapi.com/api').replace(/\/+$/, ''),
  wasenderWebhookSecret: process.env.WASENDER_WEBHOOK_SECRET || '',
  botPublicDomain: (process.env.BOT_PUBLIC_DOMAIN || process.env.RAILWAY_PUBLIC_DOMAIN || '').replace(/^https?:\/\//, '').replace(/\/+$/, ''),
  whapiToken: process.env.WHAPI_TOKEN || '',
  whapiApiUrl: (process.env.WHAPI_API_URL || 'https://gate.whapi.cloud').replace(/\/+$/, ''),
  whapiWebhookSecret: process.env.WHAPI_WEBHOOK_SECRET || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  openwaApiUrl: process.env.OPENWA_API_URL || 'http://localhost:2785/api',
  openwaApiKey: process.env.OPENWA_API_KEY || '',
  openwaSessionId: process.env.OPENWA_SESSION_ID || '6273da27-6b8e-4b25-ad1d-d514d4f5d7fe',
  openwaWebhookSecret: process.env.OPENWA_WEBHOOK_SECRET || 'o2_accounting_secret_key_2026',
  adminApiSecret: process.env.ADMIN_API_SECRET || '',
  companyId: process.env.COMPANY_ID || '02_LAB',
  currencySymbol: process.env.CURRENCY_SYMBOL || '₦',
  defaultAdminPhone: process.env.DEFAULT_ADMIN_PHONE || '',
  adminBaseUrl: process.env.ADMIN_BASE_URL || 'https://chatadmin.o2innovationslab.com',
  dbPath: path.resolve(process.cwd(), 'data/ledger.sqlite')
};
