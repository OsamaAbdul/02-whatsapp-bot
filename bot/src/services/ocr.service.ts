import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { zodResponseFormat } from 'openai/helpers/zod';
import { config } from '../config.js';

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

let openaiClient: OpenAI | null = null;
function getOpenAI() {
  if (!openaiClient) {
    if (!config.openaiApiKey || config.openaiApiKey === 'YOUR_OPENAI_API_KEY_HERE') {
      throw new Error('OPENAI_API_KEY is not set in bot/.env. Please configure it to enable Vision OCR.');
    }
    openaiClient = new OpenAI({ 
      apiKey: config.openaiApiKey,
      timeout: 3500,
      maxRetries: 0
    });
  }
  return openaiClient;
}

export const ReceiptOcrSchema = z.object({
  amount: z.number().describe('Total amount paid on the receipt'),
  payer_name: z.string().describe('Sender or customer name'),
  recipient_name: z.string().describe('Recipient or company name, e.g. 02 Innovation Lab or vendor name'),
  transaction_date: z.string().describe('Date printed on receipt in YYYY-MM-DD or DD/MM/YYYY format'),
  description: z.string().describe('Purpose, session ID, or narration of payment'),
  reference_or_session_id: z.string().nullable().optional().describe('Session ID, Transaction No., or reference number printed on receipt'),
  flow_type: z.enum(['INFLOW', 'OUTFLOW']).describe('INFLOW if money came INTO 02 Innovation Lab / Abdullahi Ibrahim Osama account (credit alert, customer payment). OUTFLOW if money was spent or transferred OUT by 02 Innovation Lab / Abdullahi Ibrahim Osama to a third party or vendor.'),
  category: z.string().describe('Inferred category e.g. Consulting, Tuition, Data Analysis, Fuel, Utilities, Rent, Hardware, Supplies, Vendor Transfer'),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW'])
});

export type ReceiptOcrResult = z.infer<typeof ReceiptOcrSchema>;

export async function parseReceiptImage(imageBase64: string): Promise<ReceiptOcrResult> {
  const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').replace(/\s+/g, '');
  if (!cleanBase64) {
    throw new Error('Empty image data provided.');
  }

  const promptText = `You are an expert financial auditor and OCR parser for 02 Innovation Lab.
Analyze the uploaded payment receipt, bank transfer screenshot, or invoice.

Company & Owner Context:
- Business Entity: '02 Innovation Lab'
- Business Owner / Sender / Admin Name: 'Abdullahi Ibrahim Osama' (also known as 'Osama', 'Osama Abdul')

Key Rules for Inflow vs Outflow:
1. Determine flow_type:
   - "INFLOW": When 02 Innovation Lab or Abdullahi Ibrahim Osama is the RECIPIENT or BENEFICIARY, or if it is a credit alert / customer payment received.
   - "OUTFLOW": When 02 Innovation Lab or Abdullahi Ibrahim Osama is the SENDER or PAYER, or if it is a debit alert, transfer to another individual or vendor (e.g. Mohammed Ashesi Osagede, TotalEnergies, etc.), fuel, supplies, rent, electricity, or third party.
2. Extract reference_or_session_id:
   - Look for "Session ID", "Transaction No.", "Reference", "Ref No." on the receipt.
3. Extract exact amount as a clean number, payer name, recipient name, date, description/narration, and category.

Return ONLY a valid JSON object matching:
{
  "amount": number (e.g. 25000),
  "payer_name": string,
  "recipient_name": string,
  "transaction_date": string,
  "description": string,
  "reference_or_session_id": string | null,
  "flow_type": "INFLOW" | "OUTFLOW",
  "category": string,
  "confidence": "HIGH" | "MEDIUM" | "LOW"
}`;

  // 1. Primary: Google Gemini Multimodal Vision with retry logic
  const gemini = getGeminiClient();
  if (gemini) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await gemini.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: [
            {
              role: 'user',
              parts: [
                { text: promptText },
                {
                  inlineData: {
                    mimeType: 'image/jpeg',
                    data: cleanBase64
                  }
                }
              ]
            }
          ]
        });

        if (res.text) {
          const cleanJson = res.text.replace(/```json\n?|\n?```/g, '').trim();
          const parsed = JSON.parse(cleanJson);
          if (typeof parsed.amount === 'string') {
            parsed.amount = parseFloat(parsed.amount.replace(/[^0-9.]/g, '')) || 0;
          }

          // Extract session id / reference
          parsed.reference_or_session_id = parsed.reference_or_session_id ||
            parsed.session_id ||
            parsed.transaction_no ||
            parsed.ref_no ||
            parsed.reference ||
            null;

          // Deterministic Inflow vs Outflow logic based on owner/company context
          const payerStr = (parsed.payer_name || '').toLowerCase();
          const recipientStr = (parsed.recipient_name || '').toLowerCase();

          const isCompanyOrOwnerSender = payerStr.includes('02') ||
            payerStr.includes('osama') ||
            payerStr.includes('abdullahi');

          const isCompanyOrOwnerRecipient = recipientStr.includes('02') ||
            recipientStr.includes('osama') ||
            recipientStr.includes('abdullahi');

          if (isCompanyOrOwnerSender && !isCompanyOrOwnerRecipient) {
            parsed.flow_type = 'OUTFLOW';
          } else if (isCompanyOrOwnerRecipient && !isCompanyOrOwnerSender) {
            parsed.flow_type = 'INFLOW';
          } else if (parsed.flow_type) {
            parsed.flow_type = String(parsed.flow_type).toUpperCase() === 'INFLOW' ? 'INFLOW' : 'OUTFLOW';
          } else {
            parsed.flow_type = isCompanyOrOwnerRecipient ? 'INFLOW' : 'OUTFLOW';
          }

          if (!parsed.category) {
            parsed.category = parsed.flow_type === 'INFLOW' ? 'Tuition / Consulting' : 'Vendor Payment / Transfer';
          }
          parsed.confidence = (parsed.confidence || 'HIGH').toUpperCase();
          return ReceiptOcrSchema.parse(parsed);
        }
      } catch (err: any) {
        console.warn(`[OCR] Gemini Vision attempt ${attempt}/3 failed (${err.message}).`);
        if (attempt < 3) {
          await new Promise(r => setTimeout(r, 1000 * attempt));
        }
      }
    }
  }

  // 2. Secondary: OpenAI Vision (if configured)
  if (config.openaiApiKey && config.openaiApiKey !== 'YOUR_OPENAI_API_KEY_HERE') {
    try {
      const openai = getOpenAI();
      const completion = await openai.beta.chat.completions.parse({
        model: 'gpt-4o-2024-08-06',
        messages: [
          {
            role: 'system',
            content: promptText
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Extract the financial transaction details from this payment receipt.'
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/jpeg;base64,${cleanBase64}`
                }
              }
            ]
          }
        ],
        response_format: zodResponseFormat(ReceiptOcrSchema, 'receipt_ocr')
      });

      const parsed = completion.choices[0].message.parsed;
      if (parsed) return parsed;
    } catch (err: any) {
      console.warn(`[OCR] OpenAI Vision call failed (${err.code || err.message}).`);
    }
  }

  // Under NO circumstances return hardcoded mock data!
  throw new Error('OCR parsing failed to read transaction receipt. Please resend the image or type your entry directly.');
}
