import { useEffect, useState } from 'react';
import { UserPlus, Trash2, CheckCircle2, Star, Phone, Mail, Edit3 } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { cacheTrustedContactsOffline } from '../../utils/offlineDb';
import type { TrustedContact } from '../../types';

const EMPTY_FORM = {
  name: '',
  relationship: '',
  phone: '',
  email: '',
  isPrimary: false,
  receiveSOS: true,
  viewLiveLocation: true,
  receiveJourneyAlerts: true,
  receiveLowBatteryAlerts: true,
};

export function ContactsPage() {
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadContacts = async () => {
    try {
      const res = await api.get('/contacts');
      setContacts(res.data.contacts || []);
      await cacheTrustedContactsOffline(res.data.contacts || []);
    } catch {
      // Ignore if offline
    }
  };

  useEffect(() => {
    loadContacts();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const payload = {
      name: form.name,
      relationship: form.relationship,
      phone: form.phone,
      email: form.email,
      isPrimary: form.isPrimary,
      permissions: {
        receiveSOS: form.receiveSOS,
        viewLiveLocation: form.viewLiveLocation,
        receiveJourneyAlerts: form.receiveJourneyAlerts,
        receiveLowBatteryAlerts: form.receiveLowBatteryAlerts,
      },
    };
    try {
      if (editingId) {
        await api.put(`/contacts/${editingId}`, payload);
        setMessage('Trusted contact updated and synced to offline cache.');
      } else {
        await api.post('/contacts', payload);
        setMessage('Trusted contact added and synced to offline cache.');
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await loadContacts();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleEdit = (c: TrustedContact) => {
    setEditingId(c._id);
    setForm({
      name: c.name,
      relationship: c.relationship,
      phone: c.phone,
      email: c.email || '',
      isPrimary: c.isPrimary,
      receiveSOS: c.permissions?.receiveSOS ?? true,
      viewLiveLocation: c.permissions?.viewLiveLocation ?? true,
      receiveJourneyAlerts: c.permissions?.receiveJourneyAlerts ?? true,
      receiveLowBatteryAlerts: c.permissions?.receiveLowBatteryAlerts ?? true,
    });
  };

  const handleVerify = async (id: string) => {
    await api.patch(`/contacts/${id}/verify`);
    await loadContacts();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Remove this trusted contact?')) return;
    await api.delete(`/contacts/${id}`);
    await loadContacts();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold">Trusted Contacts</h1>
        <p className="text-sm text-slate-500">
          Saved contacts are securely mirrored to IndexedDB on this device for Offline Emergency SMS fallback.
        </p>
      </div>

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700">{message}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-5">
        <form onSubmit={handleSubmit} className="card-surface space-y-3 p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <UserPlus className="h-4 w-4 text-brand-600" />
            {editingId ? 'Edit Trusted Contact' : 'Add Trusted Contact'}
          </h2>
          <input
            required
            className="input-field"
            placeholder="Contact full name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            required
            className="input-field"
            placeholder="Relationship (Mother, Sister, Friend)"
            value={form.relationship}
            onChange={(e) => setForm({ ...form, relationship: e.target.value })}
          />
          <input
            required
            className="input-field"
            placeholder="Mobile number (10 digits or +91...)"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <input
            type="email"
            className="input-field"
            placeholder="Email (optional, for email alerts)"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />

          <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={form.isPrimary}
                onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })}
              />
              Set as Primary Emergency Contact
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.receiveSOS}
                onChange={(e) => setForm({ ...form, receiveSOS: e.target.checked })}
              />
              Receive SOS alerts
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.receiveJourneyAlerts}
                onChange={(e) => setForm({ ...form, receiveJourneyAlerts: e.target.checked })}
              />
              Receive overdue journey alerts
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.receiveLowBatteryAlerts}
                onChange={(e) => setForm({ ...form, receiveLowBatteryAlerts: e.target.checked })}
              />
              Receive low battery alerts
            </label>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1">
              {editingId ? 'Save Contact' : 'Add Contact'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                }}
                className="btn-secondary"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="space-y-3 lg:col-span-3">
          {contacts.length === 0 ? (
            <div className="card-surface p-8 text-center text-sm text-slate-500">
              No trusted contacts added yet. Add at least one primary contact to prepare SOS alerts.
            </div>
          ) : (
            contacts.map((c) => (
              <div key={c._id} className="card-surface flex flex-wrap items-start justify-between gap-4 p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold">{c.name}</h3>
                    {c.isPrimary && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                        <Star className="h-3 w-3" /> Primary
                      </span>
                    )}
                    {c.isVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Verified
                      </span>
                    ) : (
                      <button
                        onClick={() => handleVerify(c._id)}
                        className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 hover:bg-amber-200"
                      >
                        Mark Verified
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{c.relationship}</p>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
                    <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 hover:text-brand-600">
                      <Phone className="h-3.5 w-3.5" /> {c.phone}
                    </a>
                    {c.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5" /> {c.email}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleEdit(c)}
                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    aria-label="Edit contact"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(c._id)}
                    className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40"
                    aria-label="Delete contact"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
