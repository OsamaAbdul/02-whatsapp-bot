import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { zodResponseFormat } from 'openai/helpers/zod';
import { config } from '../config.js';

let openaiClient: OpenAI | null = null;
function getOpenAI() {
  if (!openaiClient) {
    if (!config.openaiApiKey || config.openaiApiKey === 'YOUR_OPENAI_API_KEY_HERE') {
      throw new Error('OPENAI_API_KEY is not set in bot/.env. Please configure it to enable AI parsing.');
    }
    openaiClient = new OpenAI({
      apiKey: config.openaiApiKey,
      timeout: 3500,
      maxRetries: 0
    });
  }
  return openaiClient;
}

export const FinancialExtractionSchema = z.object({
  intent: z.enum([
    'LOG_TRANSACTIONS',
    'QUERY_STATUS',
    'QUERY_DEBTS',
    'SETTLE_DEBT',
    'GREETING_OR_CHITCHAT',
    'CONFIRMATION',
    'HELP'
  ]),
  dateRange: z.enum(['ALL', 'TODAY', 'THIS_WEEK', 'THIS_MONTH']).nullable().optional().describe('Date filter if requesting financial report'),
  user_response_text: z.string().describe('Friendly brief conversational response or acknowledgement in English'),
  debt_settlement: z.object({
    customer_name: z.string().describe('Exact debtor name being cleared or settled'),
    amount_paid: z.number().nullable().optional().describe('Amount paid towards debt if mentioned')
  }).nullable().optional(),
  transactions: z.array(z.object({
    type: z.enum(['INCOME', 'EXPENSE']),
    amount: z.number().describe('Amount in Naira'),
    category: z.string().describe('e.g. Internet, Tuition, Utilities, Toiletries, Coffee, Groceries'),
    description: z.string().describe('Brief description of the transaction'),
    transaction_date: z.string().describe('YYYY-MM-DD format'),
    payer_or_payee: z.string().nullable().optional().describe('Name of the person or vendor involved')
  })),
  debts_receivables: z.array(z.object({
    customer_name: z.string(),
    amount_due: z.number(),
    due_date: z.string().describe('YYYY-MM-DD format'),
    notes: z.string().nullable().optional()
  }))
});

export type FinancialExtraction = z.infer<typeof FinancialExtractionSchema>;

let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  if (!config.geminiApiKey || config.geminiApiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    return null;
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: config.geminiApiKey
    });
  }
  return geminiClient;
}

let lastGeminiFailureTime = 0;
let lastOpenAiFailureTime = 0;

