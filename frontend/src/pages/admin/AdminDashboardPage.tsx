import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  LineChart,
  Line,
} from 'recharts';
import { Download, ShieldAlert, Users, AlertOctagon, CheckCircle2, FileWarning } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../../components/common/StatusBadge';

interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  totalIncidents: number;
  activeIncidents: number;
  resolvedIncidents: number;
  totalGroups: number;
  totalReports: number;
  pendingReports: number;
}

export function AdminDashboardPage() {
  const { token } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [categoryData, setCategoryData] = useState<Array<{ category: string; count: number }>>([]);
  const [trendData, setTrendData] = useState<Array<{ date: string; count: number }>>([]);
  const [integrations, setIntegrations] = useState<Record<string, unknown>>({});
  const [auditLogs, setAuditLogs] = useState<
    Array<{ _id: string; action: string; summary: string; createdAt: string; actorId?: { fullName: string } }>
  >([]);

  useEffect(() => {
    Promise.all([api.get('/admin/stats'), api.get('/admin/audit-logs')])
      .then(([sRes, aRes]) => {
        setStats(sRes.data.stats);
        setCategoryData(sRes.data.charts?.reportsByCategory || []);
        setTrendData(sRes.data.charts?.incidentsLast7Days || []);
        setIntegrations(sRes.data.integrations || {});
        setAuditLogs((aRes.data.logs || []).slice(0, 8));
      })
      .catch(() => {});
  }, []);

  const exportCsv = () => {
    const baseApi = import.meta.env.VITE_API_URL || '/api';
    fetch(`${baseApi}/admin/export-summary`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'safeher-analytics-summary.csv';
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  const kpis = [
    { label: 'Total Users', value: stats?.totalUsers ?? 0, sub: `${stats?.activeUsers ?? 0} active (7d)`, icon: Users },
    { label: 'Emergency Incidents', value: stats?.totalIncidents ?? 0, sub: `${stats?.activeIncidents ?? 0} active`, icon: AlertOctagon },
    { label: 'Resolved Incidents', value: stats?.resolvedIncidents ?? 0, sub: `${stats?.totalGroups ?? 0} groups`, icon: CheckCircle2 },
    { label: 'Community Reports', value: stats?.totalReports ?? 0, sub: `${stats?.pendingReports ?? 0} pending review`, icon: FileWarning },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <ShieldAlert className="h-6 w-6 text-brand-600" /> Administrator Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Platform telemetry, privacy-respecting oversight, and immutable audit logging.
          </p>
        </div>
        <button onClick={exportCsv} className="btn-primary text-xs">
          <Download className="h-4 w-4" /> Export Summary CSV
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card-surface p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{k.label}</span>
                <Icon className="h-4 w-4 text-brand-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold">{k.value}</p>
              <p className="mt-1 text-xs text-slate-500">{k.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-5">
          <h2 className="mb-4 text-base font-bold">Community Reports by Category</h2>
          {categoryData.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={categoryData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#9333ea" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">No community report data yet.</p>
          )}
        </div>

        <div className="card-surface p-5">
          <h2 className="mb-4 text-base font-bold">Emergency Incidents (Last 7 Days)</h2>
          {trendData.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#dc2626" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">No incidents in the last 7 days.</p>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-5">
          <h2 className="mb-3 text-base font-bold">External Integration Status</h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/50">
              <span>SMTP Email (Nodemailer)</span>
              <StatusBadge status={integrations.smtpConfigured ? 'verified' : 'not-configured'} />
            </div>
            <div className="flex justify-between rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/50">
              <span>Firebase Cloud Messaging (Push)</span>
              <StatusBadge status={integrations.fcmConfigured ? 'verified' : 'not-configured'} />
            </div>
            <div className="flex justify-between rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/50">
              <span>AI Assistant Provider</span>
              <span className="font-mono font-semibold">{String(integrations.aiProvider || 'offline-knowledge-base')}</span>
            </div>
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="mb-3 text-base font-bold">Recent Audit Logs</h2>
          <div className="space-y-2 text-xs">
            {auditLogs.map((l) => (
              <div key={l._id} className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/50">
                <p className="font-semibold">{l.summary}</p>
                <p className="text-[11px] text-slate-500">
                  {l.action} • {new Date(l.createdAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
