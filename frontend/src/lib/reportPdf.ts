import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatCurrency, formatDate, formatStatus } from './types';

export interface JobsPdfRow {
  customerName: string;
  dealerLabel: string;
  registrationNo: string;
  createdAt: string;
  status: string;
  description: string;
  amount: number;
}

export interface DealerGroupPdf {
  customerName: string;
  jobCount: number;
  totalAmount: number;
  jobs: JobsPdfRow[];
}

function periodLabel(from?: string, to?: string) {
  const fromText = from ? formatDate(from) : '—';
  const toText = to ? formatDate(to) : '—';
  return `${fromText} to ${toText}`;
}

function savePdf(doc: jsPDF, filename: string) {
  doc.save(filename);
}

/** Flat jobs report PDF — sorted by customer name */
export function downloadJobsReportPdf(options: {
  rows: JobsPdfRow[];
  from?: string;
  to?: string;
  categoryLabel?: string;
  totalAmount?: number;
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const title = 'Jobs Report';
  const subtitle = [
    periodLabel(options.from, options.to),
    options.categoryLabel || 'All Categories',
  ].join(' · ');

  doc.setFontSize(16);
  doc.text(title, 14, 16);
  doc.setFontSize(10);
  doc.setTextColor(80);
  doc.text(subtitle, 14, 22);
  doc.setTextColor(0);

  autoTable(doc, {
    startY: 28,
    head: [['Customer', 'Dealer?', 'Rego', 'Date', 'Status', 'Description', 'Amount']],
    body: options.rows.map((row) => [
      row.customerName || '—',
      row.dealerLabel || '—',
      row.registrationNo || '—',
      formatDate(row.createdAt),
      formatStatus(row.status),
      row.description || '—',
      formatCurrency(row.amount),
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [30, 64, 175], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 40 },
      1: { cellWidth: 22 },
      2: { cellWidth: 24 },
      3: { cellWidth: 24 },
      4: { cellWidth: 28 },
      5: { cellWidth: 'auto' },
      6: { cellWidth: 28, halign: 'right' },
    },
    didDrawPage: (data) => {
      const page = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(
        `Ceylon Automobile CRM · Page ${data.pageNumber}/${page}`,
        14,
        doc.internal.pageSize.getHeight() - 8,
      );
    },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 28;
  doc.setFontSize(10);
  doc.setTextColor(0);
  doc.text(
    `Total jobs: ${options.rows.length}   Total amount: ${formatCurrency(options.totalAmount ?? options.rows.reduce((s, r) => s + r.amount, 0))}`,
    14,
    finalY + 8,
  );

  savePdf(doc, `jobs-report-${options.from || 'all'}-to-${options.to || 'all'}.pdf`);
}

/** Dealer-wise grouped PDF */
export function downloadDealerWiseReportPdf(options: {
  groups: DealerGroupPdf[];
  from?: string;
  to?: string;
  totalAmount?: number;
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFontSize(16);
  doc.text('Dealer-wise Jobs Report', 14, 16);
  doc.setFontSize(10);
  doc.setTextColor(80);
  doc.text(periodLabel(options.from, options.to), 14, 22);
  doc.setTextColor(0);

  const body: (string | { content: string; colSpan?: number; styles?: Record<string, unknown> })[][] = [];

  for (const group of options.groups) {
    body.push([
      {
        content: `${group.customerName}  (${group.jobCount} job${group.jobCount === 1 ? '' : 's'} · ${formatCurrency(group.totalAmount)})`,
        colSpan: 7,
        styles: { fillColor: [226, 232, 240], fontStyle: 'bold', textColor: [15, 23, 42] },
      },
    ]);
    for (const row of group.jobs) {
      body.push([
        row.customerName || '—',
        'Dealer',
        row.registrationNo || '—',
        formatDate(row.createdAt),
        formatStatus(row.status),
        row.description || '—',
        formatCurrency(row.amount),
      ]);
    }
  }

  if (body.length === 0) {
    body.push([{ content: 'No dealer jobs in this period', colSpan: 7, styles: { halign: 'center' } }]);
  }

  autoTable(doc, {
    startY: 28,
    head: [['Customer', 'Dealer?', 'Rego', 'Date', 'Status', 'Description', 'Amount']],
    body,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [13, 148, 136], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 40 },
      1: { cellWidth: 22 },
      2: { cellWidth: 24 },
      3: { cellWidth: 24 },
      4: { cellWidth: 28 },
      5: { cellWidth: 'auto' },
      6: { cellWidth: 28, halign: 'right' },
    },
    didDrawPage: (data) => {
      const page = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(
        `Ceylon Automobile CRM · Dealer-wise · Page ${data.pageNumber}/${page}`,
        14,
        doc.internal.pageSize.getHeight() - 8,
      );
    },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 28;
  doc.setFontSize(10);
  doc.setTextColor(0);
  doc.text(
    `Dealers: ${options.groups.length}   Dealer jobs amount: ${formatCurrency(options.totalAmount ?? options.groups.reduce((s, g) => s + g.totalAmount, 0))}`,
    14,
    finalY + 8,
  );

  savePdf(doc, `dealer-wise-report-${options.from || 'all'}-to-${options.to || 'all'}.pdf`);
}

export interface FinancePeriodReportPdf {
  from?: string;
  to?: string;
  summary: {
    jobsReceived: number;
    jobsOut: number;
    totalPaymentsReceived: number;
    cashCollected: number;
    otherPaymentsCollected: number;
    totalExpenses: number;
    totalPayables?: number;
    labourExpenses: number;
    materialExpenses: number;
    otherExpenses: number;
    netProfit: number;
    isProfit: boolean;
  };
  jobsReceived: {
    date?: string | null;
    jobNumber?: string;
    customer?: string;
    registrationNo?: string;
    status?: string;
    amount?: number;
  }[];
  jobsOut: {
    date?: string | null;
    jobNumber?: string;
    customer?: string;
    registrationNo?: string;
    detail?: string;
    status?: string;
    amount?: number;
    amountPaid?: number;
    balance?: number;
    paymentLabel?: string;
  }[];
  collections: {
    date?: string | null;
    jobNumber?: string;
    customer?: string;
    registrationNo?: string;
    description?: string | null;
    collectionType?: string;
    paymentMethod?: string | null;
    amount: number;
  }[];
  expenses: {
    date?: string | null;
    category?: string;
    description?: string;
    paymentMethod?: string | null;
    amount: number;
  }[];
  payables?: {
    date?: string | null;
    category?: string;
    description?: string;
    supplier?: string | null;
    employee?: string | null;
    employeeCode?: string | null;
    supplierCode?: string | null;
    reference?: string | null;
    paymentMethod?: string | null;
    amount: number;
  }[];
}

function pdfFooter(doc: jsPDF, label: string) {
  const page = doc.getNumberOfPages();
  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text(
    `Ceylon Automobile CRM · ${label} · Page ${page}`,
    14,
    doc.internal.pageSize.getHeight() - 8,
  );
  doc.setTextColor(0);
}

function nextTableStartY(doc: jsPDF, gap = 12) {
  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 28;
  const pageH = doc.internal.pageSize.getHeight();
  if (finalY + gap + 30 > pageH - 12) {
    doc.addPage();
    return 16;
  }
  return finalY + gap;
}

/** Finance period report PDF with detail lists and profit summary */
export function downloadFinancePeriodReportPdf(report: FinancePeriodReportPdf) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const s = report.summary;

  doc.setFontSize(16);
  doc.text('Finance Period Report', 14, 16);
  doc.setFontSize(10);
  doc.setTextColor(80);
  doc.text(periodLabel(report.from, report.to), 14, 22);
  doc.setTextColor(0);

  doc.setFontSize(11);
  doc.text('Summary', 14, 32);
  autoTable(doc, {
    startY: 36,
    head: [['Metric', 'Value']],
    body: [
      ['Jobs received', String(s.jobsReceived)],
      ['Jobs out', String(s.jobsOut)],
      ['Total collection', formatCurrency(s.totalPaymentsReceived)],
      ['  Cash', formatCurrency(s.cashCollected)],
      ['  Other payments', formatCurrency(s.otherPaymentsCollected)],
      ['Total expenses', formatCurrency(s.totalExpenses)],
      ['  Labour', formatCurrency(s.labourExpenses)],
      ['  Materials', formatCurrency(s.materialExpenses)],
      ['  Other', formatCurrency(s.otherExpenses)],
      ['Total payables', formatCurrency(s.totalPayables || 0)],
      [
        s.isProfit ? 'Net profit' : 'Net loss',
        formatCurrency(s.netProfit),
      ],
    ],
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [30, 64, 175], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 60 },
      1: { cellWidth: 40, halign: 'right' },
    },
    didDrawPage: () => pdfFooter(doc, 'Finance report'),
  });

  let y = nextTableStartY(doc, 14);
  doc.setFontSize(11);
  doc.setTextColor(0);
  doc.text(`Jobs received (${report.jobsReceived.length})`, 14, y);
  autoTable(doc, {
    startY: y + 4,
    head: [['Date', 'Job', 'Customer', 'Rego', 'Status', 'Price']],
    body: report.jobsReceived.length
      ? report.jobsReceived.map((r) => [
          r.date ? formatDate(r.date) : '—',
          r.jobNumber || '—',
          r.customer || '—',
          r.registrationNo || '—',
          formatStatus(r.status || ''),
          (r.amount || 0) > 0 ? formatCurrency(r.amount || 0) : '—',
        ])
      : [['—', 'No jobs received', '—', '—', '—', '—']],
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    columnStyles: { 5: { halign: 'right' } },
    didDrawPage: () => pdfFooter(doc, 'Finance report'),
  });

  y = nextTableStartY(doc, 14);
  doc.setFontSize(11);
  doc.text(`Jobs out (${report.jobsOut.length})`, 14, y);
  autoTable(doc, {
    startY: y + 4,
    head: [['Out date', 'Job', 'Customer', 'Rego', 'Invoice', 'Status', 'Price', 'Paid']],
    body: report.jobsOut.length
      ? report.jobsOut.map((r) => [
          r.date ? formatDate(r.date) : '—',
          r.jobNumber || '—',
          r.customer || '—',
          r.registrationNo || '—',
          r.detail || '—',
          formatStatus(r.status || ''),
          (r.amount || 0) > 0 ? formatCurrency(r.amount || 0) : '—',
          formatCurrency(r.amountPaid || 0),
        ])
      : [['—', 'No jobs out', '—', '—', '—', '—', '—', '—']],
    styles: { fontSize: 7.5, cellPadding: 1.2 },
    headStyles: { fillColor: [22, 163, 74], textColor: 255 },
    columnStyles: {
      6: { halign: 'right' },
      7: { halign: 'right' },
    },
    didDrawPage: () => pdfFooter(doc, 'Finance report'),
  });

  y = nextTableStartY(doc, 14);
  doc.setFontSize(11);
  doc.text(`Collections (${report.collections.length}) · ${formatCurrency(s.totalPaymentsReceived)}`, 14, y);
  autoTable(doc, {
    startY: y + 4,
    head: [['Date', 'Job / Inv', 'Customer', 'Rego', 'Type', 'Method', 'Amount']],
    body: report.collections.length
      ? report.collections.map((r) => [
          r.date ? formatDate(r.date) : '—',
          r.jobNumber || '—',
          r.customer || '—',
          r.registrationNo || '—',
          (r.collectionType || '—').replace(/_/g, ' '),
          (r.paymentMethod || '—').replace(/_/g, ' '),
          formatCurrency(r.amount),
        ])
      : [['—', 'No collections', '—', '—', '—', '—', '—']],
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: [13, 148, 136], textColor: 255 },
    columnStyles: { 6: { halign: 'right' } },
    didDrawPage: () => pdfFooter(doc, 'Finance report'),
  });

  y = nextTableStartY(doc, 14);
  doc.setFontSize(11);
  doc.text(`Expenses (${report.expenses.length}) · ${formatCurrency(s.totalExpenses)}`, 14, y);
  autoTable(doc, {
    startY: y + 4,
    head: [['Date', 'Category', 'Description', 'Method', 'Amount']],
    body: report.expenses.length
      ? report.expenses.map((r) => [
          r.date ? formatDate(r.date) : '—',
          (r.category || '—').replace(/_/g, ' '),
          r.description || '—',
          (r.paymentMethod || '—').replace(/_/g, ' '),
          formatCurrency(r.amount),
        ])
      : [['—', 'No expenses', '—', '—', '—']],
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: [217, 119, 6], textColor: 255 },
    columnStyles: { 4: { halign: 'right' } },
    didDrawPage: () => pdfFooter(doc, 'Finance report'),
  });

  const payables = report.payables || [];
  y = nextTableStartY(doc, 14);
  doc.setFontSize(11);
  doc.text(`Payables (${payables.length}) · ${formatCurrency(s.totalPayables || 0)}`, 14, y);
  autoTable(doc, {
    startY: y + 4,
    head: [['Date', 'Category', 'Payable to', 'Description', 'Amount']],
    body: payables.length
      ? payables.map((r) => [
          r.date ? formatDate(r.date) : '—',
          (r.category || '—').replace(/_/g, ' '),
          r.employee
            ? (r.employeeCode ? `${r.employee} (${r.employeeCode})` : r.employee)
            : (r.supplier || '—'),
          r.description || '—',
          formatCurrency(r.amount),
        ])
      : [['—', 'No payables', '—', '—', '—']],
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: [234, 88, 12], textColor: 255 },
    columnStyles: { 4: { halign: 'right' } },
    didDrawPage: () => pdfFooter(doc, 'Finance report'),
  });

  y = nextTableStartY(doc, 16);
  doc.setFontSize(12);
  doc.setTextColor(0);
  doc.text('End summary', 14, y);
  autoTable(doc, {
    startY: y + 4,
    head: [['', 'Amount']],
    body: [
      ['Total jobs received', String(s.jobsReceived)],
      ['Total jobs out', String(s.jobsOut)],
      ['Total collection', formatCurrency(s.totalPaymentsReceived)],
      ['Total expenses', formatCurrency(s.totalExpenses)],
      ['Total payables', formatCurrency(s.totalPayables || 0)],
      [
        s.isProfit ? 'Profit' : 'Loss',
        formatCurrency(s.netProfit),
      ],
    ],
    styles: { fontSize: 10, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    bodyStyles: { fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 70 },
      1: { cellWidth: 40, halign: 'right' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 5) {
        data.cell.styles.textColor = s.isProfit ? [22, 101, 52] : [153, 27, 27];
      }
    },
    didDrawPage: () => pdfFooter(doc, 'Finance report'),
  });

  const fromKey = (report.from || 'all').slice(0, 10);
  const toKey = (report.to || 'all').slice(0, 10);
  savePdf(doc, `finance-report-${fromKey}-to-${toKey}.pdf`);
}

