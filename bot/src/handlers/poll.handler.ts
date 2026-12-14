import { LedgerRepository } from '../db/index.js';
import { OpenWAService } from '../services/openwa.service.js';
import { executeDebtAction, confirmAndPostReceipt, notifyUnauthorizedUser, executeMenuOption, applyDebtReminderPreset } from './message.handler.js';
import { config } from '../config.js';

export async function handlePollVote(data: any) {
  const chatId = data.chatId || data.voterId || data.from;
  const senderIdentifier = data.voterId || data.sender?.pn || data.from || chatId;

  if (!data.fromMe && !LedgerRepository.isAuthorizedPhone(config.companyId, senderIdentifier)) {
    console.warn(`🚫 Blocked unauthorized WhatsApp poll vote from: ${senderIdentifier}`);
    await notifyUnauthorizedUser(chatId, senderIdentifier);
    return;
  }
  const pollCreationMessageId = data.pollMessageId || data.pollCreationMessageId || data.quotedMessageId;

  const rawOptions: string[] = Array.isArray(data.selectedOptions)
    ? data.selectedOptions
    : (data.selectedOption ? [data.selectedOption] : (data.body ? [data.body] : []));

  const selectedOption = rawOptions[0] || '';
  if (!selectedOption) return;

  console.log(`🗳️ Received action response from ${chatId}: "${selectedOption}" (pollId: ${pollCreationMessageId})`);

  // Look up action by ID, or fallback to latest pending action for this chat
  const action = pollCreationMessageId 
    ? LedgerRepository.getPollAction(pollCreationMessageId)
    : LedgerRepository.getLatestPollActionByChat(chatId);

  const actionType = action?.action_type;

  // 0. MAIN MENU QUICK ACTIONS (Zero-AI instant database responses)
  if (
    actionType === 'MAIN_MENU' ||
    selectedOption.includes('Financial Summary') ||
    selectedOption.includes('Who Owes Me') ||
    selectedOption.includes('Total Expenses') ||
    selectedOption.includes('Log Transaction') ||
    selectedOption.includes('Record Income') ||
    selectedOption.includes('Record Debt') ||
    selectedOption.includes('Record Customer Debt') ||
    selectedOption.includes('Recent Entries') ||
    selectedOption.includes('Recent Transactions')
  ) {
    if (action?.poll_id) LedgerRepository.deletePollAction(action.poll_id);
    await executeMenuOption(chatId, selectedOption);
    return;
  }

  // 0b. DEBT REMINDER TIME SETUP
  if (
    actionType === 'DEBT_TIME_SETUP' ||
    selectedOption.includes('Tomorrow 9:00 AM') ||
    selectedOption.includes('In 3 Days') ||
    selectedOption.includes('Next Week') ||
    selectedOption.includes('Custom Date')
  ) {
    const isCustom = selectedOption.toLowerCase().includes('custom') || selectedOption === '4';
    if (!isCustom && action?.poll_id) {
      LedgerRepository.deletePollAction(action.poll_id);
    }
    await applyDebtReminderPreset(chatId, action?.payload?.debtId, action?.payload?.customerName, selectedOption);
    return;
  }

  // 1. DUPLICATE RECEIPT RESOLUTION POLL
  if (
    actionType === 'DUPLICATE_RECEIPT_CONFIRMATION' ||
    selectedOption.includes('Discard Duplicate') ||
    selectedOption.includes('Force Post Anyway')
  ) {
    if (selectedOption.includes('Cancel') || selectedOption.includes('Discard') || selectedOption === '1') {
      if (action?.poll_id) LedgerRepository.deletePollAction(action.poll_id);
      await OpenWAService.sendText(chatId, '🗑️ Duplicate receipt discarded. Your accounting ledger remains clean and accurate.');
      return;
    }

    if (selectedOption.includes('Force Post') || selectedOption === '2') {
      await confirmAndPostReceipt(chatId, action?.payload, action?.poll_id, true);
      return;
    }
  }

  // 2. OCR CONFIRMATION & EDIT
  if (
    actionType === 'OCR_CONFIRMATION' ||
    selectedOption.includes('Confirm & Post') ||
    selectedOption.includes('Edit Scanned')
  ) {
    if (selectedOption.includes('Confirm') || selectedOption === '1') {
      await confirmAndPostReceipt(chatId, action?.payload, action?.poll_id, false);
      return;
    }

    if (selectedOption.includes('Edit') || selectedOption === '2') {
      const isOutflow = action?.payload?.flow_type === 'OUTFLOW';
      const counterparty = isOutflow
        ? (action?.payload?.recipient || 'Vendor')
        : (action?.payload?.payer || 'Customer');

      await OpenWAService.sendText(
        chatId,
        `✏️ *Edit Scanned Receipt Fields:*\n\n` +
        `Current details for *${counterparty}*:\n` +
        `• *Amount:* ₦${(action?.payload?.amount || 0).toLocaleString()}\n` +
        `• *Description:* ${action?.payload?.description || 'N/A'}\n` +
        `• *Date:* ${action?.payload?.date || 'Today'}\n\n` +
        `To update, reply directly with the field and new value, for example:\n` +
        `• *Amount: 25000*\n` +
        `• *Date: 2026-11-01*\n\n` +
        `Or reply *Confirm* to save immediately.`
      );
      return;
    }
  }

  // 2. DUPLICATE EXPENSE RESOLUTION
  if (
    actionType === 'DUPLICATE_RESOLUTION' ||
    selectedOption.includes('Delete Duplicate') ||
    selectedOption.includes('Keep Both')
  ) {
    if (selectedOption.includes('Delete Duplicate') || selectedOption === '2') {
      if (action?.payload?.duplicateTxnId) {
        LedgerRepository.deleteTransaction(action.payload.duplicateTxnId);
      }
      if (action?.poll_id) LedgerRepository.deletePollAction(action.poll_id);
      await OpenWAService.sendText(chatId, '🗑️ Duplicate entry removed from ledger successfully.');
      return;
    }

    if (selectedOption.includes('Keep Both') || selectedOption === '1') {
      if (action?.poll_id) LedgerRepository.deletePollAction(action.poll_id);
      await OpenWAService.sendText(chatId, '✅ Confirmed: Both entries retained as separate expenses in ledger.');
      return;
    }
  }

  // 3. DEBT ACTIONS (Mark as Paid, Reminder, Snooze)
  if (
    actionType === 'DEBT_ACTION' ||
    selectedOption.includes('Mark Debt as Paid') ||
    selectedOption.includes('Send WhatsApp Reminder') ||
    selectedOption.includes('Snooze') ||
    selectedOption.includes('Call Customer') ||
    selectedOption === 'btn_paid' ||
    selectedOption === 'btn_snooze' ||
    selectedOption === 'btn_call'
  ) {
    const debtId = action?.payload?.debtId;
    const customerName = action?.payload?.customerName;
    if (action?.poll_id) LedgerRepository.deletePollAction(action.poll_id);

    if (
      selectedOption === 'btn_paid' ||
      selectedOption.includes('Mark Debt as Paid') ||
      selectedOption === '1' ||
      selectedOption.toLowerCase().includes('paid')
    ) {
      await executeDebtAction(chatId, 'SETTLE', debtId, customerName);
      return;
    }

    if (
      selectedOption === 'btn_snooze' ||
      selectedOption.includes('Snooze') ||
      selectedOption === '2' ||
      selectedOption === '3'
    ) {
      await executeDebtAction(chatId, 'SNOOZE', debtId, customerName);
      return;
    }

    if (
      selectedOption === 'btn_call' ||
      selectedOption.includes('Call Customer') ||
      selectedOption.includes('Call')
    ) {
      await executeDebtAction(chatId, 'CALL', debtId, customerName);
      return;
    }

    if (selectedOption.includes('Send WhatsApp Reminder') || selectedOption.toLowerCase().includes('remind')) {
      await executeDebtAction(chatId, 'REMIND', debtId, customerName);
      return;
    }
  }
}
