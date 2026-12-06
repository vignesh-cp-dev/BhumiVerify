import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  Info,
  RefreshCw,
  ScanText,
  ShieldAlert,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import type { LandRecordData } from '../domain/LandRecord';
import type { SampleLandPreset } from '../domain/OCRService';
import type {
  ExtractedFieldKey,
  ExtractedLandAttributes,
  ParcelMetadata,
} from '../domain/types';
import { SAMPLE_PRESETS } from '../data/sampleRecords';
import { ConfidenceBadge, RuleStatusBadge, StatusBadge } from './StatusBadge';
import { StateMachineBar } from './StateMachineBar';

interface UploadExtractViewProps {
  activeRecord: LandRecordData | null;
  onRunSampleExtraction: (preset: SampleLandPreset, metadata: ParcelMetadata) => void;
  onRunFileExtraction: (file: File, metadata: ParcelMetadata) => Promise<void>;
  onUpdateAndRevalidate: (
    recordId: string,
    updatedAttributes: ExtractedLandAttributes,
    reason: string
  ) => void;
  onNavigateToReview: (recordId: string) => void;
  onNavigateToRecords: (recordId: string) => void;
}

const FIELD_META: {
  key: ExtractedFieldKey;
  label: string;
  type: 'text' | 'number';
  placeholder: string;
}[] = [
  { key: 'ownerName', label: 'Owner Name (Khatedar)', type: 'text', placeholder: 'e.g. Ramesh Gowda K' },
  { key: 'surveyHissaId', label: 'Survey / Hissa ID', type: 'text', placeholder: 'e.g. SY-142/2A' },
  { key: 'areaAcres', label: 'Area (Acres)', type: 'number', placeholder: 'e.g. 2.50' },
  { key: 'landType', label: 'Land Classification / Type', type: 'text', placeholder: 'e.g. Agricultural (Wet)' },
  { key: 'mutationRef', label: 'Mutation Reference', type: 'text', placeholder: 'e.g. MR-2026-1042' },
  { key: 'encumbranceStatus', label: 'Encumbrance Status', type: 'text', placeholder: 'e.g. Clear (Nil)' },
];