export const FINANCE_CUSTOM_REPORTS = [
  {
    id: 'vehicle_summary',
    label: 'Vehicle summary',
    description: 'Vehicles received and vehicles out, with repair prices',
  },
  {
    id: 'completed_closed',
    label: 'Completed & closed jobs',
    description: 'Jobs marked completed or closed in the period',
  },
  {
    id: 'allocated_expenses',
    label: 'Allocated expense report',
    description: 'Labour hours and allocated salary by employee',
  },
  {
    id: 'paid_expenses',
    label: 'Paid expenses',
    description: 'Operating expenses paid in the period',
  },
  {
    id: 'payable_expenses',
    label: 'Payable expenses',
    description: 'Expenses still marked payable in the period',
  },
  {
    id: 'collections',
    label: 'Collections',
    description: 'Payments collected in the period',
  },
] as const;

export type FinanceCustomReportId = (typeof FINANCE_CUSTOM_REPORTS)[number]['id'];

export interface WorkshopVehicleRow {
  id: string;
  date?: string | null;
  jobNumber: string;
  customer: string;
  registrationNo: string;
  vehicle: string;
  status: string;
  jobType?: string;
  repairPrice: number;
  isDealer?: boolean;
  eventStatus?: string;
}

export interface WorkshopLabourRow {
  employeeId: string;
  name: string;
  code: string | null;
  workedDays: number;
  hours: number;
  allocatedSalary: number;
  weekCount: number;
}

