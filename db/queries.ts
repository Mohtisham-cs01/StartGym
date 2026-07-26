import { and, asc, desc, eq, gte, lte, lt, notExists, sql, sum, count, like, or } from 'drizzle-orm';
import { db } from './client';
import { members, payments, expenses, freezes } from './schema';
import { addDays, calculatePayableFee, daysBetween, todayStr } from '../utils/feeCalculations';

// Every function here does its filtering/aggregation in SQL (COUNT/SUM/
// GROUP BY/WHERE/BETWEEN/LIMIT) instead of pulling entire tables into JS —
// the old Dashboard/Reports code did `db.select().from(payments)` with no
// WHERE clause at all and summed in a JS useMemo, which stops scaling once a
// gym has more than a few thousand payment rows.

function notFrozenOn(date: string) {
  // A member counts as "not frozen" if no freeze row covers `date`. Correlated
  // against the outer `members` query via the direct column comparison.
  return notExists(
    db.select({ one: sql`1` }).from(freezes).where(
      and(eq(freezes.memberId, members.id), lte(freezes.startDate, date), gte(freezes.endDate, date))
    )
  );
}

// creditBalance is a non-negative "banked pool" toward each member's next
// fee (see utils/feeCalculations.ts planPayment) — it can never be negative,
// so "how much is owed" isn't a column to SUM directly. It only exists for
// members who are actually overdue, and depends on each member's own
// discount (flat vs percent), which isn't simple to replicate correctly as
// a raw SQL CASE expression. Fetching just the (typically small) overdue
// subset and reducing with the same calculatePayableFee() the rest of the
// app uses avoids a second, easy-to-get-subtly-wrong implementation of that
// math in SQL.
async function sumOverdueShortfall(today: string): Promise<number> {
  const overdueMembers = await db.select({
    monthlyFee: members.monthlyFee,
    discountType: members.discountType,
    discountValue: members.discountValue,
    creditBalance: members.creditBalance,
  }).from(members).where(
    and(eq(members.isArchived, false), eq(members.status, 'active'), lt(members.dueDate, today), notFrozenOn(today))
  );
  return overdueMembers.reduce((sum, m) => {
    const payableFee = calculatePayableFee(m.monthlyFee, m.discountType as any, m.discountValue);
    return sum + Math.max(0, payableFee - m.creditBalance);
  }, 0);
}

