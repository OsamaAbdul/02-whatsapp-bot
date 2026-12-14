'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp,
  Clock,
  Search,
  Plus,
  RefreshCw,
  Trash2,
  Edit3,
  Copy,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  FileSpreadsheet,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  MessageSquare,
  Eye,
  FileText,
  DollarSign,
  Zap,
  Bell,
  Shield,
  UserPlus,
  Upload
} from 'lucide-react';

interface Transaction {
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

interface Debt {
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
}

interface AuthorizedUser {
  id: string;
  company_id: string;
  phone_number: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
  is_active: number;
  created_at?: string;
}

interface OverviewData {
  income: number;
  expenses: number;
  debts: number;
  netCashFlow: number;
  recentTxns: Transaction[];
  categories: string[];
  totalTransactions: number;
  unpaidDebtsCount: number;
  dailyTrends: { date: string; income: number; expense: number }[];
  categoryBreakdown: { category: string; total: number }[];
  currencySymbol: string;
  companyId: string;
}

export default function DashboardView({ initialTargetId }: { initialTargetId?: string }) {
  // Navigation State
  const [activeTab, setActiveTab] = useState<'transactions' | 'debts' | 'analytics' | 'reminders' | 'team'>('transactions');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  // Data State
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [totalTransactions, setTotalTransactions] = useState(0);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [reminders, setReminders] = useState<{ unpaidDebts: Debt[]; liabilities: any[] }>({
    unpaidDebts: [],
    liabilities: []
  });
  const [authorizedUsers, setAuthorizedUsers] = useState<AuthorizedUser[]>([]);
  const [newAuthName, setNewAuthName] = useState('');
  const [newAuthPhone, setNewAuthPhone] = useState('');
  const [newAuthRole, setNewAuthRole] = useState<'ADMIN' | 'STAFF'>('STAFF');
  const [authSaving, setAuthSaving] = useState(false);
  const [authError, setAuthError] = useState('');
  const [csvImporting, setCsvImporting] = useState(false);
  const csvInputRef = React.useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters State
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [dateRangeFilter, setDateRangeFilter] = useState('ALL');
  const [debtFilter, setDebtFilter] = useState<'ALL' | 'UNPAID' | 'SETTLED'>('ALL');
  const [page, setPage] = useState(1);
  const limit = 10;

  // Modals & Action Menu State
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [selectedTxn, setSelectedTxn] = useState<Transaction | null>(null);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewTxn, setViewTxn] = useState<Transaction | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [targetAlertVisible, setTargetAlertVisible] = useState(false);
  const [actionMenuOpenId, setActionMenuOpenId] = useState<string | null>(null);

  const openViewModal = (t: Transaction) => {
    setViewTxn(t);
    setViewModalOpen(true);
  };

  // Hydration Mount State
  const [, setMounted] = useState(false);

