import { db } from './client';
import { members, settings } from './schema';
import { desc, eq } from 'drizzle-orm';

// Accepts either the top-level `db` or a `tx` handed in by db.transaction() —
// both expose the same synchronous query-builder API.
type TransactionClient = Parameters<Parameters<typeof db.transaction>[0]>[0];
type DbOrTx = typeof db | TransactionClient;

// Generates the next sequential visible member code, e.g. GYM-0001, GYM-0002...
// Always derived from the highest existing code rather than a counter, so it
// stays correct even if a member is archived/deleted.
export async function generateMemberCode(): Promise<string> {
  const settingsRows = await db.select().from(settings).limit(1);
  const prefix = settingsRows[0]?.receiptPrefix || 'GYM';

  const last = await db.select({ memberCode: members.memberCode }).from(members).orderBy(desc(members.id)).limit(1);
  let nextNumber = 1;
  if (last.length > 0) {
    const match = last[0].memberCode.match(/(\d+)$/);
    if (match) nextNumber = parseInt(match[1], 10) + 1;
  }
  return `${prefix}-${String(nextNumber).padStart(4, '0')}`;
}

// Generates the next sequential receipt number, e.g. GYM-000124, and persists
// the counter on the settings row so numbering survives across sessions.
export async function generateReceiptNumber(): Promise<string> {
  const settingsRows = await db.select().from(settings).limit(1);
  const row = settingsRows[0];
  const prefix = row?.receiptPrefix || 'GYM';
  const nextNumber = (row?.lastReceiptNumber ?? 0) + 1;

  if (row) {
    await db.update(settings).set({ lastReceiptNumber: nextNumber }).where(eq(settings.id, row.id));
  }

  return `${prefix}-${String(nextNumber).padStart(6, '0')}`;
}

// Synchronous variant for use inside db.transaction() callbacks, which run
// as a single blocking SQLite transaction — awaiting a query builder there
// would let the transaction commit before the awaited write actually runs
// (see PaymentActions.collectFee), so writes inside a transaction must use
// the sync .get()/.run() terminal methods instead of await.
export function generateReceiptNumberSync(tx: DbOrTx): string {
  const row = tx.select().from(settings).limit(1).get();
  const prefix = row?.receiptPrefix || 'GYM';
  const nextNumber = (row?.lastReceiptNumber ?? 0) + 1;

  if (row) {
    tx.update(settings).set({ lastReceiptNumber: nextNumber }).where(eq(settings.id, row.id)).run();
  }

  return `${prefix}-${String(nextNumber).padStart(6, '0')}`;
}
