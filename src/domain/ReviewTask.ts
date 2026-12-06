import type { LandRecordData } from './LandRecord';

export type ReviewPriority = 'High' | 'Medium' | 'Low';

export interface ReviewTaskData {
  queueId: string;
  recordId: string;
  priority: ReviewPriority;
  queuedAt: string;
  assignedOfficer: string;
  flagSummary: string;
}

/**
 * ReviewTask & ReviewQueue classes matching the Class Diagram (FR-4 & FR-5).
 */
export class ReviewTask implements ReviewTaskData {
  readonly queueId: string;
  readonly recordId: string;
  readonly priority: ReviewPriority;
  readonly queuedAt: string;
  assignedOfficer: string;
  readonly flagSummary: string;

  constructor(data: ReviewTaskData) {
    this.queueId = data.queueId;
    this.recordId = data.recordId;
    this.priority = data.priority;
    this.queuedAt = data.queuedAt;
    this.assignedOfficer = data.assignedOfficer;
    this.flagSummary = data.flagSummary;
  }
}

export class ReviewQueue {
  static buildFromRecords(
    records: LandRecordData[],
    defaultOfficer = 'Priya Nair (Tahsildar / Revenue Officer)'
  ): ReviewTask[] {
    return records
      .filter((r) => r.recordStatus === 'PendingManualReview')
      .map((r, idx) => {
        const failCount = r.validationResults.filter((v) => v.status === 'Fail').length;
        const warnCount = r.validationResults.filter((v) => v.status === 'Warning').length;
        const priority: ReviewPriority =
          failCount >= 2 || r.overallConfidence < 75
            ? 'High'
            : failCount === 1
              ? 'Medium'
              : 'Low';

        const topFlag =
          r.validationResults.find((v) => v.status === 'Fail')?.ruleName ??
          r.validationResults.find((v) => v.status === 'Warning')?.ruleName ??
          'Manual verification required';

        return new ReviewTask({
          queueId: `RQ-${String(idx + 101)}`,
          recordId: r.recordId,
          priority,
          queuedAt: r.updatedAt,
          assignedOfficer: defaultOfficer,
          flagSummary: `${failCount} Fail, ${warnCount} Warning — ${topFlag}`,
        });
      })
      .sort((a, b) => {
        const rank: Record<ReviewPriority, number> = { High: 0, Medium: 1, Low: 2 };
        return rank[a.priority] - rank[b.priority];
      });
  }
}