export interface WorkshopExpenseRow {
  id: string;
  date?: string | null;
  category?: string;
  materialType?: string | null;
  otherType?: string | null;
  description?: string | null;
  paymentMethod?: string | null;
  supplier?: string | null;
  supplierCode?: string | null;
  employee?: string | null;
  employeeCode?: string | null;
  amount: number;
}

export interface WorkshopCollectionRow {
  id: string;
  date?: string | null;
  jobNumber?: string;
  customer?: string;
  registrationNo?: string;
  collectionType?: string;
  paymentMethod?: string | null;
  amount: number;
}

export interface WorkshopCustomReport {
  from?: string;
  to?: string;
  summary: {
    vehiclesIn: number;
    vehiclesInRepairTotal: number;
    vehiclesOut: number;
    vehiclesOutRepairTotal: number;
    vehiclesCompleted: number;
    vehiclesCompletedOnly: number;
    vehiclesClosed: number;
    vehiclesCompletedRepairTotal: number;
    labourPeople: number;
    labourDays: number;
    labourHours: number;
    allocatedLabourCost: number;
    otherExpensesPaid: number;
    otherExpensesPayable: number;
    totalExpenses: number;
    collectionsTotal: number;
    cashCollected: number;
    otherCollected: number;
  };
  labour: WorkshopLabourRow[];
  vehiclesIn: WorkshopVehicleRow[];
  vehiclesOut: WorkshopVehicleRow[];
  vehiclesCompleted: WorkshopVehicleRow[];
  expensesPaid: WorkshopExpenseRow[];
  expensesPayable: WorkshopExpenseRow[];
  collections: WorkshopCollectionRow[];
}

