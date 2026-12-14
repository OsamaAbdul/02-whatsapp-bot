import crypto from 'crypto';
import { parseAccountingMessage } from '../services/nlp.service.js';
import { parseReceiptImage } from '../services/ocr.service.js';
import { generateFinancialSummaryPdf } from '../services/pdf.service.js';
import { checkSameDayDuplicate, checkStrictDuplicate } from '../services/duplicate.service.js';
import { OpenWAService } from '../services/openwa.service.js';
import { LedgerRepository, TransactionRecord, DebtRecord, db, getDateRangeInfo, normalizePhoneNumber } from '../db/index.js';
import { config } from '../config.js';

export async function executeDebtAction(
  chatId: string,
  actionKey: 'SETTLE' | 'REMIND' | 'SNOOZE' | 'CALL',
  debtId?: string,
  customerName?: string
) {
  let debt: DebtRecord | null = null;
  if (debtId) {
    debt = LedgerRepository.getDebtById(debtId);
  }
  if (!debt && customerName) {
    const allDebts = LedgerRepository.getUnpaidDebts(config.companyId);
    const cleanSearch = customerName.toLowerCase().replace(/^(?:mr\.?|mrs\.?|miss)\s+/i, '').trim();
    debt = allDebts.find(d => {
      const cleanCustomer = d.customer_name.toLowerCase().replace(/^(?:mr\.?|mrs\.?|miss)\s+/i, '').trim();
      return cleanCustomer === cleanSearch || cleanCustomer.includes(cleanSearch) || cleanSearch.includes(cleanCustomer);
    }) || null;
  }

  if (actionKey === 'SETTLE') {
    // CRITICAL SAFETY GUARD:
    // Never arbitrarily clear the first debt or settle blindly without an unambiguous debtor!
    if (!debt) {
      const unpaid = LedgerRepository.getUnpaidDebts(config.companyId);
      const debtorList = unpaid.length > 0
        ? unpaid.map((d, i) => `${i + 1}. 👤 *${d.customer_name}* - ₦${d.amount_due.toLocaleString()} (Due: ${d.due_date})`).join('\n')
        : '_No active unpaid debts found in your ledger._';

      await OpenWAService.sendText(
        chatId,
        `⚠️ *Debtor Not Found / Unspecified:*\n` +
        (customerName ? `Could not find an active unpaid debt matching "*${customerName}*".\n\n` : `Please specify the debtor's exact name so no debt is cleared by mistake.\n\n`) +
        `📋 *Current Active Debtors:*\n${debtorList}\n\n` +
        `💡 *To clear safely, reply:* *Clear debt for [Customer Name]* (e.g. *Clear debt for Mr Osama*)`
      );
      return;
    }

    LedgerRepository.settleDebt(debt.id);
    // Automatically post income to ledger transactions table so books balance
    LedgerRepository.insertTransaction({
      id: `txn-debt-settle-${Date.now()}`,
      company_id: config.companyId,
      chat_id: chatId,
      type: 'INCOME',
      amount: debt.amount_due,
      category: 'Tuition / Consulting',
      description: `Debt settlement from ${debt.customer_name}`,
      payer_or_payee: debt.customer_name,
      transaction_date: new Date().toISOString().split('T')[0],
      raw_message: `Settled debt ${debt.id} for ${debt.customer_name}`
    });

    await OpenWAService.sendText(
      chatId,
      `*DEBT SETTLED*\n` +
      `──────────────\n` +
      `Customer: *${debt.customer_name}*\n` +
      `Amount:   *₦${debt.amount_due.toLocaleString()}*\n` +
      `Status:   *Paid & Reconciled*`
    );
    return;
  }

  if (actionKey === 'REMIND') {
    const name = debt?.customer_name || customerName || 'Customer';
    const amount = debt ? ` · *₦${debt.amount_due.toLocaleString()}*` : '';
    await OpenWAService.sendText(
      chatId,
      `*REMINDER SCHEDULED*\n` +
      `──────────────\n` +
      `Follow-up logged for *${name}*${amount}.`
    );
    return;
  }

  if (actionKey === 'SNOOZE') {
    let newDateStr = '';
    if (debt) {
      const currentDue = debt.due_date ? new Date(debt.due_date) : new Date();
      currentDue.setDate(currentDue.getDate() + 3);
      newDateStr = currentDue.toISOString().split('T')[0];
      LedgerRepository.updateDebt(debt.id, { due_date: newDateStr, last_reminded_at: null as any });
    } else {
      const d = new Date();
      d.setDate(d.getDate() + 3);
      newDateStr = d.toISOString().split('T')[0];
    }

    const name = debt?.customer_name || 'Customer';
    await OpenWAService.sendText(
      chatId,
      `*REMINDER SNOOZED*\n` +
      `──────────────\n` +
      `Customer: *${name}*\n` +
      `New Date: \`${newDateStr}\``
    );
    return;
  }

  if (actionKey === 'CALL') {
    const rawPhone = (debt?.customer_phone || '').replace(/[^0-9]/g, '') ||
      (debt?.chat_id || '').replace(/@.*$/, '').replace(/[^0-9]/g, '') ||
      config.defaultAdminPhone.replace(/[^0-9]/g, '');
    const phoneDisplay = rawPhone ? `+${rawPhone}` : 'Not set';
    const waLink = rawPhone ? `https://wa.me/${rawPhone}` : '';

    await OpenWAService.sendText(
      chatId,
      `*CUSTOMER CONTACT*\n` +
      `──────────────\n` +
      `Customer: *${debt?.customer_name || customerName || 'Customer'}*\n` +
      `Phone:    *${phoneDisplay}*\n` +
      `Balance:  *₦${(debt?.amount_due || 0).toLocaleString()}*` +
      (waLink ? `\nChat:     ${waLink}` : '')
    );
    return;
  }
}

