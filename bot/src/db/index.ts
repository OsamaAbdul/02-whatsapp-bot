import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';

const dbDir = path.dirname(config.dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const db = new Database(config.dbPath);

// Enable WAL mode for high concurrency
db.pragma('journal_mode = WAL');

// Initialize schema
const schemaPath = fs.existsSync(path.resolve(__dirname, 'schema.sql'))
  ? path.resolve(__dirname, 'schema.sql')
  : path.resolve(process.cwd(), 'src/db/schema.sql');

if (fs.existsSync(schemaPath)) {
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schemaSql);
}

// Auto-migrate column for reminder tracking
try {
  db.exec(`ALTER TABLE debts_receivables ADD COLUMN last_reminded_at TEXT;`);
} catch {}
try {
  db.exec(`ALTER TABLE transactions ADD COLUMN reference_number TEXT;`);
} catch {}
try {
  db.exec(`ALTER TABLE debts_receivables ADD COLUMN customer_phone TEXT;`);
} catch {}

export interface TransactionRecord {
  id: string;
  company_id: string;
  chat_id: string;
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  category: string;
  description: string;
  payer_or_payee?: string;
  transaction_date: string;
  created_at?: string;
  status?: string;
  raw_message?: string;
  reference_number?: string | null;
}

export interface DebtRecord {
  id: string;
  company_id: string;
  chat_id: string;
  customer_name: string;
  customer_phone?: string | null;
  amount_due: number;
  due_date: string;
  status: 'UNPAID' | 'SETTLED' | 'POSTPONED';
  notes?: string;
  last_reminded_at?: string;
  created_at?: string;
}


export interface LiabilityRecord {
  id: string;
  company_id: string;
  title: string;
  amount: number;
  due_date: string;
  category: string;
  status: 'PENDING' | 'DISBURSED' | 'CANCELLED';
  created_at?: string;
}

export interface AuthorizedUserRecord {
  id: string;
  company_id: string;
  phone_number: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
  is_active: number;
  created_at?: string;
}

export function normalizePhoneNumber(raw: string): string {
  const withoutDomain = (raw || '').split('@')[0].trim();
  const digits = withoutDomain.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    return `234${digits.slice(1)}`;
  }
  return digits;
}

export function getDateRangeInfo(range: string = 'ALL'): { type: 'ALL' | 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH'; label: string; startDate?: string; endDate?: string } {
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const upper = (range || 'ALL').toUpperCase();

  if (upper === 'TODAY' || upper.includes('TODAY') || upper === '1') {
    return {
      type: 'TODAY',
      label: `Today (${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })})`,
      startDate: todayStr,
      endDate: todayStr
    };
  }

  if (upper === 'THIS_WEEK' || upper.includes('WEEK') || upper === '2') {
    const d = new Date(now);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const monStr = monday.toISOString().split('T')[0];
    const sunStr = sunday.toISOString().split('T')[0];
    return {
      type: 'THIS_WEEK',
      label: `This Week (${monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${sunday.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })})`,
      startDate: monStr,
      endDate: sunStr
    };
  }

  if (upper === 'THIS_MONTH' || upper.includes('MONTH') || upper === '3') {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return {
      type: 'THIS_MONTH',
      label: `This Month (${now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })})`,
      startDate: firstDay.toISOString().split('T')[0],
      endDate: lastDay.toISOString().split('T')[0]
    };
  }

  return {
    type: 'ALL',
    label: `All-Time Ledger to Date (${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })})`
  };
}

