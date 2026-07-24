import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { db } from '../db/client';
import { members, payments, expenses, expenseCategories } from '../db/schema';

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
  const csv = toCsv(rows);
  return writeAndShare(`members-${Date.now()}.csv`, csv);
}

export async function exportPaymentsCsv() {
  const rows = await db.select().from(payments);
  const csv = toCsv(rows);
  return writeAndShare(`payments-${Date.now()}.csv`, csv);
}

export async function exportExpensesCsv() {
  const rows = await db.select().from(expenses);
  const categories = await db.select().from(expenseCategories);
  const nameById = new Map(categories.map((c) => [c.id, c.name]));
  const withCategory = rows.map((r) => ({ ...r, categoryName: nameById.get(r.categoryId) || '' }));
  const csv = toCsv(withCategory);
  return writeAndShare(`expenses-${Date.now()}.csv`, csv);
}
