import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileText,
  History,
  Lock,
  RefreshCw,
  Save,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { LandRecordData } from '../domain/LandRecord';
import { parcelRegistry } from '../domain/ParcelProfile';
import { ReviewQueue } from '../domain/ReviewTask';
import type {
  ExtractedFieldKey,
  ExtractedLandAttributes,
  UserRole,
} from '../domain/types';
import { StateMachineBar } from './StateMachineBar';
import { ConfidenceBadge, RuleStatusBadge, StatusBadge } from './StatusBadge';

interface ReviewQueueViewProps {
  records: LandRecordData[];
  selectedRecordId: string | null;
  onSelectRecord: (recordId: string) => void;
  activeRole: UserRole;
  onSwitchToOfficer: () => void;
  onSaveEdits: (
    recordId: string,
    updatedAttributes: ExtractedLandAttributes,
    reason: string
  ) => void;
  onApproveRecord: (
    recordId: string,
    updatedAttributes: ExtractedLandAttributes,
    remarks: string
  ) => void;
  onRejectRecord: (
    recordId: string,
    remarks: string,
    rescanRequired: boolean
  ) => void;
  onViewAuditForRecord: (recordId: string) => void;
}

const COMPARE_FIELDS: {
  key: ExtractedFieldKey;
  label: string;
  inputType: 'text' | 'number';
  getRefValue: (parcel: ReturnType<typeof parcelRegistry.findBySurveyHissa>) => string;
}[] = [
  {
    key: 'ownerName',
    label: 'Owner Name (Khatedar)',
    inputType: 'text',
    getRefValue: (p) => p?.registeredOwner ?? '—',
  },
  {
    key: 'surveyHissaId',
    label: 'Survey / Hissa ID',
    inputType: 'text',
    getRefValue: (p) => p?.surveyHissaId ?? '—',
  },
  {
    key: 'areaAcres',
    label: 'Land Area (Acres)',
    inputType: 'number',
    getRefValue: (p) => (p ? p.areaAcres.toFixed(2) : '—'),
  },
  {
    key: 'landType',
    label: 'Land Classification',
    inputType: 'text',
    getRefValue: (p) => p?.landType ?? '—',
  },
  {
    key: 'mutationRef',
    label: 'Mutation Reference',
    inputType: 'text',
    getRefValue: (p) => p?.lastMutationRef ?? '—',
  },
  {
    key: 'encumbranceStatus',
    label: 'Encumbrance Status',
    inputType: 'text',
    getRefValue: (p) => p?.encumbranceStatus ?? '—',
  },
];

const QUICK_REMARKS = [
  'Verified against physical Khata register & approved.',
  'Corrected OCR typo after comparing with original deed.',
  'Owner conflict / active encumbrance unresolved — rejected.',
  'Low scan resolution — rescan at 300 DPI required.',
];

