import React from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileUp,
  Landmark,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  UserCog,
  XCircle,
} from 'lucide-react';
import type { RecordStatus, UserRole } from '../domain/types';

export type AppTab = 'upload' | 'review' | 'records';

interface HeaderBarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  activeRole: UserRole;
  onRoleChange: (role: UserRole) => void;
  counts: {
    total: number;
    verified: number;
    pendingReview: number;
    rejected: number;
  };
  onQuickFilterStatus: (status: RecordStatus | 'ALL') => void;
  onResetDemo: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeTab,
  onTabChange,
  activeRole,
  onRoleChange,
  counts,
  onQuickFilterStatus,
  onResetDemo,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Top Row: Brand + Counters + Role Switcher */}
        <div className="flex flex-col gap-3 py-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 to-slate-900 text-white shadow-sm">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  BhumiVerify
                </h1>
              </div>
              <p className="text-xs text-slate-500">
                Intelligent Land Record Digitization &amp; Validation System
              </p>
            </div>
          </div>

          {/* Summary Counters */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2.5">
            <button
              type="button"
              onClick={() => onQuickFilterStatus('ALL')}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left transition hover:border-slate-300 hover:bg-slate-100"
              title="View all records"
            >
              <Database className="h-4 w-4 text-slate-500" />
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Total Records
                </div>
                <div className="font-mono text-sm font-bold text-slate-900">{counts.total}</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onQuickFilterStatus('Verified')}
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-left transition hover:bg-emerald-100/70"
              title="Filter Verified records"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                  Verified
                </div>
                <div className="font-mono text-sm font-bold text-emerald-900">
                  {counts.verified}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('review')}
              className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-1.5 text-left transition hover:bg-amber-100/80"
              title="Open Human-in-the-Loop Review Queue"
            >
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                  Flagged Review
                </div>
                <div className="font-mono text-sm font-bold text-amber-950">
                  {counts.pendingReview}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onQuickFilterStatus('Rejected')}
              className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-left transition hover:bg-rose-100/70"
              title="Filter Rejected records"
            >
              <XCircle className="h-4 w-4 text-rose-600" />
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-700">
                  Rejected
                </div>
                <div className="font-mono text-sm font-bold text-rose-900">
                  {counts.rejected}
                </div>
              </div>
            </button>
          </div>

          {/* Actor Switcher & Reset */}
          <div className="flex items-center justify-between gap-2 lg:justify-end">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => onRoleChange('Operator')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                  activeRole === 'Operator'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCog className="h-3.5 w-3.5 text-teal-700" />
                Operator
              </button>
              <button
                type="button"
                onClick={() => onRoleChange('RevenueOfficer')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                  activeRole === 'RevenueOfficer'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5 text-indigo-700" />
                Revenue Officer
              </button>
            </div>

            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              title="Reset to default sample dataset"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="-mb-px flex gap-1 overflow-x-auto" aria-label="Primary Views">
          <button
            type="button"
            onClick={() => onTabChange('upload')}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === 'upload'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
            }`}
          >
            <FileUp className="h-4 w-4" />
            <span>Upload &amp; Extraction</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
              FR-1 / FR-2
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('review')}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === 'review'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
            }`}
          >
            <ClipboardCheck className="h-4 w-4" />
            <span>Validation &amp; Review Queue</span>
            {counts.pendingReview > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-white">
                {counts.pendingReview}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('records')}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === 'records'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
            }`}
          >
            <Database className="h-4 w-4" />
            <span>Records &amp; Audit Log</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
              FR-6
            </span>
          </button>
        </nav>
      </div>
    </header>
  );
};
