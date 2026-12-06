import type {
  DocumentPreviewInfo,
  ExtractedLandAttributes,
  FieldConfidenceMap,
  GISCheckSummary,
  ParcelMetadata,
  RecordStatus,
  ResolutionTag,
  RuleCheckResult,
} from './types';

export interface LandRecordData {
  recordId: string;
  document: DocumentPreviewInfo;
  metadata: ParcelMetadata;
  rawExtracted: ExtractedLandAttributes;
  currentData: ExtractedLandAttributes;
  fieldConfidences: FieldConfidenceMap;
  overallConfidence: number;
  validationResults: RuleCheckResult[];
  gisSummary: GISCheckSummary;
  matchedParcelId?: string;
  recordStatus: RecordStatus;
  resolutionTag: ResolutionTag;
  createdAt: string;
  updatedAt: string;
  uploadedBy: string;
  reviewedBy?: string;
  reviewNotes?: string;
}

const VALID_TRANSITIONS: Record<RecordStatus, RecordStatus[]> = {
  Uploaded: ['ExtractingText', 'Validating', 'Rejected'],
  ExtractingText: ['ExtractingEntities', 'PendingManualReview', 'Rejected'],
  ExtractingEntities: ['Validating', 'PendingManualReview'],
  Validating: ['Verified', 'PendingManualReview', 'Rejected'],
  PendingManualReview: ['Verified', 'Rejected', 'Validating'],
  Verified: ['PendingManualReview'],
  Rejected: ['Uploaded'],
};

/**
 * LandRecord entity matching the Class Diagram & State Machine Diagram.
 * Preserves rawExtracted alongside currentData and enforces valid status transitions.
 */
export class LandRecord implements LandRecordData {
  readonly recordId: string;
  readonly document: DocumentPreviewInfo;
  metadata: ParcelMetadata;
  readonly rawExtracted: ExtractedLandAttributes;
  currentData: ExtractedLandAttributes;
  fieldConfidences: FieldConfidenceMap;
  overallConfidence: number;
  validationResults: RuleCheckResult[];
  gisSummary: GISCheckSummary;
  matchedParcelId?: string;
  recordStatus: RecordStatus;
  resolutionTag: ResolutionTag;
  readonly createdAt: string;
  updatedAt: string;
  uploadedBy: string;
  reviewedBy?: string;
  reviewNotes?: string;

  constructor(data: LandRecordData) {
    this.recordId = data.recordId;
    this.document = data.document;
    this.metadata = data.metadata;
    this.rawExtracted = { ...data.rawExtracted };
    this.currentData = { ...data.currentData };
    this.fieldConfidences = { ...data.fieldConfidences };
    this.overallConfidence = data.overallConfidence;
    this.validationResults = [...data.validationResults];
    this.gisSummary = { ...data.gisSummary };
    this.matchedParcelId = data.matchedParcelId;
    this.recordStatus = data.recordStatus;
    this.resolutionTag = data.resolutionTag;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
    this.uploadedBy = data.uploadedBy;
    this.reviewedBy = data.reviewedBy;
    this.reviewNotes = data.reviewNotes;
  }

  canTransitionTo(next: RecordStatus): boolean {
    if (this.recordStatus === next) return true;
    return VALID_TRANSITIONS[this.recordStatus]?.includes(next) ?? false;
  }

  transitionTo(next: RecordStatus): void {
    if (!this.canTransitionTo(next)) {
      throw new Error(`Invalid state transition: ${this.recordStatus} -> ${next}`);
    }
    this.recordStatus = next;
    this.updatedAt = new Date().toISOString();
  }

  getChangedFields(): string[] {
    const diffs: string[] = [];
    (Object.keys(this.rawExtracted) as (keyof ExtractedLandAttributes)[]).forEach((key) => {
      if (String(this.rawExtracted[key]) !== String(this.currentData[key])) {
        diffs.push(key);
      }
    });
    return diffs;
  }

  toJSON(): LandRecordData {
    return {
      recordId: this.recordId,
      document: this.document,
      metadata: this.metadata,
      rawExtracted: this.rawExtracted,
      currentData: this.currentData,
      fieldConfidences: this.fieldConfidences,
      overallConfidence: this.overallConfidence,
      validationResults: this.validationResults,
      gisSummary: this.gisSummary,
      matchedParcelId: this.matchedParcelId,
      recordStatus: this.recordStatus,
      resolutionTag: this.resolutionTag,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      uploadedBy: this.uploadedBy,
      reviewedBy: this.reviewedBy,
      reviewNotes: this.reviewNotes,
    };
  }
}
