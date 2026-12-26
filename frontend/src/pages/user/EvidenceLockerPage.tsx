import { useEffect, useState } from 'react';
import { FolderLock, Upload, Download, Trash2, ShieldCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { EmergencyIncident, EvidenceItem } from '../../types';

export function EvidenceLockerPage() {
  const { token } = useAuth();
  const [items, setItems] = useState<EvidenceItem[]>([]);
  const [incidents, setIncidents] = useState<EmergencyIncident[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [incidentId, setIncidentId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadData = async () => {
    const [eRes, iRes] = await Promise.all([api.get('/evidence'), api.get('/sos')]);
    setItems(eRes.data.evidence || []);
    setIncidents(iRes.data.incidents || []);
  };

  useEffect(() => {
    loadData().catch(() => {});
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Select a file to upload.');
      return;
    }
    setUploading(true);
    setError(null);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('description', description);
      if (incidentId) fd.append('incidentId', incidentId);
      fd.append('file', file);
      await api.post('/evidence', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setTitle('');
      setDescription('');
      setIncidentId('');
      setFile(null);
      setMessage('Evidence securely uploaded with SHA-256 integrity hash.');
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Permanently delete this evidence file?')) return;
    await api.delete(`/evidence/${id}`);
    await loadData();
  };

  const baseApi = import.meta.env.VITE_API_URL || '/api';

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold">Emergency Evidence Locker</h1>
        <p className="text-sm text-slate-500">
          Store images, PDFs, or audio recordings privately with authenticated access and SHA-256 integrity verification.
        </p>
      </div>

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700">{message}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-5">
        <form onSubmit={handleUpload} className="card-surface space-y-3 p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <FolderLock className="h-4 w-4 text-brand-600" /> Upload Evidence
          </h2>
          <input required className="input-field" placeholder="Evidence title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea
            rows={2}
            className="input-field"
            placeholder="Incident description / notes"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <select className="input-field" value={incidentId} onChange={(e) => setIncidentId(e.target.value)}>
            <option value="">Link to SOS incident (optional)</option>
            {incidents.map((inc) => (
              <option key={inc._id} value={inc._id}>
                {inc.triggerType} SOS — {new Date(inc.triggeredAt).toLocaleDateString()} ({inc.status})
              </option>
            ))}
          </select>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 hover:bg-slate-50 dark:border-slate-700">
            <Upload className="h-4 w-4" />
            <span>{file ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)` : 'Select image, PDF, text, or audio'}</span>
            <input type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
          <button type="submit" disabled={uploading} className="btn-primary w-full">
            {uploading ? 'Uploading...' : 'Secure Upload'}
          </button>
        </form>

        <div className="space-y-3 lg:col-span-3">
          {items.length === 0 ? (
            <div className="card-surface p-8 text-center text-sm text-slate-500">
              No evidence stored yet. Files uploaded here are accessible only to you (and authorized administrators if audited).
            </div>
          ) : (
            items.map((item) => (
              <div key={item._id} className="card-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{item.title}</p>
                    <p className="text-xs text-slate-500">
                      {item.originalName} • {(item.sizeBytes / 1024).toFixed(1)} KB •{' '}
                      {new Date(item.capturedAt).toLocaleString()}
                    </p>
                    {item.description && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{item.description}</p>}
                    <p className="mt-1.5 flex items-center gap-1 font-mono text-[10px] text-slate-400">
                      <ShieldCheck className="h-3 w-3 text-emerald-600" /> SHA-256: {item.sha256Hash.slice(0, 24)}…
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`${baseApi}/evidence/${item._id}/download?token=${encodeURIComponent(token || '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" /> Open
                    </a>
                    <button
                      onClick={() => handleDelete(item._id)}
                      className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                      aria-label="Delete evidence"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