export const UploadExtractView: React.FC<UploadExtractViewProps> = ({
  activeRecord,
  onRunSampleExtraction,
  onRunFileExtraction,
  onUpdateAndRevalidate,
  onNavigateToReview,
  onNavigateToRecords,
}) => {
  const [inputMode, setInputMode] = useState<'sample' | 'file'>('sample');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(SAMPLE_PRESETS[0].sampleId);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [metadata, setMetadata] = useState<ParcelMetadata>({ ...SAMPLE_PRESETS[0].metadata });
  const [isProcessing, setIsProcessing] = useState(false);
  const [inspectMode, setInspectMode] = useState<'fields' | 'ocr' | 'json'>('fields');
  const [draftEdits, setDraftEdits] = useState<ExtractedLandAttributes | null>(null);
  const [editedRecordId, setEditedRecordId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedPreset =
    SAMPLE_PRESETS.find((p) => p.sampleId === selectedPresetId) ?? SAMPLE_PRESETS[0];

  // Sync draft form whenever activeRecord changes
  const formValues: ExtractedLandAttributes | null =
    activeRecord && editedRecordId === activeRecord.recordId && draftEdits
      ? draftEdits
      : activeRecord
        ? activeRecord.currentData
        : null;

  const hasUnsavedEdits =
    Boolean(activeRecord) &&
    Boolean(formValues) &&
    JSON.stringify(formValues) !== JSON.stringify(activeRecord?.currentData);

  const handleSelectPreset = (preset: SampleLandPreset) => {
    setInputMode('sample');
    setSelectedPresetId(preset.sampleId);
    setMetadata({ ...preset.metadata });
  };

  const handleFilePicked = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    setInputMode('file');
  };

  const handleExtractAndValidate = async () => {
    setIsProcessing(true);
    // Short micro-delay makes the OCR -> Validate pipeline feel realistic without slowing down a 2-min demo
    await new Promise((r) => setTimeout(r, 260));
    try {
      if (inputMode === 'sample') {
        onRunSampleExtraction(selectedPreset, metadata);
      } else if (selectedFile) {
        await onRunFileExtraction(selectedFile, metadata);
      }
      setDraftEdits(null);
      setEditedRecordId(null);
      setInspectMode('fields');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadSampleJson = () => {
    const samplePayload = {
      village: 'Singanayakanahalli',
      taluk: 'Yelahanka',
      district: 'Bengaluru Urban',
      surveyNo: '142',
      hissaNo: '2A',
      ownerName: 'Ramesh Gowda K',
      areaAcres: 2.5,
      landType: 'Agricultural (Wet / Irrigated)',
      mutationRef: 'MR-2026-1042',
      encumbranceStatus: 'Clear (Nil)',
    };
    const blob = new Blob([JSON.stringify(samplePayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample_land_record_142_2A.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSimulateCorruptUpload = async () => {
    const corruptFile = new File([''], 'damaged_corrupt_scan.pdf', {
      type: 'application/pdf',
    });
    setSelectedFile(corruptFile);
    setInputMode('file');
    setIsProcessing(true);
    await new Promise((r) => setTimeout(r, 200));
    await onRunFileExtraction(corruptFile, metadata);
    setIsProcessing(false);
  };

  const handleFieldChange = (key: ExtractedFieldKey, value: string) => {
    if (!activeRecord) return;
    const base = formValues ?? activeRecord.currentData;
    const updated: ExtractedLandAttributes = {
      ...base,
      [key]: key === 'areaAcres' ? (value === '' ? 0 : Number(value)) : value,
    };
    setEditedRecordId(activeRecord.recordId);
    setDraftEdits(updated);
  };

  const handleSaveAndRevalidate = () => {
    if (!activeRecord || !formValues) return;
    onUpdateAndRevalidate(
      activeRecord.recordId,
      formValues,
      'Operator updated extracted attributes before review.'
    );
    setDraftEdits(null);
    setEditedRecordId(null);
  };

  const failCount =
    activeRecord?.validationResults.filter((r) => r.status === 'Fail').length ?? 0;
  const warnCount =
    activeRecord?.validationResults.filter((r) => r.status === 'Warning').length ?? 0;
  const passCount =
    activeRecord?.validationResults.filter((r) => r.status === 'Pass').length ?? 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* LEFT: Ingestion & Parcel Metadata (FR-1) */}
      <section className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                1. Document Input &amp; Parcel Metadata
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                FR-1: Upload a land record file or select a realistic preloaded RTC/deed scenario.
              </p>
            </div>
            <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
              FR-1
            </span>
          </div>

          {/* Mode Toggle */}
          <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setInputMode('sample')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                inputMode === 'sample'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-700" />
              Preloaded Samples (5)
            </button>
            <button
              type="button"
              onClick={() => setInputMode('file')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                inputMode === 'file'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileUp className="h-3.5 w-3.5 text-indigo-700" />
              Upload File (PDF/Img/JSON)
            </button>
          </div>

          {inputMode === 'sample' ? (
            <div className="space-y-2">
              {SAMPLE_PRESETS.map((preset) => {
                const isSelected = preset.sampleId === selectedPresetId;
                const badgeToneClass =
                  preset.badgeTone === 'emerald'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : preset.badgeTone === 'amber'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : preset.badgeTone === 'rose'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200';

                return (
                  <button
                    key={preset.sampleId}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/40 ring-2 ring-teal-600/15'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-xs font-bold text-slate-900">{preset.title}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeToneClass}`}
                      >
                        {preset.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                      {preset.description}
                    </p>
                    <div className="mt-1.5 flex items-center gap-3 font-mono text-[10px] text-slate-500">
                      <span>{preset.fileName}</span>
                      <span>•</span>
                      <span>{preset.scanResolutionDpi} DPI</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0] ?? null;
                  handleFilePicked(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/80 px-4 py-7 text-center transition hover:border-teal-500 hover:bg-teal-50/30"
              >
                <UploadCloud className="h-8 w-8 text-teal-700" />
                <p className="mt-2 text-xs font-semibold text-slate-800">
                  {selectedFile
                    ? `Selected: ${selectedFile.name} (${Math.max(1, Math.round(selectedFile.size / 1024))} KB)`
                    : 'Click to browse or drop a land record file'}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Supports <span className="font-mono">.pdf, .png, .jpg, .json, .csv, .txt</span> (Max 15 MB)
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.json,.csv,.txt"
                  className="hidden"
                  onChange={(e) => handleFilePicked(e.target.files?.[0] ?? null)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleDownloadSampleJson}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5 text-teal-700" />
                  Download Sample JSON
                </button>
                <button
                  type="button"
                  onClick={handleSimulateCorruptUpload}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Test Corrupt File Rejection
                </button>
              </div>
            </div>
          )}

          {/* Parcel Metadata Form */}
          <div className="mt-5 border-t border-slate-200 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Parcel Metadata Inputs
              </h3>
              <span className="text-[11px] text-slate-500">Cross-checked against ParcelProfile</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  District
                </label>
                <input
                  type="text"
                  value={metadata.district}
                  onChange={(e) => setMetadata({ ...metadata, district: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                  placeholder="Bengaluru Urban"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  Taluk
                </label>
                <input
                  type="text"
                  value={metadata.taluk}
                  onChange={(e) => setMetadata({ ...metadata, taluk: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                  placeholder="Yelahanka"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  Village / Hobli
                </label>
                <input
                  type="text"
                  value={metadata.village}
                  onChange={(e) => setMetadata({ ...metadata, village: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                  placeholder="Singanayakanahalli"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  Survey No.
                </label>
                <input
                  type="text"
                  value={metadata.surveyNo}
                  onChange={(e) => setMetadata({ ...metadata, surveyNo: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 font-mono text-xs text-slate-900 px-3 py-1.5 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                  placeholder="142"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  Hissa No.
                </label>
                <input
                  type="text"
                  value={metadata.hissaNo}
                  onChange={(e) => setMetadata({ ...metadata, hissaNo: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 font-mono text-xs text-slate-900 px-3 py-1.5 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                  placeholder="2A"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={isProcessing || (inputMode === 'file' && !selectedFile)}
              onClick={handleExtractAndValidate}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Running OCR &amp; ValidationEngine...</span>
                </>
              ) : (
                <>
                  <ScanText className="h-4 w-4" />
                  <span>Extract &amp; Validate</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* RIGHT: Extracted Attributes & Confidence Inspection (FR-2) */}
      <section className="space-y-5 lg:col-span-7">
        {!activeRecord ? (
          <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-bold text-slate-900">
              Ready for Extraction &amp; Validation
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              Pick one of the 5 preloaded Karnataka land record scenarios on the left (or upload a
              file) and click <strong className="text-slate-700">Extract &amp; Validate</strong>{' '}
              to inspect per-field confidence scores and rule-check routing.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            {/* Record Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-slate-900">
                    {activeRecord.recordId}
                  </span>
                  <StatusBadge
                    status={activeRecord.recordStatus}
                    resolutionTag={activeRecord.resolutionTag}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Source: <span className="font-medium text-slate-700">{activeRecord.document.fileName}</span>{' '}
                  • {activeRecord.metadata.village}, {activeRecord.metadata.taluk}
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                <span className="text-[11px] font-semibold text-slate-600">
                  Overall Confidence:
                </span>
                <ConfidenceBadge score={activeRecord.overallConfidence} showBar />
              </div>
            </div>

            {/* State Machine Bar */}
            <div className="mt-4">
              <StateMachineBar currentStatus={activeRecord.recordStatus} />
            </div>

            {/* Corrupt File Banner if Rejected on Upload */}
            {activeRecord.recordStatus === 'Rejected' &&
              activeRecord.resolutionTag === 'CORRUPT_FILE' && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
                  <div className="flex items-center gap-2 font-bold">
                    <ShieldAlert className="h-4 w-4 text-rose-600" />
                    Document Rejected During Pre-Processing (CORRUPT_FILE)
                  </div>
                  <p className="mt-1 text-rose-800">{activeRecord.reviewNotes}</p>
                </div>
              )}

            {/* View Switcher: Structured Fields vs Raw OCR vs JSON */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setInspectMode('fields')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
                    inspectMode === 'fields'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ScanText className="h-3.5 w-3.5 text-teal-700" />
                  Extracted Fields (FR-2)
                </button>
                <button
                  type="button"
                  onClick={() => setInspectMode('ocr')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
                    inspectMode === 'ocr'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5 text-slate-600" />
                  Raw OCR Text
                </button>
                <button
                  type="button"
                  onClick={() => setInspectMode('json')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
                    inspectMode === 'json'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5 text-indigo-600" />
                  Structured JSON
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                  {passCount} Pass
                </span>
                {warnCount > 0 && (
                  <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                    {warnCount} Warn
                  </span>
                )}
                {failCount > 0 && (
                  <span className="rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                    {failCount} Fail
                  </span>
                )}
              </div>
            </div>

            {inspectMode === 'fields' && formValues && (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {FIELD_META.map((field) => {
                    const conf = activeRecord.fieldConfidences[field.key];
                    const rawVal = String(activeRecord.rawExtracted[field.key]);
                    const curVal = String(formValues[field.key]);
                    const wasCorrected = rawVal !== String(activeRecord.currentData[field.key]);
                    const relatedRule = activeRecord.validationResults.find(
                      (r) => r.fieldKey === field.key && r.status !== 'Pass'
                    );

                    return (
                      <div
                        key={field.key}
                        className={`rounded-xl border p-3 transition ${
                          relatedRule?.status === 'Fail'
                            ? 'border-rose-200 bg-rose-50/40'
                            : relatedRule?.status === 'Warning' || conf < 80
                              ? 'border-amber-200 bg-amber-50/40'
                              : 'border-slate-200 bg-slate-50/40'
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <label className="text-[11px] font-bold text-slate-700">
                            {field.label}
                          </label>
                          <ConfidenceBadge score={conf} />
                        </div>

                        <input
                          type={field.type}
                          step={field.type === 'number' ? '0.01' : undefined}
                          value={curVal}
                          disabled={activeRecord.resolutionTag === 'CORRUPT_FILE'}
                          onChange={(e) => handleFieldChange(field.key, e.target.value)}
                          placeholder={field.placeholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none disabled:bg-slate-100"
                        />

                        {wasCorrected && (
                          <div className="mt-1 text-[10px] text-slate-500">
                            Original OCR: <span className="font-mono line-through">{rawVal || '(empty)'}</span>
                          </div>
                        )}
                        {relatedRule && (
                          <div
                            className={`mt-1.5 flex items-start gap-1 text-[11px] ${
                              relatedRule.status === 'Fail' ? 'text-rose-700' : 'text-amber-800'
                            }`}
                          >
                            <Info className="mt-0.5 h-3 w-3 shrink-0" />
                            <span>{relatedRule.message}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                  <div className="flex items-center gap-2">
                    {hasUnsavedEdits && (
                      <button
                        type="button"
                        onClick={handleSaveAndRevalidate}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-700"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Save Edits &amp; Re-Validate
                      </button>
                    )}
                    {!hasUnsavedEdits && activeRecord.recordStatus === 'Verified' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Auto-Verified (&ge; 90% confidence &amp; 0 errors)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {activeRecord.recordStatus === 'PendingManualReview' && (
                      <button
                        type="button"
                        onClick={() => onNavigateToReview(activeRecord.recordId)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
                      >
                        <span>Open in Review Queue</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigateToRecords(activeRecord.recordId)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      View in Audit Log
                    </button>
                  </div>
                </div>
              </div>
            )}

            {inspectMode === 'ocr' && (
              <div className="mt-4">
                <pre className="max-h-80 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                  {activeRecord.document.rawOcrText || '(No OCR text extracted)'}
                </pre>
              </div>
            )}

            {inspectMode === 'json' && (
              <div className="mt-4">
                <pre className="max-h-80 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-300">
                  {JSON.stringify(
                    {
                      recordId: activeRecord.recordId,
                      status: activeRecord.recordStatus,
                      overallConfidence: activeRecord.overallConfidence,
                      metadata: activeRecord.metadata,
                      extractedAttributes: activeRecord.currentData,
                      fieldConfidences: activeRecord.fieldConfidences,
                    },
                    null,
                    2
                  )}
                </pre>
              </div>
            )}

            {/* Quick Validation Snapshot */}
            {activeRecord.validationResults.length > 0 && (
              <div className="mt-5 border-t border-slate-200 pt-4">
                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                  Automated Rule Check Highlights (FR-3)
                </h4>
                <div className="space-y-1.5">
                  {activeRecord.validationResults
                    .filter((r) => r.status !== 'Pass')
                    .slice(0, 4)
                    .map((rule) => (
                      <div
                        key={rule.ruleId}
                        className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">
                            {rule.ruleId}: {rule.ruleName}
                          </span>
                          <p className="mt-0.5 text-slate-600">{rule.message}</p>
                        </div>
                        <RuleStatusBadge status={rule.status} />
                      </div>
                    ))}
                  {failCount === 0 && warnCount === 0 && (
                    <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      All {passCount} validation &amp; GIS boundary checks passed with zero conflicts.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