type Rgb = [number, number, number];

function plainLabel(value?: string | null) {
  if (!value) return '—';
  return formatStatus(value);
}

function partyLabel(row: WorkshopExpenseRow) {
  if (row.employee) {
    return row.employeeCode ? `${row.employee} (${row.employeeCode})` : row.employee;
  }
  if (row.supplier) {
    return row.supplierCode ? `${row.supplier} (${row.supplierCode})` : row.supplier;
  }
  return '—';
}

function drawReportTable(
  doc: jsPDF,
  startY: number,
  head: string[],
  body: string[][],
  headColor: Rgb,
  rightCols: number[] = [],
) {
  const columnStyles: Record<number, { halign: 'right' }> = {};
  for (const index of rightCols) columnStyles[index] = { halign: 'right' };
  autoTable(doc, {
    startY,
    head: [head],
    body,
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: headColor, textColor: 255 },
    columnStyles,
    didDrawPage: () => pdfFooter(doc, 'Custom reports'),
  });
}

function writeHeading(doc: jsPDF, text: string, y: number) {
  doc.setFontSize(12);
  doc.setTextColor(0);
  doc.text(text, 14, y);
  return y;
}

function vehicleBody(rows: WorkshopVehicleRow[], emptyLabel: string) {
  if (!rows.length) return [['—', emptyLabel, '—', '—', '—', '—', '—']];
  return rows.map((row) => [
    row.date ? formatDate(row.date) : '—',
    row.jobNumber || '—',
    row.customer || '—',
    row.registrationNo || '—',
    row.vehicle || '—',
    formatStatus(row.eventStatus || row.status || ''),
    formatCurrency(row.repairPrice || 0),
  ]);
}

