import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import {
  FINANCE_CUSTOM_REPORTS,
  FinanceCustomReportId,
  WorkshopCustomReport,
  WorkshopExpenseRow,
  WorkshopVehicleRow,
  downloadFinanceCustomReportsPdf,
} from '../lib/reportPdf';
import { formatCurrency, formatDate, formatStatus } from '../lib/types';

interface FinanceCustomReportsProps {
  from: string;
  to: string;
  report: WorkshopCustomReport | null;
  loading: boolean;
  selected: FinanceCustomReportId[];
  onChange: (selected: FinanceCustomReportId[]) => void;
  onRangeChange: (from: string, to: string) => void;
  onDownloaded: () => void;
}

type PeriodMode = 'week' | 'month';

function localYmd(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocal(value: string) {
  return new Date(`${value}T00:00:00`);
}

function weekContaining(value: string) {
  const date = parseLocal(value);
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const start = new Date(date);
  start.setDate(date.getDate() + mondayOffset);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { from: localYmd(start), to: localYmd(end) };
}

function monthContaining(value: string) {
  const date = parseLocal(value);
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return { from: localYmd(start), to: localYmd(end) };
}

function shiftRange(from: string, mode: PeriodMode, delta: number) {
  if (mode === 'week') {
    const start = parseLocal(from);
    start.setDate(start.getDate() + delta * 7);
    return weekContaining(localYmd(start));
  }
  const date = parseLocal(from);
  const start = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  return monthContaining(localYmd(start));
}

function reportCount(report: WorkshopCustomReport, id: FinanceCustomReportId) {
  const summary = report.summary;
  if (id === 'vehicle_summary') {
    return `${summary.vehiclesIn} in · ${summary.vehiclesOut} out · ${formatCurrency(summary.vehiclesInRepairTotal + summary.vehiclesOutRepairTotal)}`;
  }
  if (id === 'completed_closed') {
    return `${summary.vehiclesCompletedOnly} completed · ${summary.vehiclesClosed} closed · ${formatCurrency(summary.vehiclesCompletedRepairTotal)}`;
  }
  if (id === 'allocated_expenses') {
    return `${summary.labourPeople} people · ${summary.labourHours} hrs · ${formatCurrency(summary.allocatedLabourCost)}`;
  }
  if (id === 'paid_expenses') {
    return `${report.expensesPaid.length} · ${formatCurrency(summary.otherExpensesPaid)}`;
  }
  if (id === 'payable_expenses') {
    return `${report.expensesPayable.length} · ${formatCurrency(summary.otherExpensesPayable)}`;
  }
  return `${report.collections.length} · ${formatCurrency(summary.collectionsTotal)}`;
}

function groupStats(rows: WorkshopVehicleRow[], dealer: boolean) {
  const matched = rows.filter((row) => Boolean(row.isDealer) === dealer);
  return {
    count: matched.length,
    value: matched.reduce((sum, row) => sum + (row.repairPrice || 0), 0),
  };
}

function partyLabel(row: WorkshopExpenseRow) {
  if (row.employee) return row.employeeCode ? `${row.employee} (${row.employeeCode})` : row.employee;
  if (row.supplier) return row.supplierCode ? `${row.supplier} (${row.supplierCode})` : row.supplier;
  return '—';
}

function VehicleTable({ title, rows, outcome }: { title: string; rows: WorkshopVehicleRow[]; outcome?: boolean }) {
  return (
    <div className="card overflow-x-auto">
      <h2 className="font-semibold mb-3">{title} ({rows.length})</h2>
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-gray-500">
          <tr>
            <th className="text-left p-2">Date</th>
            <th className="text-left p-2">Job</th>
            <th className="text-left p-2">Customer</th>
            <th className="text-left p-2">Rego</th>
            <th className="text-left p-2">Vehicle</th>
            <th className="text-left p-2">{outcome ? 'Outcome' : 'Status'}</th>
            <th className="text-right p-2">Repair price</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={7} className="p-4 text-center text-gray-400">No rows</td></tr>
          ) : rows.map((row) => (
            <tr key={`${title}-${row.id}-${row.date || ''}`} className="border-t">
              <td className="p-2">{row.date ? formatDate(row.date) : '—'}</td>
              <td className="p-2 font-mono">{row.jobNumber || '—'}</td>
              <td className="p-2">{row.customer || '—'}</td>
              <td className="p-2 font-mono">{row.registrationNo || '—'}</td>
              <td className="p-2">{row.vehicle || '—'}</td>
              <td className="p-2">{formatStatus(row.eventStatus || row.status || '')}</td>
              <td className="p-2 text-right font-medium">{formatCurrency(row.repairPrice || 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ExpenseTable({ title, rows, total, partyHeading }: {
  title: string;
  rows: WorkshopExpenseRow[];
  total: number;
  partyHeading: string;
}) {
  return (
    <div className="card overflow-x-auto">
      <h2 className="font-semibold mb-3">{title} ({rows.length}) · {formatCurrency(total)}</h2>
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-gray-500">
          <tr>
            <th className="text-left p-2">Date</th>
            <th className="text-left p-2">Category</th>
            <th className="text-left p-2">{partyHeading}</th>
            <th className="text-left p-2">Description</th>
            <th className="text-left p-2">Method</th>
            <th className="text-right p-2">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={6} className="p-4 text-center text-gray-400">No rows</td></tr>
          ) : rows.map((row) => (
            <tr key={row.id} className="border-t">
              <td className="p-2">{row.date ? formatDate(row.date) : '—'}</td>
              <td className="p-2">{row.category ? formatStatus(row.category) : '—'}</td>
              <td className="p-2">{partyLabel(row)}</td>
              <td className="p-2">{row.description || '—'}</td>
              <td className="p-2">{row.paymentMethod ? formatStatus(row.paymentMethod) : '—'}</td>
              <td className="p-2 text-right font-medium">{formatCurrency(row.amount || 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function FinanceCustomReports({
  from,
  to,
  report,
  loading,
  selected,
  onChange,
  onRangeChange,
  onDownloaded,
}: FinanceCustomReportsProps) {
  const allIds = FINANCE_CUSTOM_REPORTS.map((item) => item.id);
  const allSelected = selected.length === allIds.length;
  const vehiclesIn = report?.vehiclesIn || [];
  const vehiclesOut = report?.vehiclesOut || [];
  const dealerReceived = groupStats(vehiclesIn, true);
  const nonDealerReceived = groupStats(vehiclesIn, false);
  const dealerOut = groupStats(vehiclesOut, true);
  const nonDealerOut = groupStats(vehiclesOut, false);
  const [periodMode, setPeriodMode] = useState<PeriodMode>('week');
  const [downloadError, setDownloadError] = useState('');

  const applyMode = (mode: PeriodMode) => {
    setPeriodMode(mode);
    const anchor = from || localYmd(new Date());
    onRangeChange(
      mode === 'week' ? weekContaining(anchor).from : monthContaining(anchor).from,
      mode === 'week' ? weekContaining(anchor).to : monthContaining(anchor).to,
    );
  };

  const stepPeriod = (delta: number) => {
    const anchor = from || localYmd(new Date());
    const next = shiftRange(anchor, periodMode, delta);
    onRangeChange(next.from, next.to);
  };

  const jumpToCurrent = () => {
    const today = localYmd(new Date());
    const next = periodMode === 'week' ? weekContaining(today) : monthContaining(today);
    onRangeChange(next.from, next.to);
  };

  const toggle = (id: FinanceCustomReportId) => {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  };

  const download = () => {
    if (!report || !selected.length) return;
    setDownloadError('');
    try {
      downloadFinanceCustomReportsPdf(report, selected);
    } catch {
      setDownloadError('Could not create the PDF. Try fewer reports or a shorter date range.');
      return;
    }
    onDownloaded();
  };

  return (
    <div className="space-y-6">
      <div className="card space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-semibold">Custom reports</h2>
            <p className="text-sm text-gray-500">
              Tick the reports you want. Download saves them together in one PDF for the period below.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-secondary text-sm"
              onClick={() => onChange(allSelected ? [] : allIds)}
            >
              {allSelected ? 'Clear' : 'Select all'}
            </button>
            <button
              type="button"
              className="btn-primary flex items-center gap-2"
              disabled={!report || loading || selected.length === 0}
              onClick={download}
            >
              <Download className="w-4 h-4" />
              Download {selected.length || ''} selected
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-t pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-gray-100 p-1">
              {(['week', 'month'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`px-3 py-1.5 rounded-md text-sm font-medium ${
                    periodMode === mode ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                  }`}
                  onClick={() => applyMode(mode)}
                >
                  {mode === 'week' ? 'Weekly' : 'Monthly'}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn-secondary px-3"
              disabled={loading}
              title={periodMode === 'week' ? 'Previous week' : 'Previous month'}
              onClick={() => stepPeriod(-1)}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <p className="text-sm font-medium text-gray-800 min-w-[12rem]">
              {periodMode === 'week' ? 'Week' : 'Month'} · {formatDate(from)} – {formatDate(to)}
            </p>
            <button
              type="button"
              className="btn-secondary px-3"
              disabled={loading}
              title={periodMode === 'week' ? 'Next week' : 'Next month'}
              onClick={() => stepPeriod(1)}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button type="button" className="btn-secondary text-sm" disabled={loading} onClick={jumpToCurrent}>
            {periodMode === 'week' ? 'This week' : 'This month'}
          </button>
        </div>
        {downloadError && (
          <p className="text-sm text-red-700">{downloadError}</p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {FINANCE_CUSTOM_REPORTS.map((item) => {
            const checked = selected.includes(item.id);
            return (
              <label
                key={item.id}
                className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer ${
                  checked ? 'border-brand-600 bg-brand-50' : 'border-gray-200 bg-white'
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={checked}
                  onChange={() => toggle(item.id)}
                />
                <span>
                  <span className="block font-medium text-sm">{item.label}</span>
                  <span className="block text-xs text-gray-500 mt-0.5">{item.description}</span>
                  {report && (
                    <span className="block text-xs text-gray-700 mt-1">{reportCount(report, item.id)}</span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {loading && !report ? (
        <p className="text-sm text-gray-500 py-8 text-center">Loading custom reports...</p>
      ) : !report ? (
        <p className="text-sm text-gray-400 py-8 text-center">No report data. Choose dates and click Refresh.</p>
      ) : selected.length === 0 ? (
        <p className="text-sm text-gray-400 py-8 text-center">Select at least one report to preview or download.</p>
      ) : (
        <div className="space-y-6">
          <p className="text-xs text-gray-500">
            Preview · {formatDate(from)} – {formatDate(to)}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-amber-50 rounded-lg p-4">
              <p className="text-sm text-amber-800">Dealer jobs received</p>
              <p className="text-2xl font-bold text-amber-950">{dealerReceived.count}</p>
              <p className="text-sm text-amber-900">{formatCurrency(dealerReceived.value)}</p>
            </div>
            <div className="bg-sky-50 rounded-lg p-4">
              <p className="text-sm text-sky-800">Non-dealer jobs received</p>
              <p className="text-2xl font-bold text-sky-950">{nonDealerReceived.count}</p>
              <p className="text-sm text-sky-900">{formatCurrency(nonDealerReceived.value)}</p>
            </div>
            <div className="bg-emerald-50 rounded-lg p-4">
              <p className="text-sm text-emerald-800">Dealer jobs out</p>
              <p className="text-2xl font-bold text-emerald-950">{dealerOut.count}</p>
              <p className="text-sm text-emerald-900">{formatCurrency(dealerOut.value)}</p>
            </div>
            <div className="bg-teal-50 rounded-lg p-4">
              <p className="text-sm text-teal-800">Non-dealer jobs out</p>
              <p className="text-2xl font-bold text-teal-950">{nonDealerOut.count}</p>
              <p className="text-sm text-teal-900">{formatCurrency(nonDealerOut.value)}</p>
            </div>
          </div>

          {selected.includes('vehicle_summary') && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-blue-50 rounded-lg p-4">
                  <p className="text-sm text-blue-700">Vehicles received</p>
                  <p className="text-2xl font-bold text-blue-900">{report.summary.vehiclesIn}</p>
                  <p className="text-sm text-blue-800">{formatCurrency(report.summary.vehiclesInRepairTotal)}</p>
                </div>
                <div className="bg-green-50 rounded-lg p-4">
                  <p className="text-sm text-green-700">Vehicles out</p>
                  <p className="text-2xl font-bold text-green-900">{report.summary.vehiclesOut}</p>
                  <p className="text-sm text-green-800">{formatCurrency(report.summary.vehiclesOutRepairTotal)}</p>
                </div>
              </div>
              <VehicleTable title="Vehicles received" rows={report.vehiclesIn} />
              <VehicleTable title="Vehicles out" rows={report.vehiclesOut} />
            </>
          )}

          {selected.includes('completed_closed') && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-indigo-50 rounded-lg p-4">
                  <p className="text-sm text-indigo-700">Completed</p>
                  <p className="text-2xl font-bold text-indigo-900">{report.summary.vehiclesCompletedOnly}</p>
                </div>
                <div className="bg-slate-100 rounded-lg p-4">
                  <p className="text-sm text-slate-700">Closed</p>
                  <p className="text-2xl font-bold text-slate-900">{report.summary.vehiclesClosed}</p>
                </div>
                <div className="bg-violet-50 rounded-lg p-4">
                  <p className="text-sm text-violet-700">Repair total</p>
                  <p className="text-2xl font-bold text-violet-900">{formatCurrency(report.summary.vehiclesCompletedRepairTotal)}</p>
                </div>
              </div>
              <VehicleTable title="Completed and closed jobs" rows={report.vehiclesCompleted} outcome />
            </>
          )}

          {selected.includes('allocated_expenses') && (
            <div className="card overflow-x-auto">
              <h2 className="font-semibold mb-1">Allocated expense report</h2>
              <p className="text-sm text-gray-500 mb-3">
                {report.summary.labourPeople} people · {report.summary.labourDays} days · {report.summary.labourHours} hours · {formatCurrency(report.summary.allocatedLabourCost)}
              </p>
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500">
                  <tr>
                    <th className="text-left p-2">Employee</th>
                    <th className="text-left p-2">Code</th>
                    <th className="text-right p-2">Weeks</th>
                    <th className="text-right p-2">Days</th>
                    <th className="text-right p-2">Hours</th>
                    <th className="text-right p-2">Allocated salary</th>
                  </tr>
                </thead>
                <tbody>
                  {report.labour.length === 0 ? (
                    <tr><td colSpan={6} className="p-4 text-center text-gray-400">No allocated labour</td></tr>
                  ) : report.labour.map((row) => (
                    <tr key={row.employeeId} className="border-t">
                      <td className="p-2">{row.name}</td>
                      <td className="p-2 font-mono">{row.code || '—'}</td>
                      <td className="p-2 text-right">{row.weekCount}</td>
                      <td className="p-2 text-right">{row.workedDays}</td>
                      <td className="p-2 text-right">{row.hours}</td>
                      <td className="p-2 text-right font-medium">{formatCurrency(row.allocatedSalary || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {selected.includes('paid_expenses') && (
            <ExpenseTable
              title="Paid expenses"
              rows={report.expensesPaid}
              total={report.summary.otherExpensesPaid}
              partyHeading="Paid to"
            />
          )}

          {selected.includes('payable_expenses') && (
            <ExpenseTable
              title="Payable expenses"
              rows={report.expensesPayable}
              total={report.summary.otherExpensesPayable}
              partyHeading="Payable to"
            />
          )}

          {selected.includes('collections') && (
            <div className="card overflow-x-auto">
              <h2 className="font-semibold mb-3">
                Collections ({report.collections.length}) · {formatCurrency(report.summary.collectionsTotal)}
              </h2>
              <p className="text-sm text-gray-500 mb-3">
                Cash {formatCurrency(report.summary.cashCollected)} · Other {formatCurrency(report.summary.otherCollected)}
              </p>
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500">
                  <tr>
                    <th className="text-left p-2">Date</th>
                    <th className="text-left p-2">Job / Inv</th>
                    <th className="text-left p-2">Customer</th>
                    <th className="text-left p-2">Rego</th>
                    <th className="text-left p-2">Type</th>
                    <th className="text-left p-2">Method</th>
                    <th className="text-right p-2">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {report.collections.length === 0 ? (
                    <tr><td colSpan={7} className="p-4 text-center text-gray-400">No collections</td></tr>
                  ) : report.collections.map((row) => (
                    <tr key={row.id} className="border-t">
                      <td className="p-2">{row.date ? formatDate(row.date) : '—'}</td>
                      <td className="p-2 font-mono">{row.jobNumber || '—'}</td>
                      <td className="p-2">{row.customer || '—'}</td>
                      <td className="p-2 font-mono">{row.registrationNo || '—'}</td>
                      <td className="p-2">{row.collectionType ? formatStatus(row.collectionType) : '—'}</td>
                      <td className="p-2">{row.paymentMethod ? formatStatus(row.paymentMethod) : '—'}</td>
                      <td className="p-2 text-right font-medium">{formatCurrency(row.amount || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