  // Form State for Edit Modal
  const [editAmount, setEditAmount] = useState('');
  const [editType, setEditType] = useState<'INCOME' | 'EXPENSE'>('INCOME');
  const [editCategory, setEditCategory] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPayee, setEditPayee] = useState('');
  const [editDate, setEditDate] = useState('');

  // Form State for Add Modal
  const [addType, setAddType] = useState<'INCOME' | 'EXPENSE'>('INCOME');
  const [addAmount, setAddAmount] = useState('');
  const [addCategory, setAddCategory] = useState('');
  const [addDescription, setAddDescription] = useState('');
  const [addPayee, setAddPayee] = useState('');
  const [addDate, setAddDate] = useState('');

  // Form State for Debt / Scheduled Reminder Modal
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [debtCustomerName, setDebtCustomerName] = useState('');
  const [debtCustomerPhone, setDebtCustomerPhone] = useState('');
  const [debtAmount, setDebtAmount] = useState('');
  const [debtDueDate, setDebtDueDate] = useState('');
  const [debtDueTime, setDebtDueTime] = useState('');
  const [debtAmPm, setDebtAmPm] = useState<'AM' | 'PM'>('AM');
  const [debtNotes, setDebtNotes] = useState('');
  const [triggeringDebtId, setTriggeringDebtId] = useState<string | null>(null);

  // Toast Notifications Stack
  const [toasts, setToasts] = useState<{ id: string; msg: string; type: 'success' | 'error' }[]>([]);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    const id = Math.random().toString();
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const formatCurrency = (val: number) => {
    return '₦' + (val || 0).toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    return dateStr;
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '—';
    const cleaned = dateStr.trim().replace('T', ' ');
    if (cleaned.includes(' ')) {
      const [datePart, timePart] = cleaned.split(' ');
      const d = formatDate(datePart);
      const [hStr, mStr] = timePart.split(':');
      const h = parseInt(hStr, 10);
      const m = mStr ? mStr.slice(0, 2) : '00';
      if (!isNaN(h)) {
        const ampm = h >= 12 ? 'PM' : 'AM';
        const formattedHour = h % 12 === 0 ? 12 : h % 12;
        return `${d} • ${formattedHour}:${m} ${ampm}`;
      }
      return `${d} • ${timePart}`;
    }
    return formatDate(cleaned);
  };

  // Fetch Overview Data from Database
  const fetchOverview = async () => {
    try {
      const res = await fetch('/api/overview');
      const json = await res.json();
      if (json.success) {
        setOverview(json.data);
      }
    } catch (err) {
      console.error('Failed to load overview:', err);
    }
  };

  // Fetch Filtered Transactions from Database
  const fetchTransactions = async () => {
    setLoading(true);
    try {
      let startDate = '';
      let endDate = '';
      const now = new Date();

      if (dateRangeFilter === 'TODAY') {
        startDate = now.toISOString().split('T')[0];
        endDate = startDate;
      } else if (dateRangeFilter === 'THIS_WEEK') {
        const firstDay = new Date(now.setDate(now.getDate() - now.getDay()));
        startDate = firstDay.toISOString().split('T')[0];
      } else if (dateRangeFilter === 'THIS_MONTH') {
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        startDate = firstDay.toISOString().split('T')[0];
      }

      const offset = (page - 1) * limit;
      const params = new URLSearchParams({
        type: typeFilter,
        category: categoryFilter,
        search,
        limit: limit.toString(),
        offset: offset.toString(),
      });

      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const res = await fetch(`/api/transactions?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setTransactions(json.transactions);
        setTotalTransactions(json.total);
      }
    } catch (err) {
      console.error('Failed to fetch transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Debts from Database
  const fetchDebts = async () => {
    try {
      const res = await fetch(`/api/debts?status=${debtFilter}`);
      const json = await res.json();
      if (json.success) {
        setDebts(json.debts);
      }
    } catch (err) {
      console.error('Failed to fetch debts:', err);
    }
  };

  // Fetch Reminders from Database
  const fetchReminders = async () => {
    try {
      const res = await fetch('/api/reminders');
      const json = await res.json();
      if (json.success) {
        setReminders(json);
      }
    } catch (err) {
      console.error('Failed to fetch reminders:', err);
    }
  };

  // Fetch Authorized WhatsApp Users
  const fetchAuthorizedUsers = async () => {
    try {
      const res = await fetch('/api/authorized-users');
      const json = await res.json();
      if (json.success) {
        setAuthorizedUsers(json.users || []);
      }
    } catch (err) {
      console.error('Failed to fetch authorized users:', err);
    }
  };

  const handleAddAuthorizedUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!newAuthPhone.trim()) {
      setAuthError('Phone number is required.');
      return;
    }
    setAuthSaving(true);
    try {
      const res = await fetch('/api/authorized-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newAuthName.trim() || 'Team Member',
          phone_number: newAuthPhone.trim(),
          role: newAuthRole
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setAuthError(json.error || 'Failed to add number');
      } else {
        setNewAuthName('');
        setNewAuthPhone('');
        setNewAuthRole('STAFF');
        fetchAuthorizedUsers();
      }
    } catch (err: any) {
      setAuthError(err.message || 'Network error');
    } finally {
      setAuthSaving(false);
    }
  };

  const handleToggleAuthorizedUser = async (user: AuthorizedUser) => {
    setAuthError('');
    try {
      const res = await fetch(`/api/authorized-users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: user.is_active ? 0 : 1 })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setAuthError(json.error || 'Failed to update access');
      } else {
        fetchAuthorizedUsers();
      }
    } catch (err: any) {
      setAuthError(err.message || 'Network error');
    }
  };

  const handleDeleteAuthorizedUser = async (id: string) => {
    setAuthError('');
    try {
      const res = await fetch(`/api/authorized-users/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setAuthError(json.error || 'Failed to remove number');
      } else {
        fetchAuthorizedUsers();
      }
    } catch (err: any) {
      setAuthError(err.message || 'Network error');
    }
  };

  const parseCsvLine = (line: string, delimiter: string = ','): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvImporting(true);
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        alert('CSV file must include a header row and at least one transaction row.');
        return;
      }

      const headerLine = lines[0];
      const delimiter = headerLine.includes('\t') ? '\t' : (headerLine.split(';').length > headerLine.split(',').length ? ';' : ',');

      const headers = parseCsvLine(headerLine, delimiter).map((h) => h.replace(/^\uFEFF/, '').toLowerCase());
      const findIdx = (candidates: string[]) => headers.findIndex((h) => candidates.some((c) => h.includes(c)));

      const typeIdx = findIdx(['type', 'flow', 'kind']);
      const amountIdx = findIdx(['amount', 'total', 'price', 'cost', 'value', 'ngn', 'sum']);
      const creditIdx = findIdx(['credit', 'inflow', 'income', 'deposit']);
      const debitIdx = findIdx(['debit', 'outflow', 'expense', 'withdrawal', 'spent']);
      const categoryIdx = findIdx(['category', 'cat']);
      const descIdx = findIdx(['description', 'desc', 'item', 'details', 'narration', 'memo']);
      const payerIdx = findIdx(['payer', 'payee', 'customer', 'vendor', 'name']);
      const dateIdx = findIdx(['transaction_date', 'date', 'day', 'created']);

      const transactions = lines.slice(1).map((line) => {
        const cols = parseCsvLine(line, delimiter);
        let rowType = typeIdx >= 0 ? cols[typeIdx] : '';
        let rowAmount = amountIdx >= 0 ? cols[amountIdx] : '';

        if (!rowAmount && (creditIdx >= 0 || debitIdx >= 0)) {
          const creditVal = creditIdx >= 0 ? cols[creditIdx] : '';
          const debitVal = debitIdx >= 0 ? cols[debitIdx] : '';
          if (creditVal && parseFloat(creditVal.replace(/[^0-9.-]/g, '')) > 0) {
            rowType = rowType || 'INCOME';
            rowAmount = creditVal;
          } else if (debitVal && parseFloat(debitVal.replace(/[^0-9.-]/g, '')) > 0) {
            rowType = rowType || 'EXPENSE';
            rowAmount = debitVal;
          }
        }

        return {
          type: rowType || 'EXPENSE',
          amount: rowAmount,
          category: categoryIdx >= 0 ? cols[categoryIdx] : '',
          description: descIdx >= 0 ? cols[descIdx] : '',
          payer_or_payee: payerIdx >= 0 ? cols[payerIdx] : '',
          transaction_date: dateIdx >= 0 ? cols[dateIdx] : ''
        };
      });

      const res = await fetch('/api/transactions/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactions })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json.error || 'Failed to import CSV');
      } else {
        alert(`Imported ${json.importedCount} transaction(s)${json.skippedCount ? ` (${json.skippedCount} skipped)` : ''}.`);
        fetchOverview();
        fetchTransactions();
      }
    } catch (err: any) {
      alert(err.message || 'Failed to parse CSV file');
    } finally {
      setCsvImporting(false);
      if (csvInputRef.current) csvInputRef.current.value = '';
    }
  };

  // Client Mount Effect
  useEffect(() => {
    setMounted(true);
    setAddDate(new Date().toISOString().split('T')[0]);
  }, []);

  // Initial Load
  useEffect(() => {
    fetchOverview();
    fetchTransactions();
    fetchDebts();
    fetchAuthorizedUsers();
  }, [page, typeFilter, categoryFilter, dateRangeFilter, search]);

  useEffect(() => {
    fetchDebts();
  }, [debtFilter]);

  // Handle Target ID (e.g. /records/manage/txn-1793493470316-706)
  useEffect(() => {
    if (initialTargetId) {
      setTargetAlertVisible(true);
      fetch(`/api/transactions/${initialTargetId}`)
        .then((r) => r.json())
        .then((res) => {
          if (res.success && res.transaction) {
            setSelectedTxn(res.transaction);
          } else {
            showToast(`Transaction ${initialTargetId} not found`, 'error');
          }
        })
        .catch(() => { });
    }
  }, [initialTargetId]);

  // Open Edit Modal with Data
  const openEditModal = (t: Transaction) => {
    setSelectedTxn(t);
    setEditAmount(t.amount.toString());
    setEditType(t.type);
    setEditCategory(t.category || '');
    setEditDescription(t.description || '');
    setEditPayee(t.payer_or_payee || '');
    setEditDate(t.transaction_date || '');
    setManageModalOpen(true);
  };

  // Save Transaction Changes to Database
  const handleSaveTransaction = async () => {
    if (!selectedTxn) return;
    const amountNum = parseFloat(editAmount);
    if (!amountNum || isNaN(amountNum)) {
      showToast('Please enter a valid amount', 'error');
      return;
    }

    try {
      const res = await fetch(`/api/transactions/${selectedTxn.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountNum,
          type: editType,
          category: editCategory.trim(),
          description: editDescription.trim(),
          payer_or_payee: editPayee.trim(),
          transaction_date: editDate,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('Transaction saved to SQLite database! ✅');
        setManageModalOpen(false);
        fetchTransactions();
        fetchOverview();
      } else {
        showToast(json.error || 'Failed to update record', 'error');
      }
    } catch (err: any) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  // Create New Transaction in Database
  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(addAmount);
    if (!amountNum || isNaN(amountNum) || !addCategory.trim()) {
      showToast('Please enter amount and category', 'error');
      return;
    }

    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: addType,
          amount: amountNum,
          category: addCategory.trim(),
          description: addDescription.trim() || addCategory.trim(),
          payer_or_payee: addPayee.trim(),
          transaction_date: addDate || new Date().toISOString().split('T')[0],
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('Transaction committed to database! ✅');
        setAddModalOpen(false);
        setAddAmount('');
        setAddDescription('');
        setAddPayee('');
        fetchTransactions();
        fetchOverview();
      } else {
        showToast(json.error || 'Failed to create record', 'error');
      }
    } catch (err: any) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  // Delete Transaction from Database
  const handleDeleteTransaction = async (id: string) => {
    if (!window.confirm(`Permanently delete transaction ${id} from SQLite database?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        showToast(`Transaction ${id} deleted`);
        setManageModalOpen(false);
        setViewModalOpen(false);
        fetchTransactions();
        fetchOverview();
      } else {
        showToast(json.error || 'Failed to delete record', 'error');
      }
    } catch (err: any) {
      showToast('Error deleting transaction: ' + err.message, 'error');
    }
  };

  // Settle Debt
  const handleSettleDebt = async (id: string) => {
    try {
      const res = await fetch(`/api/debts/${id}/settle`, { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        showToast('Receivable marked as SETTLED ✅');
        fetchDebts();
        fetchReminders();
        fetchOverview();
      }
    } catch (err: any) {
      showToast('Error settling debt: ' + err.message, 'error');
    }
  };

  // Open Add Debt & Reminder Modal
  const setTimeFromDateObj = (d: Date) => {
    setDebtDueDate(d.toISOString().split('T')[0]);
    const h24 = d.getHours();
    const mm = String(d.getMinutes()).padStart(2, '0');
    const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    setDebtDueTime(`${String(h12).padStart(2, '0')}:${mm}`);
    setDebtAmPm(period);
  };

  const openAddDebtModal = () => {
    setEditingDebt(null);
    setDebtCustomerName('');
    setDebtCustomerPhone('');
    setDebtAmount('');
    const future = new Date(Date.now() + 2 * 60 * 1000);
    setTimeFromDateObj(future);
    setDebtNotes('');
    setDebtModalOpen(true);
  };

  // Open Edit Debt Modal with Pre-filled Data
  const openEditDebtModal = (d: Debt) => {
    setEditingDebt(d);
    setDebtCustomerName(d.customer_name);
    setDebtCustomerPhone(d.customer_phone || '');
    setDebtAmount(d.amount_due.toString());
    const cleaned = (d.due_date || '').trim().replace('T', ' ');
    if (cleaned.includes(' ')) {
      const [datePart, timePart] = cleaned.split(' ');
      setDebtDueDate(datePart);
      const [hStr, mStr] = timePart.slice(0, 5).split(':');
      const h24 = parseInt(hStr, 10);
      if (!isNaN(h24)) {
        const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
        const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
        setDebtDueTime(`${String(h12).padStart(2, '0')}:${mStr || '00'}`);
        setDebtAmPm(period);
      } else {
        setDebtDueTime('09:00');
        setDebtAmPm('AM');
      }
    } else {
      setDebtDueDate(cleaned === 'UNSCHEDULED' ? new Date().toISOString().split('T')[0] : cleaned);
      setDebtDueTime('09:00');
      setDebtAmPm('AM');
    }
    setDebtNotes(d.notes || '');
    setDebtModalOpen(true);
  };

  // Save / Update Debt & Reminder in SQLite Database
  const handleSaveDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(debtAmount);
    if (!debtCustomerName.trim() || !amountNum || isNaN(amountNum)) {
      showToast('Please enter customer name and valid amount', 'error');
      return;
    }

    let time24 = '09:00';
    if (debtDueTime) {
      const [hStr, mStr] = debtDueTime.split(':');
      let h = parseInt(hStr, 10);
      const m = String(parseInt(mStr || '0', 10) || 0).padStart(2, '0');
      if (!isNaN(h)) {
        if (debtAmPm === 'PM' && h < 12) h += 12;
        if (debtAmPm === 'AM' && h === 12) h = 0;
        time24 = `${String(h).padStart(2, '0')}:${m}`;
      }
    }
    const combinedDue = `${debtDueDate} ${time24}`;

    try {
      if (editingDebt) {
        const res = await fetch(`/api/debts/${editingDebt.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customer_name: debtCustomerName.trim(),
            customer_phone: debtCustomerPhone.trim() || null,
            amount_due: amountNum,
            due_date: combinedDue,
            notes: debtNotes.trim(),
          }),
        });
        const json = await res.json();
        if (json.success) {
          showToast(`Receivable for ${debtCustomerName} scheduled for ${formatDateTime(combinedDue)}! ⏰`);
          setDebtModalOpen(false);
          fetchDebts();
          fetchReminders();
          fetchOverview();
        } else {
          showToast(json.error || 'Failed to update reminder', 'error');
        }
      } else {
        const res = await fetch('/api/debts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customer_name: debtCustomerName.trim(),
            customer_phone: debtCustomerPhone.trim() || null,
            amount_due: amountNum,
            due_date: combinedDue,
            notes: debtNotes.trim(),
          }),
        });
        const json = await res.json();
        if (json.success) {
          showToast(`Scheduled reminder created for ${debtCustomerName}! 🔔`);
          setDebtModalOpen(false);
          fetchDebts();
          fetchReminders();
          fetchOverview();
        } else {
          showToast(json.error || 'Failed to create reminder', 'error');
        }
      }
    } catch (err: any) {
      showToast('Error saving reminder: ' + err.message, 'error');
    }
  };

  // Delete Debt from Database
  const handleDeleteDebt = async (id: string) => {
    if (!window.confirm('Delete this receivable / reminder obligation?')) return;
    try {
      const res = await fetch(`/api/debts/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        showToast('Receivable obligation deleted');
        setDebtModalOpen(false);
        fetchDebts();
        fetchReminders();
        fetchOverview();
      } else {
        showToast(json.error || 'Failed to delete obligation', 'error');
      }
    } catch (err: any) {
      showToast('Error deleting obligation: ' + err.message, 'error');
    }
  };

  // Trigger Instant Live WhatsApp Reminder
  const handleTriggerReminder = async (debtId?: string) => {
    setTriggeringDebtId(debtId || 'general');
    try {
      const res = await fetch('/api/reminders/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ debtId }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`⚡ WhatsApp reminder & single-choice poll dispatched live! 📲`);
        fetchDebts();
        fetchReminders();
      } else {
        showToast(json.error || 'Failed to trigger reminder', 'error');
      }
    } catch (err: any) {
      showToast('Error triggering reminder: ' + err.message, 'error');
    } finally {
      setTriggeringDebtId(null);
    }
  };

  const copyToClipboard = (text: string, label: string = 'Copied') => {
    navigator.clipboard.writeText(text);
    showToast(`${label} copied to clipboard!`);
  };

  const maxPage = Math.max(1, Math.ceil(totalTransactions / limit));

  return (
    <div className="min-h-screen bg-black text-white selection:bg-emerald-500 selection:text-black flex flex-col md:flex-row pb-24 md:pb-0 md:h-screen md:overflow-hidden">
      {/* MOBILE TOPBAR */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-white/10 bg-black/90 px-3.5 backdrop-blur-xl md:hidden">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMobileSidebarOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 text-zinc-300 hover:bg-white/10 active:scale-95 transition-all"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 font-black text-xs text-black shadow-md shadow-emerald-500/20">
              O2
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-xs tracking-tight text-white leading-none">O2 Innovation</span>
              <span className="text-[10px] text-zinc-400 font-medium leading-tight flex items-center gap-1 mt-0.5">
                <span className="pulse-dot-green" /> SQLite Live
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all ${mobileSearchOpen ? 'bg-emerald-500 text-black' : 'bg-white/5 text-zinc-300 hover:bg-white/10'
              }`}
            aria-label="Toggle search"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              fetchOverview();
              fetchTransactions();
              fetchDebts();
              showToast('Synced with SQLite ✅');
            }}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 text-zinc-300 hover:bg-white/10 active:scale-95 transition-all"
            aria-label="Sync with SQLite"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* MOBILE EXPANDABLE SEARCH BAR */}
      <AnimatePresence>
        {mobileSearchOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="sticky top-14 z-30 overflow-hidden border-b border-white/10 bg-zinc-950/95 px-3.5 py-2.5 backdrop-blur-xl md:hidden"
          >
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                placeholder="Search transactions, customers, IDs..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="h-10 w-full rounded-xl border border-white/15 bg-white/10 pl-9 pr-9 text-xs text-white placeholder-zinc-400 focus:border-emerald-500 focus:bg-zinc-900 focus:outline-none"
                autoFocus
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MOBILE SLIDE-OVER DRAWER (Pitch Black Glassmorphism) */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md md:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 260 }}
              className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-white/10 bg-[#09090b] p-5 shadow-2xl md:hidden"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 font-black text-black text-base shadow-lg shadow-emerald-500/20">
                    O2
                  </div>
                  <div>
                    <div className="font-extrabold text-sm text-white">Innovation Lab</div>
                    <div className="text-[11px] text-zinc-400">Financial Ledger</div>
                  </div>
                </div>
                <button
                  onClick={() => setMobileSidebarOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Live Status Indicator */}
              <div className="my-4 flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs">
                  <span className="pulse-dot-green" />
                  <span>SQLite Synchronized</span>
                </div>
                <span className="font-mono text-[10px] text-emerald-500/80">WAL Active</span>
              </div>

              {/* Navigation Menu */}
              <nav className="flex flex-1 flex-col gap-1.5 overflow-y-auto">
                <div className="px-2 py-1 text-[10px] font-bold tracking-widest text-zinc-500 uppercase">
                  Management
                </div>

                <button
                  onClick={() => {
                    setActiveTab('transactions');
                    setMobileSidebarOpen(false);
                  }}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-xs font-bold transition-all ${activeTab === 'transactions'
                    ? 'bg-white text-zinc-950 shadow-md shadow-white/10'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                    }`}
                >
                  <Layers className="h-4 w-4 shrink-0" />
                  <span className="flex-1 text-left">Transactions</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-mono font-bold ${activeTab === 'transactions' ? 'bg-zinc-950 text-white' : 'bg-white/10 text-zinc-400'
                      }`}
                  >
                    {totalTransactions}
                  </span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('debts');
                    setMobileSidebarOpen(false);
                  }}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-xs font-bold transition-all ${activeTab === 'debts'
                    ? 'bg-white text-zinc-950 shadow-md shadow-white/10'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                    }`}
                >
                  <Clock className="h-4 w-4 shrink-0" />
                  <span className="flex-1 text-left">Receivables</span>
                  {overview && overview.unpaidDebtsCount > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400 border border-amber-500/30">
                      {overview.unpaidDebtsCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveTab('analytics');
                    setMobileSidebarOpen(false);
                  }}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-xs font-bold transition-all ${activeTab === 'analytics'
                    ? 'bg-white text-zinc-950 shadow-md shadow-white/10'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                    }`}
                >
                  <TrendingUp className="h-4 w-4 shrink-0" />
                  <span className="flex-1 text-left">Cash Trends</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('reminders');
                    setMobileSidebarOpen(false);
                  }}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-xs font-bold transition-all ${activeTab === 'reminders'
                    ? 'bg-white text-zinc-950 shadow-md shadow-white/10'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                    }`}
                >
                  <Calendar className="h-4 w-4 shrink-0" />
                  <span className="flex-1 text-left">Reminders</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('team');
                    setMobileSidebarOpen(false);
                  }}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-xs font-bold transition-all ${activeTab === 'team'
                    ? 'bg-white text-zinc-950 shadow-md shadow-white/10'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                    }`}
                >
                  <Shield className="h-4 w-4 shrink-0" />
                  <span className="flex-1 text-left">Team Access</span>
                </button>
              </nav>

              {/* Mobile Drawer Bottom Actions */}
              <div className="mt-auto border-t border-white/10 pt-3.5 space-y-2">
                <a
                  href="/"
                  className="flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20 transition-all"
                >
                  <ArrowUpRight className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>SaaS Landing Page</span>
                </a>

                <a
                  href="/api/export/pdf?range=ALL"
                  download
                  className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-white/10 hover:text-white transition-all"
                >
                  <FileText className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Download PDF Statement</span>
                </a>

                <a
                  href="/api/export"
                  download
                  className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-white/10 hover:text-white transition-all"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Export CSV Ledger</span>
                </a>

                <button
                  onClick={() => {
                    fetchOverview();
                    fetchTransactions();
                    fetchDebts();
                    setMobileSidebarOpen(false);
                    showToast('SQLite Re-synchronized ✅');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-white/10 hover:text-white transition-all"
                >
                  <RefreshCw className="h-4 w-4 text-zinc-400 shrink-0" />
                  <span>Re-sync DB</span>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* DESKTOP SIDEBAR NAVIGATION - FIXED & STICKY ON SCROLL */}
      <aside
        className={`hidden md:flex flex-col border-r border-white/10 bg-[#09090b] p-4 transition-all duration-300 shrink-0 md:h-screen md:sticky md:top-0 z-30 select-none ${sidebarCollapsed ? 'w-20' : 'w-64'
          }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 font-black text-black text-base shadow-lg shadow-emerald-500/20">
              O2
            </div>
            {!sidebarCollapsed && (
              <div className="leading-tight">
                <div className="font-extrabold text-sm tracking-tight text-white">Innovation Lab</div>
                <div className="text-[11px] font-medium text-zinc-400">Financial Ledger</div>
              </div>
            )}
          </div>
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-zinc-400 hover:border-white/30 hover:text-white transition-colors"
            title="Toggle sidebar"
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>



        {/* Primary Action Button */}
        <button
          onClick={() => setAddModalOpen(true)}
          className={`group mt-1 flex items-center justify-center gap-2 rounded-xl bg-white font-bold text-black shadow-lg shadow-white/5 transition-all duration-200 hover:bg-zinc-200 hover:scale-[1.01] active:scale-[0.99] ${sidebarCollapsed ? 'h-10 w-10 p-0 mx-auto' : 'w-full py-2.5 px-3'
            }`}
          title="Record transaction"
        >
          <Plus className="h-4 w-4 shrink-0 transition-transform group-hover:rotate-90 duration-200" />
          {!sidebarCollapsed && <span className="text-xs">Record Transaction</span>}
        </button>

        {/* Navigation Menu */}
        <nav className="mt-5 flex flex-1 flex-col gap-1.5 overflow-y-auto">
          {!sidebarCollapsed && (
            <div className="px-2 py-1 text-[10px] font-bold tracking-widest text-zinc-500 uppercase">
              Management
            </div>
          )}

          <button
            onClick={() => setActiveTab('transactions')}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 ${activeTab === 'transactions'
              ? 'bg-white text-zinc-950 shadow-md shadow-white/10'
              : 'text-zinc-400 hover:bg-white/10 hover:text-white'
              } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
            title="All Transactions"
          >
            <Layers className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && (
              <>
                <span className="flex-1 text-left truncate">Transactions</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-mono font-bold ${activeTab === 'transactions' ? 'bg-zinc-950 text-white' : 'bg-white/10 text-zinc-400'
                    }`}
                >
                  {totalTransactions}
                </span>
              </>
            )}
          </button>

          <button
            onClick={() => setActiveTab('debts')}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 ${activeTab === 'debts'
              ? 'bg-white text-zinc-950 shadow-md shadow-white/10'
              : 'text-zinc-400 hover:bg-white/10 hover:text-white'
              } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
            title="Debts & Receivables"
          >
            <Clock className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && (
              <>
                <span className="flex-1 text-left truncate">Receivables</span>
                {overview && overview.unpaidDebtsCount > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400 border border-amber-500/30">
                    {overview.unpaidDebtsCount}
                  </span>
                )}
              </>
            )}
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 ${activeTab === 'analytics'
              ? 'bg-white text-zinc-950 shadow-md shadow-white/10'
              : 'text-zinc-400 hover:bg-white/10 hover:text-white'
              } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
            title="Cash Flow Analytics"
          >
            <TrendingUp className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span className="flex-1 text-left truncate">Cash Trends</span>}
          </button>

          <button
            onClick={() => setActiveTab('reminders')}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 ${activeTab === 'reminders'
              ? 'bg-white text-zinc-950 shadow-md shadow-white/10'
              : 'text-zinc-400 hover:bg-white/10 hover:text-white'
              } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
            title="Scheduled Reminders"
          >
            <Calendar className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span className="flex-1 text-left truncate">Reminders</span>}
          </button>

          <button
            onClick={() => setActiveTab('team')}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 ${activeTab === 'team'
              ? 'bg-white text-zinc-950 shadow-md shadow-white/10'
              : 'text-zinc-400 hover:bg-white/10 hover:text-white'
              } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
            title="Authorized WhatsApp Numbers"
          >
            <Shield className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span className="flex-1 text-left truncate">Team Access</span>}
          </button>
        </nav>

        {/* Sidebar Footer */}
        <div className="mt-auto border-t border-white/10 pt-3 space-y-2">
          <a
            href="/"
            className={`flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20 transition-all ${sidebarCollapsed ? 'justify-center px-0' : ''
              }`}
            title="SaaS Landing Page"
          >
            <ArrowUpRight className="h-4 w-4 text-emerald-400 shrink-0" />
            {!sidebarCollapsed && <span>SaaS Landing Page</span>}
          </a>

          <a
            href="/api/export/pdf?range=ALL"
            download
            className={`flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10 hover:text-white transition-all ${sidebarCollapsed ? 'justify-center px-0' : ''
              }`}
            title="Download Official PDF Statement"
          >
            <FileText className="h-4 w-4 text-emerald-400 shrink-0" />
            {!sidebarCollapsed && <span>PDF Statement</span>}
          </a>

          <a
            href="/api/export"
            download
            className={`flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10 hover:text-white transition-all ${sidebarCollapsed ? 'justify-center px-0' : ''
              }`}
            title="Download CSV Ledger"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-400 shrink-0" />
            {!sidebarCollapsed && <span>Download CSV</span>}
          </a>

          <button
            onClick={() => {
              fetchOverview();
              fetchTransactions();
              fetchDebts();
              showToast('Database re-synchronized with SQLite ✅');
            }}
            className={`flex w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10 hover:text-white transition-all ${sidebarCollapsed ? 'justify-center px-0' : ''
              }`}
            title="Re-sync Database"
          >
            <RefreshCw className="h-4 w-4 text-zinc-400 shrink-0" />
            {!sidebarCollapsed && <span>Re-sync DB</span>}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA - INDEPENDENT SCROLL CONTAINER */}
      <main className="flex-1 flex flex-col min-w-0 bg-black md:h-screen md:overflow-y-auto">
        {/* Desktop Top Header - Sticky at top of content */}
        <header className="hidden md:flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-6 lg:px-8 backdrop-blur-xl sticky top-0 z-20 bg-black/85">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">O2 Ledger</span>
            <span className="text-zinc-700">/</span>
            <span className="text-sm font-bold text-white capitalize">{activeTab}</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                placeholder="Search description, entity, ID..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-64 rounded-xl border border-white/10 bg-white/5 pl-9 pr-3 text-xs text-white placeholder-zinc-500 focus:border-white/30 focus:bg-zinc-900 focus:outline-none transition-all"
              />
            </div>
            <button
              onClick={() => {
                fetchOverview();
                fetchTransactions();
                showToast('Refreshed from database');
              }}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-400 hover:border-white/30 hover:text-white transition-all"
              title="Refresh ledger"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Targeted Record Alert */}
        {targetAlertVisible && (
          <div className="mx-3.5 sm:mx-6 lg:mx-8 mt-3 flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="truncate">
                Targeted: <strong className="font-mono text-white">{initialTargetId}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              {selectedTxn && (
                <button
                  onClick={() => openViewModal(selectedTxn)}
                  className="rounded-lg bg-emerald-500/20 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/30"
                >
                  View
                </button>
              )}
              <button
                onClick={() => setTargetAlertVisible(false)}
                className="text-emerald-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Fluid Scrollable Body */}
        <div className="p-3.5 sm:p-6 lg:p-8 space-y-4 sm:space-y-6">
          {/* EXECUTIVE KPI CARDS (Responsive 2x2 on Mobile, 4 Columns on Desktop) */}
          <section className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            {/* Total Amount (Money In) */}
            <motion.div
              whileHover={{ y: -2 }}
              className="white-card p-3.5 sm:p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-[11px] font-bold tracking-wider text-slate-400 uppercase">Total Amount</span>
                <div className="flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100">
                  <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div className="my-2 text-lg sm:text-2xl font-black tracking-tight text-slate-900 font-mono truncate">
                {overview ? formatCurrency(overview.income) : '₦0'}
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] sm:text-xs">
                <span className="font-semibold text-emerald-700 flex items-center gap-1 text-[10px] sm:text-[11px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Money In
                </span>
                <span className="font-mono text-slate-400 text-[10px] sm:text-[11px]">
                  {totalTransactions} txns
                </span>
              </div>
            </motion.div>

            {/* Debit (Total Money Out) */}
            <motion.div
              whileHover={{ y: -2 }}
              className="white-card p-3.5 sm:p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-[11px] font-bold tracking-wider text-slate-400 uppercase">Debit</span>
                <div className="flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 border border-rose-100">
                  <ArrowDownRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div className="my-2 text-lg sm:text-2xl font-black tracking-tight text-slate-900 font-mono truncate">
                {overview ? formatCurrency(overview.expenses) : '₦0'}
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] sm:text-xs">
                <span className="font-semibold text-rose-700 flex items-center gap-1 text-[10px] sm:text-[11px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                  Total Money Out
                </span>
                <span className="font-mono text-slate-400 text-[10px] sm:text-[11px]">
                  Debits
                </span>
              </div>
            </motion.div>

            {/* Net Balance */}
            <motion.div
              whileHover={{ y: -2 }}
              className="white-card p-3.5 sm:p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-[11px] font-bold tracking-wider text-slate-400 uppercase">Net Balance</span>
                <div className="flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-purple-50 text-purple-600 border border-purple-100">
                  <DollarSign className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div
                className={`my-2 text-lg sm:text-2xl font-black tracking-tight font-mono truncate ${overview && overview.netCashFlow >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
              >
                {overview ? formatCurrency(overview.netCashFlow) : '₦0'}
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] sm:text-xs">
                <span
                  className={`font-semibold flex items-center gap-1 text-[10px] sm:text-[11px] ${overview && overview.netCashFlow >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${overview && overview.netCashFlow >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                  />
                  {overview && overview.netCashFlow >= 0 ? 'Surplus' : 'Deficit'}
                </span>
                <span className="font-mono text-slate-400 text-[10px] sm:text-[11px]">
                  Remaining
                </span>
              </div>
            </motion.div>

            {/* Customer Receivables */}
            <motion.div
              whileHover={{ y: -2 }}
              className="white-card p-3.5 sm:p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-[11px] font-bold tracking-wider text-slate-400 uppercase">Receivables</span>
                <div className="flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-100">
                  <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div className="my-2 text-lg sm:text-2xl font-black tracking-tight text-amber-600 font-mono truncate">
                {overview ? formatCurrency(overview.debts) : '₦0'}
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] sm:text-xs">
                <span className="font-semibold text-amber-700 flex items-center gap-1 text-[10px] sm:text-[11px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  {overview?.unpaidDebtsCount || 0} Pending
                </span>
                <span className="font-mono text-slate-400 text-[10px] sm:text-[11px]">
                  Debts due
                </span>
              </div>
            </motion.div>
          </section>

          {/* TAB 1: ALL TRANSACTIONS */}
          {activeTab === 'transactions' && (
            <div className="space-y-3 sm:space-y-4">
              {/* Filter Toolbar (Horizontal Touch-Scrollable) */}
              <div className="white-card p-3 sm:p-4">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar py-0.5">
                    {/* Segmented Type Control */}
                    <div className="inline-flex rounded-xl bg-slate-200/60 p-1 shrink-0">
                      {(['ALL', 'INCOME', 'EXPENSE'] as const).map((t) => (
                        <button
                          key={t}
                          onClick={() => {
                            setTypeFilter(t);
                            setPage(1);
                          }}
                          className={`rounded-lg px-2.5 sm:px-3.5 py-1 text-xs font-bold transition-all ${typeFilter === t
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                          {t === 'ALL' ? 'All' : t === 'INCOME' ? 'Inflow' : 'Expense'}
                        </button>
                      ))}
                    </div>

                    {/* Date Range Chips */}
                    <div className="inline-flex rounded-xl bg-slate-200/60 p-1 shrink-0">
                      {[
                        { id: 'ALL', label: 'All' },
                        { id: 'TODAY', label: 'Today' },
                        { id: 'THIS_WEEK', label: 'Week' },
                        { id: 'THIS_MONTH', label: 'Month' }
                      ].map((item) => (
                        <button
                          key={item.id}
                          onClick={() => {
                            setDateRangeFilter(item.id);
                            setPage(1);
                          }}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${dateRangeFilter === item.id
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>

                    {/* Category Filter */}
                    <select
                      value={categoryFilter}
                      onChange={(e) => {
                        setCategoryFilter(e.target.value);
                        setPage(1);
                      }}
                      className="custom-select shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-xs focus:ring-2 focus:ring-slate-900 focus:outline-none"
                    >
                      <option value="ALL">All Categories</option>
                      {overview?.categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    {/* Filtered PDF Button */}
                    <a
                      href={`/api/export/pdf?range=${dateRangeFilter}`}
                      download
                      className="inline-flex items-center gap-1 shrink-0 rounded-xl border border-emerald-600/30 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-all shadow-xs"
                    >
                      <FileText className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <span>PDF</span>
                    </a>

                    {/* Bulk Import CSV Button */}
                    <input
                      ref={csvInputRef}
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleCsvUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={csvImporting}
                      onClick={() => csvInputRef.current?.click()}
                      className="inline-flex items-center gap-1 shrink-0 rounded-xl border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-all shadow-xs cursor-pointer"
                      title="CSV columns: type, amount, category, description, payer_or_payee, transaction_date"
                    >
                      <Upload className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                      <span>{csvImporting ? 'Importing...' : 'Import CSV'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium px-1">
                    <span>
                      Showing <strong>{transactions.length}</strong> of <strong>{totalTransactions}</strong>
                    </span>
                    <span className="font-mono text-slate-400">Page {page} / {maxPage}</span>
                  </div>
                </div>
              </div>

              {/* MOBILE VIEW: RESPONSIVE TOUCH CARDS (block md:hidden) */}
              <div className="block md:hidden space-y-2.5">
                {loading ? (
                  <div className="white-card p-10 text-center text-slate-400">
                    <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-slate-400" />
                    <span className="text-xs">Reading SQLite ledger...</span>
                  </div>
                ) : transactions.length === 0 ? (
                  <div className="white-card p-8 text-center text-xs text-slate-400">
                    No transactions found matching your filters.
                  </div>
                ) : (
                  transactions.map((t) => {
                    const isIncome = t.type === 'INCOME';
                    const isTarget = initialTargetId === t.id;

                    return (
                      <motion.div
                        key={t.id}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => openViewModal(t)}
                        className={`white-card p-4 flex flex-col gap-2.5 cursor-pointer transition-all ${isTarget ? 'border-2 border-emerald-500 bg-emerald-50/20' : ''
                          }`}
                      >
                        {/* Top: Badges & Date */}
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className={isIncome ? 'badge-inflow' : 'badge-outflow'}>
                              {isIncome ? 'Inflow' : 'Expense'}
                            </span>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              {t.category || 'General'}
                            </span>
                          </div>
                          <span className="font-medium text-slate-500 text-[11px]">
                            {formatDate(t.transaction_date)}
                          </span>
                        </div>

                        {/* Middle: Amount & Description */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <h4 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2">
                              {t.description || 'No description'}
                            </h4>
                            {t.payer_or_payee && (
                              <span className="text-xs font-medium text-slate-500 mt-0.5 block">
                                {isIncome ? 'From: ' : 'To: '}{t.payer_or_payee}
                              </span>
                            )}
                          </div>
                          <div
                            className={`font-mono font-black text-base shrink-0 ${isIncome ? 'text-emerald-600' : 'text-slate-900'
                              }`}
                          >
                            {isIncome ? '+' : '-'}
                            {formatCurrency(t.amount)}
                          </div>
                        </div>

                        {/* Bottom: Raw Message Snippet & Quick Actions */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400">
                          <div className="flex items-center gap-1.5 truncate max-w-[70%]">
                            {t.raw_message ? (
                              <>
                                <MessageSquare className="h-3 w-3 text-emerald-600 shrink-0" />
                                <span className="truncate">{t.raw_message}</span>
                              </>
                            ) : (
                              <span className="font-mono text-[10px] text-slate-400">{t.id}</span>
                            )}
                          </div>

                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => openEditModal(t)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title="Edit transaction"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteTransaction(t.id)}
                              className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Delete transaction"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>

              {/* DESKTOP VIEW: MULTI-COLUMN DATA TABLE (hidden md:block) */}
              <div className="hidden md:block white-card overflow-hidden">
                <div className="w-full">
                  <table className="w-full table-fixed text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/80 bg-slate-100/50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="py-3.5 px-5 w-28">Type</th>
                        <th className="py-3.5 px-4 w-36">Date</th>
                        <th className="py-3.5 px-4 min-w-0">Description & Ingress</th>
                        <th className="py-3.5 px-5 text-right w-36">Amount</th>
                        <th className="py-3.5 px-5 text-center w-20">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loading ? (
                        <tr>
                          <td colSpan={5} className="py-14 text-center text-slate-400">
                            <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-slate-400" />
                            <span>Reading SQLite ledger...</span>
                          </td>
                        </tr>
                      ) : transactions.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-14 text-center text-slate-400">
                            No transactions found matching your filters.
                          </td>
                        </tr>
                      ) : (
                        transactions.map((t) => {
                          const isIncome = t.type === 'INCOME';
                          const isTarget = initialTargetId === t.id;

                          return (
                            <tr
                              key={t.id}
                              onClick={() => openViewModal(t)}
                              className={`cursor-pointer transition-colors duration-150 hover:bg-slate-50/80 ${isTarget ? 'bg-[#ecfdf5] font-semibold' : ''
                                }`}
                            >
                              {/* Type Pill */}
                              <td className="py-4 px-5 whitespace-nowrap">
                                <span className={isIncome ? 'badge-inflow' : 'badge-outflow'}>
                                  {isIncome ? 'Inflow' : 'Expense'}
                                </span>
                              </td>

                              {/* Date */}
                              <td className="py-4 px-4 whitespace-nowrap">
                                <div className="font-semibold text-slate-800">{formatDate(t.transaction_date)}</div>
                                <div className="text-[11px] font-mono text-slate-400">{t.created_at?.split(' ')[1] || ''}</div>
                              </td>

                              {/* Description & Reference */}
                              <td className="py-4 px-4 min-w-0 overflow-hidden">
                                <div className="font-bold text-slate-900 text-xs truncate">{t.description}</div>
                                <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                                  <span
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      copyToClipboard(t.id, 'ID');
                                    }}
                                    className="cursor-pointer rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 hover:bg-slate-200 transition-colors shrink-0"
                                    title="Click to copy ID"
                                  >
                                    {t.id}
                                  </span>
                                  {t.raw_message && (
                                    <span className="flex items-center gap-1 text-slate-400 truncate text-[11px] min-w-0" title={t.raw_message}>
                                      <MessageSquare className="h-3 w-3 shrink-0" />
                                      <span className="truncate">{t.raw_message}</span>
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Amount */}
                              <td
                                className={`py-4 px-5 text-right font-mono font-black text-sm whitespace-nowrap ${isIncome ? 'text-emerald-600' : 'text-slate-900'
                                  }`}
                              >
                                {isIncome ? '+' : '-'}
                                {formatCurrency(t.amount)}
                              </td>

                              {/* Actions Menu */}
                              <td className="py-4 px-5 text-center whitespace-nowrap">
                                <div className="relative inline-block" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    onClick={() => setActionMenuOpenId(actionMenuOpenId === t.id ? null : t.id)}
                                    className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </button>

                                  <AnimatePresence>
                                    {actionMenuOpenId === t.id && (
                                      <>
                                        <div
                                          className="fixed inset-0 z-20 cursor-default"
                                          onClick={() => setActionMenuOpenId(null)}
                                        />
                                        <motion.div
                                          initial={{ opacity: 0, scale: 0.95, y: -4 }}
                                          animate={{ opacity: 1, scale: 1, y: 0 }}
                                          exit={{ opacity: 0, scale: 0.95, y: -4 }}
                                          className="absolute right-0 top-9 z-30 min-w-[160px] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl text-left"
                                        >
                                          <button
                                            onClick={() => {
                                              setActionMenuOpenId(null);
                                              openViewModal(t);
                                            }}
                                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                          >
                                            <Eye className="h-3.5 w-3.5 text-slate-500" />
                                            <span>View Details</span>
                                          </button>
                                          <button
                                            onClick={() => {
                                              setActionMenuOpenId(null);
                                              openEditModal(t);
                                            }}
                                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                          >
                                            <Edit3 className="h-3.5 w-3.5 text-slate-500" />
                                            <span>Edit Record</span>
                                          </button>
                                          <button
                                            onClick={() => {
                                              setActionMenuOpenId(null);
                                              handleDeleteTransaction(t.id);
                                            }}
                                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                          >
                                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                                            <span>Delete Record</span>
                                          </button>
                                        </motion.div>
                                      </>
                                    )}
                                  </AnimatePresence>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pagination Controls */}
              <div className="white-card flex items-center justify-between p-3.5 sm:p-4">
                <div className="text-xs text-slate-500 font-medium">
                  Page <strong className="text-slate-800">{page}</strong> of <strong className="text-slate-800">{maxPage}</strong>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    disabled={page >= maxPage}
                    onClick={() => setPage((p) => Math.min(maxPage, p + 1))}
                    className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RECEIVABLES & DEBTS */}
          {activeTab === 'debts' && (
            <div className="space-y-3 sm:space-y-4">
              <div className="white-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-base text-slate-900">Customer Receivables & Debts</h3>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live Minute Scheduler Active
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Schedule automated WhatsApp alerts with interactive action polls at any exact date & time.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => handleTriggerReminder()}
                    disabled={triggeringDebtId !== null}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-all shadow-xs"
                    title="Send instant WhatsApp debt reminder now for testing"
                  >
                    <Zap className={`h-3.5 w-3.5 text-amber-600 ${triggeringDebtId === 'general' ? 'animate-spin' : ''}`} />
                    <span>{triggeringDebtId === 'general' ? 'Sending...' : '⚡ Test Reminder Now'}</span>
                  </button>

                  <button
                    onClick={openAddDebtModal}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-black transition-all shadow-xs"
                  >
                    <Plus className="h-3.5 w-3.5 text-emerald-400" />
                    <span>+ Add Debt / Reminder</span>
                  </button>

                  <div className="inline-flex rounded-xl bg-slate-200/60 p-1">
                    {(['ALL', 'UNPAID', 'SETTLED'] as const).map((s) => (
                      <button
                        key={s}
                        onClick={() => setDebtFilter(s)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${debtFilter === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                          }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Mobile Card Feed for Debts */}
              <div className="block md:hidden space-y-2.5">
                {debts.length === 0 ? (
                  <div className="white-card p-8 text-center text-xs text-slate-400">
                    No receivables found in SQLite database.
                  </div>
                ) : (
                  debts.map((d) => (
                    <div key={d.id} className="white-card p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="font-bold text-slate-900 text-sm">{d.customer_name}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{d.chat_id}</div>
                        </div>
                        <span className={d.status === 'UNPAID' ? 'badge-amber' : 'badge-inflow'}>
                          {d.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="text-xs text-slate-600 flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                          <span>Due: <strong className="text-slate-800">{formatDateTime(d.due_date)}</strong></span>
                        </div>
                        <div className="font-mono font-bold text-amber-600 text-base">
                          {formatCurrency(d.amount_due)}
                        </div>
                      </div>

                      {d.last_reminded_at && (
                        <div className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Last reminded: {formatDateTime(d.last_reminded_at)}</span>
                        </div>
                      )}

                      {d.notes && (
                        <div className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                          {d.notes}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                        {d.status === 'UNPAID' && (
                          <button
                            onClick={() => handleTriggerReminder(d.id)}
                            disabled={triggeringDebtId === d.id}
                            className="flex-1 flex items-center justify-center gap-1 rounded-xl border border-amber-200 bg-amber-50/80 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors"
                          >
                            <Zap className={`h-3.5 w-3.5 text-amber-600 ${triggeringDebtId === d.id ? 'animate-spin' : ''}`} />
                            <span>{triggeringDebtId === d.id ? 'Sending...' : 'Remind'}</span>
                          </button>
                        )}

                        <button
                          onClick={() => openEditDebtModal(d)}
                          className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                          title="Edit Due Date & Time"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-slate-500" />
                          <span>Edit</span>
                        </button>

                        {d.status === 'UNPAID' && (
                          <button
                            onClick={() => handleSettleDebt(d.id)}
                            className="flex-1 flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500 shadow-xs transition-colors"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Settle</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Debts Table */}
              <div className="hidden md:block white-card overflow-hidden">
                <table className="w-full table-fixed text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-100/50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="py-3.5 px-5 w-40">Customer</th>
                      <th className="py-3.5 px-4 w-28">Amount Due</th>
                      <th className="py-3.5 px-4 w-44">Due Date & Time</th>
                      <th className="py-3.5 px-4 w-24">Status</th>
                      <th className="py-3.5 px-4 min-w-0">Notes</th>
                      <th className="py-3.5 px-4 w-32">Reminder Log</th>
                      <th className="py-3.5 px-5 text-center w-52">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {debts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-14 text-center text-slate-400">
                          No receivables recorded in SQLite database.
                        </td>
                      </tr>
                    ) : (
                      debts.map((d) => (
                        <tr key={d.id} className="transition-colors hover:bg-slate-50/80">
                          <td className="py-4 px-5">
                            <div className="font-bold text-slate-900 text-xs">{d.customer_name}</div>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5">{d.chat_id}</div>
                          </td>
                          <td className="py-4 px-4 font-mono font-bold text-amber-600 text-sm">
                            {formatCurrency(d.amount_due)}
                          </td>
                          <td className="py-4 px-4 font-medium text-slate-700">
                            <div className="flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                              <span>{formatDateTime(d.due_date)}</span>
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            <span className={d.status === 'UNPAID' ? 'badge-amber' : 'badge-inflow'}>
                              {d.status}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-slate-500 truncate">{d.notes || '—'}</td>
                          <td className="py-4 px-4 text-slate-500">
                            {d.last_reminded_at ? (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                <span>{formatDateTime(d.last_reminded_at)}</span>
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400">Scheduled</span>
                            )}
                          </td>
                          <td className="py-4 px-5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {d.status === 'UNPAID' && (
                                <button
                                  onClick={() => handleTriggerReminder(d.id)}
                                  disabled={triggeringDebtId === d.id}
                                  className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors shadow-xs"
                                  title="Send WhatsApp Reminder Now"
                                >
                                  <Zap className={`h-3 w-3 text-amber-600 ${triggeringDebtId === d.id ? 'animate-spin' : ''}`} />
                                  <span>{triggeringDebtId === d.id ? '...' : 'Remind'}</span>
                                </button>
                              )}

                              <button
                                onClick={() => openEditDebtModal(d)}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                                title="Edit Date & Time"
                              >
                                <Edit3 className="h-3 w-3 text-slate-500" />
                                <span>Edit</span>
                              </button>

                              {d.status === 'UNPAID' && (
                                <button
                                  onClick={() => handleSettleDebt(d.id)}
                                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors shadow-xs"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  <span>Settle</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: CASH FLOW TRENDS */}
          {activeTab === 'analytics' && (
            <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
              <div className="white-card p-4 sm:p-6 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900">14-Day Cash Flow</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Live transaction volume by date.</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <span className="flex items-center gap-1 text-emerald-600">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" /> Inflow
                    </span>
                    <span className="flex items-center gap-1 text-rose-600">
                      <span className="h-2 w-2 rounded-full bg-rose-500" /> Outflow
                    </span>
                  </div>
                </div>

                <div className="mt-6 flex flex-col justify-center min-h-[220px] overflow-x-auto no-scrollbar">
                  {overview?.dailyTrends && overview.dailyTrends.length > 0 ? (
                    <div className="flex items-end justify-between gap-2 sm:gap-3 h-44 pt-4 border-b border-slate-100 min-w-[280px]">
                      {overview.dailyTrends.map((trend, i) => {
                        const maxVal = Math.max(...overview.dailyTrends.map((t) => Math.max(t.income, t.expense)), 10000);
                        const incPct = Math.min(100, Math.round((trend.income / maxVal) * 100));
                        const expPct = Math.min(100, Math.round((trend.expense / maxVal) * 100));

                        return (
                          <div key={i} className="flex flex-1 flex-col items-center gap-1.5 group relative">
                            <div className="flex items-end gap-1 h-36 w-full justify-center">
                              {trend.income > 0 && (
                                <div
                                  style={{ height: `${incPct}%` }}
                                  className="w-3 rounded-t-md bg-emerald-500 transition-all hover:bg-emerald-400"
                                  title={`${trend.date} Inflow: ${formatCurrency(trend.income)}`}
                                />
                              )}
                              {trend.expense > 0 && (
                                <div
                                  style={{ height: `${expPct}%` }}
                                  className="w-3 rounded-t-md bg-rose-500 transition-all hover:bg-rose-400"
                                  title={`${trend.date} Outflow: ${formatCurrency(trend.expense)}`}
                                />
                              )}
                            </div>
                            <span className="text-[10px] font-mono font-medium text-slate-400">
                              {trend.date.split('-').slice(1).join('/')}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center text-xs text-slate-400">No daily trends recorded yet.</div>
                  )}
                </div>
              </div>

              {/* Expense Categories Breakdown */}
              <div className="white-card p-4 sm:p-6">
                <div className="border-b border-slate-100 pb-3">
                  <h3 className="font-extrabold text-base text-slate-900">Top Categories</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Expenditure allocation</p>
                </div>

                <div className="mt-4 space-y-3.5">
                  {overview?.categoryBreakdown && overview.categoryBreakdown.length > 0 ? (
                    overview.categoryBreakdown.map((cat, i) => {
                      const maxCat = Math.max(...overview.categoryBreakdown.map((c) => c.total), 1);
                      const pct = Math.min(100, Math.round((cat.total / maxCat) * 100));
                      return (
                        <div key={i} className="space-y-1">
                          <div className="flex justify-between text-xs font-bold">
                            <span className="text-slate-800 truncate pr-2">{cat.category}</span>
                            <span className="font-mono text-slate-500 shrink-0">{formatCurrency(cat.total)}</span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div style={{ width: `${pct}%` }} className="h-full rounded-full bg-rose-500 transition-all duration-500" />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center text-xs text-slate-400 py-8">No categorized expenses.</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SCHEDULED REMINDERS */}
          {activeTab === 'reminders' && (
            <div className="white-card p-4 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-base text-slate-900">Scheduled Obligations & Alerts</h3>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live Minute Cron: Active
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    WhatsApp alerts and single-choice action polls fire automatically at each obligation's scheduled minute.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleTriggerReminder()}
                    disabled={triggeringDebtId !== null}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-all shadow-xs"
                    title="Send instant WhatsApp debt reminder now for testing"
                  >
                    <Zap className={`h-3.5 w-3.5 text-amber-600 ${triggeringDebtId === 'general' ? 'animate-spin' : ''}`} />
                    <span>{triggeringDebtId === 'general' ? 'Dispatching...' : '⚡ Test Alert to WhatsApp'}</span>
                  </button>

                  <button
                    onClick={openAddDebtModal}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-black transition-all shadow-xs"
                  >
                    <Plus className="h-3.5 w-3.5 text-emerald-400" />
                    <span>+ New Reminder</span>
                  </button>
                </div>
              </div>

              {/* Informational Callout */}
              <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 text-xs text-blue-900 flex items-start gap-3">
                <Bell className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold">Real-Time Minute Daemon Scanning Active</div>
                  <div className="text-blue-800 leading-relaxed text-[11px]">
                    The bot scheduler inspects SQLite every 60 seconds. You can set an exact minute (e.g. 5 minutes from now) or click <strong>&quot;⚡ Test Alert&quot;</strong> to instantly deliver a WhatsApp alert with interactive single-choice action buttons directly to your phone.
                  </div>
                </div>
              </div>

              {/* Customer Debt Reminders */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1.5">
                    <Clock className="h-4 w-4" />
                    <span>Customer Receivables & Due Date Reminders</span>
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {reminders.unpaidDebts?.length || debts.filter(d => d.status === 'UNPAID').length} pending
                  </span>
                </div>

                <div className="space-y-2.5">
                  {(reminders.unpaidDebts?.length > 0 ? reminders.unpaidDebts : debts.filter(d => d.status === 'UNPAID')).map((d: any) => (
                    <div
                      key={d.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/40 p-4 transition-all hover:bg-amber-50/70"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">{d.customer_name}</span>
                          <span className="rounded bg-amber-100 text-amber-800 text-[10px] font-bold px-1.5 py-0.5">
                            UNPAID
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                          <span>Scheduled: <strong className="text-slate-800">{formatDateTime(d.due_date)}</strong></span>
                          {d.notes && <span className="text-slate-400">&bull; {d.notes}</span>}
                        </div>
                        {d.last_reminded_at && (
                          <div className="text-[10px] text-emerald-700 font-medium">
                            ✓ Alert dispatched to WhatsApp: {formatDateTime(d.last_reminded_at)}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-amber-100">
                        <div className="font-mono font-bold text-amber-700 text-base sm:mr-2">
                          {formatCurrency(d.amount_due)}
                        </div>

                        <button
                          onClick={() => handleTriggerReminder(d.id)}
                          disabled={triggeringDebtId === d.id}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors shadow-xs"
                          title="Trigger instant reminder to WhatsApp"
                        >
                          <Zap className={`h-3.5 w-3.5 text-amber-600 ${triggeringDebtId === d.id ? 'animate-spin' : ''}`} />
                          <span>{triggeringDebtId === d.id ? '...' : 'Remind'}</span>
                        </button>

                        <button
                          onClick={() => openEditDebtModal(d)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                          title="Edit Date & Time"
                        >
                          <Edit3 className="h-3 w-3 text-slate-500" />
                          <span>Edit</span>
                        </button>

                        <button
                          onClick={() => handleSettleDebt(d.id)}
                          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors shadow-xs"
                        >
                          Settle
                        </button>
                      </div>
                    </div>
                  ))}

                  {(reminders.unpaidDebts?.length === 0 && debts.filter(d => d.status === 'UNPAID').length === 0) && (
                    <div className="text-xs text-slate-400 py-4 text-center rounded-xl border border-dashed border-slate-200">
                      No pending customer debts found. Click &quot;+ New Reminder&quot; to schedule one.
                    </div>
                  )}
                </div>
              </div>

              {/* Upcoming Liabilities */}
              <div className="pt-4 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-purple-600 mb-3 flex items-center gap-1.5">
                  <Calendar className="h-4 w-4" />
                  <span>Monday 8:45 AM Upcoming Liabilities Digest</span>
                </h4>
                <div className="space-y-2">
                  {reminders.liabilities?.length > 0 ? (
                    reminders.liabilities.map((l: any) => (
                      <div
                        key={l.id}
                        className="flex items-center justify-between rounded-xl border border-purple-200 bg-purple-50/50 p-3.5"
                      >
                        <div>
                          <div className="font-bold text-sm text-slate-900">{l.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5">Due: {formatDate(l.due_date)}</div>
                        </div>
                        <div className="font-mono font-bold text-purple-700 text-sm">{formatCurrency(l.amount)}</div>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-slate-400 py-3 text-center rounded-xl border border-dashed border-slate-200">
                      No upcoming liabilities scheduled.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: TEAM ACCESS (AUTHORIZED WHATSAPP NUMBERS) */}
          {activeTab === 'team' && (
            <div className="space-y-6">
              <div className="white-card rounded-2xl border border-slate-200 p-5 md:p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                      <Shield className="h-5 w-5 text-emerald-600" />
                      Authorized WhatsApp Numbers
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Only active numbers listed here can message the bot, upload receipts, or vote on polls. Changes apply immediately.
                    </p>
                  </div>
                </div>

                {authError && (
                  <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                    {authError}
                  </div>
                )}

                <form onSubmit={handleAddAuthorizedUser} className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <input
                    type="text"
                    placeholder="Name (e.g. Store Cashier)"
                    value={newAuthName}
                    onChange={(e) => setNewAuthName(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="WhatsApp No. (e.g. 2348012345678)"
                    value={newAuthPhone}
                    onChange={(e) => setNewAuthPhone(e.target.value)}
                    required
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                  />
                  <select
                    value={newAuthRole}
                    onChange={(e) => setNewAuthRole(e.target.value as 'ADMIN' | 'STAFF')}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="STAFF">STAFF</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                  <button
                    type="submit"
                    disabled={authSaving}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    <UserPlus className="h-4 w-4" />
                    {authSaving ? 'Adding...' : 'Allow Number'}
                  </button>
                </form>

                <div className="space-y-2.5">
                  {authorizedUsers.length > 0 ? (
                    authorizedUsers.map((u) => (
                      <div
                        key={u.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900">{u.name}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${u.role === 'ADMIN' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-700'}`}>
                              {u.role}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                              {u.is_active ? 'ACTIVE' : 'DISABLED'}
                            </span>
                          </div>
                          <div className="text-xs font-mono text-slate-500 mt-0.5">+{u.phone_number}</div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleToggleAuthorizedUser(u)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            {u.is_active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            onClick={() => handleDeleteAuthorizedUser(u.id)}
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-slate-400 py-6 text-center rounded-xl border border-dashed border-slate-200">
                      No authorized numbers configured yet. Add your admin or staff WhatsApp numbers above.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* MOBILE FIXED BOTTOM NAVIGATION BAR */}
      <nav className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-zinc-950/90 backdrop-blur-xl border-t border-white/10 px-2 py-2 flex items-center justify-around pb-safe">
        <button
          onClick={() => setActiveTab('transactions')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all ${activeTab === 'transactions' ? 'text-emerald-400 font-bold' : 'text-zinc-400 hover:text-white'
            }`}
        >
          <Layers className="h-5 w-5" />
          <span className="text-[10px]">Ledger</span>
        </button>

        <button
          onClick={() => setActiveTab('debts')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl relative transition-all ${activeTab === 'debts' ? 'text-amber-400 font-bold' : 'text-zinc-400 hover:text-white'
            }`}
        >
          <Clock className="h-5 w-5" />
          <span className="text-[10px]">Debts</span>
          {overview && overview.unpaidDebtsCount > 0 && (
            <span className="absolute top-0.5 right-2 h-2 w-2 rounded-full bg-amber-500" />
          )}
        </button>

        {/* Center Glowing Action Button (FAB) */}
        <button
          onClick={() => setAddModalOpen(true)}
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500 text-black shadow-lg shadow-emerald-500/30 active:scale-90 transition-all -mt-5 border-2 border-black"
          aria-label="Add transaction"
        >
          <Plus className="h-6 w-6 stroke-[2.5]" />
        </button>

        <button
          onClick={() => setActiveTab('analytics')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all ${activeTab === 'analytics' ? 'text-emerald-400 font-bold' : 'text-zinc-400 hover:text-white'
            }`}
        >
          <TrendingUp className="h-5 w-5" />
          <span className="text-[10px]">Trends</span>
        </button>

        <button
          onClick={() => setActiveTab('reminders')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all ${activeTab === 'reminders' ? 'text-purple-400 font-bold' : 'text-zinc-400 hover:text-white'
            }`}
        >
          <Calendar className="h-5 w-5" />
          <span className="text-[10px]">Alerts</span>
        </button>

        <button
          onClick={() => setActiveTab('team')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all ${activeTab === 'team' ? 'text-emerald-400 font-bold' : 'text-zinc-400 hover:text-white'
            }`}
        >
          <Shield className="h-5 w-5" />
          <span className="text-[10px]">Team</span>
        </button>
      </nav>

      {/* MODAL 1: VIEW FULL TRANSACTION (Mobile Bottom Sheet / Desktop Centered) */}
      <AnimatePresence>
        {viewModalOpen && viewTxn && (
          <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              transition={{ type: 'spring', damping: 25, stiffness: 280 }}
              className="white-card w-full max-w-xl max-h-[90vh] flex flex-col rounded-b-none md:rounded-b-2xl rounded-t-3xl md:rounded-t-2xl overflow-hidden shadow-2xl border border-slate-200"
            >
              {/* Mobile Drag Handle */}
              <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto my-2.5 md:hidden" />

              {/* Header */}
              <div className="flex items-start justify-between border-b border-slate-100 p-4 sm:p-6 bg-slate-50/60">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="pulse-dot-green" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Transaction Record
                    </span>
                    <span className={viewTxn.type === 'INCOME' ? 'badge-inflow' : 'badge-outflow'}>
                      {viewTxn.type === 'INCOME' ? 'Inflow' : 'Expense'}
                    </span>
                  </div>
                  <div
                    className={`mt-1 font-mono font-black text-2xl sm:text-3xl tracking-tight ${viewTxn.type === 'INCOME' ? 'text-emerald-600' : 'text-slate-900'
                      }`}
                  >
                    {viewTxn.type === 'INCOME' ? '+' : '-'}
                    {formatCurrency(viewTxn.amount)}
                  </div>
                </div>
                <button
                  onClick={() => setViewModalOpen(false)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Body Content */}
              <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">Transaction ID</span>
                    <span className="font-mono text-xs font-semibold text-slate-800">{viewTxn.id}</span>
                  </div>
                  <button
                    onClick={() => copyToClipboard(viewTxn.id, 'Transaction ID')}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 shadow-2xs"
                  >
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    <span>Copy</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Date</span>
                    <span className="mt-0.5 font-semibold text-xs text-slate-800 block">{formatDate(viewTxn.transaction_date)}</span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Category</span>
                    <span className="mt-0.5 font-bold text-xs text-slate-800 block truncate">
                      {viewTxn.category || 'General'}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Counterparty</span>
                    <span className="mt-0.5 font-semibold text-xs text-slate-800 block truncate">
                      {viewTxn.payer_or_payee || 'None specified'}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Chat Origin</span>
                    <span className="mt-0.5 font-mono text-[10px] text-slate-700 block truncate">
                      {viewTxn.chat_id}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Description</span>
                  <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-800 leading-relaxed">
                    {viewTxn.description || 'No description provided'}
                  </div>
                </div>

                {viewTxn.raw_message && (
                  <div>
                    <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block mb-1 flex items-center gap-1.5">
                      <MessageSquare className="h-3 w-3" />
                      <span>Original WhatsApp Ingress Message</span>
                    </span>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 font-mono text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                      {viewTxn.raw_message}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between border-t border-slate-100 p-3.5 sm:p-4 bg-slate-50/50">
                <button
                  type="button"
                  onClick={() => handleDeleteTransaction(viewTxn.id)}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setViewModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewModalOpen(false);
                      openEditModal(viewTxn);
                    }}
                    className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-black shadow-sm"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Edit</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: EDIT TRANSACTION (Mobile Bottom Sheet / Desktop Centered) */}
      <AnimatePresence>
        {manageModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              className="white-card w-full max-w-lg max-h-[92vh] flex flex-col rounded-b-none md:rounded-b-2xl rounded-t-3xl md:rounded-t-2xl overflow-hidden shadow-2xl border border-slate-200"
            >
              <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto my-2.5 md:hidden" />
              <div className="flex items-center justify-between border-b border-slate-100 p-4 sm:p-5 bg-slate-50/50">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                    SQLite Database
                  </span>
                  <h3 className="font-extrabold text-base text-slate-900">Manage Record</h3>
                  <div className="font-mono text-[10px] text-slate-400 mt-0.5">{selectedTxn?.id}</div>
                </div>
                <button
                  onClick={() => setManageModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-4 sm:p-6 space-y-3.5 overflow-y-auto flex-1">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Type</label>
                    <div className="inline-flex w-full rounded-xl bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setEditType('INCOME')}
                        className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-all ${editType === 'INCOME' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'
                          }`}
                      >
                        Inflow
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditType('EXPENSE')}
                        className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-all ${editType === 'EXPENSE' ? 'bg-white text-rose-700 shadow-sm' : 'text-slate-500'
                          }`}
                      >
                        Expense
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Amount (₦)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Date</label>
                    <input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
                    <input
                      type="text"
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Description</label>
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Counterparty</label>
                    <input
                      type="text"
                      value={editPayee}
                      onChange={(e) => setEditPayee(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 p-3.5 sm:p-4 bg-slate-50/50">
                <button
                  type="button"
                  onClick={() => selectedTxn && handleDeleteTransaction(selectedTxn.id)}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setManageModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveTransaction}
                    className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-black shadow-sm"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 3: ADD RECORD (Mobile Bottom Sheet / Desktop Centered) */}
      <AnimatePresence>
        {addModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              className="white-card w-full max-w-lg max-h-[92vh] flex flex-col rounded-b-none md:rounded-b-2xl rounded-t-3xl md:rounded-t-2xl overflow-hidden shadow-2xl border border-slate-200"
            >
              <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto my-2.5 md:hidden" />
              <div className="flex items-center justify-between border-b border-slate-100 p-4 sm:p-5 bg-slate-50/50">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Manual Entry</span>
                  <h3 className="font-extrabold text-base text-slate-900">Record New Transaction</h3>
                </div>
                <button
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleCreateTransaction} className="p-4 sm:p-6 space-y-3.5 overflow-y-auto flex-1">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Type</label>
                    <div className="inline-flex w-full rounded-xl bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setAddType('INCOME')}
                        className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-all ${addType === 'INCOME' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'
                          }`}
                      >
                        Inflow
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddType('EXPENSE')}
                        className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-all ${addType === 'EXPENSE' ? 'bg-white text-rose-700 shadow-sm' : 'text-slate-500'
                          }`}
                      >
                        Expense
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Amount (₦ NGN)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="0.00"
                      value={addAmount}
                      onChange={(e) => setAddAmount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Date</label>
                    <input
                      type="date"
                      value={addDate}
                      onChange={(e) => setAddDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sales, Utilities, Internet"
                      value={addCategory}
                      onChange={(e) => setAddCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Description</label>
                    <input
                      type="text"
                      placeholder="e.g. Graphic design invoice or Fuel purchase"
                      value={addDescription}
                      onChange={(e) => setAddDescription(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Counterparty</label>
                    <input
                      type="text"
                      placeholder="e.g. Client name or Vendor"
                      value={addPayee}
                      onChange={(e) => setAddPayee(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3.5">
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-black shadow-sm"
                  >
                    <Plus className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Commit Record</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 4: SET / EDIT DEBT & REMINDER DATE AND TIME */}
      <AnimatePresence>
        {debtModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              className="white-card w-full max-w-lg max-h-[92vh] flex flex-col rounded-b-none md:rounded-b-2xl rounded-t-3xl md:rounded-t-2xl overflow-hidden shadow-2xl border border-slate-200"
            >
              <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto my-2.5 md:hidden" />
              <div className="flex items-center justify-between border-b border-slate-100 p-4 sm:p-5 bg-slate-50/50">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>WhatsApp Automated Reminder</span>
                  </span>
                  <h3 className="font-extrabold text-base text-slate-900">
                    {editingDebt ? 'Edit Debt & Reminder Schedule' : 'Schedule New Receivable Reminder'}
                  </h3>
                  {editingDebt && <div className="font-mono text-[10px] text-slate-400 mt-0.5">{editingDebt.id}</div>}
                </div>
                <button
                  onClick={() => setDebtModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveDebt} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
                {/* Quick Presets for Live Testing */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Quick Testing Presets
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTimeFromDateObj(new Date(Date.now() + 60 * 1000))}
                      className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors"
                    >
                      ⚡ In 1 Min (Live Test)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimeFromDateObj(new Date(Date.now() + 5 * 60 * 1000))}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
                    >
                      ⚡ In 5 Mins
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
                        setDebtDueDate(d.toISOString().split('T')[0]);
                        setDebtDueTime('09:00');
                        setDebtAmPm('AM');
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                    >
                      Tomorrow 9:00 AM
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
                        setDebtDueDate(d.toISOString().split('T')[0]);
                        setDebtDueTime('12:00');
                        setDebtAmPm('PM');
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                    >
                      In 3 Days
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Customer / Debtor Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Mr. Osama or Adebayo"
                      value={debtCustomerName}
                      onChange={(e) => setDebtCustomerName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Debtor Phone Number</label>
                    <input
                      type="text"
                      placeholder="e.g. 08012345678 or 2348012345678"
                      value={debtCustomerPhone}
                      onChange={(e) => setDebtCustomerPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Amount Due (₦ NGN)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="e.g. 500000"
                      value={debtAmount}
                      onChange={(e) => setDebtAmount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Reminder Date</label>
                    <input
                      type="date"
                      required
                      value={debtDueDate}
                      onChange={(e) => setDebtDueDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Reminder Time (AM / PM)</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        required
                        placeholder="09:00"
                        pattern="^(0?[1-9]|1[0-2]):[0-5][0-9]$"
                        title="12-hour format HH:MM (e.g. 09:30)"
                        value={debtDueTime}
                        onChange={(e) => setDebtDueTime(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                      <div className="flex rounded-xl border border-slate-200 overflow-hidden shrink-0">
                        <button
                          type="button"
                          onClick={() => setDebtAmPm('AM')}
                          className={`px-2.5 py-2 text-xs font-bold transition-colors ${debtAmPm === 'AM' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'}`}
                        >
                          AM
                        </button>
                        <button
                          type="button"
                          onClick={() => setDebtAmPm('PM')}
                          className={`px-2.5 py-2 text-xs font-bold transition-colors ${debtAmPm === 'PM' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'}`}
                        >
                          PM
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Notes / Description (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Invoice #204 balance or Project completion payment"
                      value={debtNotes}
                      onChange={(e) => setDebtNotes(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  {editingDebt ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteDebt(editingDebt.id)}
                      className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  ) : <div />}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDebtModalOpen(false)}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-black shadow-sm"
                    >
                      <Clock className="h-3.5 w-3.5 text-amber-400" />
                      <span>{editingDebt ? 'Save Schedule' : 'Schedule Reminder'}</span>
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* TOAST STACK */}
      <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-[90vw]">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className={`rounded-xl px-3.5 py-2.5 text-xs font-bold shadow-2xl border backdrop-blur-md flex items-center gap-2 ${t.type === 'error'
                ? 'bg-rose-950/95 text-rose-200 border-rose-500/30'
                : 'bg-zinc-900/95 text-white border-white/20'
                }`}
            >
              <span>{t.msg}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
