import { db } from '../db/client';
import { members } from '../db/schema';
import { eq, inArray } from 'drizzle-orm';
import { todayStr, addDays } from '../utils/feeCalculations';

async function run() {
  const today = todayStr();
  
  // Set Ali Khan (-10)
  await db.update(members).set({ dueDate: addDays(today, -10) }).where(eq(members.memberCode, 'MEM-001')).run();
  
  // Set Bilal Qureshi (-20)
  await db.update(members).set({ dueDate: addDays(today, -20) }).where(eq(members.memberCode, 'MEM-007')).run();
  
  console.log("Updated Ali and Bilal to be overdue. There should now be exactly 5 overdue members.");
}

run().catch(console.error);
