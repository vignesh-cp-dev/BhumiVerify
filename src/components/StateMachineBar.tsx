import React from 'react';
import { ArrowRight, Check, AlertTriangle, X } from 'lucide-react';
import type { RecordStatus } from '../domain/types';

interface StateMachineBarProps {
  currentStatus: RecordStatus;
}

export const StateMachineBar: React.FC<StateMachineBarProps> = ({ currentStatus }) => {
  const steps = [
    { key: 'Uploaded', label: 'Uploaded' },
    { key: 'Extracting', label: 'AI Extraction' },
    { key: 'Validating', label: 'Validating' },
    {
      key: 'Outcome',
      label:
        currentStatus === 'Verified'
          ? 'Verified'
          : currentStatus === 'Rejected'
            ? 'Rejected'
            : 'PendingManualReview',
    },
  ];

  const activeIndex =
    currentStatus === 'Uploaded'
      ? 0
      : currentStatus === 'ExtractingText' || currentStatus === 'ExtractingEntities'
        ? 1
        : currentStatus === 'Validating'
          ? 2
          : 3;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5">
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-500">
        <span>Record Lifecycle State Machine</span>
        <span className="font-mono text-slate-600">Current: {currentStatus}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {steps.map((step, idx) => {
          const isCompleted = idx < activeIndex;
          const isCurrent = idx === activeIndex;
          const isOutcome = idx === 3;

          let pillClass =
            'border-slate-200 bg-white text-slate-400';
          let icon: React.ReactNode = null;

          if (isCompleted) {
            pillClass = 'border-teal-200 bg-teal-50 text-teal-800';
            icon = <Check className="h-3 w-3 text-teal-600" />;
          } else if (isCurrent) {
            if (isOutcome && currentStatus === 'Verified') {
              pillClass = 'border-emerald-300 bg-emerald-100 text-emerald-900 ring-2 ring-emerald-500/20';
              icon = <Check className="h-3 w-3 text-emerald-700" />;
            } else if (isOutcome && currentStatus === 'Rejected') {
              pillClass = 'border-rose-300 bg-rose-100 text-rose-900 ring-2 ring-rose-500/20';
              icon = <X className="h-3 w-3 text-rose-700" />;
            } else if (isOutcome && currentStatus === 'PendingManualReview') {
              pillClass = 'border-amber-300 bg-amber-100 text-amber-900 ring-2 ring-amber-500/20';
              icon = <AlertTriangle className="h-3 w-3 text-amber-700" />;
            } else {
              pillClass = 'border-indigo-300 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/20';
            }
          }

          return (
            <React.Fragment key={step.key}>
              <div
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${pillClass}`}
              >
                {icon}
                <span>{step.label}</span>
              </div>
              {idx < steps.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
