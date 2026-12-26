import { useEffect, useState } from 'react';
import { History, MapPin } from 'lucide-react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import type { EmergencyIncident } from '../../types';

export function HistoryPage() {
  const [incidents, setIncidents] = useState<EmergencyIncident[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api
      .get('/sos')
      .then((res) => setIncidents(res.data.incidents || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: 'resolved' | 'cancelled') => {
    await api.patch(`/sos/${id}/status`, { status });
    load();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold">
          <History className="h-6 w-6 text-brand-600" /> Emergency History
        </h1>
        <p className="text-sm text-slate-500">
          Complete audit trail of SOS activations, offline sync events, and contact notification attempts.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading history...</p>
      ) : incidents.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          No emergency incidents recorded on your account.
        </div>
      ) : (
        <div className="space-y-4">
          {incidents.map((inc) => (
            <div key={inc._id} className="card-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold capitalize">{inc.triggerType.replace('-', ' ')} SOS</h3>
                  <p className="text-xs text-slate-500">
                    Triggered: {new Date(inc.triggeredAt).toLocaleString()}
                    {inc.syncedAt ? ` • Synced: ${new Date(inc.syncedAt).toLocaleString()}` : ''}
                  </p>
                </div>
                <StatusBadge status={inc.status} />
              </div>

              <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">{inc.message}</p>

              {inc.location && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${inc.location.latitude}&mlon=${inc.location.longitude}#map=16/${inc.location.latitude}/${inc.location.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  {inc.location.latitude.toFixed(5)}, {inc.location.longitude.toFixed(5)} ↗
                </a>
              )}

              {inc.notificationAttempts?.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="text-[11px] font-bold uppercase text-slate-400">Notification Attempts</p>
                  {inc.notificationAttempts.map((a, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <span>
                        {a.contactName} ({a.channel})
                      </span>
                      <StatusBadge status={a.status} />
                    </div>
                  ))}
                </div>
              )}

              {inc.status === 'active' && (
                <div className="mt-4 flex gap-2">
                  <button onClick={() => updateStatus(inc._id, 'resolved')} className="btn-primary px-3 py-1.5 text-xs">
                    Mark Resolved
                  </button>
                  <button onClick={() => updateStatus(inc._id, 'cancelled')} className="btn-secondary px-3 py-1.5 text-xs">
                    Cancel Alert
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
