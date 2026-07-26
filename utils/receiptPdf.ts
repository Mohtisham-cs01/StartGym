import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { formatCurrency, monthsCoveredLabel } from './feeCalculations';

export type ReceiptSize = 'a4' | 'thermal58' | 'thermal80';

export interface ReceiptData {
  gymName: string;
  receiptNumber: string;
  memberName: string;
  /** Integer minor units (paisa). */
  amount: number;
  /** Integer minor units (paisa) — money handed back instead of banked, 0 if none. */
  changeGiven?: number;
  monthsPaid: number;
  coveredFrom: string;
  paymentMethod: string;
  paymentType: string;
  /** Integer minor units (paisa). */
  balanceAfter: number;
  paymentDate: string;
  currency: string;
}

function pageSetup(size: ReceiptSize) {
  if (size === 'thermal58') return { widthMm: 58, fontSize: 11 };
  if (size === 'thermal80') return { widthMm: 80, fontSize: 12 };
  return { widthMm: 210, fontSize: 14 };
}

export function buildReceiptHtml(data: ReceiptData, size: ReceiptSize = 'a4'): string {
  const { widthMm, fontSize } = pageSetup(size);
  const period = monthsCoveredLabel(data.coveredFrom, data.monthsPaid);
  const balanceLabel = data.balanceAfter > 0 ? `Due: ${formatCurrency(data.balanceAfter, data.currency)}` : data.balanceAfter < 0 ? `Credit: ${formatCurrency(-data.balanceAfter, data.currency)}` : '0';

  const row = (label: string, value: string) => `
    <div style="display:flex; justify-content:space-between; margin:6px 0;">
      <span style="color:#666;">${label}</span>
      <span style="font-weight:700;">${value}</span>
    </div>`;

  return `
  <html>
    <head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
    <body style="font-family: -apple-system, Helvetica, Arial, sans-serif; font-size:${fontSize}px; width:${widthMm}mm; margin:0 auto; padding:16px; color:#111;">
      <div style="text-align:center; margin-bottom:16px;">
        <div style="font-size:${fontSize + 6}px; font-weight:900;">${data.gymName}</div>
      </div>
      <hr style="border:none; border-top:1px dashed #999;" />
      ${row('Receipt No.', data.receiptNumber)}
      ${row('Member', data.memberName)}
      ${row('Received', formatCurrency(data.amount, data.currency))}
      ${data.changeGiven ? row('Change Returned', formatCurrency(data.changeGiven, data.currency)) : ''}
      ${row('For', period)}
      ${row('Payment', data.paymentMethod)}
      ${row('Type', data.paymentType)}
      ${row('Balance', balanceLabel)}
      ${row('Date', data.paymentDate)}
      <hr style="border:none; border-top:1px dashed #999;" />
      <div style="text-align:center; margin-top:16px; font-weight:700;">Thank You</div>
    </body>
  </html>`;
}

export async function shareReceiptPdf(data: ReceiptData, size: ReceiptSize = 'a4') {
  const html = buildReceiptHtml(data, size);
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Receipt ${data.receiptNumber}` });
  }
  return uri;
}

export async function printReceipt(data: ReceiptData, size: ReceiptSize = 'a4') {
  const html = buildReceiptHtml(data, size);
  await Print.printAsync({ html });
}
