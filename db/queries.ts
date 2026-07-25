import { and, asc, eq, gte, lte, lt, notExists, sql, sum, count } from 'drizzle-orm';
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
  dueThisWeek: number;
  thisMonthIncome: number;
  thisMonthExpenses: number;
  profit: number;
  pendingBalance: number;
  overdue: { member: { id: number; name: string; memberCode: string; photoUri: string | null; dueDate: string }; daysOverdue: number }[];
  trend: { labels: string[]; income: number[]; expenses: number[] };
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export async function getDashboardStats(): Promise<DashboardStats> {
  const today = todayStr();
  const weekFromNow = addDays(today, 7);

  const firstOfMonth = `${today.slice(0, 7)}-01`;
  const now = new Date();
  const lastOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1).toISOString().split('T')[0];

  const [totalRow] = await db.select({ n: count() }).from(members).where(eq(members.isArchived, false));
  const [activeRow] = await db.select({ n: count() }).from(members).where(and(eq(members.isArchived, false), eq(members.status, 'active')));

  const notFrozenToday = notFrozenOn(today);
  const [dueTodayRow] = await db.select({ n: count() }).from(members).where(
    and(eq(members.isArchived, false), eq(members.status, 'active'), eq(members.dueDate, today), notFrozenToday)
  );
  const [dueWeekRow] = await db.select({ n: count() }).from(members).where(
    and(eq(members.isArchived, false), eq(members.status, 'active'), gte(members.dueDate, today), lte(members.dueDate, weekFromNow), notFrozenToday)
  );

  const overdueRows = await db.select({
    id: members.id, name: members.name, memberCode: members.memberCode, photoUri: members.photoUri, dueDate: members.dueDate,
  }).from(members).where(
    and(eq(members.isArchived, false), eq(members.status, 'active'), lt(members.dueDate, today), notFrozenToday)
  ).orderBy(asc(members.dueDate)).limit(8);

  const [incomeRow] = await db.select({ total: sum(payments.amount) }).from(payments).where(
    and(gte(payments.paymentDate, firstOfMonth), lte(payments.paymentDate, lastOfMonth))
  );
  const [expenseRow] = await db.select({ total: sum(expenses.amount) }).from(expenses).where(
    and(gte(expenses.date, firstOfMonth), lte(expenses.date, lastOfMonth))
  );

  const pendingBalance = await sumOverdueShortfall(today);

  // Must group by the same expression used in the select list, not the JS
  // result key — drizzle's `{ ym: sql\`...\` }` only names the field in the
  // mapped JS result, it does not emit `AS ym` in the generated SQL, so
  // `.groupBy(sql\`ym\`)` fails at the database with "no such column: ym".
  const paymentMonthExpr = sql<string>`strftime('%Y-%m', ${payments.paymentDate})`;
  const expenseMonthExpr = sql<string>`strftime('%Y-%m', ${expenses.date})`;

  const incomeByMonth = await db.select({
    ym: paymentMonthExpr,
    total: sum(payments.amount),
  }).from(payments).where(gte(payments.paymentDate, sixMonthsAgo)).groupBy(paymentMonthExpr);

  const expensesByMonth = await db.select({
    ym: expenseMonthExpr,
    total: sum(expenses.amount),
  }).from(expenses).where(gte(expenses.date, sixMonthsAgo)).groupBy(expenseMonthExpr);

  const incomeMap = new Map(incomeByMonth.map((r) => [r.ym, Number(r.total) || 0]));
  const expenseMap = new Map(expensesByMonth.map((r) => [r.ym, Number(r.total) || 0]));

  const labels: string[] = [];
  const trendIncome: number[] = [];
  const trendExpenses: number[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    labels.push(MONTH_ABBR[d.getMonth()]);
    trendIncome.push(incomeMap.get(ym) ?? 0);
    trendExpenses.push(expenseMap.get(ym) ?? 0);
  }

  const thisMonthIncome = Number(incomeRow?.total) || 0;
  const thisMonthExpenses = Number(expenseRow?.total) || 0;

  return {
    totalMembers: totalRow?.n ?? 0,
    activeMembers: activeRow?.n ?? 0,
    dueToday: dueTodayRow?.n ?? 0,
    dueThisWeek: dueWeekRow?.n ?? 0,
    thisMonthIncome,
    thisMonthExpenses,
    profit: thisMonthIncome - thisMonthExpenses,
    pendingBalance,
    overdue: overdueRows.map((m) => ({ member: m, daysOverdue: daysBetween(m.dueDate, today) })).sort((a, b) => b.daysOverdue - a.daysOverdue),
    trend: { labels, income: trendIncome, expenses: trendExpenses },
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