export const ReviewQueueView: React.FC<ReviewQueueViewProps> = ({
  records,
  selectedRecordId,
  onSelectRecord,
  activeRole,
  onSwitchToOfficer,
  onSaveEdits,
  onApproveRecord,
  onRejectRecord,
  onViewAuditForRecord,
}) => {
  const [queueFilter, setQueueFilter] = useState<'pending' | 'all'>('pending');
  const [showRawDoc, setShowRawDoc] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [rescanRequired, setRescanRequired] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const reviewTasks = useMemo(() => ReviewQueue.buildFromRecords(records), [records]);

  const displayedList = useMemo(() => {
    if (queueFilter === 'pending') {
      return reviewTasks
        .map((t) => ({
          task: t,
          record: records.find((r) => r.recordId === t.recordId)!,
        }))
        .filter((x) => Boolean(x.record));
    }
    return records.map((r, i) => ({
      task:
        reviewTasks.find((t) => t.recordId === r.recordId) ?? {
          queueId: `REC-${i + 1}`,
          recordId: r.recordId,
          priority: 'Low' as const,
          queuedAt: r.updatedAt,
          assignedOfficer: r.reviewedBy ?? 'Auto / System',
          flagSummary: r.recordStatus,
        },
      record: r,
    }));
  }, [queueFilter, records, reviewTasks]);

  const activeRecord = useMemo(() => {
    if (selectedRecordId) {
      const exact = records.find((r) => r.recordId === selectedRecordId);
      if (exact) return exact;
    }
    return displayedList[0]?.record ?? records[0] ?? null;
  }, [selectedRecordId, records, displayedList]);

  const [draftData, setDraftData] = useState<ExtractedLandAttributes | null>(
    activeRecord ? { ...activeRecord.currentData } : null
  );

  useEffect(() => {
    if (activeRecord) {
      setDraftData({ ...activeRecord.currentData });
      setRemarks(activeRecord.reviewNotes ?? '');
      setRescanRequired(activeRecord.resolutionTag === 'RESCAN_REQUIRED');
      setFormError(null);
    }
  }, [activeRecord?.recordId, activeRecord?.updatedAt]);

  const referenceParcel = useMemo(() => {
    if (!activeRecord) return undefined;
    return (
      parcelRegistry.findBySurveyHissa(
        activeRecord.currentData.surveyHissaId,
        activeRecord.metadata.village
      ) ??
      parcelRegistry.findBySurveyHissa(
        `SY-${activeRecord.metadata.surveyNo}/${activeRecord.metadata.hissaNo}`,
        activeRecord.metadata.village
      )
    );
  }, [activeRecord]);

  const hasLocalEdits =
    Boolean(activeRecord) &&
    Boolean(draftData) &&
    JSON.stringify(draftData) !== JSON.stringify(activeRecord?.currentData);

  const handleFieldEdit = (key: ExtractedFieldKey, value: string) => {
    if (!draftData) return;
    setDraftData({
      ...draftData,
      [key]: key === 'areaAcres' ? (value === '' ? 0 : Number(value)) : value,
    });
  };

  const handleApplySaveEdits = () => {
    if (!activeRecord || !draftData) return;
    onSaveEdits(
      activeRecord.recordId,
      draftData,
      remarks.trim() || 'Officer corrected extracted attributes during review.'
    );
  };

  const handleApprove = () => {
    if (!activeRecord || !draftData) return;
    if (!remarks.trim()) {
      setFormError('Review remarks are mandatory before approving and signing RoR.');
      return;
    }
    setFormError(null);
    onApproveRecord(activeRecord.recordId, draftData, remarks.trim());
  };

  const handleReject = () => {
    if (!activeRecord) return;
    if (!remarks.trim()) {
      setFormError('Please enter a rejection reason or rescan instruction.');
      return;
    }
    setFormError(null);
    onRejectRecord(activeRecord.recordId, remarks.trim(), rescanRequired);
  };

  const isOfficer = activeRole === 'RevenueOfficer';
  const canTakeAction =
    isOfficer &&
    activeRecord &&
    activeRecord.recordStatus === 'PendingManualReview';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* LEFT SIDEBAR: Review Queue */}
      <aside className="space-y-4 lg:col-span-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Review Queue (FR-4 / FR-5)</h2>
              <p className="text-[11px] text-slate-500">
                Records flagged for low confidence, rule fail, or GIS conflict.
              </p>
            </div>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-xs font-bold text-amber-900">
              {reviewTasks.length}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => setQueueFilter('pending')}
              className={`rounded-lg py-1.5 font-semibold transition ${
                queueFilter === 'pending'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pending ({reviewTasks.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('all')}
              className={`rounded-lg py-1.5 font-semibold transition ${
                queueFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Records ({records.length})
            </button>
          </div>

          <div className="mt-3 max-h-[560px] space-y-2 overflow-y-auto pr-1">
            {displayedList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-500" />
                <p className="mt-2 font-semibold text-slate-700">Queue Clear!</p>
                <p className="mt-0.5">
                  No records are currently pending manual review. Switch to &ldquo;All Records&rdquo;
                  or upload a flagged sample.
                </p>
              </div>
            ) : (
              displayedList.map(({ task, record }) => {
                const isActive = activeRecord?.recordId === record.recordId;
                const priorityTone =
                  task.priority === 'High'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : task.priority === 'Medium'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200';

                return (
                  <button
                    key={record.recordId}
                    type="button"
                    onClick={() => onSelectRecord(record.recordId)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      isActive
                        ? 'border-teal-600 bg-teal-50/40 ring-2 ring-teal-600/15'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {record.currentData.surveyHissaId || record.recordId}
                      </span>
                      {record.recordStatus === 'PendingManualReview' ? (
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${priorityTone}`}
                        >
                          {task.priority} Priority
                        </span>
                      ) : (
                        <StatusBadge status={record.recordStatus} compact />
                      )}
                    </div>

                    <div className="mt-1 text-xs font-semibold text-slate-800">
                      {record.currentData.ownerName || '(Missing Owner)'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {record.metadata.village}, {record.metadata.taluk} •{' '}
                      <span className="font-mono">{record.recordId}</span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <span className="truncate text-[10px] text-slate-600">
                        {task.flagSummary}
                      </span>
                      <ConfidenceBadge score={record.overallConfidence} />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </aside>

      {/* RIGHT MAIN PANEL: Side-by-Side Comparison & Officer Resolution */}
      <section className="space-y-5 lg:col-span-8">
        {!activeRecord || !draftData ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <ClipboardList className="h-8 w-8 text-slate-400" />
            <h3 className="mt-3 text-sm font-bold text-slate-800">Select a Record to Inspect</h3>
            <p className="mt-1 text-xs text-slate-500">
              Choose an item from the Review Queue on the left to inspect conflicts and take action.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Top Summary Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono text-base font-bold text-slate-900">
                      {activeRecord.recordId}
                    </h2>
                    <StatusBadge
                      status={activeRecord.recordStatus}
                      resolutionTag={activeRecord.resolutionTag}
                    />
                    <ConfidenceBadge score={activeRecord.overallConfidence} showBar />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Document: <span className="font-medium text-slate-700">{activeRecord.document.fileName}</span>{' '}
                    ({activeRecord.document.scanResolutionDpi} DPI) • Submitted by{' '}
                    {activeRecord.uploadedBy}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRawDoc((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {showRawDoc ? 'Hide Raw OCR' : 'Inspect Raw OCR'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewAuditForRecord(activeRecord.recordId)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <History className="h-3.5 w-3.5" />
                    Audit Trail
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <StateMachineBar currentStatus={activeRecord.recordStatus} />
              </div>

              {showRawDoc && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-950 p-4">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-400">
                    <span>OCR EXTRACTED DOCUMENT TEXT ({activeRecord.document.fileName})</span>
                    <span>{activeRecord.document.scanResolutionDpi} DPI</span>
                  </div>
                  <pre className="max-h-48 overflow-auto font-mono text-xs leading-relaxed text-slate-100">
                    {activeRecord.document.rawOcrText || '(Empty OCR stream)'}
                  </pre>
                </div>
              )}
            </div>

            {/* Side-by-Side Comparison: Extracted vs Reference ParcelProfile */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Side-by-Side Comparison: Extracted vs. Reference ParcelProfile
                  </h3>
                  <p className="text-xs text-slate-500">
                    {referenceParcel
                      ? `Comparing against master ParcelProfile ${referenceParcel.parcelId} (${referenceParcel.village}, ${referenceParcel.taluk})`
                      : 'No matching master ParcelProfile found in registry for automatic field comparison.'}
                  </p>
                </div>
                {hasLocalEdits && (
                  <button
                    type="button"
                    onClick={handleApplySaveEdits}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Field Edits &amp; Re-Check
                  </button>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      <th className="px-3.5 py-2.5">Attribute</th>
                      <th className="px-3.5 py-2.5">Extracted / Editable Value</th>
                      <th className="px-3.5 py-2.5">Reference ParcelProfile</th>
                      <th className="px-3.5 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {COMPARE_FIELDS.map((field) => {
                      const refVal = field.getRefValue(referenceParcel);
                      const curVal = String(draftData[field.key]);
                      const rawVal = String(activeRecord.rawExtracted[field.key]);
                      const conf = activeRecord.fieldConfidences[field.key];
                      const isEdited = rawVal !== curVal;

                      const fieldRule = activeRecord.validationResults.find(
                        (r) => r.fieldKey === field.key && r.status !== 'Pass'
                      );

                      const valuesConflict =
                        referenceParcel &&
                        (field.key === 'areaAcres'
                          ? Math.abs(Number(curVal) - referenceParcel.areaAcres) > 0.05
                          : curVal.trim().toLowerCase() !== refVal.trim().toLowerCase());

                      const rowBg =
                        fieldRule?.status === 'Fail' || valuesConflict
                          ? 'bg-rose-50/40'
                          : fieldRule?.status === 'Warning' || conf < 80
                            ? 'bg-amber-50/40'
                            : 'bg-white';

                      return (
                        <tr key={field.key} className={rowBg}>
                          <td className="px-3.5 py-2.5 align-top">
                            <div className="font-semibold text-slate-800">{field.label}</div>
                            <div className="mt-1">
                              <ConfidenceBadge score={conf} />
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 align-top">
                            <input
                              type={field.inputType}
                              step={field.inputType === 'number' ? '0.01' : undefined}
                              value={curVal}
                              disabled={activeRecord.recordStatus !== 'PendingManualReview'}
                              onChange={(e) => handleFieldEdit(field.key, e.target.value)}
                              className="w-full min-w-[180px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-600"
                            />
                            {isEdited && (
                              <div className="mt-1 text-[10px] text-amber-700">
                                Raw OCR: <span className="font-mono line-through">{rawVal || '(empty)'}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 align-top">
                            <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-700">
                              {refVal}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-right align-top">
                            {fieldRule ? (
                              <RuleStatusBadge status={fieldRule.status} />
                            ) : valuesConflict ? (
                              <RuleStatusBadge status="Warning" />
                            ) : (
                              <RuleStatusBadge status="Pass" />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Automated Rules & GIS Summary */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-8">
                <h3 className="mb-3 text-sm font-bold text-slate-900">
                  Automated Validation Rules (FR-3)
                </h3>
                <div className="space-y-2">
                  {activeRecord.validationResults.map((rule) => (
                    <div
                      key={rule.ruleId}
                      className={`flex items-start justify-between gap-3 rounded-xl border px-3 py-2.5 text-xs ${
                        rule.status === 'Fail'
                          ? 'border-rose-200 bg-rose-50/50'
                          : rule.status === 'Warning'
                            ? 'border-amber-200 bg-amber-50/50'
                            : 'border-slate-200 bg-slate-50/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-slate-500">
                            {rule.ruleId}
                          </span>
                          <span className="font-semibold text-slate-900">{rule.ruleName}</span>
                        </div>
                        <p className="mt-0.5 text-slate-600">{rule.message}</p>
                      </div>
                      <RuleStatusBadge status={rule.status} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-4">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-teal-700" />
                  <h3 className="text-sm font-bold text-slate-900">GIS Boundary Service</h3>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {activeRecord.gisSummary.mapLayer}
                </p>

                <dl className="mt-3 space-y-2.5 text-xs">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <dt className="text-[10px] font-semibold uppercase text-slate-500">
                      Cadastral Polygon
                    </dt>
                    <dd className="mt-0.5 font-mono text-[11px] font-semibold text-slate-900">
                      {activeRecord.gisSummary.coordinatesLabel}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <dt className="text-[10px] font-semibold uppercase text-slate-500">
                      Boundary Match
                    </dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {activeRecord.gisSummary.boundaryMatched ? (
                        <span className="text-emerald-700">Matched to Parcel Polygon</span>
                      ) : (
                        <span className="text-amber-700">Unmapped / Needs Verification</span>
                      )}
                    </dd>
                  </div>
                  <div
                    className={`rounded-lg border p-2.5 ${
                      activeRecord.gisSummary.overlapDetected
                        ? 'border-rose-200 bg-rose-50'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <dt className="text-[10px] font-semibold uppercase text-slate-500">
                      Spatial Overlap Check
                    </dt>
                    <dd className="mt-0.5 font-semibold">
                      {activeRecord.gisSummary.overlapDetected ? (
                        <span className="text-rose-700">
                          {activeRecord.gisSummary.overlapPercent}% overlap with{' '}
                          {activeRecord.gisSummary.adjacentParcelId}
                        </span>
                      ) : (
                        <span className="text-emerald-700">Zero Overlap Detected</span>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Officer Decision Box (FR-5) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Revenue Officer Decision &amp; RoR Sign-Off (FR-5)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Add mandatory review remarks to approve &amp; verify or reject this land record.
                  </p>
                </div>

                {!isOfficer && activeRecord.recordStatus === 'PendingManualReview' && (
                  <button
                    type="button"
                    onClick={onSwitchToOfficer}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Switch to Revenue Officer Role
                  </button>
                )}
              </div>

              {activeRecord.recordStatus !== 'PendingManualReview' ? (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div className="flex items-center gap-2 font-bold text-slate-800">
                    <Lock className="h-4 w-4 text-slate-500" />
                    Record Finalized ({activeRecord.recordStatus})
                  </div>
                  <p className="mt-1 text-slate-600">
                    {activeRecord.reviewNotes || 'No remarks recorded.'}
                  </p>
                  {activeRecord.reviewedBy && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Actioned by: <span className="font-semibold">{activeRecord.reviewedBy}</span>
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-700">
                        Review Remarks / Justification <span className="text-rose-600">*</span>
                      </label>
                      <div className="flex flex-wrap gap-1">
                        {QUICK_REMARKS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => {
                              setRemarks(chip);
                              setFormError(null);
                            }}
                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          >
                            + {chip.slice(0, 32)}...
                          </button>
                        ))}
                      </div>
                    </div>

                    <textarea
                      rows={3}
                      value={remarks}
                      disabled={!isOfficer}
                      onChange={(e) => {
                        setRemarks(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder={
                        isOfficer
                          ? 'Enter verification notes, field correction explanation, or rejection reason...'
                          : 'Switch to Revenue Officer role above to enter review remarks and approve/reject.'
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none disabled:bg-slate-100"
                    />
                  </div>

                  {formError && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={rescanRequired}
                        disabled={!isOfficer}
                        onChange={(e) => setRescanRequired(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                      />
                      <span>
                        Mark as <span className="font-mono font-semibold">RESCAN_REQUIRED</span> if rejected
                      </span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={!canTakeAction}
                        onClick={handleApplySaveEdits}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Save Edits Only
                      </button>

                      <button
                        type="button"
                        disabled={!canTakeAction}
                        onClick={handleReject}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject
                      </button>

                      <button
                        type="button"
                        disabled={!canTakeAction}
                        onClick={handleApprove}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <ShieldAlert className="hidden" />
                        <CheckCircle2 className="h-4 w-4" />
                        Approve &amp; Verify RoR
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
