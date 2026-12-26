import { useEffect, useState } from 'react';
import { MessageSquareWarning, Upload } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import { StatusBadge } from '../../components/common/StatusBadge';
import { InteractiveMap } from '../../components/map/InteractiveMap';
import type { CommunityReport } from '../../types';

export function ReportsPage() {
  const geo = useGeolocation();
  const [myReports, setMyReports] = useState<CommunityReport[]>([]);
  const [publicReports, setPublicReports] = useState<CommunityReport[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('poor_lighting');
  const [severity, setSeverity] = useState('medium');
  const [areaLabel, setAreaLabel] = useState('');
  const [coords, setCoords] = useState<[number, number]>([17.385, 78.4867]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadReports = async () => {
    const [mineRes, pubRes] = await Promise.all([api.get('/reports/mine'), api.get('/reports/public')]);
    setMyReports(mineRes.data.reports || []);
    setPublicReports(pubRes.data.reports || []);
  };

  useEffect(() => {
    loadReports().catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('category', category);
      formData.append('severity', severity);
      formData.append('latitude', String(coords[0]));
      formData.append('longitude', String(coords[1]));
      formData.append('areaLabel', areaLabel);
      formData.append('isAnonymousPublic', 'true');
      if (imageFile) formData.append('image', imageFile);

      const res = await api.post('/reports', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMessage(res.data.message);
      setTitle('');
      setDescription('');
      setAreaLabel('');
      setImageFile(null);
      await loadReports();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold">Community Safety Reports</h1>
        <p className="text-sm text-slate-500">
          Report unsafe locations anonymously. Personal identity is never shown publicly; admins moderate reports before publishing.
        </p>
      </div>

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700">{message}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-5">
        <form onSubmit={handleSubmit} className="card-surface space-y-3 p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <MessageSquareWarning className="h-4 w-4 text-brand-600" /> Submit Safety Report
          </h2>
          <input required className="input-field" placeholder="Short title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <select className="input-field" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="poor_lighting">Poor Lighting</option>
              <option value="harassment">Harassment</option>
              <option value="suspicious_activity">Suspicious Activity</option>
              <option value="unsafe_transit">Unsafe Transit</option>
              <option value="isolated_area">Isolated Area</option>
              <option value="other">Other</option>
            </select>
            <select className="input-field" value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <input className="input-field" placeholder="Area / Landmark hint" value={areaLabel} onChange={(e) => setAreaLabel(e.target.value)} />
          <textarea
            required
            rows={3}
            className="input-field"
            placeholder="Describe the unsafe situation (avoid sharing private personal details)..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pin: {coords[0].toFixed(4)}, {coords[1].toFixed(4)}</span>
            <button
              type="button"
              onClick={async () => {
                const c = await geo.requestCurrentLocation();
                if (c) setCoords([c.latitude, c.longitude]);
              }}
              className="font-semibold text-brand-600 hover:underline"
            >
              Use my GPS
            </button>
          </div>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-3 text-xs text-slate-500 hover:bg-slate-50 dark:border-slate-700">
            <Upload className="h-4 w-4" />
            <span>{imageFile ? imageFile.name : 'Attach optional supporting image'}</span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
          </label>
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? 'Submitting...' : 'Submit Report for Review'}
          </button>
        </form>

        <div className="card-surface p-4 lg:col-span-3">
          <p className="mb-2 text-xs font-semibold text-slate-500">Click the map to place the incident marker</p>
          <InteractiveMap
            center={coords}
            height="420px"
            markers={[
              { id: 'draft', latitude: coords[0], longitude: coords[1], label: 'Report Location', color: 'red' },
              ...publicReports.map((r) => ({
                id: String(r.id || r._id),
                latitude: r.location.latitude,
                longitude: r.location.longitude,
                label: r.title,
                description: r.category.replace('_', ' '),
                color: 'amber' as const,
              })),
            ]}
            onMapClick={(lat, lng) => setCoords([lat, lng])}
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-5">
          <h2 className="mb-3 text-base font-bold">My Submitted Reports ({myReports.length})</h2>
          <div className="space-y-3">
            {myReports.length === 0 ? (
              <p className="text-sm text-slate-500">You have not submitted any reports yet.</p>
            ) : (
              myReports.map((r) => (
                <div key={r._id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold">{r.title}</p>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{r.description}</p>
                  {r.moderatorNotes && (
                    <p className="mt-1 text-[11px] text-brand-600">Moderator note: {r.moderatorNotes}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="mb-3 text-base font-bold">Published Community Reports ({publicReports.length})</h2>
          <div className="space-y-3">
            {publicReports.length === 0 ? (
              <p className="text-sm text-slate-500">No verified community reports published yet.</p>
            ) : (
              publicReports.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold">{r.title}</p>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{r.description}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {r.location.areaLabel || 'Area pinned'} • {new Date(r.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
