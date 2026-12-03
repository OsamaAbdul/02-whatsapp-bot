import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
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
