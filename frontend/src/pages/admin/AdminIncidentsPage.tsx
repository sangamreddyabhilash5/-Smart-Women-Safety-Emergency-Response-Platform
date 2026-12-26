import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import type { EmergencyIncident } from '../../types';

export function AdminIncidentsPage() {
  const [incidents, setIncidents] = useState<EmergencyIncident[]>([]);
  const [filter, setFilter] = useState('');

  const load = (status = '') => {
    api
      .get('/admin/incidents', { params: status ? { status } : {} })
      .then((res) => setIncidents(res.data.incidents || []));
  };

  useEffect(() => {
    load();
  }, []);

  const setStatus = async (id: string, status: 'acknowledged' | 'resolved' | 'cancelled') => {
    await api.patch(`/sos/${id}/status`, { status });
    load(filter);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Incident Management</h1>
        <select
          className="input-field w-44"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            load(e.target.value);
          }}
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="resolved">Resolved</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="space-y-3">
        {incidents.map((inc) => {
          const owner = typeof inc.userId === 'object' ? inc.userId : null;
          return (
            <div key={inc._id} className="card-surface flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold">{owner?.fullName || 'User'}</p>
                  <StatusBadge status={inc.status} />
                </div>
                <p className="text-xs text-slate-500">
                  {inc.triggerType} • {new Date(inc.triggeredAt).toLocaleString()}
                </p>
                <p className="mt-1 text-xs">{inc.message}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {inc.status === 'active' && (
                  <button onClick={() => setStatus(inc._id, 'acknowledged')} className="btn-secondary px-3 py-1.5 text-xs">
                    Acknowledge
                  </button>
                )}
                {inc.status !== 'resolved' && (
                  <button onClick={() => setStatus(inc._id, 'resolved')} className="btn-primary px-3 py-1.5 text-xs">
                    Resolve
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
