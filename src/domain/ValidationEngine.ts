import { gisService } from './GISService';
import { ParcelProfile, parcelRegistry } from './ParcelProfile';
import type {
  ExtractedLandAttributes,
  FieldConfidenceMap,
  GISCheckSummary,
  ParcelMetadata,
  RecordStatus,
  RuleCheckResult,
} from './types';

export interface ExistingRecordRef {
  recordId: string;
  surveyHissaId: string;
  recordStatus: RecordStatus;
}

export interface ValidationEvaluation {
  overallConfidence: number;
  errorCount: number;
  warningCount: number;
  results: RuleCheckResult[];
  gisSummary: GISCheckSummary;
  matchedParcel?: ParcelProfile;
  recommendedStatus: 'Verified' | 'PendingManualReview';
}

/**
 * ValidationEngine matching the Class Diagram & SRS FR-3 / FR-4:
 * - Evaluates field completeness, format & arithmetic consistency, cross-record matching,
 *   encumbrance flags, duplicate survey detection, GIS boundary checks, and confidence routing.
 */
export class ValidationEngine {
  readonly confidenceThreshold = 90;

  evaluate(params: {
    recordId?: string;
    metadata: ParcelMetadata;
    attributes: ExtractedLandAttributes;
    fieldConfidences: FieldConfidenceMap;
    existingRecords: ExistingRecordRef[];
  }): ValidationEvaluation {
    const { recordId, metadata, attributes, fieldConfidences, existingRecords } = params;
    const results: RuleCheckResult[] = [];

    const confValues = Object.values(fieldConfidences);
    const overallConfidence =
      confValues.length > 0
        ? Math.round(confValues.reduce((sum, v) => sum + v, 0) / confValues.length)
        : 0;

    // 1. Required fields completeness
    const missingFields: string[] = [];
    if (!attributes.ownerName.trim()) missingFields.push('Owner Name');
    if (!attributes.surveyHissaId.trim()) missingFields.push('Survey/Hissa ID');
    if (!Number.isFinite(attributes.areaAcres) || attributes.areaAcres <= 0) {
      missingFields.push('Area (Acres)');
    }
    if (!attributes.landType.trim()) missingFields.push('Land Type');
    if (!attributes.mutationRef.trim()) missingFields.push('Mutation Ref');
    if (!attributes.encumbranceStatus.trim()) missingFields.push('Encumbrance Status');

    results.push(
      missingFields.length === 0
        ? {
            ruleId: 'FR3-01',
            ruleName: 'Required Fields & Schema Completeness',
            category: 'Schema',
            status: 'Pass',
            message: 'All 6 mandatory land record attributes are populated and structured.',
          }
        : {
            ruleId: 'FR3-01',
            ruleName: 'Required Fields & Schema Completeness',
            category: 'Schema',
            status: 'Fail',
            message: `Missing or invalid mandatory fields: ${missingFields.join(', ')}.`,
          }
    );

    // 2. Metadata vs Extracted Survey/Hissa ID consistency
    const expectedSurveyHissa = ParcelProfile.formatSurveyHissa(
      metadata.surveyNo,
      metadata.hissaNo
    );
    const normalizedExtractedId = attributes.surveyHissaId.trim().toUpperCase();
    const normalizedExpectedId = expectedSurveyHissa.trim().toUpperCase();

    if (normalizedExpectedId && normalizedExtractedId !== normalizedExpectedId) {
      results.push({
        ruleId: 'FR3-02',
        ruleName: 'Survey / Hissa Metadata Alignment',
        category: 'CrossRecord',
        status: 'Fail',
        fieldKey: 'surveyHissaId',
        expectedValue: expectedSurveyHissa,
        actualValue: attributes.surveyHissaId,
        message: `Extracted Survey/Hissa "${attributes.surveyHissaId}" does not match submitted parcel metadata "${expectedSurveyHissa}".`,
      });
    } else {
      results.push({
        ruleId: 'FR3-02',
        ruleName: 'Survey / Hissa Metadata Alignment',
        category: 'CrossRecord',
        status: 'Pass',
        fieldKey: 'surveyHissaId',
        message: `Survey/Hissa ID "${attributes.surveyHissaId}" matches submitted parcel metadata.`,
      });
    }

    // 3. Reference ParcelProfile Lookup (prefer exact extracted ID, fallback to metadata ID)
    const matchedByExtracted = parcelRegistry.findBySurveyHissa(
      attributes.surveyHissaId,
      metadata.village
    );
    const matchedByMetadata = expectedSurveyHissa
      ? parcelRegistry.findBySurveyHissa(expectedSurveyHissa, metadata.village)
      : undefined;
    const referenceParcel = matchedByExtracted ?? matchedByMetadata;

    if (!matchedByExtracted) {
      results.push({
        ruleId: 'FR3-03',
        ruleName: 'Reference Parcel Registry Lookup',
        category: 'CrossRecord',
        status: matchedByMetadata ? 'Fail' : 'Warning',
        fieldKey: 'surveyHissaId',
        expectedValue: matchedByMetadata?.surveyHissaId ?? 'Registered Survey/Hissa ID',
        actualValue: attributes.surveyHissaId,
        message: matchedByMetadata
          ? `Extracted ID "${attributes.surveyHissaId}" was not found in Bhoomi ParcelProfile registry (closest match from metadata: ${matchedByMetadata.surveyHissaId}).`
          : `No existing ParcelProfile found for "${attributes.surveyHissaId}" in ${metadata.village || 'selected village'}. New/unindexed parcel requires officer check.`,
      });
    } else {
      results.push({
        ruleId: 'FR3-03',
        ruleName: 'Reference Parcel Registry Lookup',
        category: 'CrossRecord',
        status: 'Pass',
        fieldKey: 'surveyHissaId',
        message: `Matched official ParcelProfile ${matchedByExtracted.parcelId} (${matchedByExtracted.village}, ${matchedByExtracted.taluk}).`,
      });
    }

    // 4. Owner Name Continuity Check
    if (referenceParcel) {
      const refOwnerNorm = referenceParcel.registeredOwner.trim().toLowerCase().replace(/\s+/g, ' ');
      const extOwnerNorm = attributes.ownerName.trim().toLowerCase().replace(/\s+/g, ' ');

      if (!extOwnerNorm) {
        results.push({
          ruleId: 'FR3-04',
          ruleName: 'Owner Name Continuity Check',
          category: 'CrossRecord',
          status: 'Fail',
          fieldKey: 'ownerName',
          expectedValue: referenceParcel.registeredOwner,
          actualValue: '(Empty)',
          message: 'Extracted Owner Name is blank; cannot verify ownership continuity.',
        });
      } else if (refOwnerNorm !== extOwnerNorm) {
        results.push({
          ruleId: 'FR3-04',
          ruleName: 'Owner Name Continuity Check',
          category: 'CrossRecord',
          status: 'Fail',
          fieldKey: 'ownerName',
          expectedValue: referenceParcel.registeredOwner,
          actualValue: attributes.ownerName,
          message: `Owner mismatch: extracted "${attributes.ownerName}" conflicts with registered khatedar "${referenceParcel.registeredOwner}".`,
        });
      } else {
        results.push({
          ruleId: 'FR3-04',
          ruleName: 'Owner Name Continuity Check',
          category: 'CrossRecord',
          status: 'Pass',
          fieldKey: 'ownerName',
          message: `Owner "${attributes.ownerName}" matches registered khatedar in ParcelProfile.`,
        });
      }

      // 5. Jurisdiction consistency
      const villageMatch =
        !metadata.village.trim() ||
        metadata.village.trim().toLowerCase() === referenceParcel.village.toLowerCase();
      const talukMatch =
        !metadata.taluk.trim() ||
        metadata.taluk.trim().toLowerCase() === referenceParcel.taluk.toLowerCase();
      const districtMatch =
        !metadata.district.trim() ||
        metadata.district.trim().toLowerCase() === referenceParcel.district.toLowerCase();

      results.push(
        villageMatch && talukMatch && districtMatch
          ? {
              ruleId: 'FR3-05',
              ruleName: 'Jurisdiction & Revenue Hierarchy Check',
              category: 'CrossRecord',
              status: 'Pass',
              message: `Village (${referenceParcel.village}), Taluk (${referenceParcel.taluk}), and District (${referenceParcel.district}) verified.`,
            }
          : {
              ruleId: 'FR3-05',
              ruleName: 'Jurisdiction & Revenue Hierarchy Check',
              category: 'CrossRecord',
              status: 'Warning',
              expectedValue: `${referenceParcel.village}, ${referenceParcel.taluk}, ${referenceParcel.district}`,
              actualValue: `${metadata.village}, ${metadata.taluk}, ${metadata.district}`,
              message: `Entered jurisdiction (${metadata.village}, ${metadata.taluk}) differs from ParcelProfile (${referenceParcel.village}, ${referenceParcel.taluk}).`,
            }
      );

      // 6. Area arithmetic consistency
      const variancePct =
        referenceParcel.areaAcres > 0
          ? (Math.abs(attributes.areaAcres - referenceParcel.areaAcres) /
              referenceParcel.areaAcres) *
            100
          : 0;

      if (variancePct > 10) {
        results.push({
          ruleId: 'FR3-06',
          ruleName: 'Land Area & Arithmetic Consistency',
          category: 'Schema',
          status: 'Fail',
          fieldKey: 'areaAcres',
          expectedValue: `${referenceParcel.areaAcres.toFixed(2)} acres`,
          actualValue: `${attributes.areaAcres.toFixed(2)} acres`,
          message: `Area discrepancy of ${variancePct.toFixed(1)}% detected (${attributes.areaAcres.toFixed(2)} ac vs registered ${referenceParcel.areaAcres.toFixed(2)} ac).`,
        });
      } else if (variancePct > 2) {
        results.push({
          ruleId: 'FR3-06',
          ruleName: 'Land Area & Arithmetic Consistency',
          category: 'Schema',
          status: 'Warning',
          fieldKey: 'areaAcres',
          expectedValue: `${referenceParcel.areaAcres.toFixed(2)} acres`,
          actualValue: `${attributes.areaAcres.toFixed(2)} acres`,
          message: `Minor area rounding variance (${variancePct.toFixed(1)}%) compared to reference parcel.`,
        });
      } else {
        results.push({
          ruleId: 'FR3-06',
          ruleName: 'Land Area & Arithmetic Consistency',
          category: 'Schema',
          status: 'Pass',
          fieldKey: 'areaAcres',
          message: `Extracted extent (${attributes.areaAcres.toFixed(2)} acres) is consistent with reference parcel.`,
        });
      }
    }

    // 7. Encumbrance & Restriction Check
    const encNorm = attributes.encumbranceStatus.toLowerCase();
    const hasRiskyEncumbrance =
      /mortgage|lien|stay|dispute|court|restricted|acquisition|loan/i.test(encNorm);
    const refMismatch =
      referenceParcel &&
      referenceParcel.encumbranceStatus.toLowerCase() !== attributes.encumbranceStatus.toLowerCase();

    if (hasRiskyEncumbrance) {
      results.push({
        ruleId: 'FR3-07',
        ruleName: 'Encumbrance & Restricted Land Flag',
        category: 'Encumbrance',
        status: 'Fail',
        fieldKey: 'encumbranceStatus',
        expectedValue: referenceParcel?.encumbranceStatus ?? 'Clear (Nil)',
        actualValue: attributes.encumbranceStatus,
        message: `Active encumbrance/restriction detected ("${attributes.encumbranceStatus}"). Cannot auto-verify without officer clearance.`,
      });
    } else if (refMismatch) {
      results.push({
        ruleId: 'FR3-07',
        ruleName: 'Encumbrance & Restricted Land Flag',
        category: 'Encumbrance',
        status: 'Warning',
        fieldKey: 'encumbranceStatus',
        expectedValue: referenceParcel?.encumbranceStatus,
        actualValue: attributes.encumbranceStatus,
        message: `Encumbrance text differs from reference record.`,
      });
    } else {
      results.push({
        ruleId: 'FR3-07',
        ruleName: 'Encumbrance & Restricted Land Flag',
        category: 'Encumbrance',
        status: 'Pass',
        fieldKey: 'encumbranceStatus',
        message: 'No active liens, court stays, or government acquisition restrictions found.',
      });
    }

    // 8. Duplicate Survey/Hissa Check
    const duplicate = existingRecords.find(
      (r) =>
        r.recordId !== recordId &&
        r.recordStatus !== 'Rejected' &&
        r.surveyHissaId.trim().toUpperCase() === normalizedExtractedId &&
        normalizedExtractedId !== ''
    );

    results.push(
      duplicate
        ? {
            ruleId: 'FR3-08',
            ruleName: 'Duplicate Survey / Hissa Detection',
            category: 'CrossRecord',
            status: 'Warning',
            fieldKey: 'surveyHissaId',
            message: `Another active record (${duplicate.recordId}, status: ${duplicate.recordStatus}) already exists for ${attributes.surveyHissaId}.`,
          }
        : {
            ruleId: 'FR3-08',
            ruleName: 'Duplicate Survey / Hissa Detection',
            category: 'CrossRecord',
            status: 'Pass',
            fieldKey: 'surveyHissaId',
            message: `No conflicting active duplicate records found for ${attributes.surveyHissaId}.`,
          }
    );

    // 9. GIS Boundary & Spatial Overlap Check
    const gisSummary = gisService.evaluate(
      attributes.surveyHissaId,
      attributes.areaAcres,
      matchedByExtracted
    );
    if (!gisSummary.boundaryMatched) {
      results.push({
        ruleId: 'FR3-09',
        ruleName: 'GIS Cadastral Boundary & Overlap Check',
        category: 'GIS',
        status: 'Warning',
        message: `Cadastral polygon unverified in ${gisSummary.mapLayer}. Manual GIS confirmation advised.`,
      });
    } else if (gisSummary.overlapDetected) {
      results.push({
        ruleId: 'FR3-09',
        ruleName: 'GIS Cadastral Boundary & Overlap Check',
        category: 'GIS',
        status: 'Fail',
        message: `GIS spatial overlap (${gisSummary.overlapPercent}%) detected against adjacent parcel ${gisSummary.adjacentParcelId}.`,
      });
    } else {
      results.push({
        ruleId: 'FR3-09',
        ruleName: 'GIS Cadastral Boundary & Overlap Check',
        category: 'GIS',
        status: 'Pass',
        message: `Polygon verified (${gisSummary.coordinatesLabel}); zero spatial overlap.`,
      });
    }

    // 10. Extraction Confidence Threshold (>= 90%)
    const lowConfidenceFields = (Object.entries(fieldConfidences) as [string, number][])
      .filter(([, score]) => score < 80)
      .map(([key, score]) => `${key} (${score}%)`);

    if (overallConfidence < this.confidenceThreshold || lowConfidenceFields.length > 0) {
      results.push({
        ruleId: 'FR4-10',
        ruleName: `OCR Confidence Threshold (>= ${this.confidenceThreshold}%)`,
        category: 'Confidence',
        status: overallConfidence < 75 ? 'Fail' : 'Warning',
        message:
          lowConfidenceFields.length > 0
            ? `Overall confidence is ${overallConfidence}% (threshold ${this.confidenceThreshold}%). Low-confidence fields: ${lowConfidenceFields.join(', ')}.`
            : `Overall confidence ${overallConfidence}% is below auto-verification threshold (${this.confidenceThreshold}%).`,
      });
    } else {
      results.push({
        ruleId: 'FR4-10',
        ruleName: `OCR Confidence Threshold (>= ${this.confidenceThreshold}%)`,
        category: 'Confidence',
        status: 'Pass',
        message: `Overall confidence ${overallConfidence}% meets >= ${this.confidenceThreshold}% auto-verification threshold.`,
      });
    }

    const errorCount = results.filter((r) => r.status === 'Fail').length;
    const warningCount = results.filter((r) => r.status === 'Warning').length;

    // State & Activity Diagram Rule:
    // [Confidence >= 90% AND Zero Errors/Flags] -> Verified; else -> PendingManualReview
    const recommendedStatus =
      overallConfidence >= this.confidenceThreshold && errorCount === 0 && warningCount === 0
        ? 'Verified'
        : 'PendingManualReview';

    return {
      overallConfidence,
      errorCount,
      warningCount,
      results,
      gisSummary,
      matchedParcel: referenceParcel,
      recommendedStatus,
    };
  }
}

export const validationEngine = new ValidationEngine();
