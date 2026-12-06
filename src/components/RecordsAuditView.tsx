import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Database,
  ExternalLink,
  Filter,
  History,
  Search,
  User,
} from 'lucide-react';
import type { AuditEntryData } from '../domain/AuditLog';
import type { LandRecordData } from '../domain/LandRecord';
import { parcelRegistry } from '../domain/ParcelProfile';
import type { AuditAction, RecordStatus } from '../domain/types';
import { AuditActionBadge, ConfidenceBadge, StatusBadge } from './StatusBadge';

interface RecordsAuditViewProps {
  records: LandRecordData[];
  auditEntries: AuditEntryData[];
  statusFilter: RecordStatus | 'ALL';
  onStatusFilterChange: (status: RecordStatus | 'ALL') => void;
  selectedAuditRecordId: string | null;
  onSelectAuditRecordId: (recordId: string | null) => void;
  onOpenInReview: (recordId: string) => void;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const RecordsAuditView: React.FC<RecordsAuditViewProps> = ({
  records,
  auditEntries,
  statusFilter,
  onStatusFilterChange,
  selectedAuditRecordId,
  onSelectAuditRecordId,
  onOpenInReview,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<AuditAction | 'ALL'>('ALL');
  const [showParcelRegistry, setShowParcelRegistry] = useState(false);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.recordStatus !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        rec.recordId,
        rec.currentData.surveyHissaId,
        rec.currentData.ownerName,
        rec.metadata.village,
        rec.metadata.taluk,
        rec.metadata.district,
        rec.document.fileName,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [records, statusFilter, searchQuery]);

  const displayedAudit = useMemo(() => {
    const filtered = auditEntries.filter((entry) => {
      if (selectedAuditRecordId && entry.recordId !== selectedAuditRecordId) return false;
      if (actionFilter !== 'ALL' && entry.action !== actionFilter) return false;
      return true;
    });
    // Chronological ascending when inspecting a specific record; newest-first for global log
    return [...filtered].sort((a, b) => {
      const diff = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
      return selectedAuditRecordId ? diff : -diff;
    });
  }, [auditEntries, selectedAuditRecordId, actionFilter]);

  const referenceParcels = useMemo(() => parcelRegistry.listAll(), []);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* LEFT: Searchable Land Records Table + Reference Registry */}
      <section className="space-y-5 xl:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Digitized Land Records Registry (FR-6)
              </h2>
              <p className="text-xs text-slate-500">
                Search, filter, and inspect every processed land record and its verification state.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowParcelRegistry((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Database className="h-3.5 w-3.5 text-teal-700" />
              {showParcelRegistry ? 'Hide Master ParcelProfiles' : 'View Master ParcelProfiles (6)'}
            </button>
          </div>

          {/* Search + Status Filters */}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Survey/Hissa, Owner, Village, Record ID..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'Verified', 'PendingManualReview', 'Rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onStatusFilterChange(st)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    statusFilter === st
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {st === 'ALL'
                    ? 'All'
                    : st === 'PendingManualReview'
                      ? 'Flagged'
                      : st}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="px-3.5 py-2.5">Record / Survey</th>
                  <th className="px-3.5 py-2.5">Owner &amp; Jurisdiction</th>
                  <th className="px-3.5 py-2.5">Extent</th>
                  <th className="px-3.5 py-2.5">Confidence</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                      No land records match the current search/filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const isSelectedForAudit = selectedAuditRecordId === rec.recordId;
                    const wasEdited =
                      JSON.stringify(rec.rawExtracted) !== JSON.stringify(rec.currentData);

                    return (
                      <tr
                        key={rec.recordId}
                        onClick={() => onSelectAuditRecordId(rec.recordId)}
                        className={`cursor-pointer transition ${
                          isSelectedForAudit
                            ? 'bg-teal-50/50'
                            : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-3.5 py-3 align-top">
                          <div className="font-mono font-bold text-slate-900">
                            {rec.currentData.surveyHissaId || '—'}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                            {rec.recordId}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 align-top">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                            <span>{rec.currentData.ownerName || '(Missing)'}</span>
                            {wasEdited && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                                EDITED
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {rec.metadata.village}, {rec.metadata.taluk}
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            Updated {formatTimestamp(rec.updatedAt)}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 align-top font-mono text-slate-800">
                          {rec.currentData.areaAcres.toFixed(2)} ac
                        </td>
                        <td className="px-3.5 py-3 align-top">
                          <ConfidenceBadge score={rec.overallConfidence} showBar />
                        </td>
                        <td className="px-3.5 py-3 align-top">
                          <StatusBadge
                            status={rec.recordStatus}
                            resolutionTag={rec.resolutionTag}
                            compact
                          />
                        </td>
                        <td
                          className="px-3.5 py-3 text-right align-top"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectAuditRecordId(rec.recordId)}
                              className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                isSelectedForAudit
                                  ? 'border-teal-600 bg-teal-600 text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              Audit
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenInReview(rec.recordId)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              title="Inspect in Validation & Review View"
                            >
                              <span>Inspect</span>
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Collapsible Master ParcelProfiles Reference */}
        {showParcelRegistry && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900">
              Master Bhoomi Reference Registry (`ParcelProfile` Fixtures)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Authoritative baseline parcels used by `ValidationEngine` and `GISService` for cross-record verification.
            </p>
            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    <th className="px-3 py-2">Survey/Hissa</th>
                    <th className="px-3 py-2">Registered Owner</th>
                    <th className="px-3 py-2">Village / Taluk</th>
                    <th className="px-3 py-2">Area</th>
                    <th className="px-3 py-2">Mutation Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {referenceParcels.map((p) => (
                    <tr key={p.parcelId} className="bg-white">
                      <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                        {p.surveyHissaId}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-800">{p.registeredOwner}</td>
                      <td className="px-3 py-2 text-slate-600">
                        {p.village}, {p.taluk}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-700">
                        {p.areaAcres.toFixed(2)} ac
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">{p.lastMutationRef}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* RIGHT: Chronological Audit Log Panel (FR-6) */}
      <aside className="xl:col-span-5">
        <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-teal-700" />
                <h2 className="text-base font-bold text-slate-900">
                  Chronological Audit Log
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {selectedAuditRecordId
                  ? `Showing immutable trail for ${selectedAuditRecordId} (oldest → newest)`
                  : `Showing all system events (${auditEntries.length} total, newest first)`}
              </p>
            </div>

            {selectedAuditRecordId && (
              <button
                type="button"
                onClick={() => onSelectAuditRecordId(null)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                Show All Activity
              </button>
            )}
          </div>

          {/* Action Type Filter */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Filter className="mr-1 h-3.5 w-3.5 text-slate-400" />
            {(
              ['ALL', 'Uploaded', 'Extracted', 'Validated', 'Edited', 'Approved', 'Rejected'] as const
            ).map((act) => (
              <button
                key={act}
                type="button"
                onClick={() => setActionFilter(act)}
                className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                  actionFilter === act
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {act}
              </button>
            ))}
          </div>

          {/* Timeline */}
          <div className="mt-4 max-h-[600px] space-y-3 overflow-y-auto pr-1">
            {displayedAudit.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                No audit entries match this filter.
              </div>
            ) : (
              displayedAudit.map((entry) => (
                <div
                  key={entry.logId}
                  className="relative rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AuditActionBadge action={entry.action} />
                      <button
                        type="button"
                        onClick={() => onSelectAuditRecordId(entry.recordId)}
                        className="font-mono text-[11px] font-bold text-slate-800 hover:text-teal-700 hover:underline"
                      >
                        {entry.recordId}
                      </button>
                      {entry.surveyHissaId && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 ring-1 ring-slate-200">
                          {entry.surveyHissaId}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                      <Clock className="h-3 w-3" />
                      {formatTimestamp(entry.timestamp)}
                    </span>
                  </div>

                  <p className="mt-2 leading-relaxed text-slate-700">{entry.reason}</p>

                  {entry.changedFields && entry.changedFields.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px] text-amber-800">
                      <span className="font-semibold">Modified fields:</span>
                      {entry.changedFields.map((f) => (
                        <span
                          key={f}
                          className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-semibold"
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2 text-[10px] text-slate-500">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <User className="h-3 w-3 text-slate-400" />
                      {entry.actorName} ({entry.actorRole})
                    </span>

                    {entry.toStatus && (
                      <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                        {entry.fromStatus ? (
                          <>
                            <span>{entry.fromStatus}</span>
                            <ArrowRight className="h-2.5 w-2.5" />
                            <span className="font-semibold text-slate-900">{entry.toStatus}</span>
                          </>
                        ) : (
                          <span className="font-semibold text-slate-900">{entry.toStatus}</span>
                        )}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
