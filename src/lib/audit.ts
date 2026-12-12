import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";

export async function writeAuditLog(params: {
  actorUserId: string | null;
  hospitalId?: string | null;
  entityType:
    | "USER"
    | "HOSPITAL"
    | "MEMBERSHIP"
    | "PATIENT"
    | "ATTACHMENT"
    | "INTEGRATION";
  entityId: string;
  action: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    const db = getDb();
    await db.insert(auditLogs).values({
      actorUserId: params.actorUserId,
      hospitalId: params.hospitalId ?? null,
      entityType: params.entityType,
      entityId: params.entityId,
      action: params.action,
      details: params.details ?? {},
    });
  } catch (err) {
    console.error("Audit log write failed:", err);
  }
}
