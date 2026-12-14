import { Router, Request, Response } from 'express';
import { LedgerRepository, TransactionRecord, DebtRecord, getDateRangeInfo, normalizePhoneNumber } from '../db/index.js';
import { generateFinancialSummaryPdf } from '../services/pdf.service.js';
import { sendInstantDebtReminder } from '../services/scheduler.service.js';
import { config } from '../config.js';

export const adminRouter = Router();

// 1. Dashboard Overview Analytics
adminRouter.get('/overview', (_req: Request, res: Response) => {
  try {
    const data = LedgerRepository.getAdminOverview(config.companyId);
    const categories = LedgerRepository.getAllCategories(config.companyId);
    res.json({
      success: true,
      data: {
        ...data,
        categories,
        currencySymbol: config.currencySymbol,
        companyId: config.companyId
      }
    });
  } catch (err: any) {
    console.error('Error fetching admin overview:', err);
    res.status(500).json({ error: 'Failed to fetch overview metrics', details: err.message });
  }
});

// 2. Filtered & Paginated Transactions
adminRouter.get('/transactions', (req: Request, res: Response) => {
  try {
    const { type, search, category, startDate, endDate, limit, offset } = req.query;
    const parsedLimit = limit ? parseInt(limit as string, 10) : 50;
    const parsedOffset = offset ? parseInt(offset as string, 10) : 0;

    const result = LedgerRepository.getAllTransactions({
      companyId: config.companyId,
      type: type as string,
      search: search as string,
      category: category as string,
      startDate: startDate as string,
      endDate: endDate as string,
      limit: parsedLimit,
      offset: parsedOffset
    });

    res.json({
      success: true,
      transactions: result.transactions,
      total: result.total,
      limit: parsedLimit,
      offset: parsedOffset
    });
  } catch (err: any) {
    console.error('Error fetching transactions:', err);
    res.status(500).json({ error: 'Failed to fetch transactions', details: err.message });
  }
});

// 3. Single Transaction by ID
adminRouter.get('/transactions/:id', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const txn = LedgerRepository.getTransactionById(id);
    if (!txn) {
      return res.status(404).json({ error: 'Transaction not found' });
    }
    res.json({ success: true, transaction: txn });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch transaction', details: err.message });
  }
});

