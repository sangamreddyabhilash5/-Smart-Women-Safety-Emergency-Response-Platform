import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Phone, HeartPulse, ShieldAlert } from 'lucide-react';
import { api } from '../services/api';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

interface PublicCard {
  displayName: string;
  phone?: string;
  bloodGroup?: string;
  medicalNotes?: string;
  emergencyInstructions?: string;
  contacts: Array<{ _id: string; name: string; relationship: string; phone: string }>;
}

export function PublicQrPage() {
  const { token } = useParams();
  const [card, setCard] = useState<PublicCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/qr/public/${token}`)
      .then((res) => setCard(res.data.card))
      .catch(() => setError('This emergency QR card is invalid or has been revoked by its owner.'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) return <LoadingSpinner label="Loading emergency card..." />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-roseaccent-50 p-4">
      <div className="card-surface w-full max-w-md p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-2 text-brand-700">
          <ShieldAlert className="h-6 w-6 text-sos-600" />
          <h1 className="text-xl font-extrabold">SafeHer Emergency Card</h1>
        </div>

        {error || !card ? (
          <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
            {error || 'Card unavailable.'}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-brand-50 p-4">
              <p className="text-xs font-semibold uppercase text-brand-600">Name</p>
              <p className="text-xl font-bold text-slate-900">{card.displayName}</p>
              {card.phone && (
                <a href={`tel:${card.phone}`} className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                  <Phone className="h-3.5 w-3.5" /> {card.phone}
                </a>
              )}
              {card.bloodGroup && (
                <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700">
                  <HeartPulse className="h-3.5 w-3.5" /> Blood Group: {card.bloodGroup}
                </p>
              )}
            </div>

            {card.emergencyInstructions && (
              <div>
                <p className="text-xs font-bold uppercase text-slate-500">Emergency Instructions</p>
                <p className="mt-1 text-sm text-slate-700">{card.emergencyInstructions}</p>
              </div>
            )}

            {card.medicalNotes && (
              <div>
                <p className="text-xs font-bold uppercase text-slate-500">Medical Notes</p>
                <p className="mt-1 text-sm text-slate-700">{card.medicalNotes}</p>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-bold uppercase text-slate-500">Emergency Contacts</p>
              <div className="space-y-2">
                {card.contacts.map((c) => (
                  <div key={c._id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{c.name}</p>
                      <p className="text-xs text-slate-500">{c.relationship}</p>
                    </div>
                    <a
                      href={`tel:${c.phone}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Phone className="h-3.5 w-3.5" /> Call
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-slate-400">
          Emergency? Dial <strong>112</strong> directly. • <Link to="/" className="underline">SafeHer</Link>
        </p>
      </div>
    </div>
  );
}
