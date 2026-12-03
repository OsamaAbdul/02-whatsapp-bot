import { LedgerRepository, TransactionRecord } from '../db/index.js';
import { config } from '../config.js';

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  level?: 'EXACT_REFERENCE' | 'SAME_COUNTERPARTY_AND_AMOUNT' | 'SAME_DAY_AMOUNT';
  matchedTransaction?: TransactionRecord;
  warningMessage?: string;
}

export function checkStrictDuplicate(options: {
  chatId?: string;
  companyId?: string;
  amount: number;
  transactionDate: string;
  counterparty?: string | null;
  reference?: string | null;
}): DuplicateCheckResult {
  const companyId = options.companyId || config.companyId;

  // Level 1: Exact Reference / Session ID Match (Guaranteed duplicate receipt!)
  if (options.reference && options.reference.trim().length >= 6) {
    const exactMatch = LedgerRepository.findExactDuplicateByReference(companyId, options.reference.trim());
    if (exactMatch) {
      return {
        isDuplicate: true,
        level: 'EXACT_REFERENCE',
        matchedTransaction: exactMatch,
        warningMessage: `⚠️ *Duplicate Receipt Detected!*\nThis exact receipt / session ID (${options.reference}) was already recorded as *${exactMatch.id}* (₦${exactMatch.amount.toLocaleString()} - ${exactMatch.description}).`
      };
    }
  }

  // Level 2: Same Amount + Same Date + Matching Counterparty
  const matches = LedgerRepository.findPotentialDuplicates(
    options.chatId || '',
    options.amount,
    options.transactionDate,
    companyId,
    options.counterparty || undefined
  );

  if (matches.length > 0) {
    const existing = matches[0];
    const isCounterpartyMatch = options.counterparty && existing.payer_or_payee &&
      (existing.payer_or_payee.toLowerCase().includes(options.counterparty.toLowerCase()) ||
       options.counterparty.toLowerCase().includes(existing.payer_or_payee.toLowerCase()));

    if (isCounterpartyMatch) {
      return {
        isDuplicate: true,
        level: 'SAME_COUNTERPARTY_AND_AMOUNT',
        matchedTransaction: existing,
        warningMessage: `⚠️ *Duplicate Transaction Warning!*\nA transaction of ₦${options.amount.toLocaleString()} to/from *${existing.payer_or_payee}* is already logged in your books (#${existing.id}).`
      };
    }

    // Level 3: Only flag if dates match or it was logged today
    const date1 = (options.transactionDate || '').slice(0, 10);
    const date2 = (existing.transaction_date || '').slice(0, 10);
    if (date1 && date2 && (date1 === date2 || existing.transaction_date.includes(date1))) {
      return {
        isDuplicate: true,
        level: 'SAME_DAY_AMOUNT',
        matchedTransaction: existing,
        warningMessage: `⚠️ *Possible Duplicate Entry:*\nA transaction of ₦${options.amount.toLocaleString()} was already logged on ${existing.transaction_date} (#${existing.id} - ${existing.description}).`
      };
    }
  }

  return {
    isDuplicate: false
  };
}

export function checkSameDayDuplicate(
  chatId: string,
  amount: number,
  transactionDate: string,
  counterparty?: string
): DuplicateCheckResult {
  return checkStrictDuplicate({
    chatId,
    amount,
    transactionDate,
    counterparty
  });
}