export interface DashboardStats {
  totalMembers: number;
  activeMembers: number;
  dueToday: number;
  dueTomorrow: number;
  recentCollections: RecentCollection[];
  // Disabled for MVP - Reserved for Future Version:
  // thisMonthIncome, thisMonthExpenses, profit, pendingBalance, trend (expenses)
  overdue: { member: { id: number; name: string; memberCode: string; photoUri: string | null; dueDate: string }; daysOverdue: number }[];
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export async function getDashboardStats(): Promise<DashboardStats> {
  const today = todayStr();
  const tomorrow = addDays(today, 1);

  const [totalRow] = await db.select({ n: count() }).from(members).where(eq(members.isArchived, false));
  const [activeRow] = await db.select({ n: count() }).from(members).where(and(eq(members.isArchived, false), eq(members.status, 'active')));

  const notFrozenToday = notFrozenOn(today);
  const [dueTodayRow] = await db.select({ n: count() }).from(members).where(
    and(eq(members.isArchived, false), eq(members.status, 'active'), eq(members.dueDate, today), notFrozenToday)
  );
  const [dueTomorrowRow] = await db.select({ n: count() }).from(members).where(
    and(eq(members.isArchived, false), eq(members.status, 'active'), eq(members.dueDate, tomorrow), notFrozenOn(tomorrow))
  );

  const overdueRows = await db.select({
    id: members.id, name: members.name, memberCode: members.memberCode, photoUri: members.photoUri, dueDate: members.dueDate,
  }).from(members).where(
    and(eq(members.isArchived, false), eq(members.status, 'active'), lt(members.dueDate, today), notFrozenToday)
  ).orderBy(asc(members.dueDate)).limit(8);

  const recentCollections = await getRecentCollections(5);

  // Disabled for MVP - Reserved for Future Version:
  // Monthly income/expense/profit queries, pendingBalance shortfall, and
  // 6-month trend data removed — only consumed by the commented-out
  // financial hero card and Income vs Expenses chart on the Dashboard.

  return {
    totalMembers: totalRow?.n ?? 0,
    activeMembers: activeRow?.n ?? 0,
    dueToday: dueTodayRow?.n ?? 0,
    dueTomorrow: dueTomorrowRow?.n ?? 0,
    overdue: overdueRows.map((m) => ({ member: m, daysOverdue: daysBetween(m.dueDate, today) })).sort((a, b) => b.daysOverdue - a.daysOverdue),
    recentCollections,
  };
}

export interface ReportsStats {
  monthlyIncome: number;
  monthlyExpenses: number;
  profit: number;
  pendingBalance: number;
  newMembers: number;
  inactiveMembers: number;
  collectedFees: number;
  overdueMembers: number;
  cashFlow: { today: number; week: number; month: number };
}

export async function getReportsStats(): Promise<ReportsStats> {
  const today = todayStr();
  const now = new Date();
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  const lastOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
  const sevenDaysAgo = addDays(today, -6);

  const [incomeRow] = await db.select({ total: sum(payments.amount), n: count() }).from(payments).where(
    and(gte(payments.paymentDate, firstOfMonth), lte(payments.paymentDate, lastOfMonth))
  );
  const [expenseRow] = await db.select({ total: sum(expenses.amount) }).from(expenses).where(
    and(gte(expenses.date, firstOfMonth), lte(expenses.date, lastOfMonth))
  );

  const [newMembersRow] = await db.select({ n: count() }).from(members).where(
    and(gte(members.joinDate, firstOfMonth), lte(members.joinDate, lastOfMonth))
  );
  const [inactiveRow] = await db.select({ n: count() }).from(members).where(
    and(eq(members.isArchived, false), eq(members.status, 'inactive'))
  );
  const [overdueRow] = await db.select({ n: count() }).from(members).where(
    and(eq(members.isArchived, false), eq(members.status, 'active'), lt(members.dueDate, today), notFrozenOn(today))
  );
  const pendingBalance = await sumOverdueShortfall(today);

  const sumRange = async (table: 'payments' | 'expenses', from: string, to: string) => {
    if (table === 'payments') {
      const [row] = await db.select({ total: sum(payments.amount) }).from(payments).where(and(gte(payments.paymentDate, from), lte(payments.paymentDate, to)));
      return Number(row?.total) || 0;
    }
    const [row] = await db.select({ total: sum(expenses.amount) }).from(expenses).where(and(gte(expenses.date, from), lte(expenses.date, to)));
    return Number(row?.total) || 0;
  };

  const [todayIncome, todayExpenses, weekIncome, weekExpenses] = await Promise.all([
    sumRange('payments', today, today),
    sumRange('expenses', today, today),
    sumRange('payments', sevenDaysAgo, today),
    sumRange('expenses', sevenDaysAgo, today),
  ]);

  const monthlyIncome = Number(incomeRow?.total) || 0;
  const monthlyExpenses = Number(expenseRow?.total) || 0;

  return {
    monthlyIncome,
    monthlyExpenses,
    profit: monthlyIncome - monthlyExpenses,
    pendingBalance,
    newMembers: newMembersRow?.n ?? 0,
    inactiveMembers: inactiveRow?.n ?? 0,
    collectedFees: incomeRow?.n ?? 0,
    overdueMembers: overdueRow?.n ?? 0,
    cashFlow: {
      today: todayIncome - todayExpenses,
      week: weekIncome - weekExpenses,
      month: monthlyIncome - monthlyExpenses,
    },
  };
}

export interface RecentCollection {
  id: number;
  memberName: string;
  amount: number;
  paymentTime: string;
}

export async function getRecentCollections(limit: number = 5): Promise<RecentCollection[]> {
  const today = todayStr();
  const rows = await db.select({
    id: payments.id,
    memberName: payments.memberNameAtPayment,
    amount: payments.amount,
    paymentTime: payments.createdAt,
  }).from(payments)
    .where(eq(payments.paymentDate, today))
    .orderBy(desc(payments.id))
    .limit(limit);
  return rows;
}

export type DateFilter = 'today' | 'yesterday' | 'this_week' | 'this_month' | 'custom';

export interface PaymentHistoryResult {
  totalAmount: number;
  payments: {
    id: number;
    paymentDate: string;
    memberName: string;
    memberCode: string | null;
    amount: number;
    paymentMethod: string;
    receiptNumber: string;
  }[];
}

export async function getPaymentHistory(
  dateFilter: DateFilter,
  startDate?: string,
  endDate?: string,
  searchQuery: string = ''
): Promise<PaymentHistoryResult> {
  const today = todayStr();
  let fromDate = today;
  let toDate = today;

  if (dateFilter === 'yesterday') {
    fromDate = addDays(today, -1);
    toDate = fromDate;
  } else if (dateFilter === 'this_week') {
    fromDate = addDays(today, -6); // Rolling last 7 days including today
  } else if (dateFilter === 'this_month') {
    fromDate = `${today.slice(0, 7)}-01`;
    const now = new Date();
    toDate = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
  } else if (dateFilter === 'custom' && startDate && endDate) {
    fromDate = startDate;
    toDate = endDate;
  }

  const conditions: any[] = [
    gte(payments.paymentDate, fromDate),
    lte(payments.paymentDate, toDate),
  ];

  if (searchQuery.trim().length > 0) {
    const q = `%${searchQuery.trim()}%`;
    conditions.push(
      or(
        like(payments.memberNameAtPayment, q),
        like(payments.receiptNumber, q)
      )
    );
  }

  const rows = await db.select({
    id: payments.id,
    paymentDate: payments.paymentDate,
    memberName: payments.memberNameAtPayment,
    memberId: payments.memberId,
    amount: payments.amount,
    paymentMethod: payments.paymentMethod,
    receiptNumber: payments.receiptNumber,
  }).from(payments)
    .where(and(...conditions))
    .orderBy(desc(payments.paymentDate), desc(payments.id));

  // We need member codes which requires a join, but SQLite join is easy in drizzle.
  // Wait, let's just do a left join with members to get memberCode.
  // Since we already fetched, let's re-write the query slightly better or just fetch members separately.
  // Actually, let's just use an inner or left join.
  const joinedRows = await db.select({
    id: payments.id,
    paymentDate: payments.paymentDate,
    memberName: payments.memberNameAtPayment,
    memberCode: members.memberCode,
    amount: payments.amount,
    paymentMethod: payments.paymentMethod,
    receiptNumber: payments.receiptNumber,
  }).from(payments)
    .leftJoin(members, eq(payments.memberId, members.id))
    .where(and(...conditions))
    .orderBy(desc(payments.paymentDate), desc(payments.id));

  const totalAmount = joinedRows.reduce((sum, r) => sum + r.amount, 0);

  return { totalAmount, payments: joinedRows };
}