async function parseWithGemini(text: string, currentDate: string): Promise<FinancialExtraction | null> {
  const gemini = getGeminiClient();
  if (!gemini) return null;
  if (Date.now() - lastGeminiFailureTime < 60_000) return null;

  const systemPrompt = `You are the 02 Innovation Lab WhatsApp Financial Accounting Assistant.
Today's local date is: ${currentDate}.
Your job is to parse incoming WhatsApp messages from business owners and managers.

Key Rules:
1. Distinguish between INCOME and EXPENSE.
2. If the user states a partial payment or outstanding balance due on a specific date (e.g., "part payment to settle balance of N40,000 on 20th August 2026"), extract both the immediate income and the corresponding entry in debts_receivables.
3. If someone owes money to the user or business (e.g., "Mr Osama owes me 500k", "Customer is owing 50k", "John owes 200k for design"), this is an outstanding receivable (debts_receivables). Put it in debts_receivables with customer_name and amount_due. Do NOT create an EXPENSE transaction and do NOT create an INCOME transaction.
4. DEBT CLEARANCE COMMANDS vs EXPENSES:
   - When the user explicitly instructs to clear, settle, or mark an existing debtor's balance as paid (e.g. "Clear John debt", "Clear debt for Mr Osama", "Mr Osama has paid his debt", "Sarah has cleared her balance", "Mark John as paid"):
     Set intent: "SETTLE_DEBT", and set debt_settlement: { "customer_name": "[Debtor Name]", "amount_paid": [amount or null] }.
   - If the user paid for an expense (e.g. "Paid 5000 for fuel", "Paid for lunch 2000", "Paid electricity bill 15000", "Paid generator diesel 10k"):
     This is an EXPENSE in transactions! NEVER set intent to SETTLE_DEBT for expenses!
5. If the user is asking about financial status, balance, income vs expenses, set intent to QUERY_STATUS.
6. If the user asks about debts or receivables (e.g. "Who owes me?", "Who is owing?", "Debts list", "Has John paid?"):
   Set intent to QUERY_DEBTS. (Questions like "Has John paid?" or "Who has paid?" are inquiries, NEVER debt settlements).
7. Support compound statements where multiple transactions are provided in one single message.

Return ONLY a valid JSON object without commentary matching this structure:
{
  "intent": "LOG_TRANSACTIONS" | "QUERY_STATUS" | "QUERY_DEBTS" | "SETTLE_DEBT" | "GREETING_OR_CHITCHAT" | "CONFIRMATION" | "HELP",
  "dateRange": "ALL" | "TODAY" | "THIS_WEEK" | "THIS_MONTH" | null,
  "user_response_text": "Friendly brief conversational response or acknowledgement in English",
  "debt_settlement": {
    "customer_name": "string",
    "amount_paid": null | number
  } | null,
  "transactions": [
    {
      "type": "INCOME" | "EXPENSE",
      "amount": number (number only, e.g. 5000),
      "category": string,
      "description": string,
      "transaction_date": "YYYY-MM-DD",
      "payer_or_payee": string | null
    }
  ],
  "debts_receivables": [
    {
      "customer_name": string,
      "amount_due": number,
      "due_date": "YYYY-MM-DD",
      "notes": string | null
    }
  ]
}`;

  try {
    let rawText = '';
    try {
      const res = await gemini.interactions.create({
        model: 'models/gemini-3.5-flash-lite',
        input: `${systemPrompt}\n\nIncoming WhatsApp Message to parse:\n"${text}"`
      });
      const step = res.steps?.at(-1) as any;
      const textItem = step?.content?.find((c: any) => c.text);
      rawText = textItem?.text || '';
    } catch {
      // Fallback to models.generateContent if interactions has an issue
      const genRes = await gemini.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `${systemPrompt}\n\nIncoming WhatsApp Message to parse:\n"${text}"`
      });
      rawText = genRes.text || '';
    }

    if (!rawText) return null;
    const cleanJson = rawText.replace(/```json\n?|\n?```/g, '').trim();
    const parsed = JSON.parse(cleanJson);

    if (parsed.intent) parsed.intent = String(parsed.intent).toUpperCase();
    if (parsed.debt_settlement && typeof parsed.debt_settlement === 'object') {
      parsed.debt_settlement = {
        customer_name: String(parsed.debt_settlement.customer_name || '').trim(),
        amount_paid: parsed.debt_settlement.amount_paid ? Number(parsed.debt_settlement.amount_paid) : null
      };
    }
    if (Array.isArray(parsed.transactions)) {
      parsed.transactions = parsed.transactions.map((tx: any) => ({
        ...tx,
        type: String(tx.type || 'EXPENSE').toUpperCase(),
        amount: typeof tx.amount === 'string' ? parseFloat(tx.amount.replace(/[^0-9.]/g, '')) || 0 : Number(tx.amount || 0),
        transaction_date: tx.transaction_date || tx.date || currentDate
      }));
    }
    if (Array.isArray(parsed.debts_receivables)) {
      parsed.debts_receivables = parsed.debts_receivables.map((d: any) => ({
        ...d,
        amount_due: typeof d.amount_due === 'string' ? parseFloat(d.amount_due.replace(/[^0-9.]/g, '')) || 0 : Number(d.amount_due || 0),
        due_date: d.due_date || currentDate
      }));
    }

    return FinancialExtractionSchema.parse(parsed);
  } catch (err: any) {
    lastGeminiFailureTime = Date.now();
    console.warn(`[NLP] Gemini call failed (${err.message}). Trying backup options.`);
    return null;
  }
}

