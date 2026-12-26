import { AuditLog } from '../models/AuditLog';

export async function recordAudit(params: {
  actorId: string;
  actorRole: 'user' | 'admin';
  action: string;
  targetType: string;
  targetId?: string;
  summary: string;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await AuditLog.create(params);
  } catch (err) {
    console.error('[AUDIT] Failed to record audit log:', err);
  }
}
