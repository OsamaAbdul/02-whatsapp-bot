/**
 * 02 INNOVATION LAB - MINIMAL & POLISHED DASHBOARD ENGINE
 * Collapsible Sidebar, Grouped Dropdowns, Framer Motion Springs & Lenis Smooth Scroll
 */

// Application State
const state = {
  currentTab: 'transactions',
  transactions: [],
  totalTransactions: 0,
  page: 1,
  limit: 20,
  search: '',
  typeFilter: 'ALL',
  categoryFilter: 'ALL',
  dateRangeFilter: 'ALL',
  debts: [],
  debtFilter: 'ALL',
  overview: null,
  activeTargetTxnId: null,
  isSidebarCollapsed: false
};

// Utilities
function formatCurrency(amount) {
  const num = typeof amount === 'number' ? amount : parseFloat(amount) || 0;
  return '₦' + num.toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function formatDate(dateStr) {
  if (!dateStr) return '--';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  return dateStr;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Toast Notifications with Spring Slide
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast-item ${type}`;

  const iconSvg = type === 'success'
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>'
    : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';

  toast.innerHTML = `${iconSvg} <span>${message}</span>`;
  container.appendChild(toast);

  if (window.Motion) {
    window.Motion.animate(toast, { opacity: [0, 1], x: [40, 0] }, { duration: 0.25, easing: [0.16, 1, 0.3, 1] });
  }

  setTimeout(() => {
    if (window.Motion) {
      window.Motion.animate(toast, { opacity: [1, 0], x: [0, 40] }, { duration: 0.2 }).then(() => toast.remove());
    } else {
      toast.remove();
    }
  }, 3500);
}

function copyToClipboard(text, label = 'Copied') {
  navigator.clipboard.writeText(text).then(() => {
    showToast(`${label} copied to clipboard!`);
  }).catch(() => {});
}

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  initSmoothScroll();
  initSidebar();
  initDropdowns();
  initNavigation();
  initFilterControls();
  initModals();
  checkDeepLinkRoute();

  // Load Initial Ledger Data
  loadOverview();
  loadTransactions();
  loadDebts();
});

// 1. Lenis Inertia Smooth Scroll
let lenisInstance = null;
function initSmoothScroll() {
  const scrollContainer = document.querySelector('.content-scrollable');
  if (window.Lenis && scrollContainer) {
    try {
      lenisInstance = new window.Lenis({
        wrapper: scrollContainer,
        content: scrollContainer,
        duration: 1.1,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        smoothTouch: false
      });

      function raf(time) {
        lenisInstance.raf(time);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);
    } catch (e) {
      console.warn('Lenis scroll note:', e);
    }
  }
}

// 2. Sidebar Collapse & Mobile Drawer
function initSidebar() {
  const appLayout = document.getElementById('appLayout');
  const btnSidebarToggle = document.getElementById('btnSidebarToggle');
  const btnMobileSidebarToggle = document.getElementById('btnMobileSidebarToggle');
  const sidebarOverlay = document.getElementById('sidebarOverlay');

  // Restore saved collapse state
  const savedCollapsed = localStorage.getItem('o2_sidebar_collapsed') === 'true';
  if (savedCollapsed) {
    appLayout.classList.add('sidebar-collapsed');
    state.isSidebarCollapsed = true;
  }

  // Desktop Toggle
  btnSidebarToggle?.addEventListener('click', () => {
    state.isSidebarCollapsed = !state.isSidebarCollapsed;
    appLayout.classList.toggle('sidebar-collapsed', state.isSidebarCollapsed);
    localStorage.setItem('o2_sidebar_collapsed', state.isSidebarCollapsed ? 'true' : 'false');
  });

  // Mobile Drawer Toggle
  btnMobileSidebarToggle?.addEventListener('click', () => {
    appLayout.classList.add('sidebar-mobile-open');
  });

  sidebarOverlay?.addEventListener('click', () => {
    appLayout.classList.remove('sidebar-mobile-open');
  });

  // Keyboard shortcut: Ctrl + B or Cmd + B to toggle sidebar
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      btnSidebarToggle?.click();
    }
    // Quick search: Ctrl + K or Cmd + K
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      document.getElementById('searchInput')?.focus();
    }
  });

  document.getElementById('quickSearchTrigger')?.addEventListener('click', () => {
    document.getElementById('searchInput')?.focus();
  });
}

// 3. Grouped Dropdowns Management
function initDropdowns() {
  // Tools & Actions Dropdown
  const toolsDropdown = document.getElementById('toolsDropdown');
  const btnToolsDropdown = document.getElementById('btnToolsDropdown');
  btnToolsDropdown?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAllDropdowns(toolsDropdown);
    toolsDropdown.classList.toggle('open');
  });

  // Filters Dropdown
  const filtersDropdown = document.getElementById('filtersDropdown');
  const btnFilterDropTrigger = document.getElementById('btnFilterDropTrigger');
  btnFilterDropTrigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAllDropdowns(filtersDropdown);
    filtersDropdown.classList.toggle('open');
  });

  // Close when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.dropdown') && !e.target.closest('.row-actions-dropdown')) {
      closeAllDropdowns();
    }
  });

  // Tools Actions
  document.getElementById('btnSyncLedger')?.addEventListener('click', () => {
    loadOverview();
    loadTransactions();
    loadDebts();
    showToast('Ledger synced with WhatsApp Gateway ✅');
    closeAllDropdowns();
  });

  document.getElementById('btnScanQrModal')?.addEventListener('click', () => {
    window.open('/qr.html', '_blank');
    closeAllDropdowns();
  });
}

function closeAllDropdowns(except = null) {
  document.querySelectorAll('.dropdown.open, .row-actions-dropdown.open').forEach(d => {
    if (d !== except) d.classList.remove('open');
  });
}

// 4. Navigation & View Routing
function initNavigation() {
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const tabName = btn.dataset.tab;
      switchTab(tabName);
      // Close mobile drawer on item select
      document.getElementById('appLayout')?.classList.remove('sidebar-mobile-open');
    });
  });

  document.getElementById('btnQuickRefresh')?.addEventListener('click', () => {
    loadOverview();
    loadTransactions();
    loadDebts();
    showToast('Ledger refreshed');
  });

  document.getElementById('btnCloseDeeplink')?.addEventListener('click', () => {
    document.getElementById('deeplinkBanner').style.display = 'none';
  });
}

function switchTab(tabName) {
  state.currentTab = tabName;

  // Update nav buttons
  document.querySelectorAll('.nav-item').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tabName);
  });

  // Update breadcrumb
  const crumbText = {
    transactions: 'All Transactions',
    debts: 'Debts & Receivables',
    analytics: 'Cash Flow Trends',
    reminders: 'Liabilities & Schedule'
  };
  document.getElementById('crumbCurrentTab').textContent = crumbText[tabName] || tabName;

  // Update view visibility
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));

  const activePane = document.getElementById(`view${tabName.charAt(0).toUpperCase() + tabName.slice(1)}`);
  if (activePane) {
    activePane.classList.add('active');
    if (window.Motion) {
      window.Motion.animate(activePane, { opacity: [0, 1], y: [10, 0] }, { duration: 0.25, easing: [0.16, 1, 0.3, 1] });
    }
  }

  if (tabName === 'debts') loadDebts();
  if (tabName === 'analytics') renderAnalyticsCharts();
  if (tabName === 'reminders') loadReminders();
}

// 5. Deep Link Handler (/records/manage/:id)
function checkDeepLinkRoute() {
  const path = window.location.pathname;

  // Pattern: /records/manage/:id
  const txnMatch = path.match(/\/records\/manage\/([a-zA-Z0-9_-]+)/);
  if (txnMatch && txnMatch[1]) {
    const targetId = txnMatch[1];
    state.activeTargetTxnId = targetId;

    const banner = document.getElementById('deeplinkBanner');
    const recordSpan = document.getElementById('deeplinkRecordId');
    if (banner && recordSpan) {
      recordSpan.textContent = targetId;
      banner.style.display = 'flex';
    }

    fetch(`/api/admin/transactions/${targetId}`)
      .then(r => r.json())
      .then(res => {
        if (res.success && res.transaction) {
          openEditModal(res.transaction);
        } else {
          showToast(`Transaction ${targetId} not found`, 'error');
        }
      })
      .catch(err => {
        console.error('Failed to load target transaction:', err);
      });
  }

  if (path.includes('/debt/')) switchTab('debts');
  if (path.includes('/reminder/')) switchTab('reminders');
}

// 6. Toolbar & Filters
function initFilterControls() {
  const searchInput = document.getElementById('searchInput');
  const btnClearSearch = document.getElementById('btnClearSearch');

  let debounceTimer;
  searchInput?.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    btnClearSearch.style.display = val ? 'block' : 'none';

    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      state.search = val;
      state.page = 1;
      loadTransactions();
    }, 250);
  });

  btnClearSearch?.addEventListener('click', () => {
    searchInput.value = '';
    btnClearSearch.style.display = 'none';
    state.search = '';
    state.page = 1;
    loadTransactions();
  });

  // Segmented Type Pills
  document.querySelectorAll('.segmented-control .seg-btn[data-type]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.segmented-control .seg-btn[data-type]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.typeFilter = btn.dataset.type;
      state.page = 1;
      loadTransactions();
    });
  });

  // Popover Category Filter
  document.getElementById('filterCategory')?.addEventListener('change', (e) => {
    state.categoryFilter = e.target.value;
    state.page = 1;
    loadTransactions();
  });

  // Popover Date Range
  document.getElementById('filterDateRange')?.addEventListener('change', (e) => {
    state.dateRangeFilter = e.target.value;
    state.page = 1;
    loadTransactions();
  });

  // Pagination
  document.getElementById('btnPrevPage')?.addEventListener('click', () => {
    if (state.page > 1) {
      state.page--;
      loadTransactions();
    }
  });

  document.getElementById('btnNextPage')?.addEventListener('click', () => {
    const maxPage = Math.ceil(state.totalTransactions / state.limit);
    if (state.page < maxPage) {
      state.page++;
      loadTransactions();
    }
  });

  // Debt Filter Pills
  document.querySelectorAll('.segmented-control .seg-btn[data-debt-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.segmented-control .seg-btn[data-debt-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.debtFilter = btn.dataset.debtFilter;
      loadDebts();
    });
  });
}

// 7. Load Overview & KPI Metrics
async function loadOverview() {
  try {
    const res = await fetch('/api/admin/overview');
    const json = await res.json();
    if (!json.success) return;

    const data = json.data;
    state.overview = data;

    // KPI Values
    document.getElementById('kpiTotalIncome').textContent = formatCurrency(data.income);
    document.getElementById('kpiTotalExpenses').textContent = formatCurrency(data.expenses);
    document.getElementById('kpiNetCashFlow').textContent = formatCurrency(data.netCashFlow);
    document.getElementById('kpiTotalDebts').textContent = formatCurrency(data.debts);

    // Color code Net Cash Flow
    const netCard = document.getElementById('kpiNetCashFlow');
    const netTag = document.getElementById('kpiNetTag');
    if (data.netCashFlow >= 0) {
      netCard.style.color = '#10b981';
      netTag.textContent = 'Surplus / Profit';
      netTag.className = 'chip chip-income';
    } else {
      netCard.style.color = '#f43f5e';
      netTag.textContent = 'Deficit / Inflow needed';
      netTag.className = 'chip chip-expense';
    }

    // Sidebar counts
    document.getElementById('navTxnCount').textContent = data.totalTransactions || 0;
    document.getElementById('navUnpaidBadge').textContent = data.unpaidDebtsCount || 0;
    document.getElementById('kpiUnpaidCountTag').textContent = `${data.unpaidDebtsCount || 0} Unpaid`;

    // Populate Category select in popover & datalist
    const categorySelect = document.getElementById('filterCategory');
    const categoryDataList = document.getElementById('categoryDataList');
    if (data.categories && categorySelect) {
      const currentSelected = state.categoryFilter;
      categorySelect.innerHTML = '<option value="ALL">All Categories</option>';
      categoryDataList.innerHTML = '';
      data.categories.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        if (cat === currentSelected) opt.selected = true;
        categorySelect.appendChild(opt);

        const dataOpt = document.createElement('option');
        dataOpt.value = cat;
        categoryDataList.appendChild(dataOpt);
      });
    }

    renderAnalyticsCharts();
  } catch (err) {
    console.error('Failed to load overview:', err);
  }
}

// 8. Load Filtered Transactions List
async function loadTransactions() {
  const tbody = document.getElementById('transactionsTableBody');
  tbody.innerHTML = `
    <tr>
      <td colspan="6" class="table-loading">
        <div class="loader-spinner"></div>
        <span>Loading transactions...</span>
      </td>
    </tr>
  `;

  let startDate = '';
  let endDate = '';
  const now = new Date();

  if (state.dateRangeFilter === 'TODAY') {
    startDate = now.toISOString().split('T')[0];
    endDate = startDate;
  } else if (state.dateRangeFilter === 'THIS_WEEK') {
    const firstDay = new Date(now.setDate(now.getDate() - now.getDay()));
    startDate = firstDay.toISOString().split('T')[0];
  } else if (state.dateRangeFilter === 'THIS_MONTH') {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    startDate = firstDay.toISOString().split('T')[0];
  }

  const offset = (state.page - 1) * state.limit;
  const params = new URLSearchParams({
    type: state.typeFilter,
    category: state.categoryFilter,
    search: state.search,
    limit: state.limit.toString(),
    offset: offset.toString()
  });

  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  try {
    const res = await fetch(`/api/admin/transactions?${params.toString()}`);
    const json = await res.json();
    if (!json.success) throw new Error(json.error);

    state.transactions = json.transactions;
    state.totalTransactions = json.total;

    renderTransactionsTable();
    updatePagination();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="table-loading" style="color: #f43f5e;">Error: ${err.message}</td></tr>`;
  }
}