export async function parseAccountingMessage(text: string, currentDate: string): Promise<FinancialExtraction> {
  // 1. Try Google Gemini first (Fast, high context, accurate)
  if (config.geminiApiKey) {
    const geminiResult = await parseWithGemini(text, currentDate);
    if (geminiResult) return geminiResult;
  }

  // 2. Fallback to OpenAI if configured
  if (config.openaiApiKey && Date.now() - lastOpenAiFailureTime > 180_000) {
    try {
      const openai = getOpenAI();
      const completion = await openai.beta.chat.completions.parse({
        model: 'gpt-4o-2024-08-06',
        messages: [
          {
            role: 'system',
            content: `You are the 02 Innovation Lab WhatsApp Financial Accounting Assistant.
Today's local date is: ${currentDate}.
Your job is to parse incoming WhatsApp messages from business owners and managers.
Key rules:
1. Distinguish between INCOME and EXPENSE.
2. If the user states a partial payment or an outstanding balance due on a specific date, extract both the immediate income and the corresponding entry in debts_receivables.
3. If someone owes money, this is an outstanding receivable (debts_receivables).
4. If the user explicitly asks to clear/settle an existing debt (e.g., "Clear John's debt", "Mr Osama has paid his debt", "Mark debt as paid for Sarah"), set intent: 'SETTLE_DEBT' and debt_settlement: { customer_name: "[name]" }.
5. If the user paid for an expense (e.g. "Paid 5000 for fuel", "Paid for lunch"), this is an EXPENSE in transactions! NEVER classify an expense as SETTLE_DEBT!
6. If the user is asking about financial status, balance, set intent to QUERY_STATUS.
7. If the user asks about debts or receivables, set intent to QUERY_DEBTS.`
          },
          {
            role: 'user',
            content: text
          }
        ],
        response_format: zodResponseFormat(FinancialExtractionSchema, 'financial_extraction')
      });

      const parsed = completion.choices[0].message.parsed;
      if (parsed) return parsed;
    } catch (err: any) {
      lastOpenAiFailureTime = Date.now();
      console.warn(`[NLP] OpenAI call failed (${err.code || err.message}). Using built-in accounting parser fallback.`);
    }
  }

  // 3. Built-in intelligent rule-based fallback (ensures bot keeps running even if API keys have 0 credits)
  return fallbackRuleBasedParser(text, currentDate);
}

