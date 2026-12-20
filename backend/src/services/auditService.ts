import { ClientSession, Types } from 'mongoose';
import { UserRole } from '../constants/domain';
import { AuditAction, AuditEntityType, AuditLog } from '../models/AuditLog';

interface RecordAuditInput {
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string | Types.ObjectId;
  actor: {
    id: string;
    name: string;
    role: UserRole;
  };
  before?: unknown;
  after?: unknown;
  details?: string;
  session?: ClientSession | null;
}

export async function recordAuditLog(input: RecordAuditInput): Promise<void> {
  const doc = {
    action: input.action,
    entityType: input.entityType,
    entityId: String(input.entityId),
    actorId: new Types.ObjectId(input.actor.id),
    actorName: input.actor.name,
    actorRole: input.actor.role,
    before: input.before ?? null,
    after: input.after ?? null,
    details: input.details ?? '',
  };

  if (input.session) {
    await AuditLog.create([doc], { session: input.session });
  } else {
    await AuditLog.create(doc);
  }
}
