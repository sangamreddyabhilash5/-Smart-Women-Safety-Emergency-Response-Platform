import { useState } from 'react';
import { Settings, Trash2, Shield } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useOffline } from '../../context/OfflineContext';
import type { Language } from '../../types';

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { wipeOfflineData, pendingEvents } = useOffline();

  const [emergencyPhrase, setEmergencyPhrase] = useState(user?.emergencyPhrase || 'help me now');
  const [lowBatteryThreshold, setLowBatteryThreshold] = useState(user?.lowBatteryThreshold || 20);
  const [saveLocationHistory, setSaveLocationHistory] = useState(Boolean(user?.saveLocationHistory));
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const res = await api.patch('/users/profile', {
        language,
        emergencyPhrase,
        lowBatteryThreshold,
        saveLocationHistory,
      });
      setUser(res.data.user);
      setMessage('Safety preferences saved.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleWipeOffline = async () => {
    if (!window.confirm('Clear all locally cached emergency contacts, last GPS location, and pending offline events from this browser?')) {
      return;
    }
    await wipeOfflineData();
    setMessage('Local IndexedDB offline cache wiped.');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 animate-fade-in">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold">
          <Settings className="h-6 w-6 text-brand-600" /> Settings & Privacy
        </h1>
        <p className="text-sm text-slate-500">Manage language, voice SOS phrase, battery alerts, and local offline storage.</p>
      </div>

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700">{message}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">{error}</div>}

      <form onSubmit={handleSave} className="card-surface space-y-4 p-6">
        <div>
          <label className="mb-1 block text-xs font-semibold">Language</label>
          <select
            className="input-field"
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
          >
            <option value="en">English</option>
            <option value="te">తెలుగు (Telugu)</option>
            <option value="hi">हिंदी (Hindi)</option>
          </select>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
          <span className="text-sm font-medium">Appearance ({theme === 'dark' ? 'Dark' : 'Light'} Mode)</span>
          <button type="button" onClick={toggleTheme} className="btn-secondary px-3 py-1.5 text-xs">
            Switch Theme
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold">Voice SOS Activation Phrase</label>
          <input
            className="input-field"
            value={emergencyPhrase}
            onChange={(e) => setEmergencyPhrase(e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold">
            Low Battery Alert Threshold ({lowBatteryThreshold}%)
          </label>
          <input
            type="range"
            min={5}
            max={50}
            value={lowBatteryThreshold}
            onChange={(e) => setLowBatteryThreshold(Number(e.target.value))}
            className="w-full accent-brand-600"
          />
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={saveLocationHistory}
            onChange={(e) => setSaveLocationHistory(e.target.checked)}
          />
          Save GPS location history in MongoDB (auto-expires after 30 days)
        </label>

        <button type="submit" className="btn-primary">
          Save Safety Settings
        </button>
      </form>

      <div className="card-surface space-y-3 p-6">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Shield className="h-4 w-4 text-brand-600" /> Offline Storage Controls (IndexedDB)
        </h2>
        <p className="text-xs text-slate-500">
          Currently storing {pendingEvents.length} pending offline SOS event(s), cached trusted contacts, and last known GPS coordinates on this device.
        </p>
        <button onClick={handleWipeOffline} className="btn-danger text-xs">
          <Trash2 className="h-4 w-4" /> Clear Local Offline Data
        </button>
      </div>
    </div>
  );
}
