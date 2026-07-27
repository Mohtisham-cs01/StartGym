import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Linking } from 'react-native';
import { formatCurrency, addMonths, addDays } from './feeCalculations';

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
  const nextDue = addMonths(data.coveredFrom, data.monthsPaid);
  const periodEnd = addDays(nextDue, -1);
  
  const formatDate = (dStr: string) => {
    const d = new Date(dStr);
    return `${d.getDate()} ${d.toLocaleString('en', { month: 'short' })} ${d.getFullYear()}`;
  };

  const periodLabel = `${formatDate(data.coveredFrom)} → ${formatDate(periodEnd)}`;
  const nextDueLabel = formatDate(nextDue);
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
      ${row('Billing Period', periodLabel)}
      ${row('Next Due', nextDueLabel)}
      ${row('Payment Type', data.paymentType)}
      ${row('Method', data.paymentMethod)}
      ${row('Balance', balanceLabel)}
      ${row('Date', data.paymentDate)}
      <hr style="border:none; border-top:1px dashed #999;" />
      <div style="text-align:center; margin-top:16px; font-weight:700;">Thank You</div>
    </body>
  </html>`;
}

// Shared by every export path below so the PDF itself (page size, layout)
// only has one implementation to keep in sync with buildReceiptHtml.
async function generateReceiptPdfUri(data: ReceiptData, size: ReceiptSize): Promise<string> {
  const html = buildReceiptHtml(data, size);

  const options: any = { html };
  if (size === 'thermal58') {
    options.width = 164;
    options.height = 320;
  } else if (size === 'thermal80') {
    options.width = 240;
    options.height = 380;
  }

  const { uri } = await Print.printToFileAsync(options);
  return uri;
}

export async function shareReceiptPdf(data: ReceiptData, size: ReceiptSize = 'thermal80') {
  const uri = await generateReceiptPdfUri(data, size);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Receipt ${data.receiptNumber}` });
  }
  return uri;
}

// Thrown for the two known, expected failure modes of shareReceiptViaWhatsApp
// (missing phone number / WhatsApp not installed) so callers can show its
// message directly in a friendly dialog instead of a generic error.
export class WhatsAppShareError extends Error {}

// Cleans a raw phone number to WhatsApp's expected digits-only format,
// prepending Pakistan's country code in place of a leading 0.
// e.g. "0300-1234567" -> "923001234567"
function toWhatsAppPhone(phone: string): string {
  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('0')) cleaned = '92' + cleaned.slice(1);
  return cleaned;
}

function buildWhatsAppReceiptMessage(memberName: string): string {
  return `Assalam-o-Alaikum ${memberName},\nThank you for your payment.\nYour fee receipt is attached.`;
}

// Generates the PDF receipt and opens WhatsApp directly to the member's own
// phone number (never the gym's own WhatsApp number — that one is
// informational only) with a prefilled thank-you message, then hands the PDF
// to the share sheet so the owner can attach it to the same chat in one more
// tap. WhatsApp's public deep-link API has no way to attach a file and set
// message text in a single share, so this is a two-step flow: open the chat
// with the message ready, then share the file.
export async function shareReceiptViaWhatsApp(data: ReceiptData, size: ReceiptSize = 'thermal80', memberPhone: string) {
  if (!memberPhone || !memberPhone.trim()) {
    throw new WhatsAppShareError('Member phone number is missing.');
  }

  const cleanedPhone = toWhatsAppPhone(memberPhone);
  const message = buildWhatsAppReceiptMessage(data.memberName);
  const waUrl = `whatsapp://send?phone=${cleanedPhone}&text=${encodeURIComponent(message)}`;

  const canOpen = await Linking.canOpenURL(waUrl);
  if (!canOpen) {
    throw new WhatsAppShareError('WhatsApp is not installed.');
  }

  const uri = await generateReceiptPdfUri(data, size);

  await Linking.openURL(waUrl);
  // Small delay so WhatsApp has time to come to foreground before the
  // share sheet appears on top of it — feels natural on both platforms.
  await new Promise((r) => setTimeout(r, 800));

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Receipt ${data.receiptNumber}` });
  }

  return uri;
}

export async function printReceipt(data: ReceiptData, size: ReceiptSize = 'thermal80') {
  const html = buildReceiptHtml(data, size);
  await Print.printAsync({ html });
}