// 4. Create Transaction Manually
adminRouter.post('/transactions', (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const { type, amount, category, description, payer_or_payee, transaction_date } = body;
    if (!type || !amount || !category) {
      return res.status(400).json({ error: 'Type, amount, and category are required' });
    }

    const id = `txn-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
    const newTxn: TransactionRecord = {
      id,
      company_id: config.companyId,
      chat_id: 'manual-admin',
      type: type.toUpperCase() as 'INCOME' | 'EXPENSE',
      amount: parseFloat(amount),
      category: category.trim(),
      description: description ? description.trim() : category.trim(),
      payer_or_payee: payer_or_payee ? payer_or_payee.trim() : undefined,
      transaction_date: transaction_date || new Date().toISOString().split('T')[0],
      raw_message: 'Manual entry via Admin Dashboard'
    };

    LedgerRepository.insertTransaction(newTxn);
    res.status(201).json({ success: true, transaction: newTxn });
  } catch (err: any) {
    console.error('Error creating transaction:', err);
    res.status(500).json({ error: 'Failed to create transaction', details: err.message });
  }
});

// 4b. Bulk Import Transactions (with exact dates)
adminRouter.post('/transactions/bulk', (req: Request, res: Response) => {
  try {
    const items = Array.isArray(req.body?.transactions) ? req.body.transactions : [];
    if (items.length === 0) {
      return res.status(400).json({ error: 'transactions array is required and cannot be empty' });
    }

    let importedCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < items.length; i++) {
      const item = items[i] || {};
      const rawType = String(item.type || '').trim().toUpperCase();
      const isIncome = ['INCOME', 'INFLOW', 'CREDIT', 'CR', 'RECEIVED', 'SALE', 'SALES', 'DEPOSIT'].includes(rawType);
      const isExpense = ['EXPENSE', 'OUTFLOW', 'DEBIT', 'DR', 'PAID', 'SPENT', 'WITHDRAWAL', 'COST'].includes(rawType);
      const type: 'INCOME' | 'EXPENSE' = isIncome ? 'INCOME' : (isExpense || !rawType ? 'EXPENSE' : 'EXPENSE');
      const amount = parseFloat(String(item.amount ?? '').replace(/[^0-9.-]/g, ''));

      if (isNaN(amount) || amount <= 0) {
        skippedCount++;
        continue;
      }

      const category = String(item.category || (type === 'INCOME' ? 'Sales / Revenue' : 'Operating Expense')).trim();
      const description = String(item.description || category).trim();
      const dateStr = String(item.transaction_date || item.date || '').trim() || new Date().toISOString().split('T')[0];

      LedgerRepository.insertTransaction({
        id: `txn-csv-${Date.now()}-${i}-${Math.floor(Math.random() * 900 + 100)}`,
        company_id: config.companyId,
        chat_id: 'csv-import',
        type,
        amount,
        category,
        description,
        payer_or_payee: item.payer_or_payee ? String(item.payer_or_payee).trim() : undefined,
        transaction_date: dateStr,
        raw_message: 'CSV Bulk Import via Admin Dashboard'
      });
      importedCount++;
    }

    res.status(201).json({ success: true, importedCount, skippedCount });
  } catch (err: any) {
    console.error('Error bulk importing transactions:', err);
    res.status(500).json({ error: 'Failed to bulk import transactions', details: err.message });
  }
});

// 5. Update Transaction
adminRouter.put('/transactions/:id', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const existing = LedgerRepository.getTransactionById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const body = req.body || {};
    const updates: Partial<TransactionRecord> = {};
    if (body.amount !== undefined) updates.amount = parseFloat(body.amount);
    if (body.type !== undefined) updates.type = body.type.toUpperCase();
    if (body.category !== undefined) updates.category = body.category.trim();
    if (body.description !== undefined) updates.description = body.description.trim();
    if (body.payer_or_payee !== undefined) updates.payer_or_payee = body.payer_or_payee.trim();
    if (body.transaction_date !== undefined) updates.transaction_date = body.transaction_date;
    if (body.status !== undefined) updates.status = body.status;

    const updated = LedgerRepository.updateTransaction(id, updates);
    res.json({ success: true, transaction: updated });
  } catch (err: any) {
    console.error('Error updating transaction:', err);
    res.status(500).json({ error: 'Failed to update transaction', details: err.message });
  }
});

// 6. Delete Transaction
adminRouter.delete('/transactions/:id', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const existing = LedgerRepository.getTransactionById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    LedgerRepository.deleteTransaction(id);
    res.json({ success: true, message: `Transaction ${id} deleted successfully` });
  } catch (err: any) {
    console.error('Error deleting transaction:', err);
    res.status(500).json({ error: 'Failed to delete transaction', details: err.message });
  }
});

// 7. Debts Management
adminRouter.get('/debts', (req: Request, res: Response) => {
  try {
    const status = req.query.status as string;
    const debts = LedgerRepository.getAllDebts(config.companyId, status);
    res.json({ success: true, debts });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch debts', details: err.message });
  }
});

adminRouter.post('/debts', (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const { customer_name, customer_phone, phone, amount_due, due_date, notes } = body;
    if (!customer_name || !amount_due) {
      return res.status(400).json({ error: 'Customer name and amount are required' });
    }

    const rawPhone = customer_phone || phone;
    const normalizedPhone = rawPhone ? normalizePhoneNumber(String(rawPhone)) : null;

    const id = `debt-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
    const newDebt: DebtRecord = {
      id,
      company_id: config.companyId,
      chat_id: config.defaultAdminPhone.includes('@') ? config.defaultAdminPhone : `${config.defaultAdminPhone}@c.us`,
      customer_name: customer_name.trim(),
      customer_phone: normalizedPhone,
      amount_due: parseFloat(amount_due),
      due_date: due_date ? due_date.trim() : new Date().toISOString().slice(0, 10),
      status: 'UNPAID',
      notes: notes ? notes.trim() : undefined
    };

    LedgerRepository.insertDebt(newDebt);
    res.status(201).json({ success: true, debt: newDebt });
  } catch (err: any) {
    console.error('Error creating debt / reminder:', err);
    res.status(500).json({ error: 'Failed to create debt / reminder', details: err.message });
  }
});

adminRouter.post('/debts/:id/settle', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    LedgerRepository.settleDebt(id);
    const updated = LedgerRepository.getDebtById(id);
    res.json({ success: true, debt: updated });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to settle debt', details: err.message });
  }
});

adminRouter.put('/debts/:id', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const body = req.body || {};
    const updates: Partial<DebtRecord> = {};
    if (body.customer_name) updates.customer_name = body.customer_name.trim();
    if (body.customer_phone !== undefined || body.phone !== undefined) {
      const rawPhone = body.customer_phone ?? body.phone;
      updates.customer_phone = rawPhone ? normalizePhoneNumber(String(rawPhone)) : null;
    }
    if (body.amount_due) updates.amount_due = parseFloat(body.amount_due);
    if (body.due_date) {
      updates.due_date = body.due_date.trim();
      // Re-arm reminder when due date or time is adjusted
      updates.last_reminded_at = null as any;
    }
    if (body.status) updates.status = body.status;
    if (body.notes !== undefined) updates.notes = body.notes;

    const updated = LedgerRepository.updateDebt(id, updates);
    res.json({ success: true, debt: updated });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to update debt', details: err.message });
  }
});

adminRouter.delete('/debts/:id', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    LedgerRepository.deleteDebt(id);
    res.json({ success: true, message: 'Debt deleted successfully' });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to delete debt', details: err.message });
  }
});

