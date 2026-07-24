import { db } from './client';
import { activityLogs } from './schema';

export type ActivityAction =
  | 'member_added'
  | 'member_updated'
  | 'member_archived'
  | 'member_unarchived'
  | 'member_frozen'
  | 'fee_collected'
  | 'expense_added'
  | 'expense_updated'
  | 'expense_deleted'
  | 'backup_created'
  | 'restore_performed';

export async function logActivity(
  action: ActivityAction,
  description: string,
  entityType?: string,
  entityId?: number
) {
  try {
    await db.insert(activityLogs).values({
      action,
      description,
      entityType: entityType ?? null,
      entityId: entityId ?? null,
    });
  } catch (error) {
    console.error('Failed to log activity:', error);
  }
}