function addVehicleSummary(doc: jsPDF, report: WorkshopCustomReport, y: number) {
  const summary = report.summary;
  y = writeHeading(doc, 'Vehicle summary', y);
  drawReportTable(
    doc,
    y + 4,
    ['', 'Count', 'Repair total'],
    [
      ['Vehicles received', String(summary.vehiclesIn), formatCurrency(summary.vehiclesInRepairTotal)],
      ['Vehicles out', String(summary.vehiclesOut), formatCurrency(summary.vehiclesOutRepairTotal)],
    ],
    [30, 64, 175],
    [1, 2],
  );

  y = nextTableStartY(doc, 12);
  y = writeHeading(doc, `Vehicles received (${report.vehiclesIn.length})`, y);
  drawReportTable(
    doc,
    y + 4,
    ['Date', 'Job', 'Customer', 'Rego', 'Vehicle', 'Status', 'Repair price'],
    vehicleBody(report.vehiclesIn, 'No vehicles received'),
    [37, 99, 235],
    [6],
  );

  y = nextTableStartY(doc, 12);
  y = writeHeading(doc, `Vehicles out (${report.vehiclesOut.length})`, y);
  drawReportTable(
    doc,
    y + 4,
    ['Date', 'Job', 'Customer', 'Rego', 'Vehicle', 'Status', 'Repair price'],
    vehicleBody(report.vehiclesOut, 'No vehicles out'),
    [22, 163, 74],
    [6],
  );
}