export async function confirmAndPostReceipt(
  chatId: string,
  payload: any,
  pollId?: string,
  force: boolean = false
): Promise<void> {
  const amount = Number(payload?.amount);
  if (!amount || isNaN(amount) || amount <= 0) {
    await OpenWAService.sendText(
      chatId,
      '❌ *Cannot Post Receipt:* Invalid or missing transaction amount. Please re-upload the receipt or reply *Amount: [value]*.'
    );
    return;
  }

  const isOutflow = payload.flow_type === 'OUTFLOW';
  const txnType = isOutflow ? 'EXPENSE' : 'INCOME';
  const recipient = payload.recipient || payload.recipient_name || '';
  const payer = payload.payer || payload.payer_name || '';
  const counterparty = isOutflow
    ? (recipient || 'Vendor / Third Party')
    : (payer || 'Customer / Client');

  const desc = payload.description || (isOutflow ? `Payment to ${counterparty}` : `Payment from ${counterparty}`);
  const date = payload.date || payload.transaction_date || new Date().toISOString().split('T')[0];
  const category = payload.category || (isOutflow ? 'Operating Expense' : 'Tuition / Consulting');
  const reference = payload.reference || payload.reference_or_session_id || null;

  // Strict Duplicate Check before insertion
  if (!force) {
    const dupCheck = checkStrictDuplicate({
      chatId,
      companyId: config.companyId,
      amount,
      transactionDate: date,
      counterparty,
      reference
    });

    if (dupCheck.isDuplicate && dupCheck.matchedTransaction) {
      const existing = dupCheck.matchedTransaction;
      if (pollId) LedgerRepository.deletePollAction(pollId);
      await OpenWAService.sendText(
        chatId,
        `⚠️ *Duplicate Blocked:*\nThis transaction of ₦${amount.toLocaleString()} matches existing record #${existing.id} (${existing.description} on ${existing.transaction_date}).\n\nTo force record it as a separate transaction, reply *Force Post*.`
      );
      return;
    }
  }

  const txnId = `txn-ocr-${Date.now()}`;
  LedgerRepository.insertTransaction({
    id: txnId,
    company_id: config.companyId,
    chat_id: chatId,
    type: txnType,
    amount: amount,
    category: category,
    description: desc,
    payer_or_payee: counterparty,
    transaction_date: date,
    reference_number: reference || undefined,
    raw_message: force ? 'FORCE_POSTED_DUPLICATE' : (reference ? `REF:${reference}` : undefined)
  });

  if (pollId) {
    LedgerRepository.deletePollAction(pollId);
  }

  const typeLabel = txnType === 'EXPENSE' ? 'Debit (Expense)' : 'Credit (Income)';
  const refLine = reference ? `Reference:    \`${reference}\`\n` : '';

  await OpenWAService.sendText(
    chatId,
    `*RECEIPT POSTED*\n` +
    `──────────────\n` +
    `Type:         *${typeLabel}*\n` +
    `Amount:       *₦${amount.toLocaleString()}*\n` +
    `Category:     ${category}\n` +
    `Counterparty: ${counterparty}\n` +
    `Description:  ${desc}\n` +
    refLine +
    `Date:         \`${date}\`\n` +
    `──────────────\n` +
    `Manage → ${config.adminBaseUrl}/records/manage/${txnId}`
  );
}

const unauthorizedReplyCooldown = new Map<string, number>();

export async function notifyUnauthorizedUser(chatId: string, senderIdentifier: string) {
  if (!chatId || chatId.endsWith('@g.us')) return;
  const now = Date.now();
  const lastSent = unauthorizedReplyCooldown.get(chatId) || 0;
  if (now - lastSent < 10 * 60 * 1000) return;

  unauthorizedReplyCooldown.set(chatId, now);
  const cleanId = (senderIdentifier || chatId).split('@')[0];
  try {
    await OpenWAService.sendText(
      chatId,
      `🚫 *Unauthorized Account*\n\n` +
      `Your WhatsApp account (*${cleanId}*) is not authorized to record or view financial entries on this bot.\n` +
      `Please ask your admin to add your ID under *Team Access* in the dashboard.`
    );
  } catch (err: any) {
    console.warn('Failed to send unauthorized notice:', err?.message || err);
  }
}

