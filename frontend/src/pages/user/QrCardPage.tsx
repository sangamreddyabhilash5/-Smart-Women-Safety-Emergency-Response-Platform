import { useEffect, useState } from 'react';
import { QrCode, Printer, RefreshCw, ShieldCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { TrustedContact } from '../../types';

export function QrCardPage() {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [displayName, setDisplayName] = useState(user?.fullName || '');
  const [bloodGroup, setBloodGroup] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [emergencyInstructions, setEmergencyInstructions] = useState('');
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [showPhone, setShowPhone] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.get('/contacts'), api.get('/qr/me')])
      .then(([cRes, qRes]) => {
        setContacts(cRes.data.contacts || []);
        if (qRes.data.qr) {
          const q = qRes.data.qr;
          setDisplayName(q.displayName);
          setBloodGroup(q.bloodGroup || '');
          setMedicalNotes(q.medicalNotes || '');
          setEmergencyInstructions(q.emergencyInstructions || '');
          setSelectedContactIds((q.selectedContactIds || []).map((c: TrustedContact | string) => (typeof c === 'string' ? c : c._id)));
          setShowPhone(Boolean(q.showPhone));
          setIsActive(Boolean(q.isActive));
          setQrDataUrl(qRes.data.qrDataUrl);
          setPublicUrl(qRes.data.publicUrl);
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.put('/qr/me', {
        displayName,
        bloodGroup,
        medicalNotes,
        emergencyInstructions,
        selectedContactIds,
        showPhone,
        isActive,
      });
      setQrDataUrl(res.data.qrDataUrl);
      setPublicUrl(res.data.publicUrl);
      setMessage('Emergency QR Card saved.');
    } catch (err) {
      setMessage(getApiErrorMessage(err));
    }
  };

  const handleRotate = async () => {
    if (!window.confirm('Revoke the current QR code and generate a brand new one? Old printed cards will stop working.')) return;
    const res = await api.post('/qr/me/rotate');
    setQrDataUrl(res.data.qrDataUrl);
    setPublicUrl(res.data.publicUrl);
    setMessage(res.data.message);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold">Emergency QR Card</h1>
        <p className="text-sm text-slate-500">
          Generate a revocable emergency QR card sharing only the selected contacts and notes you explicitly approve.
        </p>
      </div>

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700">{message}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleSave} className="card-surface space-y-4 p-5 print:hidden">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <ShieldCheck className="h-4 w-4 text-brand-600" /> Card Privacy Controls
          </h2>
          <div>
            <label className="mb-1 block text-xs font-semibold">Display Name</label>
            <input required className="input-field" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Blood Group (optional)</label>
            <input className="input-field" placeholder="e.g., O+" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Medical Notes / Allergies (optional)</label>
            <textarea rows={2} className="input-field" value={medicalNotes} onChange={(e) => setMedicalNotes(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Emergency Instructions</label>
            <textarea
              rows={2}
              className="input-field"
              placeholder="e.g., Please call my primary contact immediately."
              value={emergencyInstructions}
              onChange={(e) => setEmergencyInstructions(e.target.value)}
            />
          </div>

          <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
            <p className="mb-2 font-semibold">Select contacts visible on QR scan:</p>
            {contacts.length === 0 ? (
              <p className="text-slate-500">Add trusted contacts first.</p>
            ) : (
              contacts.map((c) => (
                <label key={c._id} className="flex items-center gap-2 py-1">
                  <input
                    type="checkbox"
                    checked={selectedContactIds.includes(c._id)}
                    onChange={(e) =>
                      setSelectedContactIds((prev) =>
                        e.target.checked ? [...prev, c._id] : prev.filter((id) => id !== c._id)
                      )
                    }
                  />
                  {c.name} ({c.relationship})
                </label>
              ))
            )}
          </div>

          <div className="flex flex-col gap-2 text-xs">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={showPhone} onChange={(e) => setShowPhone(e.target.checked)} />
              Show my own phone number on scan
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Card active (uncheck to temporarily revoke public access)
            </label>
          </div>

          <button type="submit" className="btn-primary w-full">
            Save & Generate QR Card
          </button>
        </form>

        <div className="card-surface flex flex-col items-center justify-center p-8 text-center">
          {qrDataUrl ? (
            <>
              <div className="rounded-2xl border-2 border-brand-200 bg-white p-6 shadow-md">
                <p className="text-xs font-extrabold uppercase tracking-widest text-brand-700">SafeHer Emergency Card</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{displayName}</p>
                {bloodGroup && <p className="text-xs font-semibold text-red-600">Blood Group: {bloodGroup}</p>}
                <img src={qrDataUrl} alt="Emergency QR Code" className="mx-auto my-4 h-56 w-56" />
                <p className="text-[11px] text-slate-500">Scan to view emergency contacts</p>
              </div>
              {publicUrl && (
                <a href={publicUrl} target="_blank" rel="noreferrer" className="mt-3 text-xs font-semibold text-brand-600 hover:underline print:hidden">
                  Preview Scanned Card ↗
                </a>
              )}
              <div className="mt-4 flex flex-wrap justify-center gap-2 print:hidden">
                <button onClick={() => window.print()} className="btn-secondary text-xs">
                  <Printer className="h-4 w-4" /> Print Card
                </button>
                <button onClick={handleRotate} className="btn-danger text-xs">
                  <RefreshCw className="h-4 w-4" /> Revoke & Regenerate
                </button>
              </div>
            </>
          ) : (
            <div className="py-12 text-slate-400">
              <QrCode className="mx-auto h-16 w-16 opacity-40" />
              <p className="mt-3 text-sm">Configure your details and click "Save & Generate QR Card".</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