// 8. Upcoming Reminders & Manual Trigger
adminRouter.get('/reminders', (_req: Request, res: Response) => {
  try {
    const liabilities = LedgerRepository.getAllLiabilities(config.companyId);
    const unpaidDebts = LedgerRepository.getAllDebts(config.companyId, 'UNPAID');
    res.json({
      success: true,
      liabilities,
      unpaidDebts
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch reminders', details: err.message });
  }
});

adminRouter.post('/reminders/trigger', async (req: Request, res: Response) => {
  try {
    const { debtId } = req.body || {};
    const result = await sendInstantDebtReminder(debtId);
    res.json(result);
  } catch (err: any) {
    console.error('Error triggering live reminder:', err);
    res.status(500).json({ error: err.message || 'Failed to trigger live reminder' });
  }
});

// 9. CSV Export with Timeframe Filtering (mounted on both /export/csv and /export)
const handleCsvExport = (req: Request, res: Response) => {
  try {
    const range = (req.query.range as string) || 'ALL';
    const rangeInfo = getDateRangeInfo(range);

    const { transactions } = LedgerRepository.getAllTransactions({
      companyId: config.companyId,
      startDate: rangeInfo.startDate,
      endDate: rangeInfo.endDate,
      limit: 10000,
      offset: 0
    });

    const headers = ['ID', 'Date', 'Type', 'Amount (NGN)', 'Category', 'Description', 'Payer/Payee', 'Status', 'Created At'];
    const rows = transactions.map(t => [
      `"${t.id}"`,
      `"${t.transaction_date}"`,
      `"${t.type}"`,
      t.amount,
      `"${(t.category || '').replace(/"/g, '""')}"`,
      `"${(t.description || '').replace(/"/g, '""')}"`,
      `"${(t.payer_or_payee || '').replace(/"/g, '""')}"`,
      `"${t.status || 'COMMITTED'}"`,
      `"${t.created_at || ''}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="o2-accounting-transactions-${range.toLowerCase()}-${new Date().toISOString().split('T')[0]}.csv"`);
    res.send(csvContent);
  } catch (err: any) {
    console.error('Error generating CSV export:', err);
    res.status(500).json({ error: 'Failed to generate export', details: err.message });
  }
};
adminRouter.get('/export/csv', handleCsvExport);
adminRouter.get('/export', handleCsvExport);

// 10. Official PDF Statement Export with Timeframe Filtering
adminRouter.get('/export/pdf', async (req: Request, res: Response) => {
  try {
    const range = (req.query.range as string) || 'ALL';
    const rangeInfo = getDateRangeInfo(range);
    const summary = LedgerRepository.getFilteredSummary(config.companyId, rangeInfo.startDate, rangeInfo.endDate);
    const debts = LedgerRepository.getUnpaidDebts(config.companyId);
    const now = new Date();
    const refNumber = `STMT-${now.getFullYear()}${(now.getMonth() + 1).toString().padStart(2, '0')}-${Date.now().toString().slice(-4)}`;

    const pdfBase64 = await generateFinancialSummaryPdf({
      companyName: '02 Innovation Lab',
      period: rangeInfo.label,
      referenceNumber: refNumber,
      totalIncome: summary.income,
      totalExpenses: summary.expenses,
      totalDebts: summary.debts,
      netOperatingCashFlow: summary.netCashFlow,
      generatedDate: now.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
      categories: summary.categories,
      recentTransactions: summary.recentTxns,
      outstandingDebts: debts
    });

    const pdfBuffer = Buffer.from(pdfBase64, 'base64');
    const filename = `o2-statement-${range.toLowerCase()}-${now.toISOString().split('T')[0]}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (err: any) {
    console.error('Error generating PDF export:', err);
    res.status(500).json({ error: 'Failed to generate PDF export', details: err.message });
  }
});

// 11. Authorized WhatsApp Users (Dynamic Whitelist Management)
adminRouter.get('/authorized-users', (_req: Request, res: Response) => {
  try {
    const users = LedgerRepository.getAuthorizedUsers(config.companyId);
    res.json({ success: true, users });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch authorized users', details: err.message });
  }
});

adminRouter.post('/authorized-users', (req: Request, res: Response) => {
  try {
    const { phone_number, name, role } = req.body || {};
    if (!phone_number) {
      return res.status(400).json({ error: 'phone_number is required' });
    }
    const normalizedRole = role === 'ADMIN' ? 'ADMIN' : 'STAFF';
    const user = LedgerRepository.addAuthorizedUser(
      config.companyId,
      String(phone_number),
      String(name || 'Team Member'),
      normalizedRole
    );
    res.status(201).json({ success: true, user });
  } catch (err: any) {
    const status = err.message?.includes('UNIQUE') ? 409 : 400;
    res.status(status).json({ error: err.message || 'Failed to add authorized user' });
  }
});

adminRouter.patch('/authorized-users/:id', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { is_active, role, name } = req.body || {};
    const updated = LedgerRepository.updateAuthorizedUser(id, { is_active, role, name });
    if (!updated) {
      return res.status(404).json({ error: 'Authorized user not found' });
    }
    res.json({ success: true, user: updated });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to update authorized user' });
  }
});

adminRouter.delete('/authorized-users/:id', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    LedgerRepository.deleteAuthorizedUser(id);
    res.json({ success: true, message: 'Authorized user removed' });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to remove authorized user' });
  }
});
