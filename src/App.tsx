import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { HeaderBar, type AppTab } from './components/HeaderBar';
import { RecordsAuditView } from './components/RecordsAuditView';
import { ReviewQueueView } from './components/ReviewQueueView';
import { UploadExtractView } from './components/UploadExtractView';
import { createInitialDemoState, DEMO_ACTORS } from './data/sampleRecords';
import { AuditLog, type AuditEntryData } from './domain/AuditLog';
import { LandRecord, type LandRecordData } from './domain/LandRecord';
import { ocrService, type ExtractionOutput, type SampleLandPreset } from './domain/OCRService';
import { validationEngine } from './domain/ValidationEngine';
import type {
  ExtractedLandAttributes,
  ParcelMetadata,
  RecordStatus,
  UserRole,
} from './domain/types';

const STORAGE_KEY = 'bhumiverify_demo_state_v1';

interface PersistedState {
  records: LandRecordData[];
  auditEntries: AuditEntryData[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (Array.isArray(parsed.records) && Array.isArray(parsed.auditEntries)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to default seed data if storage is unavailable
  }
  return createInitialDemoState();
}

export function App() {
  const [initialState] = useState<PersistedState>(() => loadInitialState());
  const [records, setRecords] = useState<LandRecordData[]>(initialState.records);
  const [auditEntries, setAuditEntries] = useState<AuditEntryData[]>(initialState.auditEntries);

  const [activeTab, setActiveTab] = useState<AppTab>('upload');
  const [activeRole, setActiveRole] = useState<UserRole>('Operator');
  const [activeUploadRecordId, setActiveUploadRecordId] = useState<string | null>(
    initialState.records[0]?.recordId ?? null
  );
  const [selectedReviewRecordId, setSelectedReviewRecordId] = useState<string | null>(null);
  const [recordsStatusFilter, setRecordsStatusFilter] = useState<RecordStatus | 'ALL'>('ALL');
  const [selectedAuditRecordId, setSelectedAuditRecordId] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    tone: 'emerald' | 'amber' | 'rose' | 'slate';
    message: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ records, auditEntries }));
    } catch {
      // Ignore storage quota errors
    }
  }, [records, auditEntries]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const counts = useMemo(() => {
    const verified = records.filter((r) => r.recordStatus === 'Verified').length;
    const pendingReview = records.filter((r) => r.recordStatus === 'PendingManualReview').length;
    const rejected = records.filter((r) => r.recordStatus === 'Rejected').length;
    return {
      total: records.length,
      verified,
      pendingReview,
      rejected,
    };
  }, [records]);

  const activeUploadRecord = useMemo(
    () => records.find((r) => r.recordId === activeUploadRecordId) ?? null,
    [records, activeUploadRecordId]
  );

  const finalizeExtractionResult = (
    output: ExtractionOutput,
    submittedMetadata: ParcelMetadata
  ) => {
    const actor = DEMO_ACTORS[activeRole];
    const now = new Date().toISOString();
    const recordId = `LR-2026-${String(1001 + records.length + Math.floor(Math.random() * 89))}`;
    const audit = new AuditLog(auditEntries);

    const finalMetadata: ParcelMetadata = {
      village: output.inferredMetadata?.village || submittedMetadata.village,
      taluk: output.inferredMetadata?.taluk || submittedMetadata.taluk,
      district: output.inferredMetadata?.district || submittedMetadata.district,
      surveyNo: output.inferredMetadata?.surveyNo || submittedMetadata.surveyNo,
      hissaNo: output.inferredMetadata?.hissaNo || submittedMetadata.hissaNo,
    };

    const surveyHint = finalMetadata.surveyNo
      ? `SY-${finalMetadata.surveyNo}${finalMetadata.hissaNo ? `/${finalMetadata.hissaNo}` : ''}`
      : 'SY-UNKNOWN';

    audit.recordAction({
      recordId,
      surveyHissaId: output.extractedData?.attributes.surveyHissaId || surveyHint,
      action: 'Uploaded',
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: now,
      reason: `Uploaded ${output.document.fileName} (${Math.max(1, Math.round(output.document.fileSizeBytes / 1024))} KB).`,
      toStatus: 'Uploaded',
    });

    if (!output.success || !output.extractedData) {
      const rejectedRecord: LandRecordData = {
        recordId,
        document: output.document,
        metadata: finalMetadata,
        rawExtracted: {
          ownerName: '',
          surveyHissaId: surveyHint,
          areaAcres: 0,
          landType: '',
          mutationRef: '',
          encumbranceStatus: '',
        },
        currentData: {
          ownerName: '',
          surveyHissaId: surveyHint,
          areaAcres: 0,
          landType: '',
          mutationRef: '',
          encumbranceStatus: '',
        },
        fieldConfidences: {
          ownerName: 0,
          surveyHissaId: 0,
          areaAcres: 0,
          landType: 0,
          mutationRef: 0,
          encumbranceStatus: 0,
        },
        overallConfidence: 0,
        validationResults: [
          {
            ruleId: 'FR1-00',
            ruleName: 'File Integrity & Pre-Processing Check',
            category: 'Schema',
            status: 'Fail',
            message: output.errorReason || 'Corrupt or unreadable document.',
          },
        ],
        gisSummary: {
          boundaryMatched: false,
          overlapDetected: false,
          overlapPercent: 0,
          mapLayer: 'Karnataka Bhoomi Cadastral GIS Layer v2.4',
          coordinatesLabel: 'Not Evaluated (Corrupt Document)',
        },
        recordStatus: 'Rejected',
        resolutionTag: 'CORRUPT_FILE',
        createdAt: now,
        updatedAt: now,
        uploadedBy: actor.name,
        reviewNotes: output.errorReason || 'Document rejected due to corrupt or unreadable file.',
      };

      audit.recordAction({
        recordId,
        surveyHissaId: surveyHint,
        action: 'Rejected',
        actorName: 'OCR Pre-Processor',
        actorRole: 'System',
        timestamp: new Date(Date.now() + 100).toISOString(),
        reason: rejectedRecord.reviewNotes!,
        fromStatus: 'Uploaded',
        toStatus: 'Rejected',
      });

      setRecords((prev) => [rejectedRecord, ...prev]);
      setAuditEntries(audit.serialize());
      setActiveUploadRecordId(recordId);
      setToast({
        tone: 'rose',
        message: `${recordId} rejected: ${rejectedRecord.reviewNotes}`,
      });
      return;
    }

    const extracted = output.extractedData;
    audit.recordAction({
      recordId,
      surveyHissaId: extracted.attributes.surveyHissaId,
      action: 'Extracted',
      actorName: 'OCR & NLP Service',
      actorRole: 'System',
      timestamp: new Date(Date.now() + 120).toISOString(),
      reason: `Extracted 6 structured attributes (${extracted.overallConfidence}% avg confidence).`,
      fromStatus: 'Uploaded',
      toStatus: 'ExtractingEntities',
    });

    const evalResult = validationEngine.evaluate({
      recordId,
      metadata: finalMetadata,
      attributes: extracted.attributes,
      fieldConfidences: extracted.fieldConfidences,
      existingRecords: records.map((r) => ({
        recordId: r.recordId,
        surveyHissaId: r.currentData.surveyHissaId,
        recordStatus: r.recordStatus,
      })),
    });

    const newRecord: LandRecordData = {
      recordId,
      document: output.document,
      metadata: finalMetadata,
      rawExtracted: { ...extracted.attributes },
      currentData: { ...extracted.attributes },
      fieldConfidences: { ...extracted.fieldConfidences },
      overallConfidence: evalResult.overallConfidence,
      validationResults: evalResult.results,
      gisSummary: evalResult.gisSummary,
      matchedParcelId: evalResult.matchedParcel?.parcelId,
      recordStatus: evalResult.recommendedStatus,
      resolutionTag: evalResult.recommendedStatus === 'Verified' ? 'AUTO_VERIFIED' : 'NONE',
      createdAt: now,
      updatedAt: new Date(Date.now() + 240).toISOString(),
      uploadedBy: actor.name,
      reviewNotes:
        evalResult.recommendedStatus === 'Verified'
          ? 'Auto-Verified by ValidationEngine (Confidence >= 90% and zero rule/GIS errors).'
          : undefined,
    };

    const flagReasons = evalResult.results
      .filter((r) => r.status !== 'Pass')
      .map((r) => r.ruleName)
      .slice(0, 3)
      .join('; ');

    audit.recordAction({
      recordId,
      surveyHissaId: newRecord.currentData.surveyHissaId,
      action: 'Validated',
      actorName: 'ValidationEngine & GISService',
      actorRole: 'System',
      timestamp: new Date(Date.now() + 240).toISOString(),
      reason:
        evalResult.recommendedStatus === 'Verified'
          ? `Auto-Verified (${evalResult.overallConfidence}% confidence, all ${evalResult.results.length} rules passed).`
          : `Flagged for Manual Review (${evalResult.errorCount} fail, ${evalResult.warningCount} warning): ${flagReasons}.`,
      fromStatus: 'Validating',
      toStatus: evalResult.recommendedStatus,
    });

    setRecords((prev) => [newRecord, ...prev]);
    setAuditEntries(audit.serialize());
    setActiveUploadRecordId(recordId);

    setToast(
      evalResult.recommendedStatus === 'Verified'
        ? {
            tone: 'emerald',
            message: `${recordId} (${newRecord.currentData.surveyHissaId}) Auto-Verified with ${newRecord.overallConfidence}% confidence!`,
          }
        : {
            tone: 'amber',
            message: `${recordId} (${newRecord.currentData.surveyHissaId}) routed to Review Queue (${evalResult.errorCount} fail, ${evalResult.warningCount} warning).`,
          }
    );
  };

  const handleRunSampleExtraction = (preset: SampleLandPreset, metadata: ParcelMetadata) => {
    const output = ocrService.extractFromSample(preset, metadata);
    finalizeExtractionResult(output, metadata);
  };

  const handleRunFileExtraction = async (file: File, metadata: ParcelMetadata) => {
    const output = await ocrService.extractFromUploadedFile(file, metadata);
    finalizeExtractionResult(output, metadata);
  };

  const handleSaveEditsAndRevalidate = (
    recordId: string,
    updatedAttributes: ExtractedLandAttributes,
    reason: string
  ) => {
    const target = records.find((r) => r.recordId === recordId);
    if (!target) return;

    const actor = DEMO_ACTORS[activeRole];
    const entity = new LandRecord(target);
    const previousData = { ...entity.currentData };
    const changedFields = (Object.keys(updatedAttributes) as (keyof ExtractedLandAttributes)[])
      .filter((k) => String(previousData[k]) !== String(updatedAttributes[k]));

    // Boost confidence on manually verified/edited fields to reflect human correction
    const updatedConfidences = { ...entity.fieldConfidences };
    changedFields.forEach((field) => {
      updatedConfidences[field] = Math.max(updatedConfidences[field], 96);
    });

    const evalResult = validationEngine.evaluate({
      recordId,
      metadata: entity.metadata,
      attributes: updatedAttributes,
      fieldConfidences: updatedConfidences,
      existingRecords: records.map((r) => ({
        recordId: r.recordId,
        surveyHissaId: r.currentData.surveyHissaId,
        recordStatus: r.recordStatus,
      })),
    });

    const nextStatus: RecordStatus =
      entity.recordStatus === 'PendingManualReview'
        ? evalResult.recommendedStatus
        : entity.recordStatus;

    const now = new Date().toISOString();
    const updatedRecord: LandRecordData = {
      ...entity.toJSON(),
      currentData: { ...updatedAttributes },
      fieldConfidences: updatedConfidences,
      overallConfidence: evalResult.overallConfidence,
      validationResults: evalResult.results,
      gisSummary: evalResult.gisSummary,
      matchedParcelId: evalResult.matchedParcel?.parcelId,
      recordStatus: nextStatus,
      resolutionTag:
        nextStatus === 'Verified'
          ? activeRole === 'RevenueOfficer'
            ? 'OFFICER_APPROVED'
            : 'AUTO_VERIFIED'
          : entity.resolutionTag,
      updatedAt: now,
    };

    const audit = new AuditLog(auditEntries);
    if (changedFields.length > 0) {
      audit.recordAction({
        recordId,
        surveyHissaId: updatedAttributes.surveyHissaId,
        action: 'Edited',
        actorName: actor.name,
        actorRole: actor.role,
        timestamp: now,
        reason,
        changedFields,
      });
    }

    audit.recordAction({
      recordId,
      surveyHissaId: updatedAttributes.surveyHissaId,
      action: 'Validated',
      actorName: 'ValidationEngine & GISService',
      actorRole: 'System',
      timestamp: new Date(Date.now() + 80).toISOString(),
      reason:
        nextStatus === 'Verified'
          ? `Re-validation passed (${evalResult.overallConfidence}% confidence, 0 errors); transitioned to Verified.`
          : `Re-validated after edit (${evalResult.errorCount} fail, ${evalResult.warningCount} warning remaining).`,
      fromStatus: target.recordStatus,
      toStatus: nextStatus,
    });

    setRecords((prev) => prev.map((r) => (r.recordId === recordId ? updatedRecord : r)));
    setAuditEntries(audit.serialize());
    setToast({
      tone: nextStatus === 'Verified' ? 'emerald' : 'amber',
      message:
        nextStatus === 'Verified'
          ? `${recordId} re-validated cleanly and transitioned to Verified.`
          : `${recordId} edits saved (${evalResult.errorCount} fail, ${evalResult.warningCount} warning).`,
    });
  };

  const handleApproveRecord = (
    recordId: string,
    updatedAttributes: ExtractedLandAttributes,
    remarks: string
  ) => {
    const target = records.find((r) => r.recordId === recordId);
    if (!target) return;

    const officer = DEMO_ACTORS.RevenueOfficer;
    const entity = new LandRecord(target);
    const changedFields = (Object.keys(updatedAttributes) as (keyof ExtractedLandAttributes)[])
      .filter((k) => String(entity.currentData[k]) !== String(updatedAttributes[k]));

    const updatedConfidences = { ...entity.fieldConfidences };
    changedFields.forEach((field) => {
      updatedConfidences[field] = Math.max(updatedConfidences[field], 98);
    });

    const evalResult = validationEngine.evaluate({
      recordId,
      metadata: entity.metadata,
      attributes: updatedAttributes,
      fieldConfidences: updatedConfidences,
      existingRecords: records.map((r) => ({
        recordId: r.recordId,
        surveyHissaId: r.currentData.surveyHissaId,
        recordStatus: r.recordStatus,
      })),
    });

    entity.transitionTo('Verified');
    const now = new Date().toISOString();

    const approvedRecord: LandRecordData = {
      ...entity.toJSON(),
      currentData: { ...updatedAttributes },
      fieldConfidences: updatedConfidences,
      overallConfidence: evalResult.overallConfidence,
      validationResults: evalResult.results,
      gisSummary: evalResult.gisSummary,
      matchedParcelId: evalResult.matchedParcel?.parcelId,
      recordStatus: 'Verified',
      resolutionTag: 'OFFICER_APPROVED',
      updatedAt: now,
      reviewedBy: officer.name,
      reviewNotes: remarks,
    };

    const audit = new AuditLog(auditEntries);
    if (changedFields.length > 0) {
      audit.recordAction({
        recordId,
        surveyHissaId: updatedAttributes.surveyHissaId,
        action: 'Edited',
        actorName: officer.name,
        actorRole: 'RevenueOfficer',
        timestamp: now,
        reason: `Officer corrected fields prior to RoR approval: ${remarks}`,
        changedFields,
      });
    }

    audit.recordAction({
      recordId,
      surveyHissaId: updatedAttributes.surveyHissaId,
      action: 'Approved',
      actorName: officer.name,
      actorRole: 'RevenueOfficer',
      timestamp: new Date(Date.now() + 90).toISOString(),
      reason: remarks,
      fromStatus: target.recordStatus,
      toStatus: 'Verified',
    });

    setRecords((prev) => prev.map((r) => (r.recordId === recordId ? approvedRecord : r)));
    setAuditEntries(audit.serialize());
    setToast({
      tone: 'emerald',
      message: `${recordId} (${updatedAttributes.surveyHissaId}) approved & RoR digitally signed.`,
    });
  };

  const handleRejectRecord = (
    recordId: string,
    remarks: string,
    rescanRequired: boolean
  ) => {
    const target = records.find((r) => r.recordId === recordId);
    if (!target) return;

    const officer = DEMO_ACTORS.RevenueOfficer;
    const entity = new LandRecord(target);
    entity.transitionTo('Rejected');
    const now = new Date().toISOString();

    const rejectedRecord: LandRecordData = {
      ...entity.toJSON(),
      recordStatus: 'Rejected',
      resolutionTag: rescanRequired ? 'RESCAN_REQUIRED' : 'REJECTED_BY_OFFICER',
      updatedAt: now,
      reviewedBy: officer.name,
      reviewNotes: rescanRequired ? `RESCAN_REQUIRED: ${remarks}` : remarks,
    };

    const audit = new AuditLog(auditEntries);
    audit.recordAction({
      recordId,
      surveyHissaId: target.currentData.surveyHissaId,
      action: 'Rejected',
      actorName: officer.name,
      actorRole: 'RevenueOfficer',
      timestamp: now,
      reason: rejectedRecord.reviewNotes!,
      fromStatus: target.recordStatus,
      toStatus: 'Rejected',
    });

    setRecords((prev) => prev.map((r) => (r.recordId === recordId ? rejectedRecord : r)));
    setAuditEntries(audit.serialize());
    setToast({
      tone: 'rose',
      message: `${recordId} marked as Rejected${rescanRequired ? ' (Rescan Required)' : ''}.`,
    });
  };

  const handleResetDemo = () => {
    const fresh = createInitialDemoState();
    setRecords(fresh.records);
    setAuditEntries(fresh.auditEntries);
    setActiveUploadRecordId(fresh.records[0]?.recordId ?? null);
    setSelectedReviewRecordId(null);
    setSelectedAuditRecordId(null);
    setRecordsStatusFilter('ALL');
    setToast({
      tone: 'slate',
      message: 'Demo dataset reset to initial seed records and audit trail.',
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HeaderBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        activeRole={activeRole}
        onRoleChange={setActiveRole}
        counts={counts}
        onQuickFilterStatus={(status) => {
          setRecordsStatusFilter(status);
          setSelectedAuditRecordId(null);
          setActiveTab('records');
        }}
        onResetDemo={handleResetDemo}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'upload' && (
          <UploadExtractView
            activeRecord={activeUploadRecord}
            onRunSampleExtraction={handleRunSampleExtraction}
            onRunFileExtraction={handleRunFileExtraction}
            onUpdateAndRevalidate={handleSaveEditsAndRevalidate}
            onNavigateToReview={(recordId) => {
              setSelectedReviewRecordId(recordId);
              setActiveTab('review');
            }}
            onNavigateToRecords={(recordId) => {
              setSelectedAuditRecordId(recordId);
              setRecordsStatusFilter('ALL');
              setActiveTab('records');
            }}
          />
        )}

        {activeTab === 'review' && (
          <ReviewQueueView
            records={records}
            selectedRecordId={selectedReviewRecordId}
            onSelectRecord={setSelectedReviewRecordId}
            activeRole={activeRole}
            onSwitchToOfficer={() => setActiveRole('RevenueOfficer')}
            onSaveEdits={handleSaveEditsAndRevalidate}
            onApproveRecord={handleApproveRecord}
            onRejectRecord={handleRejectRecord}
            onViewAuditForRecord={(recordId) => {
              setSelectedAuditRecordId(recordId);
              setRecordsStatusFilter('ALL');
              setActiveTab('records');
            }}
          />
        )}

        {activeTab === 'records' && (
          <RecordsAuditView
            records={records}
            auditEntries={auditEntries}
            statusFilter={recordsStatusFilter}
            onStatusFilterChange={setRecordsStatusFilter}
            selectedAuditRecordId={selectedAuditRecordId}
            onSelectAuditRecordId={setSelectedAuditRecordId}
            onOpenInReview={(recordId) => {
              setSelectedReviewRecordId(recordId);
              setActiveTab('review');
            }}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white/70 py-4 text-center text-[11px] text-slate-500">
        BhumiVerify — Intelligent Land Record Digitization &amp; Validation System
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-4 bottom-4 z-50 max-w-sm rounded-xl border border-slate-200 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-lg">
          <div className="flex items-start gap-2.5">
            {toast.tone === 'emerald' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : toast.tone === 'rose' ? (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
