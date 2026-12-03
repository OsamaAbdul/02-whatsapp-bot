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
}

export interface DebtRecord {
  id: string;
  company_id: string;
  chat_id: string;
  customer_name: string;
  amount_due: number;
  due_date: string;
  status: 'UNPAID' | 'SETTLED' | 'POSTPONED';
  notes?: string;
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
