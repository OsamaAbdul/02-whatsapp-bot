import cron from 'node-cron';
import { OpenWAService } from './openwa.service.js';
import { db, LedgerRepository, DebtRecord } from '../db/index.js';
import { config } from '../config.js';

function formatReminderDueDate(dueStr?: string): string {
  if (!dueStr) return '12pm tomorrow';
  const cleaned = dueStr.trim().replace('T', ' ');
  const [datePart, timePart] = cleaned.split(' ');

  let timeFormatted = '12pm';
  if (timePart) {
    const [hStr, mStr] = timePart.split(':');
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr || '0', 10);
    if (!isNaN(h)) {
      const ampm = h >= 12 ? 'pm' : 'am';
      const formattedH = h % 12 === 0 ? 12 : h % 12;
      timeFormatted = m === 0 ? `${formattedH}${ampm}` : `${formattedH}:${mStr.padStart(2, '0')}${ampm}`;
    }
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const todayStr = `${year}-${month}-${day}`;

  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tYear = tomorrow.getFullYear();
  const tMonth = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const tDay = String(tomorrow.getDate()).padStart(2, '0');
  const tomorrowStr = `${tYear}-${tMonth}-${tDay}`;

  if (datePart === todayStr) {
    return `${timeFormatted} today`;
  } else if (datePart === tomorrowStr) {
    return `${timeFormatted} tomorrow`;
  } else if (datePart) {
    const parts = datePart.split('-');
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${timeFormatted} on ${monthNames[d.getMonth()]} ${d.getDate()}`;
    }
    return `${timeFormatted} ${datePart}`;
  }

  return '12pm tomorrow';
}

export async function sendInstantDebtReminder(debtId?: string): Promise<{ success: boolean; debt: any; message: string }> {
  let debt: DebtRecord | null = null;
  if (debtId) {
    debt = LedgerRepository.getDebtById(debtId);
  } else {
    const unpaid = LedgerRepository.getAllDebts(config.companyId, 'UNPAID');
    if (unpaid.length > 0) debt = unpaid[0];
  }

  if (!debt) {
    throw new Error('No unpaid debt found to remind.');
  }

  const recipientChat = (debt.chat_id && debt.chat_id.includes('@')) 
    ? debt.chat_id 
    : (config.defaultAdminPhone.includes('@') ? config.defaultAdminPhone : `${config.defaultAdminPhone}@c.us`);

  const dueFormatted = formatReminderDueDate(debt.due_date);
  const rawPhone = (debt.customer_phone || '').replace(/[^0-9]/g, '') ||
    (debt.chat_id || '').replace(/@.*$/, '').replace(/[^0-9]/g, '') ||
    config.defaultAdminPhone.replace(/[^0-9]/g, '');
  const customerPhoneDisplay = debt.customer_phone
    ? `+${rawPhone}`
    : (rawPhone.length >= 8 ? `+${rawPhone.slice(0, 5)}...` : '+23480...');

  const dashboardManageLink = `${config.adminBaseUrl}/records/manage/${debt.id}`;
  const botPhone = (config.defaultAdminPhone || '2348158243062').replace(/\D/g, '');

  const text = `⏰ You have debt reminder to reach out to customer by *${dueFormatted}*.\n\n` +
    `• *Customer:* ${debt.customer_name}\n` +
    `• *Customer Phone:* ${customerPhoneDisplay}\n` +
    `• *Balance Due:* ₦${debt.amount_due.toLocaleString()}\n\n` +
    `👇 *Quick Actions:*\n` +
    `• Mark Paid: https://wa.me/${botPhone}?text=${encodeURIComponent(`Clear debt for ${debt.customer_name}`)}\n` +
    `• Reschedule: Reply *Remind ${debt.customer_name} on YYYY-MM-DD HH:mm phone 080...*\n` +
    `• Dashboard: ${dashboardManageLink}`;

  const buttonOptions = [
    { id: 'btn_paid', text: `✅ Mark Debt as Paid (₦${debt.amount_due.toLocaleString()})` },
    { id: 'btn_snooze', text: '⏳ Snooze Reminder (3 Days)' },
    { id: 'btn_call', text: `📞 Call Customer (${customerPhoneDisplay})` }
  ];

  // 1. Send the exact formatted reminder text message
  await OpenWAService.sendText(recipientChat, text);

  // 2. Send the interactive single-choice action poll with the 3 options
  let actionId = `debt-remind-${debt.id}-${Date.now()}`;
  try {
    const pollRes = await OpenWAService.sendPoll(
      recipientChat,
      `Action for ${debt.customer_name} (₦${debt.amount_due.toLocaleString()} due):`,
      [
        `✅ Mark Debt as Paid (₦${debt.amount_due.toLocaleString()})`,
        '⏳ Snooze Reminder (3 Days)',
        `📞 Call Customer (${customerPhoneDisplay})`
      ]
    );
    if (pollRes?.messageId || pollRes?.id) {
      actionId = pollRes.messageId || pollRes.id;
    }
  } catch (pollErr: any) {
    console.warn('sendPoll dispatch note:', pollErr.message);
  }

  // Register action in SQLite for instant one-tap response
  LedgerRepository.insertPollAction(actionId, recipientChat, 'DEBT_ACTION', {
    debtId: debt.id,
    customerName: debt.customer_name,
    amount: debt.amount_due,
    phone: rawPhone
  });

  // Record timestamp in local time string matching scheduler format to prevent re-triggering in same day/minute
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const nowStr = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  LedgerRepository.updateDebt(debt.id, { last_reminded_at: nowStr });

  return {
    success: true,
    debt,
    message: `Reminder successfully dispatched to WhatsApp for ${debt.customer_name} (₦${debt.amount_due.toLocaleString()})!`
  };
}

export function initializeSchedulers() {
  console.log('⏰ Initializing 02 Accounting Bot Real-Time Automated Schedulers...');

      // 1. REAL-TIME MINUTE-BY-MINUTE REMINDER SCHEDULER (* * * * *)
  // Checks every 60 seconds if any debt/obligation date and time has arrived!
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const currentMinuteStr = `${year}-${month}-${day} ${hours}:${minutes}`;
      const todayDateStr = `${year}-${month}-${day}`;

      const unpaidDebts = LedgerRepository.getAllDebts(config.companyId, 'UNPAID');

      for (const debt of unpaidDebts) {
        if (!debt.due_date || debt.due_date === 'UNSCHEDULED') continue;
        const dueNormalized = debt.due_date.trim().replace('T', ' ');
        const hasTime = dueNormalized.includes(':');

        let shouldTrigger = false;
        if (hasTime) {
          const dueMinute = dueNormalized.slice(0, 16);
          // Trigger when current minute matches or passes dueMinute and hasn't been reminded at or after dueMinute
          if (currentMinuteStr >= dueMinute) {
            if (!debt.last_reminded_at || debt.last_reminded_at < dueMinute) {
              shouldTrigger = true;
            }
          }
        } else {
          // Date-only reminder (e.g. YYYY-MM-DD): trigger if due today or earlier and not reminded today
          if (todayDateStr >= dueNormalized) {
            if (!debt.last_reminded_at || debt.last_reminded_at.slice(0, 10) < todayDateStr) {
              shouldTrigger = true;
            }
          }
        }

        if (shouldTrigger) {
          console.log(`⏰ [Real-time Scheduler 🔔] Triggering live reminder for ${debt.customer_name} (Due: ${debt.due_date}) at ${currentMinuteStr}...`);
          await sendInstantDebtReminder(debt.id);
        }
      }
    } catch (err: any) {
      console.error('Error in real-time minute scheduler:', err.message);
    }
  });

  // 2. 5:00 PM Daily Check-in Prompt
  cron.schedule('0 17 * * *', async () => {
    console.log('Running 5:00 PM Daily Check-in cron trigger...');
    const adminPhone = config.defaultAdminPhone;
    if (!adminPhone) return;

    const chatId = adminPhone.includes('@') ? adminPhone : `${adminPhone}@c.us`;
    try {
      await OpenWAService.sendText(
        chatId,
        'Hello, did you have any financial accounting to report today? 📝'
      );
    } catch (err) {
      console.error('Failed to send 5:00 PM check-in prompt:', err);
    }
  });

  // 3. Morning Debt Follow-Up Check (Daily at 09:30 AM)
  cron.schedule('30 9 * * *', async () => {
    console.log('Running 9:30 AM Debt Follow-up cron trigger...');
    try {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toISOString().split('T')[0];

      const stmt = db.prepare(`
        SELECT * FROM debts_receivables 
        WHERE due_date LIKE ? AND status = 'UNPAID'
      `);
      const dueDebts = stmt.all(`${tomorrowStr}%`) as any[];

      for (const debt of dueDebts) {
        await sendInstantDebtReminder(debt.id);
      }
    } catch (err) {
      console.error('Failed running morning debt reminders:', err);
    }
  });

  // 4. Upcoming Liabilities & Morning Digest (Monday at 08:45 AM)
  cron.schedule('45 8 * * 1', async () => {
    console.log('Running 8:45 AM Upcoming Liabilities digest...');
    const adminPhone = config.defaultAdminPhone;
    if (!adminPhone) return;

    const chatId = adminPhone.includes('@') ? adminPhone : `${adminPhone}@c.us`;
    try {
      const stmt = db.prepare(`
        SELECT * FROM upcoming_liabilities 
        WHERE status = 'PENDING'
      `);
      const liabilities = stmt.all() as any[];
      if (liabilities.length === 0) return;

      let msg = `🔔 You have upcoming payments based on reminders you set:\n\n`;
      for (const item of liabilities) {
        msg += `• *${item.title}:* ₦${item.amount.toLocaleString()} (Category: ${item.category})\n`;
      }
      msg += `\nManage all reminders here: ${config.adminBaseUrl}/`;

      await OpenWAService.sendText(chatId, msg);
    } catch (err) {
      console.error('Failed running liabilities digest:', err);
    }
  });

  // 5. OpenWA Session Keep-Alive & Auto-Restart Watchdog (every 5 minutes)
  cron.schedule('*/5 * * * *', async () => {
    await OpenWAService.ensureSessionAlive();
  });
}

