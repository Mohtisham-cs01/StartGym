import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { db } from '../db/client';
import { members, payments, expenses, expenseCategories } from '../db/schema';
import { fromMinorUnits } from './feeCalculations';

function toCsv(rows: Record<string, any>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escape = (v: any) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escape(row[h])).join(','));
  }
  return lines.join('\n');
}

async function writeAndShare(filename: string, csv: string) {
  const uri = FileSystem.documentDirectory + filename;
  await FileSystem.writeAsStringAsync(uri, csv, { encoding: FileSystem.EncodingType.UTF8 });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: filename });
  }
  return uri;
}

export async function exportMembersCsv() {
  const rows = await db.select().from(members);
  // Money columns are stored as integer minor units (paisa) — export as
  // decimal rupees so the CSV is human-readable in Excel/Sheets. discountValue
  // is only money when discountType is 'flat'; for 'percent' it's already a
  // plain 0-100 number and must not be scaled.
  const displayRows = rows.map((r) => ({
    ...r,
    monthlyFee: fromMinorUnits(r.monthlyFee),
    discountValue: r.discountType === 'percent' ? r.discountValue : fromMinorUnits(r.discountValue),
    creditBalance: fromMinorUnits(r.creditBalance),
  }));
  const csv = toCsv(displayRows);
  return writeAndShare(`members-${Date.now()}.csv`, csv);
}

export async function exportPaymentsCsv() {
  const rows = await db.select().from(payments);
  const displayRows = rows.map((r) => ({
    ...r,
    amount: fromMinorUnits(r.amount),
    balanceBefore: fromMinorUnits(r.balanceBefore),
    balanceAfter: fromMinorUnits(r.balanceAfter),
    feeAtPayment: fromMinorUnits(r.feeAtPayment),
    // discountAtPayment has no discountType-at-payment snapshot, so unlike
    // the other columns here we can't tell whether a given historical row
    // was a flat (money) or percent discount — scaling it as money would be
    // wrong for percent rows (e.g. rendering "15%" as "0.15"). Left as the
    // raw stored number rather than guessing.
    discountAtPayment: r.discountAtPayment,
  }));
  const csv = toCsv(displayRows);
  return writeAndShare(`payments-${Date.now()}.csv`, csv);
}

export async function exportExpensesCsv() {
  const rows = await db.select().from(expenses);
  const categories = await db.select().from(expenseCategories);
  const nameById = new Map(categories.map((c) => [c.id, c.name]));
  const withCategory = rows.map((r) => ({ ...r, amount: fromMinorUnits(r.amount), categoryName: nameById.get(r.categoryId) || '' }));
  const csv = toCsv(withCategory);
  return writeAndShare(`expenses-${Date.now()}.csv`, csv);
}