export const LedgerRepository = {
  insertTransaction(txn: TransactionRecord) {
    // 1. Check exact reference duplicate
    if (txn.reference_number && txn.reference_number.trim().length >= 6) {
      const cleanRef = txn.reference_number.trim();
      const refMatch = db.prepare(`
        SELECT * FROM transactions 
        WHERE company_id = ? AND reference_number = ?
      `).get(txn.company_id, cleanRef) as TransactionRecord | undefined;

      if (refMatch) {
        console.log(`[DB] Transaction with reference "${cleanRef}" already exists (${refMatch.id}). Skipping duplicate insert.`);
        return refMatch;
      }
    }

    // 2. Idempotency: Prevent identical duplicate transactions (same company, type, amount, description, and date)
    const existing = db.prepare(`
      SELECT * FROM transactions 
      WHERE company_id = ? AND type = ? AND amount = ? AND description = ? AND transaction_date = ?
    `).get(txn.company_id, txn.type, txn.amount, txn.description, txn.transaction_date) as TransactionRecord | undefined;

    if (existing) {
      console.log(`[DB] Transaction matching "${txn.description}" (₦${txn.amount}) already exists (${existing.id}). Skipping duplicate insert.`);
      return existing;
    }

    const stmt = db.prepare(`
      INSERT INTO transactions (id, company_id, chat_id, type, amount, category, description, payer_or_payee, transaction_date, raw_message, reference_number)
      VALUES (@id, @company_id, @chat_id, @type, @amount, @category, @description, @payer_or_payee, @transaction_date, @raw_message, @reference_number)
    `);
    stmt.run({
      id: txn.id,
      company_id: txn.company_id,
      chat_id: txn.chat_id,
      type: txn.type,
      amount: txn.amount,
      category: txn.category || 'General',
      description: txn.description || '',
      payer_or_payee: txn.payer_or_payee || null,
      transaction_date: txn.transaction_date,
      raw_message: txn.raw_message || null,
      reference_number: txn.reference_number || null
    });
    return txn;
  },

  deleteTransaction(id: string) {
    const stmt = db.prepare(`DELETE FROM transactions WHERE id = ?`);
    return stmt.run(id);
  },

  findExactDuplicateByReference(companyId: string, reference: string) {
    if (!reference || reference.trim().length < 6) return null;
    const cleanRef = reference.trim();
    const stmt = db.prepare(`
      SELECT * FROM transactions 
      WHERE company_id = ? 
        AND (
          reference_number = ?
          OR id LIKE ? 
          OR description LIKE ? 
          OR raw_message LIKE ?
          OR payer_or_payee LIKE ?
        )
      LIMIT 1
    `);
    const term = `%${cleanRef}%`;
    const row = stmt.get(companyId, cleanRef, term, term, term, term) as TransactionRecord | undefined;
    return row || null;
  },

  findPotentialDuplicates(chatId: string, amount: number, transactionDate: string, companyId?: string, counterparty?: string) {
    const compId = companyId || config.companyId;

    // 1. If counterparty provided, check if any transaction with same amount and matching counterparty exists
    if (counterparty && counterparty.trim().length > 2) {
      const counterpartyMatch = db.prepare(`
        SELECT * FROM transactions
        WHERE company_id = ? AND amount = ? AND LOWER(payer_or_payee) LIKE ?
        ORDER BY created_at DESC
        LIMIT 5
      `).all(compId, amount, `%${counterparty.trim().toLowerCase()}%`) as TransactionRecord[];

      if (counterpartyMatch.length > 0) return counterpartyMatch;
    }

    // 2. Exact match on date string and amount
    const exactDateMatches = db.prepare(`
      SELECT * FROM transactions 
      WHERE (company_id = ? OR chat_id = ?) AND amount = ? AND transaction_date = ?
      ORDER BY created_at DESC
      LIMIT 5
    `).all(compId, chatId, amount, transactionDate) as TransactionRecord[];

    if (exactDateMatches.length > 0) return exactDateMatches;

    // 3. Check recent transactions with same amount within this company
    return db.prepare(`
      SELECT * FROM transactions 
      WHERE company_id = ? AND amount = ?
      ORDER BY created_at DESC
      LIMIT 3
    `).all(compId, amount) as TransactionRecord[];
  },

  insertDebt(debt: DebtRecord) {
    // Idempotency: Prevent duplicate unpaid debts for the same customer and amount
    const existing = db.prepare(`
      SELECT * FROM debts_receivables 
      WHERE company_id = ? AND LOWER(customer_name) = LOWER(?) AND amount_due = ? AND status = 'UNPAID'
    `).get(debt.company_id, debt.customer_name, debt.amount_due) as DebtRecord | undefined;

    if (existing) {
      console.log(`[DB] Active debt for ${debt.customer_name} (₦${debt.amount_due}) already exists (${existing.id}). Skipping duplicate insert.`);
      return existing;
    }

    const stmt = db.prepare(`
      INSERT INTO debts_receivables (id, company_id, chat_id, customer_name, customer_phone, amount_due, due_date, status, notes)
      VALUES (@id, @company_id, @chat_id, @customer_name, @customer_phone, @amount_due, @due_date, @status, @notes)
    `);
    stmt.run({
      id: debt.id,
      company_id: debt.company_id,
      chat_id: debt.chat_id,
      customer_name: debt.customer_name,
      customer_phone: debt.customer_phone || null,
      amount_due: debt.amount_due,
      due_date: debt.due_date,
      status: debt.status || 'UNPAID',
      notes: debt.notes || null
    });
    return debt;
  },

  settleDebt(debtId: string) {
    const stmt = db.prepare(`UPDATE debts_receivables SET status = 'SETTLED' WHERE id = ?`);
    return stmt.run(debtId);
  },

  settleLatestDebt(companyId: string) {
    const stmt = db.prepare(`
      UPDATE debts_receivables 
      SET status = 'SETTLED' 
      WHERE id = (
        SELECT id FROM debts_receivables 
        WHERE company_id = ? AND status = 'UNPAID' 
        ORDER BY created_at DESC LIMIT 1
      )
    `);
    return stmt.run(companyId);
  },

  getUnpaidDebts(companyId: string) {
    const stmt = db.prepare(`
      SELECT * FROM debts_receivables 
      WHERE company_id = ? AND status = 'UNPAID'
      ORDER BY due_date ASC
    `);
    return stmt.all(companyId) as DebtRecord[];
  },

  getFilteredSummary(companyId: string, startDate?: string, endDate?: string) {
    let whereTxn = 'WHERE company_id = ?';
    const params: any[] = [companyId];

    if (startDate) {
      whereTxn += ' AND transaction_date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      whereTxn += ' AND transaction_date <= ?';
      params.push(endDate);
    }

    const income = (db.prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM transactions ${whereTxn} AND type = 'INCOME'`).get(...params) as { total: number }).total;
    const expenses = (db.prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM transactions ${whereTxn} AND type = 'EXPENSE'`).get(...params) as { total: number }).total;
    const debts = (db.prepare(`SELECT COALESCE(SUM(amount_due), 0) AS total FROM debts_receivables WHERE company_id = ? AND status = 'UNPAID'`).get(companyId) as { total: number }).total;
    const netCashFlow = income - expenses;

    const recentTxns = db.prepare(`
      SELECT * FROM transactions 
      ${whereTxn} 
      ORDER BY transaction_date DESC, created_at DESC LIMIT 30
    `).all(...params) as TransactionRecord[];

    const categories = db.prepare(`
      SELECT category, type, SUM(amount) as total, COUNT(*) as count 
      FROM transactions 
      ${whereTxn} 
      GROUP BY category, type 
      ORDER BY total DESC
    `).all(...params) as any[];

    return { income, expenses, debts, netCashFlow, recentTxns, categories };
  },

  getCompanyLedgerSummary(companyId: string) {
    return this.getFilteredSummary(companyId);
  },

  getMonthlySummary(chatId: string, yearMonthPrefix: string) {
    return this.getCompanyLedgerSummary(config.companyId);
  },

  insertPollAction(pollId: string, chatId: string, actionType: string, payload: any) {
    const stmt = db.prepare(`
      INSERT INTO pending_poll_actions (poll_id, chat_id, action_type, payload_json)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(pollId, chatId, actionType, JSON.stringify(payload));
  },

  getPollAction(pollId: string) {
    const stmt = db.prepare(`SELECT * FROM pending_poll_actions WHERE poll_id = ?`);
    const row = stmt.get(pollId) as { poll_id: string; chat_id: string; action_type: string; payload_json: string } | undefined;
    if (!row) return null;
    return {
      ...row,
      payload: JSON.parse(row.payload_json)
    };
  },

  getLatestPollActionByChat(chatId: string, actionType?: string) {
    let query = `SELECT * FROM pending_poll_actions WHERE chat_id = ?`;
    const params: any[] = [chatId];
    if (actionType) {
      query += ` AND action_type = ?`;
      params.push(actionType);
    }
    query += ` ORDER BY created_at DESC LIMIT 1`;
    const row = db.prepare(query).get(...params) as { poll_id: string; chat_id: string; action_type: string; payload_json: string } | undefined;
    if (!row) return null;
    return {
      ...row,
      payload: JSON.parse(row.payload_json)
    };
  },

  updatePollActionPayload(pollId: string, payload: any) {
    const stmt = db.prepare(`UPDATE pending_poll_actions SET payload_json = ? WHERE poll_id = ?`);
    stmt.run(JSON.stringify(payload), pollId);
  },

  deletePollAction(pollId: string) {
    const stmt = db.prepare(`DELETE FROM pending_poll_actions WHERE poll_id = ?`);
    stmt.run(pollId);
  },

  getTransactionById(id: string): TransactionRecord | null {
    const stmt = db.prepare(`SELECT * FROM transactions WHERE id = ?`);
    const row = stmt.get(id) as TransactionRecord | undefined;
    return row || null;
  },

  updateTransaction(id: string, updates: Partial<TransactionRecord>): TransactionRecord | null {
    const allowedFields = ['amount', 'type', 'category', 'description', 'payer_or_payee', 'transaction_date', 'status'];
    const fieldsToUpdate: string[] = [];
    const values: any[] = [];

    for (const key of allowedFields) {
      if ((updates as any)[key] !== undefined) {
        fieldsToUpdate.push(`${key} = ?`);
        values.push((updates as any)[key]);
      }
    }

    if (fieldsToUpdate.length === 0) return this.getTransactionById(id);

    values.push(id);
    const sql = `UPDATE transactions SET ${fieldsToUpdate.join(', ')} WHERE id = ?`;
    db.prepare(sql).run(...values);
    return this.getTransactionById(id);
  },

  getAllTransactions(options: {
    companyId?: string;
    type?: string;
    search?: string;
    category?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  } = {}) {
    const companyId = options.companyId || config.companyId;
    let whereClause = `WHERE company_id = ?`;
    const params: any[] = [companyId];

    if (options.type && options.type !== 'ALL') {
      whereClause += ` AND type = ?`;
      params.push(options.type);
    }

    if (options.category && options.category !== 'ALL') {
      whereClause += ` AND category = ?`;
      params.push(options.category);
    }

    if (options.startDate) {
      whereClause += ` AND transaction_date >= ?`;
      params.push(options.startDate);
    }

    if (options.endDate) {
      whereClause += ` AND transaction_date <= ?`;
      params.push(options.endDate);
    }

    if (options.search && options.search.trim() !== '') {
      const term = `%${options.search.trim()}%`;
      whereClause += ` AND (description LIKE ? OR payer_or_payee LIKE ? OR category LIKE ? OR raw_message LIKE ? OR id LIKE ?)`;
      params.push(term, term, term, term, term);
    }

    const countStmt = db.prepare(`SELECT COUNT(*) as total FROM transactions ${whereClause}`);
    const countRow = countStmt.get(...params) as { total: number };
    const total = countRow.total;

    const limit = options.limit !== undefined ? options.limit : 50;
    const offset = options.offset !== undefined ? options.offset : 0;

    const dataStmt = db.prepare(`
      SELECT * FROM transactions 
      ${whereClause} 
      ORDER BY transaction_date DESC, created_at DESC 
      LIMIT ? OFFSET ?
    `);
    const transactions = dataStmt.all(...params, limit, offset) as TransactionRecord[];

    return { transactions, total };
  },

  getAllCategories(companyId: string = config.companyId): string[] {
    const stmt = db.prepare(`
      SELECT DISTINCT category FROM transactions 
      WHERE company_id = ? AND category IS NOT NULL AND category != ''
      ORDER BY category ASC
    `);
    const rows = stmt.all(companyId) as { category: string }[];
    return rows.map(r => r.category);
  },

  getAllDebts(companyId: string = config.companyId, status?: string): DebtRecord[] {
    let sql = `SELECT * FROM debts_receivables WHERE company_id = ?`;
    const params: any[] = [companyId];
    if (status && status !== 'ALL') {
      sql += ` AND status = ?`;
      params.push(status);
    }
    sql += ` ORDER BY due_date ASC, created_at DESC`;
    return db.prepare(sql).all(...params) as DebtRecord[];
  },

  getDebtById(id: string): DebtRecord | null {
    const stmt = db.prepare(`SELECT * FROM debts_receivables WHERE id = ?`);
    const row = stmt.get(id) as DebtRecord | undefined;
    return row || null;
  },

  updateDebt(id: string, updates: Partial<DebtRecord>): DebtRecord | null {
    const allowed = ['customer_name', 'customer_phone', 'amount_due', 'due_date', 'status', 'notes', 'last_reminded_at'];
    const fields: string[] = [];
    const values: any[] = [];
    for (const key of allowed) {
      if ((updates as any)[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push((updates as any)[key]);
      }
    }
    if (fields.length === 0) return this.getDebtById(id);
    values.push(id);
    db.prepare(`UPDATE debts_receivables SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    return this.getDebtById(id);
  },

  deleteDebt(id: string) {
    return db.prepare(`DELETE FROM debts_receivables WHERE id = ?`).run(id);
  },

  getAllLiabilities(companyId: string = config.companyId): LiabilityRecord[] {
    return db.prepare(`
      SELECT * FROM upcoming_liabilities 
      WHERE company_id = ? 
      ORDER BY due_date ASC
    `).all(companyId) as LiabilityRecord[];
  },

  getAdminOverview(companyId: string = config.companyId) {
    const summary = this.getCompanyLedgerSummary(companyId);

    // Total counts
    const txnCount = (db.prepare(`SELECT COUNT(*) as c FROM transactions WHERE company_id = ?`).get(companyId) as { c: number }).c;
    const unpaidDebtCount = (db.prepare(`SELECT COUNT(*) as c FROM debts_receivables WHERE company_id = ? AND status = 'UNPAID'`).get(companyId) as { c: number }).c;

    // Daily trends for last 30 days
    const dailyTrends = db.prepare(`
      SELECT 
        transaction_date as date,
        SUM(CASE WHEN type = 'INCOME' THEN amount ELSE 0 END) as income,
        SUM(CASE WHEN type = 'EXPENSE' THEN amount ELSE 0 END) as expense
      FROM transactions
      WHERE company_id = ?
      GROUP BY transaction_date
      ORDER BY transaction_date DESC
      LIMIT 14
    `).all(companyId) as { date: string; income: number; expense: number }[];

    // Top expense categories
    const categoryBreakdown = db.prepare(`
      SELECT category, SUM(amount) as total
      FROM transactions
      WHERE company_id = ? AND type = 'EXPENSE'
      GROUP BY category
      ORDER BY total DESC
      LIMIT 6
    `).all(companyId) as { category: string; total: number }[];

    return {
      ...summary,
      totalTransactions: txnCount,
      unpaidDebtsCount: unpaidDebtCount,
      dailyTrends: dailyTrends.reverse(),
      categoryBreakdown
    };
  },

  seedDefaultAdmin() {
    const presetAdmins: Array<{ id: string; phone: string; name: string }> = [
      { id: 'auth-admin-primary', phone: '2348158243062', name: 'Primary Admin' },
      { id: 'auth-admin-osama', phone: '2348145096342', name: 'osama' },
      { id: 'auth-admin-ameena', phone: '2347069590585', name: 'Ameena' },
      { id: 'auth-admin-tk', phone: '2349031514346', name: 'TK' }
    ];

    if (config.defaultAdminPhone) {
      const normalized = normalizePhoneNumber(config.defaultAdminPhone);
      if (normalized && !presetAdmins.some(a => a.phone === normalized)) {
        presetAdmins.unshift({ id: 'auth-admin-default', phone: normalized, name: 'Primary Admin' });
      }
    }

    const stmt = db.prepare(`
      INSERT OR IGNORE INTO authorized_users (id, company_id, phone_number, name, role, is_active)
      VALUES (?, ?, ?, ?, 'ADMIN', 1)
    `);
    for (const admin of presetAdmins) {
      stmt.run(admin.id, config.companyId, admin.phone, admin.name);
    }
  },

  isAuthorizedPhone(companyId: string, rawSender: string): boolean {
    if (!rawSender || rawSender.endsWith('@g.us')) return false;
    const phone = normalizePhoneNumber(rawSender);
    if (!phone) return false;

    const row = db.prepare(`
      SELECT id FROM authorized_users
      WHERE company_id = ? AND phone_number = ? AND is_active = 1
      LIMIT 1
    `).get(companyId, phone);
    if (row) return true;

    if (config.defaultAdminPhone && normalizePhoneNumber(config.defaultAdminPhone) === phone) {
      return true;
    }
    return false;
  },

  getAuthorizedUsers(companyId: string = config.companyId): AuthorizedUserRecord[] {
    return db.prepare(`
      SELECT * FROM authorized_users
      WHERE company_id = ?
      ORDER BY role ASC, created_at ASC
    `).all(companyId) as AuthorizedUserRecord[];
  },

  addAuthorizedUser(companyId: string, phoneRaw: string, name: string, role: 'ADMIN' | 'STAFF' = 'STAFF'): AuthorizedUserRecord {
    const phone = normalizePhoneNumber(phoneRaw);
    if (!phone || phone.length < 7) {
      throw new Error('Invalid phone number. Include country code (e.g. 2348012345678).');
    }
    const id = `auth-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
    db.prepare(`
      INSERT INTO authorized_users (id, company_id, phone_number, name, role, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(id, companyId, phone, name.trim() || 'Team Member', role);
    return db.prepare(`SELECT * FROM authorized_users WHERE id = ?`).get(id) as AuthorizedUserRecord;
  },

  updateAuthorizedUser(id: string, updates: { is_active?: number; role?: 'ADMIN' | 'STAFF'; name?: string }): AuthorizedUserRecord | null {
    const existing = db.prepare(`SELECT * FROM authorized_users WHERE id = ?`).get(id) as AuthorizedUserRecord | undefined;
    if (!existing) return null;

    if (updates.is_active === 0 && existing.role === 'ADMIN') {
      const activeAdmins = (db.prepare(
        `SELECT COUNT(*) as c FROM authorized_users WHERE company_id = ? AND role = 'ADMIN' AND is_active = 1`
      ).get(existing.company_id) as { c: number }).c;
      if (activeAdmins <= 1) {
        throw new Error('Cannot disable the last active ADMIN.');
      }
    }

    const fields: string[] = [];
    const values: any[] = [];
    if (updates.is_active !== undefined) {
      fields.push('is_active = ?');
      values.push(updates.is_active ? 1 : 0);
    }
    if (updates.role !== undefined) {
      fields.push('role = ?');
      values.push(updates.role);
    }
    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name.trim());
    }
    if (fields.length > 0) {
      values.push(id);
      db.prepare(`UPDATE authorized_users SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    }
    return db.prepare(`SELECT * FROM authorized_users WHERE id = ?`).get(id) as AuthorizedUserRecord;
  },

  deleteAuthorizedUser(id: string) {
    const existing = db.prepare(`SELECT * FROM authorized_users WHERE id = ?`).get(id) as AuthorizedUserRecord | undefined;
    if (!existing) return;
    if (existing.role === 'ADMIN' && existing.is_active === 1) {
      const activeAdmins = (db.prepare(
        `SELECT COUNT(*) as c FROM authorized_users WHERE company_id = ? AND role = 'ADMIN' AND is_active = 1`
      ).get(existing.company_id) as { c: number }).c;
      if (activeAdmins <= 1) {
        throw new Error('Cannot delete the last active ADMIN.');
      }
    }
    db.prepare(`DELETE FROM authorized_users WHERE id = ?`).run(id);
  }
};

LedgerRepository.seedDefaultAdmin();