function addCompletedClosed(doc: jsPDF, report: WorkshopCustomReport, y: number) {
  const summary = report.summary;
  y = writeHeading(doc, 'Completed & closed jobs', y);
  drawReportTable(
    doc,
    y + 4,
    ['', 'Count', 'Repair total'],
    [
      ['Completed', String(summary.vehiclesCompletedOnly), ''],
      ['Closed', String(summary.vehiclesClosed), ''],
      ['Completed and closed', String(summary.vehiclesCompleted), formatCurrency(summary.vehiclesCompletedRepairTotal)],
    ],
    [79, 70, 229],
    [1, 2],
  );

  y = nextTableStartY(doc, 12);
  y = writeHeading(doc, `Jobs (${report.vehiclesCompleted.length})`, y);
  drawReportTable(
    doc,
    y + 4,
    ['Date', 'Job', 'Customer', 'Rego', 'Vehicle', 'Outcome', 'Repair price'],
    vehicleBody(report.vehiclesCompleted, 'No completed or closed jobs'),
    [79, 70, 229],
    [6],
  );
}

function addAllocatedExpenses(doc: jsPDF, report: WorkshopCustomReport, y: number) {
  const summary = report.summary;
  y = writeHeading(doc, 'Allocated expense report', y);
  drawReportTable(
    doc,
    y + 4,
    ['People', 'Days', 'Hours', 'Allocated salary'],
    [[
      String(summary.labourPeople),
      String(summary.labourDays),
      String(summary.labourHours),
      formatCurrency(summary.allocatedLabourCost),
    ]],
    [180, 83, 9],
    [1, 2, 3],
  );

  y = nextTableStartY(doc, 12);
  y = writeHeading(doc, `Allocated labour (${report.labour.length})`, y);
  drawReportTable(
    doc,
    y + 4,
    ['Employee', 'Code', 'Weeks', 'Days', 'Hours', 'Allocated salary'],
    report.labour.length
      ? report.labour.map((row) => [
          row.name || '—',
          row.code || '—',
          String(row.weekCount),
          String(row.workedDays),
          String(row.hours),
          formatCurrency(row.allocatedSalary || 0),
        ])
      : [['No allocated labour', '—', '—', '—', '—', '—']],
    [180, 83, 9],
    [2, 3, 4, 5],
  );
}

function expenseBody(rows: WorkshopExpenseRow[], emptyLabel: string) {
  if (!rows.length) return [['—', emptyLabel, '—', '—', '—', '—']];
  return rows.map((row) => [
    row.date ? formatDate(row.date) : '—',
    plainLabel(row.category),
    partyLabel(row),
    row.description || '—',
    plainLabel(row.paymentMethod),
    formatCurrency(row.amount || 0),
  ]);
}

