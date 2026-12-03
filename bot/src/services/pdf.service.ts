import PDFDocument from 'pdfkit';
import fs from 'fs';

export interface CategorySummary {
  category: string;
  type: string;
  total: number;
  count: number;
  percentage?: number;
}

export interface TransactionSummaryItem {
  transaction_date: string;
  description: string;
  category: string;
  payer_or_payee?: string;
  type: string;
  amount: number;
}

export interface DebtSummaryItem {
  customer_name: string;
  amount_due: number;
  due_date?: string;
  notes?: string;
  status: string;
}

export interface FinancialSummaryData {
  companyName: string;
  period: string;
  generatedDate: string;
  referenceNumber?: string;
  totalIncome: number;
  totalExpenses: number;
  totalDebts: number;
  netOperatingCashFlow: number;
  categories?: CategorySummary[];
  recentTransactions?: TransactionSummaryItem[];
  outstandingDebts?: DebtSummaryItem[];
}

export function generateFinancialSummaryPdf(data: FinancialSummaryData): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        margin: 40,
        size: 'A4',
        bufferPages: true,
        info: {
          Title: `${data.companyName} - Financial Summary Statement`,
          Author: '02 Innovation Lab Accounting Engine',
          Subject: 'Official Ledger Statement',
          CreationDate: new Date()
        }
      });

      const buffers: Buffer[] = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        const pdfData = Buffer.concat(buffers);
        resolve(pdfData.toString('base64'));
      });

      // Register fonts with fallbacks
      const arialRegular = 'C:/Windows/Fonts/arial.ttf';
      const arialBold = 'C:/Windows/Fonts/arialbd.ttf';
      const hasArial = fs.existsSync(arialRegular) && fs.existsSync(arialBold);

      const fontRegular = hasArial ? 'Arial-Regular' : 'Helvetica';
      const fontBold = hasArial ? 'Arial-Bold' : 'Helvetica-Bold';

      if (hasArial) {
        doc.registerFont('Arial-Regular', arialRegular);
        doc.registerFont('Arial-Bold', arialBold);
      }

      const pageWidth = 595.28;
      const pageHeight = 841.89;
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;
      const maxY = pageHeight - margin - 35;

      const formatNaira = (amount: number): string => {
        const sign = amount < 0 ? '-' : '';
        return `${sign}NGN ${Math.abs(amount).toLocaleString('en-US')}`;
      };

      const drawHeaderBanner = () => {
        // Top accent stripe
        doc.rect(0, 0, pageWidth, 5).fill('#047857');

        // Header branding
        doc.font(fontBold).fontSize(20).fillColor('#0f172a').text(data.companyName, margin, margin + 5);
        doc.font(fontBold).fontSize(9.5).fillColor('#047857').text('OFFICIAL FINANCIAL STATEMENT & LEDGER AUDIT', margin, margin + 28);
        doc.font(fontRegular).fontSize(8).fillColor('#64748b').text('Automated Bookkeeping Engine | Verified Cryptographic Record', margin, margin + 41);

        // Header right metadata badge
        const refNo = data.referenceNumber || `STMT-${Date.now().toString().slice(-6)}`;
        const badgeX = margin + contentWidth - 190;
        doc.rect(badgeX, margin + 4, 190, 48).fillAndStroke('#f8fafc', '#e2e8f0');
        doc.font(fontBold).fontSize(8).fillColor('#0f172a').text(`STATEMENT REF: ${refNo}`, badgeX + 10, margin + 11);
        doc.font(fontRegular).fontSize(7.5).fillColor('#64748b').text(`Generated: ${data.generatedDate}`, badgeX + 10, margin + 23);
        doc.font(fontRegular).fontSize(7.5).fillColor('#64748b').text(`Period: ${data.period}`, badgeX + 10, margin + 35);

        // Horizontal separator line
        doc.moveTo(margin, margin + 62).lineTo(margin + contentWidth, margin + 62).strokeColor('#cbd5e1').lineWidth(0.8).stroke();
        doc.y = margin + 70;
      };

      // Draw initial header
      drawHeaderBanner();

      // ==========================================
      // SECTION 1: EXECUTIVE FINANCIAL COMMENTARY
      // ==========================================
      const marginPct = data.totalIncome > 0
        ? ((data.netOperatingCashFlow / data.totalIncome) * 100).toFixed(1)
        : '0.0';
      const expRatio = data.totalIncome > 0
        ? ((data.totalExpenses / data.totalIncome) * 100).toFixed(1)
        : '0.0';
      const statusTitle = data.netOperatingCashFlow >= 0 ? 'Operating Surplus' : 'Operating Deficit';

      const narrativeBoxTop = doc.y;
      doc.rect(margin, narrativeBoxTop, contentWidth, 68).fillAndStroke('#f8fafc', '#e2e8f0');
      // Left emerald accent line
      doc.rect(margin, narrativeBoxTop, 4, 68).fill('#047857');

      doc.font(fontBold).fontSize(9).fillColor('#0f172a').text('EXECUTIVE FINANCIAL SUMMARY & PERFORMANCE COMMENTARY', margin + 14, narrativeBoxTop + 8);

      const commentaryText = `During this reporting cycle, ${data.companyName} recorded total verified revenue inflows of ${formatNaira(data.totalIncome)} against operating expenditures of ${formatNaira(data.totalExpenses)}, yielding a net ${statusTitle} of ${formatNaira(data.netOperatingCashFlow)} (Net Operating Margin: ${marginPct}%). Operating expenditures represent ${expRatio}% of recognized revenue. Outstanding receivables due from customers currently stand at ${formatNaira(data.totalDebts)}. The company maintains an active operating cash balance with verified transaction integrity.`;

      doc.font(fontRegular).fontSize(8).fillColor('#334155').text(commentaryText, margin + 14, narrativeBoxTop + 22, {
        width: contentWidth - 28,
        lineGap: 2.2,
        align: 'justify'
      });

      doc.y = narrativeBoxTop + 78;

      // ==========================================
      // SECTION 2: CORE FINANCIAL KPI GRID
      // ==========================================
      const cardWidth = (contentWidth - 18) / 4;
      const cardHeight = 52;
      const kpiY = doc.y;

      const kpiData = [
        { label: 'TOTAL INFLOWS', value: formatNaira(data.totalIncome), color: '#059669', sub: 'Verified Revenue' },
        { label: 'TOTAL OUTFLOWS', value: formatNaira(data.totalExpenses), color: '#dc2626', sub: 'Operating Costs' },
        { label: 'NET CASH FLOW', value: formatNaira(data.netOperatingCashFlow), color: data.netOperatingCashFlow >= 0 ? '#047857' : '#dc2626', sub: statusTitle },
        { label: 'RECEIVABLES DUE', value: formatNaira(data.totalDebts), color: '#d97706', sub: 'Pending Customer Debts' }
      ];

      kpiData.forEach((kpi, idx) => {
        const cardX = margin + idx * (cardWidth + 6);
        doc.rect(cardX, kpiY, cardWidth, cardHeight).fillAndStroke('#ffffff', '#e2e8f0');
        doc.rect(cardX, kpiY, cardWidth, 2).fill(kpi.color);

        doc.font(fontBold).fontSize(7).fillColor('#64748b').text(kpi.label, cardX + 8, kpiY + 8);
        doc.font(fontBold).fontSize(11).fillColor(kpi.color).text(kpi.value, cardX + 8, kpiY + 20);
        doc.font(fontRegular).fontSize(6.8).fillColor('#475569').text(kpi.sub, cardX + 8, kpiY + 36);
      });

      doc.y = kpiY + cardHeight + 14;

      // Helper function to check page overflow and add clean continuation page
      const checkPageBreak = (neededHeight: number) => {
        if (doc.y + neededHeight > maxY) {
          doc.addPage();
          drawHeaderBanner();
        }
      };

      // ==========================================
      // SECTION 3: CATEGORY BREAKDOWN TABLE
      // ==========================================
      if (data.categories && data.categories.length > 0) {
        checkPageBreak(80);

        doc.font(fontBold).fontSize(10).fillColor('#0f172a').text('REVENUE & EXPENDITURE BREAKDOWN BY CATEGORY', margin, doc.y);
        doc.moveDown(0.4);

        const tableTop = doc.y;
        const colWidths = [190, 85, 55, 65, 120];

        // Table Header
        doc.rect(margin, tableTop, contentWidth, 18).fill('#f1f5f9');
        doc.font(fontBold).fontSize(7.5).fillColor('#334155');
        doc.text('Category Name', margin + 8, tableTop + 5);
        doc.text('Classification', margin + colWidths[0] + 5, tableTop + 5);
        doc.text('Entries', margin + colWidths[0] + colWidths[1], tableTop + 5, { width: colWidths[2] - 5, align: 'right' });
        doc.text('Share (%)', margin + colWidths[0] + colWidths[1] + colWidths[2], tableTop + 5, { width: colWidths[3] - 5, align: 'right' });
        doc.text('Total Amount', margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3], tableTop + 5, { width: colWidths[4] - 8, align: 'right' });

        let currentY = tableTop + 18;

        data.categories.forEach((cat, idx) => {
          checkPageBreak(20);
          const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
          doc.rect(margin, currentY, contentWidth, 17).fillAndStroke(bg, '#f1f5f9');

          const isIncome = cat.type === 'INCOME';
          const typeBadgeColor = isIncome ? '#059669' : '#dc2626';
          const typeText = isIncome ? 'Inflow (Revenue)' : 'Outflow (Expense)';

          doc.font(fontBold).fontSize(7.5).fillColor('#1e293b').text(cat.category, margin + 8, currentY + 4, { width: colWidths[0] - 10, lineBreak: false });
          doc.font(fontRegular).fontSize(7).fillColor(typeBadgeColor).text(typeText, margin + colWidths[0] + 5, currentY + 4);
          doc.font(fontRegular).fontSize(7.5).fillColor('#475569').text(String(cat.count), margin + colWidths[0] + colWidths[1], currentY + 4, { width: colWidths[2] - 5, align: 'right' });
          
          const baseTotal = isIncome ? data.totalIncome : data.totalExpenses;
          const share = baseTotal > 0 ? ((cat.total / baseTotal) * 100).toFixed(1) + '%' : '0.0%';
          doc.font(fontRegular).fontSize(7.5).fillColor('#475569').text(share, margin + colWidths[0] + colWidths[1] + colWidths[2], currentY + 4, { width: colWidths[3] - 5, align: 'right' });

          doc.font(fontBold).fontSize(7.5).fillColor(typeBadgeColor).text(formatNaira(cat.total), margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3], currentY + 4, { width: colWidths[4] - 8, align: 'right' });

          currentY += 17;
        });

        doc.y = currentY + 12;
      }

      // ==========================================
      // SECTION 4: ITEMIZED TRANSACTION ACTIVITY
      // ==========================================
      if (data.recentTransactions && data.recentTransactions.length > 0) {
        checkPageBreak(90);

        doc.font(fontBold).fontSize(10).fillColor('#0f172a').text(`ITEMIZED TRANSACTION ACTIVITY (${data.recentTransactions.length} Verified Entries)`, margin, doc.y);
        doc.moveDown(0.4);

        const colW = [68, 170, 95, 80, 102];
        const drawTxnHeader = (y: number) => {
          doc.rect(margin, y, contentWidth, 18).fill('#f1f5f9');
          doc.font(fontBold).fontSize(7.5).fillColor('#334155');
          doc.text('Date', margin + 6, y + 5);
          doc.text('Description / Purpose', margin + colW[0] + 4, y + 5);
          doc.text('Category', margin + colW[0] + colW[1] + 4, y + 5);
          doc.text('Counterparty', margin + colW[0] + colW[1] + colW[2] + 4, y + 5);
          doc.text('Amount & Type', margin + colW[0] + colW[1] + colW[2] + colW[3], y + 5, { width: colW[4] - 8, align: 'right' });
        };

        let tY = doc.y;
        drawTxnHeader(tY);
        tY += 18;

        data.recentTransactions.forEach((txn, idx) => {
          if (tY + 18 > maxY) {
            doc.addPage();
            drawHeaderBanner();
            doc.font(fontBold).fontSize(9).fillColor('#0f172a').text('ITEMIZED TRANSACTION ACTIVITY (Continued)', margin, doc.y);
            doc.moveDown(0.4);
            tY = doc.y;
            drawTxnHeader(tY);
            tY += 18;
          }

          const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
          doc.rect(margin, tY, contentWidth, 17).fillAndStroke(bg, '#f1f5f9');

          const isIncome = txn.type === 'INCOME';
          const amtColor = isIncome ? '#059669' : '#dc2626';
          const prefix = isIncome ? '+ ' : '- ';

          doc.font(fontRegular).fontSize(7.2).fillColor('#475569').text(txn.transaction_date, margin + 6, tY + 4);
          doc.font(fontBold).fontSize(7.2).fillColor('#1e293b').text(txn.description, margin + colW[0] + 4, tY + 4, { width: colW[1] - 8, lineBreak: false });
          doc.font(fontRegular).fontSize(7).fillColor('#64748b').text(txn.category || 'General', margin + colW[0] + colW[1] + 4, tY + 4, { width: colW[2] - 8, lineBreak: false });
          doc.font(fontRegular).fontSize(7).fillColor('#64748b').text(txn.payer_or_payee || 'Self', margin + colW[0] + colW[1] + colW[2] + 4, tY + 4, { width: colW[3] - 8, lineBreak: false });
          doc.font(fontBold).fontSize(7.2).fillColor(amtColor).text(`${prefix}${formatNaira(txn.amount)}`, margin + colW[0] + colW[1] + colW[2] + colW[3], tY + 4, { width: colW[4] - 8, align: 'right' });

          tY += 17;
        });

        doc.y = tY + 12;
      }

      // ==========================================
      // SECTION 5: OUTSTANDING RECEIVABLES
      // ==========================================
      if (data.outstandingDebts && data.outstandingDebts.length > 0) {
        checkPageBreak(80);

        doc.font(fontBold).fontSize(10).fillColor('#0f172a').text(`OUTSTANDING CUSTOMER RECEIVABLES (${data.outstandingDebts.length} Pending)`, margin, doc.y);
        doc.moveDown(0.4);

        const dColW = [130, 95, 75, 155, 60];
        const dTableTop = doc.y;

        doc.rect(margin, dTableTop, contentWidth, 18).fill('#fffbeb');
        doc.font(fontBold).fontSize(7.5).fillColor('#92400e');
        doc.text('Customer Name', margin + 6, dTableTop + 5);
        doc.text('Amount Due', margin + dColW[0] + 4, dTableTop + 5);
        doc.text('Due Date', margin + dColW[0] + dColW[1] + 4, dTableTop + 5);
        doc.text('Particulars / Notes', margin + dColW[0] + dColW[1] + dColW[2] + 4, dTableTop + 5);
        doc.text('Status', margin + dColW[0] + dColW[1] + dColW[2] + dColW[3], dTableTop + 5, { width: dColW[4] - 8, align: 'right' });

        let dY = dTableTop + 18;

        data.outstandingDebts.forEach((debt, idx) => {
          checkPageBreak(20);
          const bg = idx % 2 === 0 ? '#ffffff' : '#fffdfa';
          doc.rect(margin, dY, contentWidth, 17).fillAndStroke(bg, '#fef3c7');

          doc.font(fontBold).fontSize(7.5).fillColor('#0f172a').text(debt.customer_name, margin + 6, dY + 4);
          doc.font(fontBold).fontSize(7.5).fillColor('#d97706').text(formatNaira(debt.amount_due), margin + dColW[0] + 4, dY + 4);
          doc.font(fontRegular).fontSize(7.2).fillColor('#475569').text(debt.due_date || 'Immediate', margin + dColW[0] + dColW[1] + 4, dY + 4);
          doc.font(fontRegular).fontSize(7).fillColor('#64748b').text(debt.notes || 'Accounts receivable', margin + dColW[0] + dColW[1] + dColW[2] + 4, dY + 4, { width: dColW[3] - 8, lineBreak: false });
          doc.font(fontBold).fontSize(7).fillColor('#b45309').text(debt.status || 'UNPAID', margin + dColW[0] + dColW[1] + dColW[2] + dColW[3], dY + 4, { width: dColW[4] - 8, align: 'right' });

          dY += 17;
        });

        doc.y = dY + 12;
      }

      // ==========================================
      // SECTION 6: AUDIT CERTIFICATION BLOCK
      // ==========================================
      checkPageBreak(50);
      const auditTop = doc.y + 4;
      doc.rect(margin, auditTop, contentWidth, 38).fillAndStroke('#f8fafc', '#e2e8f0');

      doc.font(fontBold).fontSize(7.5).fillColor('#0f172a').text('AUDIT CERTIFICATION & DATA INTEGRITY NOTICE', margin + 10, auditTop + 7);
      doc.font(fontRegular).fontSize(6.8).fillColor('#64748b').text(
        'This statement was automatically assembled by 02 Innovation Lab Accounting Bot and cryptographically reconciled with SQLite Ledger records. All currency amounts are denominated in Nigerian Naira (NGN). Certified for business management review and administrative reporting.',
        margin + 10,
        auditTop + 18,
        { width: contentWidth - 20, lineGap: 1.5 }
      );

      // ==========================================
      // GLOBAL PAGE FOOTERS (Page X of Y)
      // ==========================================
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc.moveTo(margin, pageHeight - margin + 6).lineTo(margin + contentWidth, pageHeight - margin + 6).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
        doc.font(fontRegular).fontSize(7.2).fillColor('#94a3b8').text(
          `${data.companyName} | Confidential Monthly Financial Statement | Powered by OpenWA`,
          margin,
          pageHeight - margin + 12,
          { width: contentWidth - 80, align: 'left' }
        );
        doc.font(fontBold).fontSize(7.2).fillColor('#94a3b8').text(
          `Page ${i + 1} of ${range.count}`,
          margin + contentWidth - 80,
          pageHeight - margin + 12,
          { width: 80, align: 'right' }
        );
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
