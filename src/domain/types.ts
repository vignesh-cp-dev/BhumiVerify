export type RecordStatus =
  | 'Uploaded'
  | 'ExtractingText'
  | 'ExtractingEntities'
  | 'Validating'
  | 'PendingManualReview'
  | 'Verified'
  | 'Rejected';

export type ResolutionTag =
  | 'NONE'
  | 'AUTO_VERIFIED'
  | 'OFFICER_APPROVED'
  | 'RESCAN_REQUIRED'
  | 'REJECTED_BY_OFFICER'
  | 'CORRUPT_FILE';

export type ValidationCheckStatus = 'Pass' | 'Warning' | 'Fail';

export type AuditAction =
  | 'Uploaded'
  | 'Extracted'
  | 'Validated'
  | 'Edited'
  | 'Approved'
  | 'Rejected';

export type UserRole = 'Operator' | 'RevenueOfficer';

export interface UserActor {
  userId: string;
  name: string;
  role: UserRole;
  designation: string;
  email: string;
}

export interface ParcelMetadata {
  village: string;
  taluk: string;
  district: string;
  surveyNo: string;
  hissaNo: string;
}

export type ExtractedFieldKey =
  | 'ownerName'
  | 'surveyHissaId'
  | 'areaAcres'
  | 'landType'
  | 'mutationRef'
  | 'encumbranceStatus';

export interface ExtractedLandAttributes {
  ownerName: string;
  surveyHissaId: string;
  areaAcres: number;
  landType: string;
  mutationRef: string;
  encumbranceStatus: string;
}

export type FieldConfidenceMap = Record<ExtractedFieldKey, number>;

export interface RuleCheckResult {
  ruleId: string;
  ruleName: string;
  category: 'Schema' | 'CrossRecord' | 'GIS' | 'Encumbrance' | 'Confidence';
  status: ValidationCheckStatus;
  message: string;
  fieldKey?: ExtractedFieldKey;
  expectedValue?: string;
  actualValue?: string;
}

export interface GISCheckSummary {
  boundaryMatched: boolean;
  overlapDetected: boolean;
  overlapPercent: number;
  adjacentParcelId?: string;
  mapLayer: string;
  coordinatesLabel: string;
}

export interface DocumentPreviewInfo {
  documentId: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  uploadDate: string;
  scanResolutionDpi: number;
  rawOcrText: string;
  isPreloadedSample: boolean;
  sampleId?: string;
}
