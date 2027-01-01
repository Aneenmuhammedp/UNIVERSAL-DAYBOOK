
    (function () {
      'use strict';

      // ==================== TRANSACTION CONFIGURATION ====================
      const TX_CONFIG = {
        cash_sale: {
          label: 'Cash Sale',
          badgeClass: 'bg-emerald-100 text-emerald-800',
          defaultEffect: 'in',
          allowEffectChoice: false,
          isSale: true,
          placeholder: 'e.g., Counter sale / Customer name',
          hint: 'Automatically placed in Amount In only (increases physical cash).'
        },
        credit_sale: {
          label: 'Credit Sale',
          badgeClass: 'bg-sky-100 text-sky-800',
          defaultEffect: 'both',
          allowEffectChoice: false,
          isSale: true,
          placeholder: 'e.g., Party / Customer name',
          hint: 'Automatically placed in both Amount In & Amount Out (does not affect physical cash).'
        },
        gpay_sale: {
          label: 'GPay Sale',
          badgeClass: 'bg-indigo-100 text-indigo-800',
          defaultEffect: 'both',
          allowEffectChoice: false,
          isSale: true,
          placeholder: 'e.g., UPI reference / Customer name',
          hint: 'Automatically placed in both Amount In & Amount Out (does not affect physical cash).'
        },
        split_sale: {
          label: 'Cash + GPay Sale',
          badgeClass: 'bg-teal-100 text-teal-800',
          defaultEffect: 'split',
          allowEffectChoice: false,
          isSale: true,
          placeholder: 'e.g., Customer name',
          hint: 'Total goes in Amount In, GPay part goes in Amount Out. Only the cash part stays in the counter.'
        },
        cash_advance: {
          label: 'Cash Advance',
          badgeClass: 'bg-amber-100 text-amber-800',
          defaultEffect: 'in',
          allowEffectChoice: false,
          isSale: false,
          placeholder: 'e.g., Advance from customer',
          hint: 'Automatically placed in Amount In only (increases physical cash).'
        },
        gpay_advance: {
          label: 'GPay Advance',
          badgeClass: 'bg-violet-100 text-violet-800',
          defaultEffect: 'both',
          allowEffectChoice: false,
          isSale: false,
          placeholder: 'e.g., UPI advance from customer',
          hint: 'Automatically placed in both Amount In & Amount Out (does not affect physical cash).'
        },
        cash_expense: {
          label: 'Cash Expense',
          badgeClass: 'bg-rose-100 text-rose-800',
          defaultEffect: 'out',
          allowEffectChoice: false,
          isSale: false,
          placeholder: 'e.g., Tea, transport, electricity',
          hint: 'Automatically placed in Amount Out only (decreases physical cash).'
        },
        cash_purchase: {
          label: 'Cash Purchase',
          badgeClass: 'bg-orange-100 text-orange-800',
          defaultEffect: 'out',
          allowEffectChoice: false,
          isSale: false,
          placeholder: 'e.g., Stock purchase / Supplier name',
          hint: 'Automatically placed in Amount Out only (decreases physical cash).'
        },
        other_income: {
          label: 'Other Income',
          badgeClass: 'bg-emerald-100 text-emerald-900',
          defaultEffect: 'in',
          allowEffectChoice: true,
          isSale: false,
          placeholder: 'e.g., Scrap sale, commission',
          hint: 'Choose whether this was received as physical cash or non-cash.'
        },
        other_expense: {
          label: 'Other Expense',
          badgeClass: 'bg-rose-100 text-rose-900',
          defaultEffect: 'out',
          allowEffectChoice: false,
          isSale: false,
          placeholder: 'e.g., Miscellaneous payment',
          hint: 'Automatically placed in Amount Out only (decreases physical cash).'
        },
        custom_entry: {
          label: 'Custom Entry',
          badgeClass: 'bg-slate-200 text-slate-800',
          defaultEffect: 'in',
          allowEffectChoice: true,
          isSale: false,
          placeholder: 'e.g., Custom transaction description',
          hint: 'Select how this custom entry affects physical cash.'
        }
      };

      const STORAGE_PREFIX = 'ut_daybook_v1_';
      const CLOSING_KEY = 'ut_daybook_closings_v1';

      // ==================== STATE ====================
      let currentDate = getTodayISO();
      let state = { openingBalance: 0, entries: [] };
      let activeType = null;
      let editingEntryId = null;
      let isSubmitting = false;

      // ==================== HELPERS ====================
      function getTodayISO() {
        const d = new Date();
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      }

      function formatDisplayDate(iso) {
        const [y, m, d] = iso.split('-');
        const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
        return dateObj.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        });
      }

      function round2(num) {
        return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
      }

      function formatINR(num) {
        const value = round2(num);
        return '₹' + value.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        });
      }

      // Used in jsPDF where standard Helvetica lacks the ₹ glyph
      function formatRs(num) {
        const value = round2(num);
        return 'Rs. ' + value.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        });
      }

      function showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.className = 'fixed top-4 right-4 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all duration-200 ';
        toast.classList.add(type === 'error' ? 'bg-rose-600' : 'bg-slate-900');
        toast.classList.remove('hidden');
        clearTimeout(showToast._timer);
        showToast._timer = setTimeout(() => toast.classList.add('hidden'), 2600);
      }

      function showConfirm(title, message, onConfirm) {
        const modal = document.getElementById('confirmModal');
        document.getElementById('confirmTitle').textContent = title;
        document.getElementById('confirmMessage').textContent = message;
        modal.classList.remove('hidden');
        modal.classList.add('flex');

        const cancelBtn = document.getElementById('confirmCancelBtn');
        const okBtn = document.getElementById('confirmOkBtn');

        const close = () => {
          modal.classList.add('hidden');
          modal.classList.remove('flex');
          cancelBtn.onclick = null;
          okBtn.onclick = null;
        };

        cancelBtn.onclick = close;
        okBtn.onclick = () => {
          close();
          onConfirm();
        };
      }

      // ==================== STORAGE ====================
      function loadDayData(dateStr) {
        try {
          const raw = localStorage.getItem(STORAGE_PREFIX + dateStr);
          if (raw) {
            const parsed = JSON.parse(raw);
            return {
              openingBalance: round2(parsed.openingBalance || 0),
              entries: Array.isArray(parsed.entries) ? parsed.entries : []
            };
          }
        } catch (err) {
          console.error('Error loading data:', err);
        }
        return { openingBalance: 0, entries: [] };
      }

      function saveDayData() {
        try {
          localStorage.setItem(STORAGE_PREFIX + currentDate, JSON.stringify(state));
        } catch (err) {
          showToast('Could not save data to localStorage', 'error');
        }
      }

      function getPreviousClosing(dateStr) {
        try {
          const closings = JSON.parse(localStorage.getItem(CLOSING_KEY) || '{}');
          const prevDates = Object.keys(closings)
            .filter(d => d < dateStr)
            .sort()
            .reverse();
          if (prevDates.length > 0) {
            return { date: prevDates[0], amount: round2(closings[prevDates[0]]) };
          }
        } catch (err) {
          console.error('Error reading closings:', err);
        }
        return null;
      }

      function saveClosingBalance(dateStr, amount) {
        try {
          const closings = JSON.parse(localStorage.getItem(CLOSING_KEY) || '{}');
          closings[dateStr] = round2(amount);
          localStorage.setItem(CLOSING_KEY, JSON.stringify(closings));
        } catch (err) {
          showToast('Failed to save closing balance', 'error');
        }
      }

      // ==================== CALCULATIONS ====================
      function calculateSummary() {
        let cashSale = 0;
        let creditSale = 0;
        let gpaySale = 0;
        let totalIn = round2(state.openingBalance || 0);
        let totalOut = 0;

        const daybookRows = [];

        if (state.openingBalance > 0 || state.entries.length > 0) {
          daybookRows.push({
            description: 'Opening Balance',
            amountIn: round2(state.openingBalance || 0),
            amountOut: 0
          });
        }

        for (const entry of state.entries) {
          const amt = round2(entry.amount);
          const cfg = TX_CONFIG[entry.type];
          const effect = entry.effect || cfg.defaultEffect;

          if (entry.type === 'cash_sale') cashSale = round2(cashSale + amt);
          if (entry.type === 'credit_sale') creditSale = round2(creditSale + amt);
          if (entry.type === 'gpay_sale') gpaySale = round2(gpaySale + amt);

          const gpayPart = entry.type === 'split_sale' ? round2(entry.gpayAmount) : 0;
          if (entry.type === 'split_sale') {
            cashSale = round2(cashSale + amt - gpayPart);
            gpaySale = round2(gpaySale + gpayPart);
          }

          const rowIn = (effect === 'in' || effect === 'both' || effect === 'split') ? amt : 0;
          const rowOut = effect === 'split' ? gpayPart : (effect === 'out' || effect === 'both') ? amt : 0;

          totalIn = round2(totalIn + rowIn);
          totalOut = round2(totalOut + rowOut);

          let desc = entry.description && entry.description.trim()
            ? `${cfg.label} — ${entry.description.trim()}`
            : cfg.label;
          if (entry.type === 'split_sale') {
            desc += ` (Cash ${formatRs(amt - gpayPart)} + GPay ${formatRs(gpayPart)})`;
          }

          daybookRows.push({
            description: desc,
            amountIn: rowIn,
            amountOut: rowOut
          });
        }

        const totalSales = round2(cashSale + creditSale + gpaySale);
        const hasSales = state.entries.some(e => TX_CONFIG[e.type]?.isSale);
        const physicalCash = round2(totalIn - totalOut);

        return {
          cashSale,
          creditSale,
          gpaySale,
          totalSales,
          hasSales,
          totalIn,
          totalOut,
          physicalCash,
          daybookRows
        };
      }

      // ==================== RENDERING ====================
      function renderAll() {
        document.getElementById('openingBalanceInput').value =
          state.openingBalance > 0 ? state.openingBalance : '';

        // Check previous closing balance carry-forward button
        const prevClosing = getPreviousClosing(currentDate);
        const carryBtn = document.getElementById('carryForwardBtn');
        if (prevClosing) {
          carryBtn.classList.remove('hidden');
          carryBtn.textContent = `Carry Forward ${formatINR(prevClosing.amount)} (${prevClosing.date})`;
          carryBtn.onclick = () => {
            showConfirm(
              'Carry Forward Balance',
              `Set Opening Balance to ${formatINR(prevClosing.amount)} from ${formatDisplayDate(prevClosing.date)}?`,
              () => {
                state.openingBalance = prevClosing.amount;
                saveDayData();
                renderAll();
                showToast('Opening balance updated from previous day');
              }
            );
          };
        } else {
          carryBtn.classList.add('hidden');
        }

        const summary = calculateSummary();

        // Live preview card
        document.getElementById('liveCashPreview').textContent = formatINR(summary.physicalCash);
        document.getElementById('liveEntryCount').textContent =
          `${state.entries.length} ${state.entries.length === 1 ? 'transaction' : 'transactions'} recorded`;

        // Sales Summary card (ONLY shown if at least one sale exists)
        const salesCard = document.getElementById('salesSummaryCard');
        if (summary.hasSales) {
          salesCard.classList.remove('hidden');
          document.getElementById('summaryCashSale').textContent = formatINR(summary.cashSale);
          document.getElementById('summaryCreditSale').textContent = formatINR(summary.creditSale);
          document.getElementById('summaryGpaySale').textContent = formatINR(summary.gpaySale);
          document.getElementById('summaryTotalSales').textContent = formatINR(summary.totalSales);
        } else {
          salesCard.classList.add('hidden');
        }

        // Entries List
        document.getElementById('entriesBadge').textContent = state.entries.length;
        const emptyState = document.getElementById('emptyEntriesState');
        const listEl = document.getElementById('entriesListContainer');
        listEl.innerHTML = '';

        if (state.entries.length === 0) {
          emptyState.classList.remove('hidden');
        } else {
          emptyState.classList.add('hidden');
          state.entries.forEach((entry, idx) => {
            const cfg = TX_CONFIG[entry.type];
            const row = document.createElement('div');
            row.className = 'flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50';
            row.innerHTML = `
              <div class="flex items-start gap-3 min-w-0">
                <span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">${idx + 1}</span>
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${cfg.badgeClass}">${cfg.label}</span>
                    <span class="text-xs text-slate-400">${entry.time || ''}</span>
                  </div>
                  <p class="mt-1 truncate text-sm font-medium text-slate-700">${entry.description ? escapeHtml(entry.description) : '<span class="italic text-slate-400">No description</span>'}</p>
                  ${entry.type === 'split_sale' ? `<p class="text-xs font-semibold text-teal-700">Cash ${formatINR(entry.amount - entry.gpayAmount)} + GPay ${formatINR(entry.gpayAmount)}</p>` : ''}
                </div>
              </div>
              <div class="flex items-center justify-between gap-4 sm:justify-end">
                <span class="text-base font-extrabold text-slate-900 tabular-nums">${formatINR(entry.amount)}</span>
                <div class="flex items-center gap-1.5">
                  <button type="button" data-edit="${entry.id}" class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">Edit</button>
                  <button type="button" data-delete="${entry.id}" class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100">Delete</button>
                </div>
              </div>
            `;
            listEl.appendChild(row);
          });

          // Bind Edit / Delete buttons
          listEl.querySelectorAll('[data-edit]').forEach(btn => {
            btn.addEventListener('click', () => openEditModal(btn.getAttribute('data-edit')));
          });
          listEl.querySelectorAll('[data-delete]').forEach(btn => {
            btn.addEventListener('click', () => confirmDeleteEntry(btn.getAttribute('data-delete')));
          });
        }
      }

      function renderReport() {
        const summary = calculateSummary();
        document.getElementById('reportDateDisplay').textContent = formatDisplayDate(currentDate);
        document.getElementById('reportFinalCash').textContent = formatINR(summary.physicalCash);
        document.getElementById('reportCashFormula').textContent =
          `Total Amount In (${formatINR(summary.totalIn)}) − Total Amount Out (${formatINR(summary.totalOut)})`;

        const reportSalesSection = document.getElementById('reportSalesSection');
        if (summary.hasSales) {
          reportSalesSection.classList.remove('hidden');
          document.getElementById('reportCashSale').textContent = formatINR(summary.cashSale);
          document.getElementById('reportCreditSale').textContent = formatINR(summary.creditSale);
          document.getElementById('reportGpaySale').textContent = formatINR(summary.gpaySale);
          document.getElementById('reportTotalSales').textContent = formatINR(summary.totalSales);
        } else {
          reportSalesSection.classList.add('hidden');
        }

        const tbody = document.getElementById('reportTableBody');
        tbody.innerHTML = '';

        summary.daybookRows.forEach(row => {
          const tr = document.createElement('tr');
          tr.className = 'hover:bg-slate-50';
          tr.innerHTML = `
            <td class="px-4 py-3 font-medium text-slate-800">${escapeHtml(row.description)}</td>
            <td class="px-4 py-3 text-right font-semibold ${row.amountIn > 0 ? 'text-emerald-700' : 'text-slate-400'} tabular-nums">${row.amountIn > 0 ? formatINR(row.amountIn) : '—'}</td>
            <td class="px-4 py-3 text-right font-semibold ${row.amountOut > 0 ? 'text-rose-700' : 'text-slate-400'} tabular-nums">${row.amountOut > 0 ? formatINR(row.amountOut) : '—'}</td>
          `;
          tbody.appendChild(tr);
        });

        document.getElementById('reportTotalIn').textContent = formatINR(summary.totalIn);
        document.getElementById('reportTotalOut').textContent = formatINR(summary.totalOut);
      }

      function escapeHtml(str) {
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      // ==================== ENTRY MODAL ====================
      function setupSplitFields(type, entry) {
        const isSplit = type === 'split_sale';
        const gpayInput = document.getElementById('entryGpayAmount');
        document.getElementById('gpayPartGroup').classList.toggle('hidden', !isSplit);
        document.getElementById('entryAmountLabel').textContent = isSplit ? 'Cash Received' : 'Amount';
        gpayInput.required = isSplit;
        gpayInput.value = isSplit && entry ? entry.gpayAmount : '';
        if (isSplit && entry) {
          document.getElementById('entryAmount').value = round2(entry.amount - entry.gpayAmount);
        }
        updateSplitTotal();
      }

      function updateSplitTotal() {
        const cash = parseFloat(document.getElementById('entryAmount').value) || 0;
        const gpay = parseFloat(document.getElementById('entryGpayAmount').value) || 0;
        document.getElementById('splitTotal').textContent = `Total Sale: ${formatINR(cash + gpay)}`;
      }

      function openAddModal(type) {
        activeType = type;
        editingEntryId = null;
        const cfg = TX_CONFIG[type];

        document.getElementById('modalTypeBadge').className = `inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${cfg.badgeClass}`;
        document.getElementById('modalTypeBadge').textContent = cfg.label;
        document.getElementById('modalTitle').textContent = `Add ${cfg.label}`;
        document.getElementById('entryAmount').value = '';
        document.getElementById('entryDescription').value = '';
        document.getElementById('entryDescription').placeholder = cfg.placeholder;
        document.getElementById('entryAmountError').classList.add('hidden');
        document.getElementById('autoRuleHint').textContent = cfg.hint;

        const effectGroup = document.getElementById('cashEffectGroup');
        if (cfg.allowEffectChoice) {
          effectGroup.classList.remove('hidden');
          const radio = document.querySelector(`input[name="cashEffect"][value="${cfg.defaultEffect}"]`);
          if (radio) radio.checked = true;
        } else {
          effectGroup.classList.add('hidden');
        }

        setupSplitFields(type);
        document.getElementById('saveEntryBtn').textContent = 'Save Transaction';
        const modal = document.getElementById('entryModal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        setTimeout(() => document.getElementById('entryAmount').focus(), 50);
      }

      function openEditModal(id) {
        const entry = state.entries.find(e => e.id === id);
        if (!entry) return;
        activeType = entry.type;
        editingEntryId = id;
        const cfg = TX_CONFIG[entry.type];

        document.getElementById('modalTypeBadge').className = `inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${cfg.badgeClass}`;
        document.getElementById('modalTypeBadge').textContent = cfg.label;
        document.getElementById('modalTitle').textContent = `Edit ${cfg.label}`;
        document.getElementById('entryAmount').value = entry.amount;
        document.getElementById('entryDescription').value = entry.description || '';
        document.getElementById('entryDescription').placeholder = cfg.placeholder;
        document.getElementById('entryAmountError').classList.add('hidden');
        document.getElementById('autoRuleHint').textContent = cfg.hint;

        const effectGroup = document.getElementById('cashEffectGroup');
        if (cfg.allowEffectChoice) {
          effectGroup.classList.remove('hidden');
          const radio = document.querySelector(`input[name="cashEffect"][value="${entry.effect || cfg.defaultEffect}"]`);
          if (radio) radio.checked = true;
        } else {
          effectGroup.classList.add('hidden');
        }

        setupSplitFields(entry.type, entry);
        document.getElementById('saveEntryBtn').textContent = 'Update Transaction';
        const modal = document.getElementById('entryModal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        setTimeout(() => document.getElementById('entryAmount').focus(), 50);
      }

      function closeEntryModal() {
        const modal = document.getElementById('entryModal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        activeType = null;
        editingEntryId = null;
      }

      function confirmDeleteEntry(id) {
        const entry = state.entries.find(e => e.id === id);
        if (!entry) return;
        const cfg = TX_CONFIG[entry.type];
        showConfirm(
          'Delete Entry',
          `Remove ${cfg.label} of ${formatINR(entry.amount)}?`,
          () => {
            state.entries = state.entries.filter(e => e.id !== id);
            saveDayData();
            renderAll();
            showToast('Entry deleted');
          }
        );
      }

      // ==================== PDF EXPORT ====================
      function downloadPDF() {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const summary = calculateSummary();

        // Heading
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(15, 23, 42);
        doc.text('UNIVERSAL TRADERS CALICUT — DAILY DAYBOOK', 105, 18, { align: 'center' });

        // Transaction Date
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(71, 85, 105);
        doc.text(`Date: ${formatDisplayDate(currentDate)} (${currentDate})`, 105, 25, { align: 'center' });

        // Three-Column Daybook rows (each transaction on its own row)
        const bodyRows = summary.daybookRows.map(r => {
          const desc = r.description === 'Opening Balance' ? 'Opening Balance (OB)' : r.description;
          return [
            desc,
            r.amountIn > 0 ? formatRs(r.amountIn) : '—',
            r.amountOut > 0 ? formatRs(r.amountOut) : '—'
          ];
        });

        // Clean A4 three-column table
        doc.autoTable({
          startY: 33,
          margin: { left: 14, right: 14 },
          tableWidth: 182,
          head: [['Description', 'Cash Income', 'Cash Outgoing / Non-Cash']],
          body: bodyRows,
          foot: [['Total', formatRs(summary.totalIn), formatRs(summary.totalOut)]],
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: 9.5,
            cellPadding: 3.5,
            textColor: [15, 23, 42],
            lineColor: [203, 213, 225],
            lineWidth: 0.2,
            overflow: 'linebreak'
          },
          headStyles: {
            fillColor: [15, 23, 42],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            halign: 'left'
          },
          footStyles: {
            fillColor: [241, 245, 249],
            textColor: [15, 23, 42],
            fontStyle: 'bold'
          },
          columnStyles: {
            0: { cellWidth: 92, halign: 'left', overflow: 'linebreak' },
            1: { cellWidth: 42, halign: 'right' },
            2: { cellWidth: 48, halign: 'right' }
          },
          didParseCell: function (data) {
            if (data.column.index === 1 || data.column.index === 2) {
              data.cell.styles.halign = 'right';
            }
          }
        });

        const finalY = doc.lastAutoTable.finalY + 8;

        // Final Physical Cash in Hand directly below the table
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(14, finalY, 182, 16, 2, 2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(15, 23, 42);
        const balanceLine = `Physical Cash in Hand = ${formatRs(summary.totalIn)} - ${formatRs(summary.totalOut)} = ${formatRs(summary.physicalCash)}`;
        doc.text(balanceLine, 105, finalY + 10, { align: 'center' });

        doc.save(`Universal-Traders-Daybook-${currentDate}.pdf`);
        showToast('PDF downloaded successfully');
      }

      // ==================== EVENT LISTENERS ====================
      document.getElementById('datePicker').value = currentDate;
      document.getElementById('datePicker').addEventListener('change', (e) => {
        if (!e.target.value) return;
        currentDate = e.target.value;
        state = loadDayData(currentDate);
        document.getElementById('reportView').classList.add('hidden');
        document.getElementById('entryView').classList.remove('hidden');
        renderAll();
      });

      document.getElementById('saveOpeningBalanceBtn').addEventListener('click', () => {
        const val = parseFloat(document.getElementById('openingBalanceInput').value);
        state.openingBalance = !isNaN(val) && val >= 0 ? round2(val) : 0;
        saveDayData();
        renderAll();
        showToast(`Opening balance saved: ${formatINR(state.openingBalance)}`);
      });

      document.getElementById('entryAmount').addEventListener('input', updateSplitTotal);
      document.getElementById('entryGpayAmount').addEventListener('input', updateSplitTotal);

      // Action buttons
      document.querySelectorAll('[data-type]').forEach(btn => {
        btn.addEventListener('click', () => openAddModal(btn.getAttribute('data-type')));
      });

      document.getElementById('closeEntryModalBtn').addEventListener('click', closeEntryModal);
      document.getElementById('cancelEntryBtn').addEventListener('click', closeEntryModal);

      // Save entry form with duplicate submission guard
      document.getElementById('entryForm').addEventListener('submit', (e) => {
        e.preventDefault();
        if (isSubmitting || !activeType) return;

        const amountInput = document.getElementById('entryAmount');
        let amount = round2(parseFloat(amountInput.value));
        const errEl = document.getElementById('entryAmountError');

        if (isNaN(amount) || amount <= 0) {
          errEl.classList.remove('hidden');
          amountInput.focus();
          return;
        }
        errEl.classList.add('hidden');

        const extra = {};
        if (activeType === 'split_sale') {
          const gpay = round2(parseFloat(document.getElementById('entryGpayAmount').value));
          if (isNaN(gpay) || gpay <= 0) {
            showToast('Please enter the GPay amount', 'error');
            return;
          }
          extra.gpayAmount = gpay;
          amount = round2(amount + gpay);
        }

        isSubmitting = true;
        const saveBtn = document.getElementById('saveEntryBtn');
        saveBtn.disabled = true;

        const cfg = TX_CONFIG[activeType];
        const desc = document.getElementById('entryDescription').value.trim();
        let effect = cfg.defaultEffect;
        if (cfg.allowEffectChoice) {
          const checked = document.querySelector('input[name="cashEffect"]:checked');
          if (checked) effect = checked.value;
        }

        if (editingEntryId) {
          const idx = state.entries.findIndex(item => item.id === editingEntryId);
          if (idx !== -1) {
            state.entries[idx] = {
              ...state.entries[idx],
              amount,
              description: desc,
              effect,
              ...extra
            };
          }
          showToast(`${cfg.label} updated`);
        } else {
          const nowTime = new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit'
          });
          state.entries.push({
            id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            type: activeType,
            amount,
            description: desc,
            effect,
            ...extra,
            time: nowTime
          });
          showToast(`${cfg.label} saved (${formatINR(amount)})`);
        }

        saveDayData();
        renderAll();
        closeEntryModal();

        setTimeout(() => {
          isSubmitting = false;
          saveBtn.disabled = false;
        }, 300);
      });

      // Ready Button -> Report View
      document.getElementById('readyBtn').addEventListener('click', () => {
        // Sync opening balance input if typed without clicking Save Balance
        const obVal = parseFloat(document.getElementById('openingBalanceInput').value);
        if (!isNaN(obVal) && obVal >= 0) {
          state.openingBalance = round2(obVal);
          saveDayData();
        }
        renderReport();
        document.getElementById('entryView').classList.add('hidden');
        document.getElementById('reportView').classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      document.getElementById('backToEditBtn').addEventListener('click', () => {
        document.getElementById('reportView').classList.add('hidden');
        document.getElementById('entryView').classList.remove('hidden');
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      document.getElementById('saveClosingBtn').addEventListener('click', () => {
        const summary = calculateSummary();
        saveClosingBalance(currentDate, summary.physicalCash);
        showToast(`Closing balance (${formatINR(summary.physicalCash)}) saved for carry-forward`);
      });

      document.getElementById('downloadPdfBtn').addEventListener('click', downloadPDF);

      // Demo / Verification Test Case Loader
      document.getElementById('loadDemoBtn').addEventListener('click', () => {
        showConfirm(
          'Load Sample Data',
          'This will replace the current day with the verification test case (Opening ₹1,000, Cash Sale ₹1,300, Credit Sale ₹1,500, GPay Sale ₹200, GPay Advance ₹500, Cash Expense ₹300). Continue?',
          () => {
            state = {
              openingBalance: 1000,
              entries: [
                { id: 'demo_1', type: 'cash_sale', amount: 1300, description: 'Counter cash sale', effect: 'in', time: '10:15 AM' },
                { id: 'demo_2', type: 'credit_sale', amount: 1500, description: 'Credit customer', effect: 'both', time: '11:30 AM' },
                { id: 'demo_3', type: 'gpay_sale', amount: 200, description: 'UPI payment', effect: 'both', time: '12:45 PM' },
                { id: 'demo_4', type: 'gpay_advance', amount: 500, description: 'Order advance (UPI)', effect: 'both', time: '02:00 PM' },
                { id: 'demo_5', type: 'cash_expense', amount: 300, description: 'Shop expense', effect: 'out', time: '03:10 PM' }
              ]
            };
            saveDayData();
            renderAll();
            showToast('Sample data loaded! Click Ready to verify totals.');
          }
        );
      });

      document.getElementById('clearDayBtn').addEventListener('click', () => {
        showConfirm(
          'Clear Day',
          `Delete all entries and reset opening balance for ${formatDisplayDate(currentDate)}?`,
          () => {
            state = { openingBalance: 0, entries: [] };
            saveDayData();
            document.getElementById('reportView').classList.add('hidden');
            document.getElementById('entryView').classList.remove('hidden');
            renderAll();
            showToast('Day cleared');
          }
        );
      });

      // ==================== INIT ====================
      state = loadDayData(currentDate);
      renderAll();
    })();
  