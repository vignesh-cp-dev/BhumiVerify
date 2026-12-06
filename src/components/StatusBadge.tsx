import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileWarning,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type {
  AuditAction,
  RecordStatus,
  ResolutionTag,
  ValidationCheckStatus,
} from '../domain/types';

export const StatusBadge: React.FC<{
  status: RecordStatus;
  resolutionTag?: ResolutionTag;
  compact?: boolean;
}> = ({ status, resolutionTag, compact = false }) => {
  const styles: Record<RecordStatus, { bg: string; label: string; icon: React.ReactNode }> = {
    Uploaded: {
      bg: 'bg-slate-100 text-slate-700 border-slate-200',
      label: 'Uploaded',
      icon: <Clock className="h-3.5 w-3.5" />,
    },
    ExtractingText: {
      bg: 'bg-sky-50 text-sky-700 border-sky-200',
      label: 'ExtractingText',
      icon: <Clock className="h-3.5 w-3.5 animate-spin" />,
    },
    ExtractingEntities: {
      bg: 'bg-sky-50 text-sky-700 border-sky-200',
      label: 'ExtractingEntities',
      icon: <Clock className="h-3.5 w-3.5 animate-spin" />,
    },
    Validating: {
      bg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      label: 'Validating',
      icon: <Clock className="h-3.5 w-3.5 animate-spin" />,
    },
    PendingManualReview: {
      bg: 'bg-amber-50 text-amber-800 border-amber-200',
      label: compact ? 'Flagged (Review)' : 'PendingManualReview',
      icon: <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />,
    },
    Verified: {
      bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      label:
        !compact && resolutionTag === 'AUTO_VERIFIED'
          ? 'Verified (Auto)'
          : !compact && resolutionTag === 'OFFICER_APPROVED'
            ? 'Verified (Officer)'
            : 'Verified',
      icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />,
    },
    Rejected: {
      bg: 'bg-rose-50 text-rose-800 border-rose-200',
      label:
        !compact && resolutionTag === 'RESCAN_REQUIRED'
          ? 'Rejected · Rescan'
          : !compact && resolutionTag === 'CORRUPT_FILE'
            ? 'Rejected · Corrupt'
            : 'Rejected',
      icon: <XCircle className="h-3.5 w-3.5 text-rose-600" />,
    },
  };

  const cfg = styles[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.bg}`}
    >
      {cfg.icon}
      <span>{cfg.label}</span>
    </span>
  );
};

export const RuleStatusBadge: React.FC<{ status: ValidationCheckStatus }> = ({ status }) => {
  if (status === 'Pass') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Pass
      </span>
    );
  }
  if (status === 'Warning') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
        <FileWarning className="h-3.5 w-3.5" />
        Warning
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
      <ShieldAlert className="h-3.5 w-3.5" />
      Fail
    </span>
  );
};

export const ConfidenceBadge: React.FC<{ score: number; showBar?: boolean }> = ({
  score,
  showBar = false,
}) => {
  const tone =
    score >= 90
      ? {
          text: 'text-emerald-700',
          bg: 'bg-emerald-50 border-emerald-200',
          bar: 'bg-emerald-500',
        }
      : score >= 75
        ? {
            text: 'text-amber-800',
            bg: 'bg-amber-50 border-amber-200',
            bar: 'bg-amber-500',
          }
        : {
            text: 'text-rose-700',
            bg: 'bg-rose-50 border-rose-200',
            bar: 'bg-rose-500',
          };

  return (
    <div className="inline-flex items-center gap-2">
      <span
        className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-xs font-semibold ${tone.bg} ${tone.text}`}
      >
        {score}%
      </span>
      {showBar && (
        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
            style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
          />
        </div>
      )}
    </div>
  );
};

export const AuditActionBadge: React.FC<{ action: AuditAction }> = ({ action }) => {
  const map: Record<AuditAction, string> = {
    Uploaded: 'bg-slate-100 text-slate-700 border-slate-200',
    Extracted: 'bg-sky-50 text-sky-700 border-sky-200',
    Validated: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Edited: 'bg-amber-50 text-amber-800 border-amber-200',
    Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${map[action]}`}
    >
      {action}
    </span>
  );
};
