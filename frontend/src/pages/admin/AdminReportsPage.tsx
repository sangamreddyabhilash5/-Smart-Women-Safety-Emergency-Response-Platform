import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import type { CommunityReport } from '../../types';

export function AdminReportsPage() {
  const [reports, setReports] = useState<CommunityReport[]>([]);

  const load = () => {
    api.get('/admin/reports').then((res) => setReports(res.data.reports || []));
  };

  useEffect(() => {
    load();
  }, []);

  const moderate = async (id: string, status: string) => {
    await api.patch(`/admin/reports/${id}/moderate`, { status });
    load();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold">Community Report Moderation</h1>
        <p className="text-xs text-slate-500">
          Review submitted unsafe-location reports before publishing them anonymously.
        </p>
      </div>

      <div className="space-y-3">
        {reports.length === 0 ? (
          <div className="card-surface p-8 text-center text-sm text-slate-500">No reports submitted yet.</div>
        ) : (
          reports.map((r) => (
            <div key={r._id} className="card-surface flex flex-wrap items-start justify-between gap-4 p-4">
              <div className="max-w-xl">
                <div className="flex items-center gap-2">
                  <p className="font-bold">{r.title}</p>
                  <StatusBadge status={r.status} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {r.category.replace('_', ' ')} • {r.severity} severity • {r.location.areaLabel || 'Pinned coords'}
                </p>
                <p className="mt-1 text-sm">{r.description}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => moderate(r._id!, 'verified')} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
                  Verify & Publish
                </button>
                <button onClick={() => moderate(r._id!, 'rejected')} className="btn-secondary px-3 py-1.5 text-xs">
                  Reject
                </button>
                <button onClick={() => moderate(r._id!, 'resolved')} className="btn-primary px-3 py-1.5 text-xs">
                  Resolve
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
