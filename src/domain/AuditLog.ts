import type { AuditAction, RecordStatus, UserRole } from './types';

export interface AuditEntryData {
  logId: string;
  recordId: string;
  surveyHissaId: string;
  action: AuditAction;
  actorName: string;
  actorRole: UserRole | 'System';
  timestamp: string;
  reason: string;
  fromStatus?: RecordStatus;
  toStatus?: RecordStatus;
  changedFields?: string[];
}

/**
 * Immutable audit trail entry matching the AuditLog entity in the Class Diagram (FR-6).
 */
export class AuditEntry implements AuditEntryData {
  readonly logId: string;
  readonly recordId: string;
  readonly surveyHissaId: string;
  readonly action: AuditAction;
  readonly actorName: string;
  readonly actorRole: UserRole | 'System';
  readonly timestamp: string;
  readonly reason: string;
  readonly fromStatus?: RecordStatus;
  readonly toStatus?: RecordStatus;
  readonly changedFields?: string[];

  constructor(data: AuditEntryData) {
    this.logId = data.logId;
    this.recordId = data.recordId;
    this.surveyHissaId = data.surveyHissaId;
    this.action = data.action;
    this.actorName = data.actorName;
    this.actorRole = data.actorRole;
    this.timestamp = data.timestamp;
    this.reason = data.reason;
    this.fromStatus = data.fromStatus;
    this.toStatus = data.toStatus;
    this.changedFields = data.changedFields;
  }
}

export class AuditLog {
  private entries: AuditEntry[];

  constructor(initialEntries: AuditEntryData[] = []) {
    this.entries = initialEntries.map((e) => new AuditEntry(e));
  }

  recordAction(params: Omit<AuditEntryData, 'logId' | 'timestamp'> & { timestamp?: string }): AuditEntry {
    const entry = new AuditEntry({
      ...params,
      logId: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      timestamp: params.timestamp ?? new Date().toISOString(),
    });
    this.entries = [entry, ...this.entries];
    return entry;
  }

  getHistory(recordId: string): AuditEntry[] {
    return this.entries
      .filter((e) => e.recordId === recordId)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }

  getAllEntries(): AuditEntry[] {
    return [...this.entries].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  serialize(): AuditEntryData[] {
    return this.entries.map((e) => ({ ...e }));
  }
}