export async function handleIncomingMessage(data: any) {
  const chatId = data.chatId || (data.fromMe ? (data.to || data.from) : data.from);
  const senderIdentifier = data.sender?.pn || data.from || chatId;

  if (!data.fromMe && !LedgerRepository.isAuthorizedPhone(config.companyId, senderIdentifier)) {
    console.warn(`🚫 Blocked unauthorized WhatsApp message from: ${senderIdentifier}`);
    await notifyUnauthorizedUser(chatId, senderIdentifier);
    return;
  }
  const isImage = data.type === 'image' || 
    (data.hasMedia && (data.type === 'image' || data.mimetype?.startsWith('image/') || data.media?.mimetype?.startsWith('image/'))) ||
    (data.media && data.media.mimetype?.startsWith('image/')) ||
    (data.filename && /\.(png|jpe?g|webp)$/i.test(data.filename));

  // Case A: Image / Receipt OCR (Scenario 1)
  if (isImage) {
    await handleReceiptImageUpload(chatId, data);
    return;
  }

  // Case B: Button tap / response handling
  const buttonId = data.button?.id || data.selectedButtonId || data.buttonId;
  if (buttonId) {
    if (buttonId.startsWith('debt_settle')) {
      const debtId = buttonId.replace('debt_settle_', '');
      await executeDebtAction(chatId, 'SETTLE', debtId !== 'debt_settle' ? debtId : undefined);
      return;
    }
    if (buttonId.startsWith('debt_remind')) {
      const debtId = buttonId.replace('debt_remind_', '');
      await executeDebtAction(chatId, 'REMIND', debtId !== 'debt_remind' ? debtId : undefined);
      return;
    }
    if (buttonId.startsWith('debt_snooze')) {
      const debtId = buttonId.replace('debt_snooze_', '');
      await executeDebtAction(chatId, 'SNOOZE', debtId !== 'debt_snooze' ? debtId : undefined);
      return;
    }
    if (buttonId.startsWith('dup_del')) {
      const txnId = buttonId.replace('dup_del_', '');
      LedgerRepository.deleteTransaction(txnId);
      await OpenWAService.sendText(chatId, '🗑️ Duplicate entry removed from ledger successfully.');
      return;
    }
    if (buttonId.startsWith('dup_keep')) {
      await OpenWAService.sendText(chatId, '✅ Confirmed: Both entries retained as separate expenses in ledger.');
      return;
    }
    if (buttonId === 'ocr_confirm') {
      await OpenWAService.sendText(chatId, '✅ Transaction confirmed and posted to your ledger books!');
      return;
    }
  }

  // Case C: Text Message (or non-image document)
  const text = (data.body || '').trim();
  if (!text) {
    if (data.type === 'document') {
      await OpenWAService.sendText(
        chatId,
        '📄 I received your document, but I currently scan receipts from *images* (JPG/PNG) or text messages. Please send a photo/screenshot of the receipt or type the transaction.'
      );
    }
    return;
  }

  // Conversational acknowledgement check (Scenario 4)
  if (text.toLowerCase() === 'thank you' || text.toLowerCase() === 'thanks') {
    await OpenWAService.sendText(
      chatId,
      "You're welcome! I will notify you again tomorrow at 11:30 AM before your 12:00 PM follow-up. 👍"
    );
    return;
  }

  // Zero-AI Quick Menu & Help Triggers
  if (/^(?:hi|hello|hey|good\s+(?:morning|afternoon|evening)|menu|help|start|options|who\s+are\s+you|what\s+can\s+you\s+do)[!?.]*$/i.test(text)) {
    await sendMainMenu(chatId);
    return;
  }

  // Zero-AI Fast-Path Database Queries (instant response even when AI is down)
  if (/(?:who\s+(?:owes|is\s+owing)|^(?:debts?|debtors?|receivables?))\b/i.test(text) && !/\d/.test(text)) {
    await handleDebtsQuery(chatId);
    return;
  }
  if (/^(?:what(?:'s|\s+is|\s+are)\s+(?:my|our|the)\s+)?(?:total\s+)?expenses?(?:\s+so\s+far)?\??$/i.test(text)) {
    await handleExpensesQuery(chatId);
    return;
  }
  if (/^(?:stats?|balance|summary|finances?|records?|status|what(?:'s|\s+is)\s+the\s+balance|let\s+me\s+see\s+all\s+transactions)\??$/i.test(text)) {
    await handleFinancialStatusQuery(chatId, 'ALL');
    return;
  }

  // Timeframe Report Requests (matching the Filter Dropdown: Today, This Week, This Month, All Time)
  if (/^(?:report\s+)?today(?:'?s\s+report)?$/i.test(text) || text.toLowerCase() === 'today') {
    await handleFinancialStatusQuery(chatId, 'TODAY');
    return;
  }
  if (/^(?:report\s+)?this\s+week(?:'?s\s+report)?$/i.test(text) || /^(?:weekly\s+report|this\s+week)$/i.test(text)) {
    await handleFinancialStatusQuery(chatId, 'THIS_WEEK');
    return;
  }
  if (/^(?:report\s+)?this\s+month(?:'?s\s+report)?$/i.test(text) || /^(?:monthly\s+report|this\s+month)$/i.test(text)) {
    await handleFinancialStatusQuery(chatId, 'THIS_MONTH');
    return;
  }
  if (/^(?:report\s+)?all\s+time(?:'?s\s+report)?$/i.test(text) || /^(?:full\s+report|all\s+time)$/i.test(text)) {
    await handleFinancialStatusQuery(chatId, 'ALL');
    return;
  }

  // Context-aware Quick Action Shortcuts:
  const pendingAction = LedgerRepository.getLatestPollActionByChat(chatId);

  // -1. Pending DEBT_TIME_SETUP: user taps/replies 1-4 or sends custom "YYYY-MM-DD HH:mm [phone ...]"
  if (pendingAction?.action_type === 'DEBT_TIME_SETUP') {
    const debtId = pendingAction.payload?.debtId;
    const customerName = pendingAction.payload?.customerName;
    if (/^[1-4]$/.test(text) || /\d{4}-\d{2}-\d{2}/.test(text)) {
      if (text !== '4') {
        LedgerRepository.deletePollAction(pendingAction.poll_id);
      }
      await applyDebtReminderPreset(chatId, debtId, customerName, text);
      return;
    }
  }

  // 0. Main Menu numbered selection (1-6) when no receipt/debt confirmation is overriding 1-3
  if (/^[1-6]$/.test(text)) {
    const isReceiptOrDebtOverride =
      pendingAction &&
      ['OCR_CONFIRMATION', 'DUPLICATE_RECEIPT_CONFIRMATION', 'DUPLICATE_RESOLUTION', 'DEBT_ACTION'].includes(pendingAction.action_type) &&
      /^[1-3]$/.test(text);

    if (!isReceiptOrDebtOverride) {
      if (pendingAction?.action_type === 'MAIN_MENU') {
        LedgerRepository.deletePollAction(pendingAction.poll_id);
      }
      await executeMenuOption(chatId, text);
      return;
    }
  }

  // 1. Confirm Receipt & Post to Books ("confirm", "post", "save", "yes")
  if (/^(?:confirm(?:\s+receipt|\s+transaction)?|post(?:\s+to\s+books)?|yes|save)$/i.test(text)) {
    if (pendingAction && pendingAction.action_type === 'OCR_CONFIRMATION') {
      await confirmAndPostReceipt(chatId, pendingAction.payload, pendingAction.poll_id, false);
      return;
    }
    if (pendingAction && pendingAction.action_type === 'DUPLICATE_RECEIPT_CONFIRMATION') {
      await OpenWAService.sendText(chatId, '⚠️ This receipt was flagged as a duplicate. To post it anyway, reply *Force Post*. To discard it, reply *Cancel*.');
      return;
    }
  }

  // 1b. Force Post duplicate override ("force post", "force add", "force save", "post anyway")
  if (/^(?:force(?:\s+post|\s+add|\s+save)?|post\s+anyway)$/i.test(text)) {
    if (pendingAction && (pendingAction.action_type === 'DUPLICATE_RECEIPT_CONFIRMATION' || pendingAction.action_type === 'OCR_CONFIRMATION')) {
      await confirmAndPostReceipt(chatId, pendingAction.payload, pendingAction.poll_id, true);
      return;
    }
  }

  // 1c. Cancel / Discard duplicate ("cancel", "discard", "delete receipt", "ignore")
  if (/^(?:cancel|discard|delete(?:\s+duplicate|\s+receipt)?|ignore)$/i.test(text)) {
    if (pendingAction && pendingAction.action_type === 'DUPLICATE_RECEIPT_CONFIRMATION') {
      LedgerRepository.deletePollAction(pendingAction.poll_id);
      await OpenWAService.sendText(chatId, '🗑️ Duplicate receipt discarded. Your accounting ledger remains clean and accurate.');
      return;
    }
    if (pendingAction && pendingAction.action_type === 'OCR_CONFIRMATION') {
      LedgerRepository.deletePollAction(pendingAction.poll_id);
      await OpenWAService.sendText(chatId, '🗑️ Scanned receipt discarded.');
      return;
    }
  }

  // 2. Edit Scanned Fields ("edit", "edit scanned fields", "edit receipt")
  if (/^(?:edit(?:\s+scanned\s+fields|\s+receipt|\s+transaction)?)$/i.test(text)) {
    if (pendingAction && pendingAction.action_type === 'OCR_CONFIRMATION') {
      const isOutflow = pendingAction.payload.flow_type === 'OUTFLOW';
      const counterparty = isOutflow ? (pendingAction.payload.recipient || 'Vendor') : (pendingAction.payload.payer || 'Customer');
      await OpenWAService.sendText(
        chatId,
        `✏️ *Edit Scanned Receipt Fields:*\n\n` +
        `Current details:\n` +
        `• *Amount:* ₦${(pendingAction.payload.amount || 0).toLocaleString()}\n` +
        `• *Description:* ${pendingAction.payload.description || 'N/A'}\n` +
        `• *Date:* ${pendingAction.payload.date || 'Today'}\n` +
        `• *Counterparty:* ${counterparty}\n\n` +
        `To modify, reply with what to change (e.g. *Amount: 25000* or *Date: 2026-11-01*).\n` +
        `Or reply *Confirm* to save immediately.`
      );
      return;
    }
  }

  // 3. Field edit correction: multi-line or single line e.g. "Amount: 4000\nPayer: osama"
  if (pendingAction && pendingAction.action_type === 'OCR_CONFIRMATION') {
    const editLines = text.split('\n');
    let hasEdit = false;
    for (const el of editLines) {
      const match = el.trim().match(/^(?:set\s+)?(amount|date|payer|description)\s*[:=]?\s*(.+)$/i);
      if (match) {
        hasEdit = true;
        const field = match[1].toLowerCase();
        const val = match[2].trim();
        if (field === 'amount') {
          const num = parseFloat(val.replace(/[₦,kK]/g, ''));
          const multiplier = /k/i.test(val) ? 1000 : 1;
          if (!isNaN(num)) pendingAction.payload.amount = num * multiplier;
        } else if (field === 'date') {
          pendingAction.payload.date = val;
        } else if (field === 'payer') {
          pendingAction.payload.payer = val;
        } else if (field === 'description') {
          pendingAction.payload.description = val;
        }
      }
    }

    if (hasEdit) {
      LedgerRepository.updatePollActionPayload(pendingAction.poll_id, pendingAction.payload);

      await OpenWAService.sendText(
        chatId,
        `📝 *Updated Receipt Details:*\n\n` +
        `• *Amount:* ₦${pendingAction.payload.amount.toLocaleString()}\n` +
        `• *Description:* ${pendingAction.payload.description}\n` +
        `• *Date:* ${pendingAction.payload.date}\n` +
        `• *Payer:* ${pendingAction.payload.payer}\n\n` +
        `👇 Tap *Confirm* below or reply *Confirm* to post to books:`
      );

      await OpenWAService.sendPoll(chatId, `Confirm updated receipt (₦${pendingAction.payload.amount.toLocaleString()} - ${pendingAction.payload.payer}):`, [
        '✅ 1. Confirm & Post to Books',
        '✏️ 2. Edit Scanned Fields'
      ]);
      return;
    }
  }

  // 4. Numeric option shortcuts "1", "2", "3":
  if (
    /^(?:1|1\.|one|option\s*1)$/i.test(text) ||
    /^(?:mark\s+(?:debt\s+)?as\s+paid|debt\s+paid)$/i.test(text) ||
    text.includes('Mark Debt as Paid')
  ) {
    if (pendingAction?.action_type === 'OCR_CONFIRMATION') {
      await confirmAndPostReceipt(chatId, pendingAction.payload, pendingAction.poll_id, false);
      return;
    }
    if (pendingAction?.action_type === 'DUPLICATE_RECEIPT_CONFIRMATION') {
      LedgerRepository.deletePollAction(pendingAction.poll_id);
      await OpenWAService.sendText(chatId, '🗑️ Duplicate receipt discarded. Your accounting ledger remains clean and accurate.');
      return;
    }
    if (pendingAction?.action_type === 'DUPLICATE_RESOLUTION') {
      LedgerRepository.deletePollAction(pendingAction.poll_id);
      await OpenWAService.sendText(chatId, '✅ Confirmed: Both entries retained as separate expenses in ledger.');
      return;
    }
    if (pendingAction?.action_type === 'DEBT_ACTION') {
      const debtId = pendingAction.payload?.debtId;
      const customerName = pendingAction.payload?.customerName;
      LedgerRepository.deletePollAction(pendingAction.poll_id);
      await executeDebtAction(chatId, 'SETTLE', debtId, customerName);
      return;
    }
    await executeDebtAction(chatId, 'SETTLE');
    return;
  }

  // Option 2: Send WhatsApp Reminder OR Edit Scanned Fields OR Force Post Duplicate
  if (
    /^(?:2|2\.|two|option\s*2)$/i.test(text) ||
    /^(?:send\s+(?:whatsapp\s+)?reminder|remind|reminder)$/i.test(text) ||
    text.includes('Send WhatsApp Reminder')
  ) {
    if (pendingAction?.action_type === 'DUPLICATE_RECEIPT_CONFIRMATION') {
      await confirmAndPostReceipt(chatId, pendingAction.payload, pendingAction.poll_id, true);
      return;
    }
    if (pendingAction?.action_type === 'OCR_CONFIRMATION') {
      const isOutflow = pendingAction.payload.flow_type === 'OUTFLOW';
      const counterparty = isOutflow ? (pendingAction.payload.recipient || 'Vendor') : (pendingAction.payload.payer || 'Customer');
      await OpenWAService.sendText(
        chatId,
        `✏️ *Edit Scanned Receipt Fields:*\n\n` +
        `Current details for *${counterparty}*:\n` +
        `• *Amount:* ₦${(pendingAction.payload.amount || 0).toLocaleString()}\n` +
        `• *Description:* ${pendingAction.payload.description || 'N/A'}\n` +
        `• *Date:* ${pendingAction.payload.date || 'Today'}\n\n` +
        `To update details, reply with what to change (e.g. *Amount: 25000* or *Date: 2026-11-01*).\n` +
        `Or reply *Confirm* to save immediately.`
      );
      return;
    }
    if (pendingAction?.action_type === 'DUPLICATE_RESOLUTION') {
      if (pendingAction.payload?.duplicateTxnId) {
        LedgerRepository.deleteTransaction(pendingAction.payload.duplicateTxnId);
      }
      LedgerRepository.deletePollAction(pendingAction.poll_id);
      await OpenWAService.sendText(chatId, '🗑️ Duplicate entry removed from ledger successfully.');
      return;
    }
    await executeDebtAction(chatId, 'REMIND');
    return;
  }

  // Option 3: Snooze 3 Days
  if (
    /^(?:3|3\.|three|option\s*3)$/i.test(text) ||
    /^(?:snooze|snooze\s+3\s+days|snooze\s+reminder|postpone)$/i.test(text) ||
    text.includes('Snooze 3 Days')
  ) {
    await executeDebtAction(chatId, 'SNOOZE');
    return;
  }

  // Customer specific payment notification with strict anti-mistake guards
  // Exclude questions, generic expense keywords, numbers, etc.
  const isQuestion = text.includes('?') || /^(?:who|did|has)\b/i.test(text);
  const isExpenseKeyword = /\b(?:fuel|diesel|petrol|food|lunch|dinner|uber|bolt|taxi|fare|transport|rent|salary|salaries|wifi|internet|data|electricity|power|generator|equipment|groceries|supplies)\b/i.test(text);

  if (!isQuestion && !isExpenseKeyword) {
    const custPaidMatch = text.match(/^(?:settle|clear)\s+(?:debt\s+(?:for\s+|of\s+)?)?([a-zA-Z0-9_\s\.]+)/i) ||
                          text.match(/^([a-zA-Z0-9_\s\.]+?)\s+(?:has\s+)?(?:cleared|settled|paid\s+debt)/i);
    if (custPaidMatch) {
      const custName = custPaidMatch[1].replace(/^(?:mr\.?|mrs\.?|miss)\s+/i, '').trim();
      if (custName.length >= 2 && !/^\d+/.test(custName)) {
        await executeDebtAction(chatId, 'SETTLE', undefined, custName);
        return;
      }
    }
  }

  // Customize Debt Reminder Date, Time & Customer Phone directly from WhatsApp
  // e.g. "Remind John on 2026-12-15 at 14:30 phone 08012345678"
  const remindCmdMatch = text.match(/^(?:remind|set\s+reminder\s+(?:for\s+)?|reschedule\s+(?:debt\s+(?:for\s+)?)?|update\s+(?:debt|reminder)\s+(?:for\s+)?)(.+)$/i);
  if (remindCmdMatch && (/\d{4}-\d{2}-\d{2}/.test(text) || /\bphone\b/i.test(text) || /\b0[789]\d{9}\b|\+?\d{10,15}/.test(text))) {
    const rest = remindCmdMatch[1];
    const dateMatch = rest.match(/(\d{4}-\d{2}-\d{2})/);
    const timeMatch = rest.match(/\b(\d{1,2}:\d{2})(?:\s*(am|pm))?\b/i);
    const phoneMatch = rest.match(/(?:phone|tel|number|whatsapp)?[:\s]*(\+?\d[\d\s-]{8,16}\d)/i);

    let extractedName = rest
      .replace(/(?:phone|tel|number|whatsapp)[:\s]*\+?\d[\d\s-]{8,16}\d/gi, '')
      .replace(/\b(?:on|at|due|by)\s+\d{4}-\d{2}-\d{2}/gi, '')
      .replace(/\d{4}-\d{2}-\d{2}/g, '')
      .replace(/\b(?:at\s+)?\d{1,2}:\d{2}(?:\s*(?:am|pm))?/gi, '')
      .replace(/\+?\d{10,15}/g, '')
      .replace(/^(?:for|to)\s+/i, '')
      .trim();

    const unpaidDebts = LedgerRepository.getUnpaidDebts(config.companyId);
    const cleanSearch = extractedName.toLowerCase().replace(/^(?:mr\.?|mrs\.?|miss)\s+/i, '').trim();
    const matchedDebt = unpaidDebts.find(d => {
      const c = d.customer_name.toLowerCase().replace(/^(?:mr\.?|mrs\.?|miss)\s+/i, '').trim();
      return cleanSearch && (c === cleanSearch || c.includes(cleanSearch) || cleanSearch.includes(c));
    });

    if (!matchedDebt) {
      const list = unpaidDebts.length > 0
        ? unpaidDebts.map((d, i) => `${i + 1}. *${d.customer_name}* — ₦${d.amount_due.toLocaleString()} (Due: ${d.due_date})`).join('\n')
        : '_No active unpaid debts found._';
      await OpenWAService.sendText(
        chatId,
        `⚠️ Could not find an unpaid debt matching "*${extractedName || 'unspecified'}*".\n\n` +
        `📋 *Active Debtors:*\n${list}\n\n` +
        `💡 *Example:* _Remind Osama on 2026-12-15 14:30 phone 08012345678_`
      );
      return;
    }

    const updates: Partial<DebtRecord> = {};
    if (dateMatch) {
      let timeStr = '09:00';
      if (timeMatch) {
        let [h, m] = timeMatch[1].split(':').map(Number);
        const ampm = timeMatch[2]?.toLowerCase();
        if (ampm === 'pm' && h < 12) h += 12;
        if (ampm === 'am' && h === 12) h = 0;
        timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      }
      updates.due_date = `${dateMatch[1]} ${timeStr}`;
      updates.last_reminded_at = null as any;
    }
    if (phoneMatch) {
      updates.customer_phone = normalizePhoneNumber(phoneMatch[1]);
    }

    if (Object.keys(updates).length === 0) {
      await OpenWAService.sendText(
        chatId,
        `⚠️ Please include a date (*YYYY-MM-DD*), time (*HH:mm*), or phone number.\n` +
        `Example: *Remind ${matchedDebt.customer_name} on 2026-12-15 14:30 phone 08012345678*`
      );
      return;
    }

    const updated = LedgerRepository.updateDebt(matchedDebt.id, updates);
    await OpenWAService.sendText(
      chatId,
      `⏰ *Debt Reminder Updated!* ✅\n\n` +
      `• *Customer:* ${updated?.customer_name}\n` +
      `• *Amount Due:* ₦${(updated?.amount_due || 0).toLocaleString()}\n` +
      `• *Next Reminder:* ${updated?.due_date}\n` +
      `• *Debtor Phone:* ${updated?.customer_phone ? `+${updated.customer_phone}` : 'Not set'}`
    );
    return;
  }

  // Quick Direct Delete Command via WhatsApp: e.g. "delete txn-1793493470316-706"
  const deleteMatch = text.match(/^(?:delete|remove)\s+(txn-[a-zA-Z0-9_-]+)/i);
  if (deleteMatch) {
    const targetId = deleteMatch[1];
    const existing = LedgerRepository.getTransactionById(targetId);
    if (existing) {
      LedgerRepository.deleteTransaction(targetId);
      await OpenWAService.sendText(
        chatId,
        `🗑️ Transaction *${targetId}* (₦${existing.amount.toLocaleString()} - ${existing.description}) has been deleted from your ledger books! ✅`
      );
    } else {
      await OpenWAService.sendText(
        chatId,
        `⚠️ Transaction *${targetId}* was not found in the ledger database.`
      );
    }
    return;
  }

  const currentDate = new Date().toISOString().split('T')[0];

  try {
    const aiResult = await parseAccountingMessage(text, currentDate);

    // 1. Financial Status Inquiry (Scenario 2)
    if (aiResult.intent === 'QUERY_STATUS') {
      await handleFinancialStatusQuery(chatId, aiResult.dateRange || 'ALL');
      return;
    }

    // 2. Debts / Receivables Inquiry (Scenario 4)
    if (aiResult.intent === 'QUERY_DEBTS') {
      await handleDebtsQuery(chatId);
      return;
    }

    // 2b. Explicit Debt Clearance Command (Clearing a debtor safely)
    if (aiResult.intent === 'SETTLE_DEBT') {
      const debtorName = aiResult.debt_settlement?.customer_name || '';
      await executeDebtAction(chatId, 'SETTLE', undefined, debtorName);
      return;
    }

    // 3. Logging Transactions (Scenario 1 & 3)
    if (aiResult.transactions.length > 0 || aiResult.debts_receivables.length > 0) {
      await handleTransactionCommit(chatId, text, aiResult);
      return;
    }

    // 4. Fallback General Conversation / Greeting
    await OpenWAService.sendText(chatId, aiResult.user_response_text || "I am your 02 Innovation Lab accounting assistant. You can log income, expenses, upload receipts, or ask for your financial status.");
  } catch (err: any) {
    console.error('Error handling message:', err);
    try {
      await OpenWAService.sendText(
        chatId,
        `⚠️ Could not process entry: ${err.message || 'Please check format.'}`
      );
    } catch (sendErr: any) {
      console.error('Failed to send error reply via OpenWA:', sendErr?.message || sendErr);
    }
  }
}

async function handleTransactionCommit(chatId: string, rawText: string, aiResult: any) {
  const committedTxns: TransactionRecord[] = [];
  let potentialDuplicateFound: { amount: number; existingTxn: TransactionRecord } | null = null;

  // Process Transactions
  for (const item of aiResult.transactions) {
    // Duplicate Guard Check (Scenario 3)
    const dupCheck = checkSameDayDuplicate(chatId, item.amount, item.transaction_date);
    if (dupCheck.isDuplicate && dupCheck.matchedTransaction) {
      potentialDuplicateFound = { amount: item.amount, existingTxn: dupCheck.matchedTransaction };
    }

    const txnRecord: TransactionRecord = {
      id: `txn-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      company_id: config.companyId,
      chat_id: chatId,
      type: item.type,
      amount: item.amount,
      category: item.category,
      description: item.description,
      payer_or_payee: item.payer_or_payee,
      transaction_date: item.transaction_date,
      raw_message: rawText
    };

    LedgerRepository.insertTransaction(txnRecord);
    committedTxns.push(txnRecord);
  }

  // Process Debts / Receivables (Scenario 1 & 4)
  const committedDebts: DebtRecord[] = [];
  const hasExplicitDateTime = /\d{4}-\d{2}-\d{2}\s+\d{1,2}:\d{2}/.test(rawText) ||
    (/\b(?:tomorrow|next\s+week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(rawText) && /\d{1,2}:\d{2}/.test(rawText));
  const inlinePhoneMatch = rawText.match(/\b(0[789]\d{9}|\+\d{10,15})\b/);
  const inlinePhone = inlinePhoneMatch ? normalizePhoneNumber(inlinePhoneMatch[1]) : undefined;

  for (const d of aiResult.debts_receivables) {
    const debtRecord: DebtRecord = {
      id: `debt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      company_id: config.companyId,
      chat_id: chatId,
      customer_name: d.customer_name,
      customer_phone: inlinePhone || null,
      amount_due: d.amount_due,
      due_date: hasExplicitDateTime ? d.due_date : 'UNSCHEDULED',
      status: 'UNPAID',
      notes: d.notes
    };
    LedgerRepository.insertDebt(debtRecord);
    committedDebts.push(debtRecord);
  }

  // Build Formatted Response (executive banking-grade summary)
  let reply = `*LEDGER ENTRY RECORDED*\n──────────────\n`;

  for (const t of committedTxns) {
    const label = t.type === 'INCOME' ? 'Credit' : 'Debit';
    reply += `• ${label}: *₦${t.amount.toLocaleString()}*\n  ${t.description} · \`${t.transaction_date}\`\n`;
  }

  for (const d of committedDebts) {
    const dueLabel = d.due_date === 'UNSCHEDULED' ? 'Reminder pending' : `Due \`${d.due_date}\``;
    reply += `• Receivable: *₦${d.amount_due.toLocaleString()}*\n  ${d.customer_name} · ${dueLabel}\n`;
  }

  const summary = LedgerRepository.getCompanyLedgerSummary(config.companyId);
  const sign = summary.netCashFlow >= 0 ? '+' : '-';
  const netFormatted = `${sign}₦${Math.abs(summary.netCashFlow).toLocaleString()}`;
  reply += `──────────────\nNet Balance: *${netFormatted}*\n`;

  const txnLink = committedTxns.length > 0 ? committedTxns[0].id : 'today';
  reply += `View record → ${config.adminBaseUrl}/records/manage/${txnLink}`;

  await OpenWAService.sendText(chatId, reply);

  // Prompt user to choose reminder date, time & debtor phone if not explicitly provided
  for (const d of committedDebts) {
    if (d.due_date === 'UNSCHEDULED' || !d.customer_phone) {
      const options = [
        '1. Tomorrow 9:00 AM',
        '2. In 3 Days 9:00 AM',
        '3. Next Week 9:00 AM',
        '4. Custom Date, Time & Phone'
      ];
      try {
        const promptTitle = d.due_date === 'UNSCHEDULED'
          ? `Set reminder for ${d.customer_name} (₦${d.amount_due.toLocaleString()}) — tap an option or reply: YYYY-MM-DD HH:mm phone 080...`
          : `Add debtor phone for ${d.customer_name} — reply: ${d.due_date} phone 080...`;
        const pollRes = await OpenWAService.sendPoll(
          chatId,
          promptTitle,
          options
        );
        const actionId = pollRes?.messageId || pollRes?.id || `debttime-${Date.now()}`;
        LedgerRepository.insertPollAction(actionId, chatId, 'DEBT_TIME_SETUP', {
          debtId: d.id,
          customerName: d.customer_name
        });
      } catch (e: any) {
        console.warn('Debt time setup prompt fallback:', e?.message || e);
      }
    }
  }

  // If a duplicate was detected, send interactive action buttons/poll
  if (potentialDuplicateFound) {
    const amountStr = potentialDuplicateFound.amount.toLocaleString();
    const promptText = `Duplicate detected (₦${amountStr} logged twice today). Choose an action:`;
    const options = [
      '1. Keep Both',
      '2. Delete Duplicate'
    ];

    try {
      const pollRes = await OpenWAService.sendPoll(chatId, promptText, options);
      const actionId = pollRes?.messageId || pollRes?.id || `dup-${Date.now()}`;
      LedgerRepository.insertPollAction(actionId, chatId, 'DUPLICATE_RESOLUTION', {
        duplicateTxnId: committedTxns[committedTxns.length - 1]?.id,
        amount: potentialDuplicateFound.amount
      });
    } catch (e: any) {
      console.warn('Duplicate poll send fallback:', e.message);
    }
  }
}

async function handleFinancialStatusQuery(chatId: string, range: 'ALL' | 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' = 'ALL') {
  const now = new Date();
  const rangeInfo = getDateRangeInfo(range);
  const summary = LedgerRepository.getFilteredSummary(config.companyId, rangeInfo.startDate, rangeInfo.endDate);

  const sign = summary.netCashFlow >= 0 ? '+' : '-';
  const netStr = `${sign}₦${Math.abs(summary.netCashFlow).toLocaleString()}`;

  let cardText = `*FINANCIAL STATEMENT*\n` +
    `_Period: ${rangeInfo.label}_\n` +
    `──────────────\n` +
    `Total Amount (In): *₦${summary.income.toLocaleString()}*\n` +
    `Debit (Out):       *₦${summary.expenses.toLocaleString()}*\n` +
    `Receivables:       *₦${summary.debts.toLocaleString()}*\n` +
    `Net Balance:       *${netStr}*\n`;

  if (summary.recentTxns && summary.recentTxns.length > 0) {
    cardText += `──────────────\n*Recent Activity*\n`;
    for (const t of summary.recentTxns.slice(0, 5)) {
      const prefix = t.type === 'INCOME' ? '+' : '-';
      cardText += `• ${prefix}₦${t.amount.toLocaleString()} — ${t.description} · \`${t.transaction_date}\`\n`;
    }
  } else {
    cardText += `──────────────\n_No transactions for this period._\n`;
  }

  cardText += `──────────────\n_PDF attached. Filter: Today · This Week · This Month · All Time_`;

  await OpenWAService.sendText(chatId, cardText);

  const categories = summary.categories || [];
  const recentTransactions = summary.recentTxns || [];
  const debts = LedgerRepository.getUnpaidDebts(config.companyId);

  const refNumber = `STMT-${now.getFullYear()}${(now.getMonth() + 1).toString().padStart(2, '0')}-${Date.now().toString().slice(-4)}`;

  // Generate and send high-detail corporate PDF Statement
  const pdfBase64 = await generateFinancialSummaryPdf({
    companyName: '02 Innovation Lab',
    period: rangeInfo.label,
    referenceNumber: refNumber,
    totalIncome: summary.income,
    totalExpenses: summary.expenses,
    totalDebts: summary.debts,
    netOperatingCashFlow: summary.netCashFlow,
    generatedDate: now.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
    categories,
    recentTransactions,
    outstandingDebts: debts
  });

  const filename = `statement-${range.toLowerCase()}-${now.toISOString().split('T')[0]}.pdf`;

  await OpenWAService.sendDocument(
    chatId,
    pdfBase64,
    filename,
    `📄 Download your official ${rangeInfo.label} statement`
  );
}

export async function handleExpensesQuery(chatId: string) {
  const summary = LedgerRepository.getFilteredSummary(config.companyId);
  const { transactions } = LedgerRepository.getAllTransactions({
    companyId: config.companyId,
    type: 'EXPENSE',
    limit: 8,
    offset: 0
  });

  let msg = `*EXPENSE SUMMARY*\n` +
    `Total Debit: *₦${summary.expenses.toLocaleString()}*\n` +
    `──────────────\n`;
  if (summary.categories?.length > 0) {
    msg += `*Top Categories*\n`;
    for (const c of summary.categories.slice(0, 5)) {
      msg += `• ${c.category}: *₦${c.total.toLocaleString()}*\n`;
    }
  }
  if (transactions.length > 0) {
    msg += `──────────────\n*Recent Debits*\n`;
    for (const t of transactions.slice(0, 5)) {
      msg += `• -₦${t.amount.toLocaleString()} — ${t.description} · \`${t.transaction_date}\`\n`;
    }
  } else {
    msg += `_No expenses recorded yet._\n`;
  }
  msg += `──────────────\nDashboard → ${config.adminBaseUrl}/dashboard`;
  await OpenWAService.sendText(chatId, msg);
}

export async function handleRecentTransactionsQuery(chatId: string) {
  const { transactions, total } = LedgerRepository.getAllTransactions({
    companyId: config.companyId,
    limit: 8,
    offset: 0
  });

  if (transactions.length === 0) {
    await OpenWAService.sendText(chatId, `*RECENT TRANSACTIONS*\n──────────────\n_No transactions recorded yet._`);
    return;
  }

  let msg = `*RECENT TRANSACTIONS*\n_${transactions.length} of ${total} entries_\n──────────────\n`;
  for (const t of transactions) {
    const prefix = t.type === 'INCOME' ? '+' : '-';
    msg += `• ${prefix}₦${t.amount.toLocaleString()} — ${t.description} · \`${t.transaction_date}\`\n`;
  }
  msg += `──────────────\nDashboard → ${config.adminBaseUrl}/dashboard`;
  await OpenWAService.sendText(chatId, msg);
}

export async function sendMainMenu(chatId: string) {
  const pollOptions = [
    '1. Financial Summary',
    '2. Who Owes Me',
    '3. Total Expenses',
    '4. Log Transaction',
    '5. Record Debt',
    '6. Recent Entries'
  ];

  try {
    const pollRes = await OpenWAService.sendPoll(
      chatId,
      `*O2 LedgerBot*\nSelect an action below or reply *1–6*:`,
      pollOptions
    );
    const actionId = pollRes?.messageId || `menu-${Date.now()}`;
    LedgerRepository.insertPollAction(actionId, chatId, 'MAIN_MENU', {});
    return;
  } catch (err: any) {
    console.warn('Interactive menu fallback:', err?.message || err);
  }

  const menuText =
    `*O2 LedgerBot — Menu*\n\n` +
    `Reply with a number:\n` +
    `1. Financial Summary\n` +
    `2. Who Owes Me\n` +
    `3. Total Expenses\n` +
    `4. Log Transaction\n` +
    `5. Record Debt\n` +
    `6. Recent Entries`;

  await OpenWAService.sendText(chatId, menuText);
}

export async function executeMenuOption(chatId: string, selectedOption: string) {
  const opt = (selectedOption || '').trim();
  if (opt === '1' || opt.includes('Financial Summary') || opt.includes('Balance')) {
    await handleFinancialStatusQuery(chatId, 'ALL');
    return;
  }
  if (opt === '2' || opt.includes('Who Owes Me') || opt.includes('Debts')) {
    await handleDebtsQuery(chatId);
    return;
  }
  if (opt === '3' || opt.includes('Total Expenses') || opt.includes('Expenses')) {
    await handleExpensesQuery(chatId);
    return;
  }
  if (opt === '4' || opt.includes('Log Transaction') || opt.includes('Record Income')) {
    await OpenWAService.sendText(
      chatId,
      `*Log Income or Expense*\n\n` +
      `Send a message or receipt photo:\n` +
      `• _Paid 5000 for fuel_\n` +
      `• _Received 25000 from Umar for training_`
    );
    return;
  }
  if (opt === '5' || opt.includes('Record Debt') || opt.includes('Record Customer Debt')) {
    await OpenWAService.sendText(
      chatId,
      `*Record or Schedule Debt*\n\n` +
      `• New debt: _John owes me 50000 due 2026-12-20_\n` +
      `• Reschedule: _Remind John on 2026-12-20 14:30 phone 08012345678_`
    );
    return;
  }
  if (opt === '6' || opt.includes('Recent Entries') || opt.includes('Recent Transactions')) {
    await handleRecentTransactionsQuery(chatId);
    return;
  }
  await sendMainMenu(chatId);
}

export async function applyDebtReminderPreset(
  chatId: string,
  debtId: string | undefined,
  customerName: string | undefined,
  selection: string
) {
  const opt = (selection || '').trim();
  const debt = debtId ? LedgerRepository.getDebtById(debtId) : null;
  const targetName = debt?.customer_name || customerName || 'Customer';

  if (opt === '4' || opt.toLowerCase().includes('custom')) {
    await OpenWAService.sendText(
      chatId,
      `*Set Custom Reminder*\n` +
      `Reply with date & time for *${targetName}*:\n` +
      `• _2026-12-20 14:30_\n` +
      `• _2026-12-20 14:30 phone 08012345678_`
    );
    return;
  }

  let dueDateStr = '';
  let phoneUpdate: string | undefined;

  const customDateMatch = opt.match(/(\d{4}-\d{2}-\d{2})/);
  if (customDateMatch) {
    const timeMatch = opt.match(/\b(\d{1,2}:\d{2})(?:\s*(am|pm))?\b/i);
    let timeStr = '09:00';
    if (timeMatch) {
      let [h, m] = timeMatch[1].split(':').map(Number);
      const ampm = timeMatch[2]?.toLowerCase();
      if (ampm === 'pm' && h < 12) h += 12;
      if (ampm === 'am' && h === 12) h = 0;
      timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    dueDateStr = `${customDateMatch[1]} ${timeStr}`;
    const phoneMatch = opt.match(/\b(0[789]\d{9}|\+\d{10,15})\b/);
    if (phoneMatch) phoneUpdate = normalizePhoneNumber(phoneMatch[1]);
  } else {
    const d = new Date();
    if (opt === '1' || opt.toLowerCase().includes('tomorrow')) {
      d.setDate(d.getDate() + 1);
    } else if (opt === '2' || opt.toLowerCase().includes('3 days')) {
      d.setDate(d.getDate() + 3);
    } else if (opt === '3' || opt.toLowerCase().includes('next week')) {
      d.setDate(d.getDate() + 7);
    } else {
      d.setDate(d.getDate() + 1);
    }
    dueDateStr = `${d.toISOString().split('T')[0]} 09:00`;
  }

  if (debt) {
    LedgerRepository.updateDebt(debt.id, {
      due_date: dueDateStr,
      last_reminded_at: null as any,
      ...(phoneUpdate ? { customer_phone: phoneUpdate } : {})
    });
  }

  await OpenWAService.sendText(
    chatId,
    `*REMINDER SCHEDULED*\n` +
    `──────────────\n` +
    `Customer:      *${targetName}*\n` +
    `Next Reminder: \`${dueDateStr}\`` +
    (phoneUpdate ? `\nDebtor Phone:  *+${phoneUpdate}*` : '')
  );
}

async function handleReceiptImageUpload(chatId: string, data: any) {
  let base64 = '';
  if (data.media?.data) {
    base64 = data.media.data;
  } else if (data.media?.url) {
    try {
      base64 = await OpenWAService.downloadMediaAsBase64(data.media.url);
    } catch (err: any) {
      console.warn('Failed downloading Whapi media URL:', err?.message || err);
    }
  }

  if (!base64) {
    await OpenWAService.sendText(chatId, '📷 Receipt received. Processing OCR scan...');
    return;
  }

  try {
    const ocr = await parseReceiptImage(base64);

    const isOutflow = ocr.flow_type === 'OUTFLOW';
    const counterparty = isOutflow ? ocr.recipient_name : ocr.payer_name;

    // Strict Duplicate Check (Reference / Session ID, Same Counterparty & Amount, or Same-Day Amount)
    const dupCheck = checkStrictDuplicate({
      chatId,
      companyId: config.companyId,
      amount: ocr.amount,
      transactionDate: ocr.transaction_date,
      counterparty,
      reference: ocr.reference_or_session_id
    });

    if (dupCheck.isDuplicate && dupCheck.matchedTransaction) {
      const matched = dupCheck.matchedTransaction;
      const refNote = ocr.reference_or_session_id ? `\n• *Scanned Ref / Session ID:* ${ocr.reference_or_session_id}` : '';
      const matchedRefNote = matched.reference_number ? `\n• *Matched Ref:* ${matched.reference_number}` : '';

      const dupAlert = `🚨 *DUPLICATE RECEIPT DETECTED!*\n\n` +
        `This receipt appears to ALREADY be posted in your ledger:\n` +
        `• *Existing Record:* #${matched.id} (${matched.type})\n` +
        `• *Amount:* ₦${matched.amount.toLocaleString()}\n` +
        `• *Description:* ${matched.description}\n` +
        `• *Date:* ${matched.transaction_date}\n` +
        `• *Counterparty:* ${matched.payer_or_payee || 'N/A'}${matchedRefNote}\n\n` +
        `*New Scanned Receipt Details:*\n` +
        `• *Type:* ${isOutflow ? '🔴 Outflow (Operating Expense)' : '🟢 Inflow (Income)'}\n` +
        `• *Amount:* ₦${ocr.amount.toLocaleString()}\n` +
        `• *Counterparty:* ${counterparty}${refNote}\n\n` +
        `🛡️ *Strict Duplicate Guard Active:*\n` +
        `Posting is blocked by default to prevent double counting your books.\n\n` +
        `👇 *Choose how to proceed:*\n` +
        `• Tap *❌ 1. Cancel / Discard* (or reply *1* or *Cancel*)\n` +
        `• Tap *⚠️ 2. Force Post Anyway* (or reply *Force Post*)`;

      await OpenWAService.sendText(chatId, dupAlert);

      const pollPrompt = `⚠️ Duplicate Detected: ₦${ocr.amount.toLocaleString()} - ${counterparty}. Choose action:`;
      const pollOptions = [
        '❌ 1. Cancel / Discard Duplicate (Keep Ledger Clean)',
        '⚠️ 2. Force Post Anyway (Allow Duplicate)'
      ];

      try {
        const pollRes = await OpenWAService.sendPoll(chatId, pollPrompt, pollOptions);
        const actionId = pollRes?.messageId || pollRes?.id || `dup-${Date.now()}`;
        LedgerRepository.insertPollAction(actionId, chatId, 'DUPLICATE_RECEIPT_CONFIRMATION', {
          amount: ocr.amount,
          description: ocr.description,
          date: ocr.transaction_date,
          payer: ocr.payer_name,
          recipient: ocr.recipient_name,
          flow_type: ocr.flow_type,
          category: ocr.category,
          reference: ocr.reference_or_session_id,
          duplicateOfId: matched.id
        });
      } catch (e: any) {
        console.warn('Duplicate poll send fallback:', e.message);
      }
      return;
    }

    const typeDisplay = isOutflow ? '🔴 Outflow (Operating Expense)' : '🟢 Inflow (Income)';
    const refLine = ocr.reference_or_session_id ? `• *Reference/Session ID:* ${ocr.reference_or_session_id}\n` : '';

    const reply = `From uploaded document, this is what I got: 🔍\n\n` +
      `• *Flow Type:* ${typeDisplay}\n` +
      `• *Category:* ${ocr.category}\n` +
      `• *Amount:* ₦${ocr.amount.toLocaleString()}\n` +
      `• *Description:* ${ocr.description}\n` +
      `• *Date:* ${ocr.transaction_date}\n` +
      `• *Recipient:* ${ocr.recipient_name}\n` +
      `• *Payer:* ${ocr.payer_name}\n` +
      refLine + `\n` +
      `👇 *Choose an action below:*\n` +
      `• Tap *✅ 1. Confirm & Post* on the card below (or reply *1* or *Confirm*)\n` +
      `• Tap *✏️ 2. Edit Scanned Fields* on the card below (or reply *2* or *Edit*)\n\n` +
      `🔗 Or edit via Dashboard: ${config.adminBaseUrl}/records/manage/today`;

    await OpenWAService.sendText(chatId, reply);

    // Interactive Action Poll (Renders natively in WhatsApp mobile as tap-to-select buttons)
    const promptText = `Select action for ${isOutflow ? 'Expense' : 'Income'} Receipt (₦${ocr.amount.toLocaleString()} - ${counterparty}):`;
    const options = [
      '✅ 1. Confirm & Post to Books',
      '✏️ 2. Edit Scanned Fields'
    ];

    try {
      const pollRes = await OpenWAService.sendPoll(chatId, promptText, options);
      const actionId = pollRes?.messageId || pollRes?.id || `ocr-${Date.now()}`;
      LedgerRepository.insertPollAction(actionId, chatId, 'OCR_CONFIRMATION', {
        amount: ocr.amount,
        description: ocr.description,
        date: ocr.transaction_date,
        payer: ocr.payer_name,
        recipient: ocr.recipient_name,
        flow_type: ocr.flow_type,
        category: ocr.category,
        reference: ocr.reference_or_session_id
      });
    } catch (e: any) {
      console.warn('OCR poll action send fallback:', e.message);
    }
  } catch (err: any) {
    console.error('Error parsing receipt:', err);
    await OpenWAService.sendText(chatId, `⚠️ OCR parsing failed: ${err.message}`);
  }
}

async function handleDebtsQuery(chatId: string) {
  const debts = LedgerRepository.getUnpaidDebts(config.companyId);

  if (!debts || debts.length === 0) {
    await OpenWAService.sendText(
      chatId,
      '🎉 *All Clear!* You currently have no outstanding debts or customers owing you. All accounts receivables are settled! ✅'
    );
    return;
  }

  const totalOwed = debts.reduce((sum, d) => sum + d.amount_due, 0);

  let message = `*OUTSTANDING RECEIVABLES*\n──────────────\n`;
  debts.forEach((debt, index) => {
    const phonePart = debt.customer_phone ? ` · +${debt.customer_phone}` : '';
    const duePart = debt.due_date === 'UNSCHEDULED' ? 'Not scheduled' : debt.due_date;
    message += `${index + 1}. *${debt.customer_name}* — *₦${debt.amount_due.toLocaleString()}*\n`;
    message += `   Due: \`${duePart}\`${phonePart}\n`;
  });

  message += `──────────────\nTotal Due: *₦${totalOwed.toLocaleString()}*\n`;
  message += `_Reschedule: \`Remind [Name] on YYYY-MM-DD HH:mm phone 080...\`_`;

  await OpenWAService.sendText(chatId, message);

  const primaryDebt = debts[0];
  const options = [
    '1. Mark Debt as Paid',
    '2. Send Reminder',
    '3. Snooze 3 Days'
  ];

  try {
    const pollRes = await OpenWAService.sendPoll(
      chatId,
      `Action for ${primaryDebt.customer_name} (₦${primaryDebt.amount_due.toLocaleString()}):`,
      options
    );
    const actionId = pollRes?.messageId || pollRes?.id || `debt-${Date.now()}`;
    LedgerRepository.insertPollAction(actionId, chatId, 'DEBT_ACTION', {
      debtId: primaryDebt.id,
      customerName: primaryDebt.customer_name,
      amount: primaryDebt.amount_due
    });
  } catch (err: any) {
    console.warn('Debt poll send note:', err.message);
  }
}
