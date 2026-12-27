import ExcelJS from 'exceljs';
import { formatJalali } from '../../common/jalali';

/** Build an .xlsx buffer from rows. Column keys are taken from `columns`. */
export async function buildXlsx(
  sheetName: string,
  columns: Array<{ header: string; key: string; width?: number }>,
  rows: Array<Record<string, unknown>>,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Almas Akhavan';
  const ws = wb.addWorksheet(sheetName.slice(0, 31));
  ws.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 18 }));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ rightToLeft: true }];
  for (const row of rows) {
    const clean: Record<string, unknown> = {};
    for (const c of columns) {
      const v = row[c.key];
      clean[c.key] = typeof v === 'bigint' ? Number(v) : v instanceof Date ? formatJalali(v) : (v ?? '');
    }
    ws.addRow(clean);
  }
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

export function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] ?? ch));
}
export const faNum = (v: bigint | number): string => Number(v).toLocaleString('fa-IR');

/**
 * Printable invoice/order HTML (RTL, A4). PDF approach: browser print-to-PDF of this
 * document (see README) — no headless-Chrome dependency in the API image.
 */
export function printableHtml(input: {
  title: string;
  number: string;
  date: Date;
  storeName: string;
  storePhone?: string;
  storeAddress?: string;
  customerName?: string;
  customerMobile?: string;
  customerAddress?: string;
  items: Array<{ description: string; quantity: number; unitPrice: bigint; lineTotal: bigint }>;
  subtotal: bigint;
  discount?: bigint;
  shipping?: bigint;
  total: bigint;
  footer?: string;
  showPhone?: boolean;
  showAddress?: boolean;
}): string {
  const rows = input.items.map((it, i) => `<tr><td>${i + 1}</td><td>${esc(it.description)}</td><td>${faNum(it.quantity)}</td><td>${faNum(it.unitPrice)}</td><td>${faNum(it.lineTotal)}</td></tr>`).join('');
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>${esc(input.title)} ${esc(input.number)}</title>
<style>body{font-family:Tahoma,Arial,sans-serif;margin:24px;color:#222}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #ccc;padding:8px;text-align:right}th{background:#f3f3f3}.head{display:flex;justify-content:space-between}.total{font-weight:bold;font-size:18px}@media print{button{display:none}}</style></head>
<body><div class="head"><div><h1>${esc(input.storeName)}</h1>${input.showAddress !== false && input.storeAddress ? `<p>${esc(input.storeAddress)}</p>` : ''}${input.showPhone !== false && input.storePhone ? `<p>${esc(input.storePhone)}</p>` : ''}</div>
<div><h2>${esc(input.title)}</h2><p>شماره: ${esc(input.number)}</p><p>تاریخ: ${formatJalali(input.date)}</p></div></div>
${input.customerName ? `<p>مشتری: ${esc(input.customerName)} ${input.customerMobile ? `— ${esc(input.customerMobile)}` : ''}</p>` : ''}
${input.customerAddress ? `<p>نشانی: ${esc(input.customerAddress)}</p>` : ''}
<table><thead><tr><th>#</th><th>شرح</th><th>تعداد</th><th>قیمت واحد (تومان)</th><th>جمع (تومان)</th></tr></thead><tbody>${rows}</tbody></table>
<p>جمع جزء: ${faNum(input.subtotal)} تومان</p>
${input.discount ? `<p>تخفیف: ${faNum(input.discount)} تومان</p>` : ''}
${input.shipping ? `<p>هزینه ارسال: ${faNum(input.shipping)} تومان</p>` : ''}
<p class="total">قابل پرداخت: ${faNum(input.total)} تومان</p>
${input.footer ? `<p>${esc(input.footer)}</p>` : ''}
<button onclick="window.print()">چاپ / ذخیره PDF</button></body></html>`;
}