function addPaidExpenses(doc: jsPDF, report: WorkshopCustomReport, y: number) {
  y = writeHeading(
    doc,
    `Paid expenses (${report.expensesPaid.length}) · ${formatCurrency(report.summary.otherExpensesPaid)}`,
    y,
  );
  drawReportTable(
    doc,
    y + 4,
    ['Date', 'Category', 'Paid to', 'Description', 'Method', 'Amount'],
    expenseBody(report.expensesPaid, 'No paid expenses'),
    [217, 119, 6],
    [5],
  );
}

function addPayableExpenses(doc: jsPDF, report: WorkshopCustomReport, y: number) {
  y = writeHeading(
    doc,
    `Payable expenses (${report.expensesPayable.length}) · ${formatCurrency(report.summary.otherExpensesPayable)}`,
    y,
  );
  drawReportTable(
    doc,
    y + 4,
    ['Date', 'Category', 'Payable to', 'Description', 'Method', 'Amount'],
    expenseBody(report.expensesPayable, 'No payable expenses'),
    [234, 88, 12],
    [5],
  );
}

function addCollections(doc: jsPDF, report: WorkshopCustomReport, y: number) {
  const summary = report.summary;
  y = writeHeading(
    doc,
    `Collections (${report.collections.length}) · ${formatCurrency(summary.collectionsTotal)}`,
    y,
  );
  drawReportTable(
    doc,
    y + 4,
    ['', 'Amount'],
    [
      ['Cash', formatCurrency(summary.cashCollected)],
      ['Other payments', formatCurrency(summary.otherCollected)],
      ['Total collection', formatCurrency(summary.collectionsTotal)],
    ],
    [13, 148, 136],
    [1],
  );

  y = nextTableStartY(doc, 12);
  drawReportTable(
    doc,
    y,
    ['Date', 'Job / Inv', 'Customer', 'Rego', 'Type', 'Method', 'Amount'],
    report.collections.length
      ? report.collections.map((row) => [
          row.date ? formatDate(row.date) : '—',
          row.jobNumber || '—',
          row.customer || '—',
          row.registrationNo || '—',
          plainLabel(row.collectionType),
          plainLabel(row.paymentMethod),
          formatCurrency(row.amount || 0),
        ])
      : [['—', 'No collections', '—', '—', '—', '—', '—']],
    [13, 148, 136],
    [6],
  );
}

const CUSTOM_REPORT_DRAWERS: Record<
  FinanceCustomReportId,
  (doc: jsPDF, report: WorkshopCustomReport, y: number) => void
> = {
  vehicle_summary: addVehicleSummary,
  completed_closed: addCompletedClosed,
  allocated_expenses: addAllocatedExpenses,
  paid_expenses: addPaidExpenses,
  payable_expenses: addPayableExpenses,
  collections: addCollections,
};

/** One PDF containing every custom finance report the user selected. */
export function downloadFinanceCustomReportsPdf(
  report: WorkshopCustomReport,
  selected: FinanceCustomReportId[],
) {
  const ordered = FINANCE_CUSTOM_REPORTS.map((item) => item.id).filter((id) => selected.includes(id));
  if (!ordered.length) return;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFontSize(16);
  doc.text('Custom finance reports', 14, 16);
  doc.setFontSize(10);
  doc.setTextColor(80);
  doc.text(periodLabel(report.from, report.to), 14, 22);
  doc.setTextColor(0);
  const names = FINANCE_CUSTOM_REPORTS.filter((item) => ordered.includes(item.id)).map((item) => item.label);
  doc.setFontSize(9);
  doc.text(`Included: ${names.join(' · ')}`, 14, 28);

  ordered.forEach((id, index) => {
    const y = index === 0 ? 38 : 16;
    if (index > 0) doc.addPage();
    CUSTOM_REPORT_DRAWERS[id](doc, report, y);
  });

  const fromKey = (report.from || 'all').slice(0, 10);
  const toKey = (report.to || 'all').slice(0, 10);
  savePdf(doc, `finance-custom-reports-${fromKey}-to-${toKey}.pdf`);
}