// 9. Render Table Rows with Grouped Dropdown Actions (•••)
function renderTransactionsTable() {
  const tbody = document.getElementById('transactionsTableBody');
  if (!state.transactions || state.transactions.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="table-loading">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="M16 16s-1.5-2-4-2-4 2-4 2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
          <div style="font-weight: 600; margin-top: 0.5rem;">No transactions matching your criteria</div>
          <div style="font-size: 0.78rem; color: #64748b;">Try adjusting your search or filters</div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = state.transactions.map((t, index) => {
    const isIncome = t.type === 'INCOME';
    const isTarget = state.activeTargetTxnId === t.id;
    const badgeClass = isIncome ? 'income' : 'expense';
    const amountClass = isIncome ? 'amount-income' : 'amount-expense';
    const amountSign = isIncome ? '+' : '-';

    return `
      <tr class="${isTarget ? 'row-highlight' : ''}" id="row-${t.id}">
        <td>
          <span class="tag-badge ${badgeClass}">
            ${isIncome ? '🟢 Income' : '🔴 Expense'}
          </span>
        </td>
        <td>
          <div style="font-weight: 600;">${formatDate(t.transaction_date)}</div>
          <div class="row-sub">${t.created_at ? t.created_at.split(' ')[1] || '' : ''}</div>
        </td>
        <td>
          <span class="row-title">${escapeHtml(t.description || 'No description')}</span>
          <div class="row-sub">
            <span class="id-chip" title="Click to copy ID" onclick="copyToClipboard('${t.id}', 'Transaction ID')">${t.id}</span>
            ${t.raw_message ? `&bull; <span title="${escapeHtml(t.raw_message)}">💬 From WhatsApp</span>` : ''}
          </div>
        </td>
        <td>
          <span class="tag-badge neutral">${escapeHtml(t.category || 'General')}</span>
          ${t.payer_or_payee ? `<div class="row-sub">Entity: <strong>${escapeHtml(t.payer_or_payee)}</strong></div>` : ''}
        </td>
        <td class="text-right">
          <div class="${amountClass}">${amountSign}${formatCurrency(t.amount)}</div>
        </td>
        <td class="text-center">
          <!-- Grouped Row Actions Dropdown (•••) -->
          <div class="row-actions-dropdown" id="rowDrop-${t.id}">
            <button class="btn-more-dots" onclick="toggleRowDropdown(event, '${t.id}')" aria-label="Transaction actions">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
            </button>
            <div class="dropdown-menu">
              <button class="dropdown-item" onclick="openEditModalById('${t.id}')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                <span>Edit Record</span>
              </button>
              <button class="dropdown-item" onclick="copyToClipboard('${t.id}', 'ID')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                <span>Copy ID</span>
              </button>
              <div class="dropdown-divider"></div>
              <button class="dropdown-item danger" onclick="confirmDeleteTxn('${t.id}')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                <span>Delete Record</span>
              </button>
            </div>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // Framer Motion spring fade-in for rows
  if (window.Motion) {
    const rows = tbody.querySelectorAll('tr');
    window.Motion.animate(rows, { opacity: [0, 1], y: [6, 0] }, { delay: window.Motion.stagger(0.02), duration: 0.2 });
  }
}

function toggleRowDropdown(event, id) {
  event.stopPropagation();
  const target = document.getElementById(`rowDrop-${id}`);
  const isAlreadyOpen = target?.classList.contains('open');
  closeAllDropdowns();
  if (!isAlreadyOpen) {
    target?.classList.add('open');
  }
}

// 10. Pagination Text
function updatePagination() {
  const start = state.totalTransactions === 0 ? 0 : (state.page - 1) * state.limit + 1;
  const end = Math.min(state.page * state.limit, state.totalTransactions);
  document.getElementById('tableStats').textContent = `Showing ${start} to ${end} of ${state.totalTransactions} records`;

  const maxPage = Math.max(1, Math.ceil(state.totalTransactions / state.limit));
  document.getElementById('pageIndicator').textContent = `Page ${state.page} of ${maxPage}`;

  document.getElementById('btnPrevPage').disabled = state.page <= 1;
  document.getElementById('btnNextPage').disabled = state.page >= maxPage;
}

// 11. Debts & Receivables
async function loadDebts() {
  const tbody = document.getElementById('debtsTableBody');
  tbody.innerHTML = `<tr><td colspan="6" class="table-loading"><div class="loader-spinner"></div><span>Loading receivables...</span></td></tr>`;

  try {
    const res = await fetch(`/api/admin/debts?status=${state.debtFilter}`);
    const json = await res.json();
    if (!json.success) return;

    state.debts = json.debts;
    renderDebtsTable();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="table-loading" style="color: #f43f5e;">Error: ${err.message}</td></tr>`;
  }
}

function renderDebtsTable() {
  const tbody = document.getElementById('debtsTableBody');
  if (!state.debts || state.debts.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="table-loading">No customer debts recorded.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.debts.map(d => {
    const isUnpaid = d.status === 'UNPAID';
    const badgeClass = isUnpaid ? 'unpaid' : 'settled';

    return `
      <tr>
        <td>
          <div style="font-weight: 700; color: #f8fafc;">${escapeHtml(d.customer_name)}</div>
          <div class="row-sub">${d.chat_id || ''}</div>
        </td>
        <td>
          <span style="font-family: var(--font-mono); font-weight: 700; color: #f59e0b;">${formatCurrency(d.amount_due)}</span>
        </td>
        <td>
          <span style="font-weight: 600;">${formatDate(d.due_date)}</span>
        </td>
        <td>
          <span class="tag-badge ${badgeClass}">${d.status}</span>
        </td>
        <td>
          <span style="font-size: 0.82rem; color: #94a3b8;">${escapeHtml(d.notes || 'None')}</span>
        </td>
        <td class="text-center">
          ${isUnpaid ? `
            <button class="btn btn-sm btn-primary" onclick="settleDebt('${d.id}')">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
              Mark Settled
            </button>
          ` : `
            <span style="font-size: 0.8rem; color: #10b981; font-weight: 600;">✓ Settled</span>
          `}
        </td>
      </tr>
    `;
  }).join('');
}

async function settleDebt(debtId) {
  try {
    const res = await fetch(`/api/admin/debts/${debtId}/settle`, { method: 'POST' });
    const json = await res.json();
    if (json.success) {
      showToast('Debt settled successfully! ✅');
      loadDebts();
      loadOverview();
    }
  } catch (err) {
    showToast('Failed to settle debt: ' + err.message, 'error');
  }
}

// 12. Reminders & Liabilities
async function loadReminders() {
  const container = document.getElementById('remindersContainer');
  try {
    const res = await fetch('/api/admin/reminders');
    const json = await res.json();
    if (!json.success) return;

    let html = '';

    if (json.unpaidDebts && json.unpaidDebts.length > 0) {
      html += `<div class="nav-section-label" style="color: #f59e0b; padding-left: 0;">⏰ CUSTOMER DEBT REMINDERS (DAILY 12:00 PM)</div>`;
      json.unpaidDebts.forEach(d => {
        html += `
          <div class="reminder-item" style="border-left-color: #f59e0b;">
            <div>
              <div style="font-weight: 700; color: #f8fafc;">${escapeHtml(d.customer_name)}</div>
              <div style="font-size: 0.78rem; color: #94a3b8;">Due: ${formatDate(d.due_date)} &bull; ${escapeHtml(d.notes || '')}</div>
            </div>
            <div style="text-align: right;">
              <div style="font-family: var(--font-mono); font-size: 1.05rem; font-weight: 700; color: #f59e0b;">${formatCurrency(d.amount_due)}</div>
              <button class="btn btn-sm btn-outline" style="margin-top: 0.35rem;" onclick="settleDebt('${d.id}')">Settle Now</button>
            </div>
          </div>
        `;
      });
    }

    if (json.liabilities && json.liabilities.length > 0) {
      html += `<div class="nav-section-label" style="color: #8b5cf6; padding-left: 0; margin-top: 1rem;">🔔 RECURRING LIABILITIES (MONDAY 8:45 AM DIGEST)</div>`;
      json.liabilities.forEach(l => {
        html += `
          <div class="reminder-item" style="border-left-color: #8b5cf6;">
            <div>
              <div style="font-weight: 700; color: #f8fafc;">${escapeHtml(l.title)}</div>
              <div style="font-size: 0.78rem; color: #94a3b8;">Category: ${escapeHtml(l.category)} &bull; Due: ${formatDate(l.due_date)}</div>
            </div>
            <div style="font-family: var(--font-mono); font-size: 1.05rem; font-weight: 700; color: #f8fafc;">${formatCurrency(l.amount)}</div>
          </div>
        `;
      });
    }

    if (!html) {
      html = `<div class="table-loading">No active reminders scheduled.</div>`;
    }

    container.innerHTML = html;
  } catch (err) {
    container.innerHTML = `<div class="table-loading" style="color: #f43f5e;">Error: ${err.message}</div>`;
  }
}

// 13. Analytics Trends (SVG Bar Chart)
function renderAnalyticsCharts() {
  if (!state.overview) return;

  const chartBox = document.getElementById('cashFlowChartContainer');
  const trends = state.overview.dailyTrends || [];

  if (trends.length === 0) {
    chartBox.innerHTML = '<div style="color: #64748b; font-size: 0.85rem;">No daily cash flow data available.</div>';
  } else {
    const maxVal = Math.max(...trends.map(t => Math.max(t.income, t.expense)), 10000);
    const svgWidth = 560;
    const svgHeight = 220;
    const barWidth = Math.max(8, Math.floor(svgWidth / (trends.length * 2.8)));

    let barsSvg = '';
    const step = svgWidth / trends.length;

    trends.forEach((t, i) => {
      const x = i * step + 15;
      const incHeight = (t.income / maxVal) * (svgHeight - 50);
      const expHeight = (t.expense / maxVal) * (svgHeight - 50);

      const incY = svgHeight - 35 - incHeight;
      const expY = svgHeight - 35 - expHeight;

      if (t.income > 0) {
        barsSvg += `
          <rect x="${x}" y="${incY}" width="${barWidth}" height="${incHeight}" rx="3" fill="#10b981" opacity="0.9">
            <title>${t.date}: Inflow ${formatCurrency(t.income)}</title>
          </rect>
        `;
      }

      if (t.expense > 0) {
        barsSvg += `
          <rect x="${x + barWidth + 2}" y="${expY}" width="${barWidth}" height="${expHeight}" rx="3" fill="#f43f5e" opacity="0.9">
            <title>${t.date}: Outflow ${formatCurrency(t.expense)}</title>
          </rect>
        `;
      }

      const shortDate = t.date.split('-').slice(1).join('/');
      barsSvg += `
        <text x="${x + barWidth}" y="${svgHeight - 12}" fill="#64748b" font-size="10" text-anchor="middle" font-family="monospace">${shortDate}</text>
      `;
    });

    chartBox.innerHTML = `
      <svg viewBox="0 0 ${svgWidth} ${svgHeight}" style="width: 100%; height: auto; max-height: 240px;">
        <line x1="10" y1="${svgHeight - 30}" x2="${svgWidth - 10}" y2="${svgHeight - 30}" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
        ${barsSvg}
      </svg>
      <div style="display: flex; gap: 1rem; justify-content: center; margin-top: 0.5rem; font-size: 0.76rem;">
        <span style="display: flex; align-items: center; gap: 0.35rem; color: #10b981;"><span style="width: 8px; height: 8px; background: #10b981; border-radius: 2px;"></span> Inflow</span>
        <span style="display: flex; align-items: center; gap: 0.35rem; color: #f43f5e;"><span style="width: 8px; height: 8px; background: #f43f5e; border-radius: 2px;"></span> Outflow</span>
      </div>
    `;
  }

  // Top Categories
  const catList = document.getElementById('categoryDistributionList');
  const catData = state.overview.categoryBreakdown || [];

  if (catData.length === 0) {
    catList.innerHTML = '<div style="color: #64748b; font-size: 0.85rem;">No category breakdown yet.</div>';
  } else {
    const highestCat = Math.max(...catData.map(c => c.total), 1);
    catList.innerHTML = catData.map(c => {
      const pct = Math.min(100, Math.round((c.total / highestCat) * 100));
      return `
        <div class="progress-item">
          <div class="progress-header">
            <span style="font-weight: 600; color: #f8fafc;">${escapeHtml(c.category)}</span>
            <span style="font-family: var(--font-mono); color: #94a3b8;">${formatCurrency(c.total)}</span>
          </div>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" style="width: ${pct}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }
}

// 14. Modals with Framer Motion Spring Physics
function initModals() {
  const modalManage = document.getElementById('modalManageTxn');
  const modalManageBox = document.getElementById('modalManageBox');
  const btnCloseModalTxn = document.getElementById('btnCloseModalTxn');
  const btnCancelEditTxn = document.getElementById('btnCancelEditTxn');

  function closeManageModal() {
    if (window.Motion) {
      window.Motion.animate(modalManageBox, { scale: [1, 0.94], opacity: [1, 0] }, { duration: 0.18 }).then(() => {
        modalManage.style.display = 'none';
      });
    } else {
      modalManage.style.display = 'none';
    }
  }

  [btnCloseModalTxn, btnCancelEditTxn].forEach(b => b?.addEventListener('click', closeManageModal));

  // Type Toggle in Edit Modal
  const btnToggleIncome = document.getElementById('btnToggleIncome');
  const btnToggleExpense = document.getElementById('btnToggleExpense');
  btnToggleIncome?.addEventListener('click', () => {
    btnToggleIncome.classList.add('active');
    btnToggleExpense.classList.remove('active');
  });
  btnToggleExpense?.addEventListener('click', () => {
    btnToggleExpense.classList.add('active');
    btnToggleIncome.classList.remove('active');
  });

  // Save Transaction
  document.getElementById('btnSaveTxn')?.addEventListener('click', saveTransactionChanges);

  // Delete Transaction
  document.getElementById('btnDeleteTxn')?.addEventListener('click', () => {
    const id = document.getElementById('inputTxnId').value;
    confirmDeleteTxn(id);
  });

  // Modal Add New
  const modalAdd = document.getElementById('modalAddTxn');
  const modalAddBox = document.getElementById('modalAddBox');

  function openAddModal() {
    document.getElementById('inputAddDate').value = new Date().toISOString().split('T')[0];
    modalAdd.style.display = 'flex';
    if (window.Motion) {
      window.Motion.animate(modalAddBox, { scale: [0.94, 1], opacity: [0, 1], y: [15, 0] }, { duration: 0.28, easing: [0.16, 1, 0.3, 1] });
    }
  }

  function closeAddModal() {
    if (window.Motion) {
      window.Motion.animate(modalAddBox, { scale: [1, 0.94], opacity: [1, 0] }, { duration: 0.18 }).then(() => {
        modalAdd.style.display = 'none';
      });
    } else {
      modalAdd.style.display = 'none';
    }
  }

  document.getElementById('btnNewTransaction')?.addEventListener('click', openAddModal);
  document.getElementById('btnMobileNewTxn')?.addEventListener('click', openAddModal);
  document.getElementById('btnCloseModalAdd')?.addEventListener('click', closeAddModal);
  document.getElementById('btnCancelAdd')?.addEventListener('click', closeAddModal);

  // Add Type Toggles
  const btnAddIncome = document.getElementById('btnAddToggleIncome');
  const btnAddExpense = document.getElementById('btnAddToggleExpense');
  btnAddIncome?.addEventListener('click', () => {
    btnAddIncome.classList.add('active');
    btnAddExpense.classList.remove('active');
  });
  btnAddExpense?.addEventListener('click', () => {
    btnAddExpense.classList.add('active');
    btnAddIncome.classList.remove('active');
  });

  document.getElementById('btnConfirmAdd')?.addEventListener('click', recordNewTransaction);
}

// Open Edit Modal with Framer Motion Spring
async function openEditModalById(id) {
  closeAllDropdowns();
  try {
    const res = await fetch(`/api/admin/transactions/${id}`);
    const json = await res.json();
    if (json.success && json.transaction) {
      openEditModal(json.transaction);
    }
  } catch (err) {
    showToast('Failed to load transaction: ' + err.message, 'error');
  }
}

function openEditModal(t) {
  const modal = document.getElementById('modalManageTxn');
  const modalBox = document.getElementById('modalManageBox');

  document.getElementById('modalTxnIdDisplay').textContent = t.id;
  document.getElementById('inputTxnId').value = t.id;
  document.getElementById('inputTxnAmount').value = t.amount;
  document.getElementById('inputTxnDate').value = t.transaction_date;
  document.getElementById('inputTxnCategory').value = t.category || '';
  document.getElementById('inputTxnDescription').value = t.description || '';
  document.getElementById('inputTxnPayee').value = t.payer_or_payee || '';

  const isIncome = t.type === 'INCOME';
  document.getElementById('btnToggleIncome').classList.toggle('active', isIncome);
  document.getElementById('btnToggleExpense').classList.toggle('active', !isIncome);

  const rawBox = document.getElementById('modalRawMessageBox');
  const rawText = document.getElementById('modalRawMessageText');
  if (t.raw_message) {
    rawText.textContent = t.raw_message;
    rawBox.style.display = 'block';
  } else {
    rawBox.style.display = 'none';
  }

  modal.style.display = 'flex';

  // Framer Motion Spring Animation
  if (window.Motion) {
    window.Motion.animate(modalBox, { scale: [0.94, 1], opacity: [0, 1], y: [15, 0] }, { duration: 0.28, easing: [0.16, 1, 0.3, 1] });
  }
}

// Save Changes
async function saveTransactionChanges() {
  const id = document.getElementById('inputTxnId').value;
  const isIncome = document.getElementById('btnToggleIncome').classList.contains('active');
  const amount = parseFloat(document.getElementById('inputTxnAmount').value);
  const date = document.getElementById('inputTxnDate').value;
  const category = document.getElementById('inputTxnCategory').value.trim();
  const description = document.getElementById('inputTxnDescription').value.trim();
  const payee = document.getElementById('inputTxnPayee').value.trim();

  if (!amount || isNaN(amount)) {
    showToast('Please enter a valid amount', 'error');
    return;
  }

  try {
    const res = await fetch(`/api/admin/transactions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: isIncome ? 'INCOME' : 'EXPENSE',
        amount,
        transaction_date: date,
        category,
        description,
        payer_or_payee: payee
      })
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error);

    showToast('Transaction updated successfully! ✅');
    document.getElementById('modalManageTxn').style.display = 'none';
    loadTransactions();
    loadOverview();
  } catch (err) {
    showToast('Error updating record: ' + err.message, 'error');
  }
}

// Delete Record
function confirmDeleteTxn(id) {
  closeAllDropdowns();
  if (confirm(`Are you sure you want to permanently delete transaction ${id}?`)) {
    fetch(`/api/admin/transactions/${id}`, { method: 'DELETE' })
      .then(r => r.json())
      .then(res => {
        if (res.success) {
          showToast('Transaction deleted successfully ✅');
          document.getElementById('modalManageTxn').style.display = 'none';
          loadTransactions();
          loadOverview();
        } else {
          showToast(res.error || 'Failed to delete transaction', 'error');
        }
      })
      .catch(err => {
        showToast('Error: ' + err.message, 'error');
      });
  }
}

// Add New Record
async function recordNewTransaction() {
  const isIncome = document.getElementById('btnAddToggleIncome').classList.contains('active');
  const amount = parseFloat(document.getElementById('inputAddAmount').value);
  const date = document.getElementById('inputAddDate').value;
  const category = document.getElementById('inputAddCategory').value.trim();
  const description = document.getElementById('inputAddDescription').value.trim();
  const payee = document.getElementById('inputAddPayee').value.trim();

  if (!amount || isNaN(amount) || !category) {
    showToast('Amount and category are required', 'error');
    return;
  }

  try {
    const res = await fetch('/api/admin/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: isIncome ? 'INCOME' : 'EXPENSE',
        amount,
        transaction_date: date,
        category,
        description: description || category,
        payer_or_payee: payee
      })
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error);

    showToast('New transaction recorded! ✅');
    document.getElementById('modalAddTxn').style.display = 'none';
    document.getElementById('formAddTxn').reset();
    loadTransactions();
    loadOverview();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}