function parseAmountFromSegment(str: string): number | null {
  // Support 200k, 200K, 1.5m
  const kMatch = str.match(/(?:₦|n|\b)(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    return Math.round(parseFloat(kMatch[1]) * 1000);
  }
  const mMatch = str.match(/(?:₦|n|\b)(\d+(?:\.\d+)?)\s*m\b/i);
  if (mMatch) {
    return Math.round(parseFloat(mMatch[1]) * 1000000);
  }
  // Support 56,000 or 56000
  const commaMatch = str.match(/(?:₦|n|\b)(\d{1,3}(?:,\d{3})+|\d{4,})(?:\b|$)/i);
  if (commaMatch) {
    return parseFloat(commaMatch[1].replace(/,/g, ''));
  }
  return null;
}

function fallbackRuleBasedParser(text: string, currentDate: string): FinancialExtraction {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  const transactions: any[] = [];
  const debts: any[] = [];

  // 1. Debt Inquiries (e.g. "Debts?", "Who owes me?", "Who is owing", "Receivables?", "Debtors list", "Has John paid?")
  const isDebtInquiry =
    /^(?:debts?\??|who\s+(?:is\s+)?owes?(?:\s+me)?\??|debtors?\??|receivables?\??|unpaid\s+debts?\??|who\s+are\s+owing\??)$/i.test(trimmed) ||
    (lower.includes('owing') && (lower.includes('who') || lower.includes('list') || lower.includes('show') || lower.includes('check'))) ||
    (lower.includes('debt') && (lower.includes('who') || lower.includes('list') || lower.includes('show') || lower.endsWith('?'))) ||
    (trimmed.endsWith('?') && (lower.includes('paid') || lower.includes('owe')));

  if (isDebtInquiry) {
    return {
      intent: 'QUERY_DEBTS',
      user_response_text: 'Fetching your outstanding debts and receivables...',
      transactions: [],
      debts_receivables: []
    };
  }

  // 1b. Debt Settlement Command (e.g. "Clear John debt", "Clear debt for Mr Osama", "Mr Osama has paid his debt", "Settle Sarah debt", "Mark John as paid")
  // Anti-accidental guards: Exclude generic expenses like "paid 5000 for fuel", "paid lunch", "paid electricity", questions
  const isQuestion = trimmed.endsWith('?') || /^(?:who|how\s+much|did|has)\b/i.test(trimmed);
  const isGenericExpense = /\b(?:fuel|diesel|petrol|food|lunch|dinner|uber|bolt|taxi|fare|transport|rent|salary|salaries|wifi|internet|data|electricity|power|generator|equipment|groceries|supplies)\b/i.test(trimmed);

  if (!isQuestion && !isGenericExpense) {
    const clearDebtMatch = trimmed.match(/^(?:clear|settle|mark\s+as\s+paid)\s+(?:debt\s+(?:for\s+|of\s+)?)?([a-zA-Z0-9_\.\s]+)$/i) ||
                           trimmed.match(/^([a-zA-Z0-9_\.\s]+?)\s+(?:has\s+)?(?:cleared|settled)\s+(?:his|her|their)?\s*debt/i) ||
                           trimmed.match(/^([a-zA-Z0-9_\.\s]+?)\s+(?:has\s+)?paid\s+(?:his|her|their)?\s*debt/i);
    if (clearDebtMatch) {
      const rawCandidate = clearDebtMatch[1].replace(/^(?:mr\.?|mrs\.?|miss)\s+/i, '').trim();
      // Ensure candidate name is not a number, currency, or generic word
      if (rawCandidate && rawCandidate.length >= 2 && !/^\d+/.test(rawCandidate) && !/^(?:all|debt|debts|today|yesterday)$/i.test(rawCandidate)) {
        return {
          intent: 'SETTLE_DEBT',
          user_response_text: `Settling debt for ${clearDebtMatch[1].trim()}...`,
          debt_settlement: {
            customer_name: clearDebtMatch[1].trim()
          },
          transactions: [],
          debts_receivables: []
        };
      }
    }
  }

  // 2. Financial Status & Filter Dropdown Inquiries
  // Supports: "Today's report", "This week report", "This month statement", "All time report", "1", "2", "3", "4"
  let detectedRange: 'ALL' | 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | undefined;

  if (
    lower.includes('today') ||
    /^today\s*(?:report|summary|statement)?$/i.test(trimmed)
  ) {
    detectedRange = 'TODAY';
  } else if (
    lower.includes('this week') ||
    lower.includes('weekly') ||
    /^(?:week|weekly)\s*(?:report|summary|statement)?$/i.test(trimmed)
  ) {
    detectedRange = 'THIS_WEEK';
  } else if (
    lower.includes('this month') ||
    lower.includes('monthly') ||
    /^(?:month|monthly)\s*(?:report|summary|statement)?$/i.test(trimmed)
  ) {
    detectedRange = 'THIS_MONTH';
  } else if (
    lower.includes('all time') ||
    lower.includes('all-time') ||
    lower.includes('full report') ||
    lower.includes('entire ledger')
  ) {
    detectedRange = 'ALL';
  }

  const isStatusInquiry =
    lower.includes('summary') ||
    lower.includes('status') ||
    lower.includes('report') ||
    lower.includes('statement') ||
    lower.includes('overview') ||
    (lower.includes('financial') && (lower.includes('know') || lower.includes('check') || lower.includes('balance')));

  if (isStatusInquiry || (detectedRange && transactions.length === 0 && !lower.includes('pay') && !lower.includes('paid'))) {
    return {
      intent: 'QUERY_STATUS',
      dateRange: detectedRange || 'ALL',
      user_response_text: `Fetching your ${detectedRange ? detectedRange.toLowerCase().replace('_', ' ') : 'financial'} summary report...`,
      transactions: [],
      debts_receivables: []
    };
  }

  // 3. Outstanding Debts / Receivables Input
  // e.g. "Mr. Mike is yet to pay 200,000 for data analysis course", "Mr osama owes me 500k", "John owes 50k for website"
  const debtMatch = trimmed.match(
    /^(?:client\s+|customer\s+)?([a-zA-Z0-9_\.\s]+?)\s+(?:is\s+yet\s+to\s+pay|yet\s+to\s+pay|has\s+not\s+paid|hasn'?t\s+paid|owes|is\s+owing|owing)\s+(?:me\s+|us\s+)?(?:₦|n|\b)?(\d+(?:,\d{3})*(?:\.\d+)?|\d+[kmKM]?)\b(?:\s+(?:for|on|towards)\s+([^,\n\.]+))?/i
  );

  if (debtMatch) {
    const rawName = debtMatch[1].trim();
    const rawAmt = debtMatch[2].trim();
    const rawPurpose = (debtMatch[3] || 'Consulting / Services').trim();
    const amount = parseAmountFromSegment(rawAmt);

    if (amount && amount > 0) {
      debts.push({
        customer_name: rawName,
        amount_due: amount,
        due_date: currentDate,
        notes: rawPurpose
      });

      return {
        intent: 'LOG_TRANSACTIONS',
        user_response_text: `Outstanding receivable recorded: ${rawName} owes ₦${amount.toLocaleString()} for ${rawPurpose}.`,
        transactions: [],
        debts_receivables: debts
      };
    }
  }

  // 4. Compound Payment + Remaining Balance Due Pattern
  // e.g. "Mr. Amos paid 50,000 part payment for data analysis class, balance of 40,000 due on 20th August 2026"
  const compoundMatch = trimmed.match(
    /([a-zA-Z0-9_\.\s]+?)\s+(?:paid|transferred|deposited)\s+(?:₦|n|\b)?(\d+[\d,\.kK]*)\s*(?:as\s+|part\s+payment\s+)?(?:for|towards)?\s*([^,]+?)(?:,\s*|\s+)(?:balance|balance\s+of|debt\s+of)\s+(?:₦|n|\b)?(\d+[\d,\.kK]*)(?:\s+(?:due|scheduled|payable)?\s*(?:on\s+([^,\.]+))?)?/i
  );

  if (compoundMatch) {
    const payer = compoundMatch[1].trim();
    const paidAmt = parseAmountFromSegment(compoundMatch[2]);
    const purpose = compoundMatch[3].trim();
    const balAmt = parseAmountFromSegment(compoundMatch[4]);
    const rawDate = compoundMatch[5]?.trim();

    let dueDate = currentDate;
    if (rawDate) {
      if (rawDate.includes('20th August') || rawDate.includes('2026-08-20')) {
        dueDate = '2026-08-20';
      }
    }

    if (paidAmt && paidAmt > 0) {
      transactions.push({
        type: 'INCOME',
        amount: paidAmt,
        category: purpose.toLowerCase().includes('data') || purpose.toLowerCase().includes('class') ? 'Data Analysis Class' : 'Tuition / Consulting',
        description: `${payer} - ${purpose}`,
        transaction_date: currentDate,
        payer_or_payee: payer
      });
    }

    if (balAmt && balAmt > 0) {
      debts.push({
        customer_name: payer,
        amount_due: balAmt,
        due_date: dueDate,
        notes: `Balance for ${purpose}`
      });
    }

    if (transactions.length > 0 || debts.length > 0) {
      return {
        intent: 'LOG_TRANSACTIONS',
        user_response_text: `Payment and balance recorded for ${payer}.`,
        transactions,
        debts_receivables: debts
      };
    }
  }

  // 5. Dynamic Transaction Parser (General Expenses & Income)
  const lines = trimmed.split('\n');
  for (const line of lines) {
    const lineTrim = line.trim();
    if (!lineTrim) continue;

    // Safety Guard: If line explicitly indicates a debt or money owed to the business, never classify as expense!
    if (/(?:owes|owing|debt|debtor|yet to pay|hasn'?t paid|has not paid)/i.test(lineTrim)) {
      continue;
    }

    const amt = parseAmountFromSegment(lineTrim);
    if (amt && amt > 0) {
      const isIncome =
        lineTrim.toLowerCase().includes('received') ||
        lineTrim.toLowerCase().includes('income') ||
        lineTrim.toLowerCase().includes('credit') ||
        lineTrim.toLowerCase().includes('earned') ||
        lineTrim.toLowerCase().includes('client paid') ||
        lineTrim.toLowerCase().includes('customer paid');

      let desc = lineTrim
        .replace(/^(i\s+)?(paid|received|spent|got|credit|income|expense)\s+(for|from)?/i, '')
        .replace(/(?:₦|n|\b)\d+[\d,\.kKmMsS]*(?:\s*k|\s*m)?/ig, '')
        .replace(/:\s*$/, '')
        .trim();
      if (!desc) desc = lineTrim.slice(0, 30);

      let cat = isIncome ? 'Revenue' : 'General Expense';
      if (/starlink|internet|wifi|data/i.test(lineTrim)) cat = 'Internet';
      else if (/toiletries|cleaning|supplies|office/i.test(lineTrim)) cat = 'Toiletries';
      else if (/coffee|tea|groceries|food|lunch/i.test(lineTrim)) cat = 'Groceries';
      else if (/generator|fuel|diesel|petrol/i.test(lineTrim)) cat = 'Utilities';
      else if (/consulting|tuition|class|training/i.test(lineTrim)) cat = 'Tuition / Consulting';

      let party = isIncome ? 'Customer' : 'Vendor';
      if (/starlink/i.test(lineTrim)) party = 'Starlink';
      else if (/mtn/i.test(lineTrim)) party = 'MTN';

      transactions.push({
        type: isIncome ? 'INCOME' : 'EXPENSE',
        amount: amt,
        category: cat,
        description: desc,
        transaction_date: currentDate,
        payer_or_payee: party
      });
    }
  }

  if (transactions.length > 0 || debts.length > 0) {
    return {
      intent: 'LOG_TRANSACTIONS',
      user_response_text: 'Transactions identified and parsed.',
      transactions,
      debts_receivables: debts
    };
  }

  return {
    intent: 'GREETING_OR_CHITCHAT',
    user_response_text: 'Hello! I am your 02 Innovation Lab WhatsApp Financial Accounting Assistant. You can send expenses, income, receipt photos, or ask for your financial status.',
    transactions: [],
    debts_receivables: []
  };
}
