import { useEffect, useState } from 'react';
import { Shield, Plus, Copy, RefreshCw, LogOut, Users, Trash2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { SafetyGroup } from '../../types';

interface GroupMemberView {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  role: string;
  shareLocation: boolean;
  locationSharingActive: boolean;
}

export function GroupsPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<SafetyGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [members, setMembers] = useState<GroupMemberView[]>([]);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadGroups = async () => {
    const res = await api.get('/groups');
    setGroups(res.data.groups || []);
  };

  const loadMembers = async (id: string) => {
    setSelectedGroupId(id);
    const res = await api.get(`/groups/${id}/members`);
    setMembers(res.data.members || []);
  };

  useEffect(() => {
    loadGroups().catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/groups', { name: newName, description: newDesc });
      setNewName('');
      setNewDesc('');
      setMessage('Safety group created with a unique invite code.');
      await loadGroups();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.post('/groups/join', { inviteCode: joinCode });
      setJoinCode('');
      setMessage(res.data.message);
      await loadGroups();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const toggleShare = async (g: SafetyGroup) => {
    await api.patch(`/groups/${g.id}/sharing`, { shareLocation: !g.shareLocation });
    await loadGroups();
    if (selectedGroupId === g.id) await loadMembers(g.id);
  };

  const handleLeave = async (id: string) => {
    if (!window.confirm('Leave this safety group?')) return;
    await api.post(`/groups/${id}/leave`);
    if (selectedGroupId === id) {
      setSelectedGroupId(null);
      setMembers([]);
    }
    await loadGroups();
  };

  const handleRemove = async (groupId: string, userId: string) => {
    await api.delete(`/groups/${groupId}/members/${userId}`);
    await loadMembers(groupId);
  };

  const handleRegenerate = async (groupId: string) => {
    await api.post(`/groups/${groupId}/regenerate-code`);
    await loadGroups();
    setMessage('Invite code regenerated. Old code is no longer valid.');
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setMessage(`Copied invite code: ${code}`);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold">Private Safety Groups</h1>
        <p className="text-sm text-slate-500">
          Share live locations and SOS alerts exclusively with trusted circles via invitation codes.
        </p>
      </div>

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700">{message}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">{error}</div>}

      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={handleCreate} className="card-surface space-y-3 p-5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Plus className="h-4 w-4 text-brand-600" /> Create Safety Group
          </h2>
          <input
            required
            className="input-field"
            placeholder="Group name (e.g., Family Circle, Hostel Friends)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <input
            className="input-field"
            placeholder="Short description (optional)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <button type="submit" className="btn-primary w-full">
            Create Group
          </button>
        </form>

        <form onSubmit={handleJoin} className="card-surface space-y-3 p-5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Shield className="h-4 w-4 text-roseaccent-500" /> Join via Invitation Code
          </h2>
          <input
            required
            className="input-field font-mono uppercase tracking-widest"
            placeholder="XXXX-XXXX"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          />
          <p className="text-xs text-slate-500">
            Location sharing starts disabled by default whenever you join a new group.
          </p>
          <button type="submit" className="btn-secondary w-full">
            Join Safety Group
          </button>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          {groups.length === 0 ? (
            <div className="card-surface p-8 text-center text-sm text-slate-500">
              You have not joined any safety groups yet.
            </div>
          ) : (
            groups.map((g) => (
              <div
                key={g.id}
                className={`card-surface p-5 ${selectedGroupId === g.id ? 'ring-2 ring-brand-500' : ''}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold">{g.name}</h3>
                    <p className="text-xs text-slate-500">{g.description || 'Private safety circle'}</p>
                  </div>
                  <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold capitalize text-brand-700">
                    {g.myRole} • {g.memberCount} member(s)
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60">
                  <span>Invite code:</span>
                  <code className="font-mono font-bold tracking-wider">{g.inviteCode}</code>
                  <button onClick={() => copyCode(g.inviteCode)} className="text-brand-600 hover:underline">
                    <Copy className="inline h-3.5 w-3.5" /> Copy
                  </button>
                  {g.myRole === 'owner' && (
                    <button onClick={() => handleRegenerate(g.id)} className="ml-auto text-slate-500 hover:text-brand-600">
                      <RefreshCw className="inline h-3.5 w-3.5" /> Rotate
                    </button>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={() => loadMembers(g.id)} className="btn-secondary px-3 py-1.5 text-xs">
                    <Users className="h-3.5 w-3.5" /> View Members
                  </button>
                  <button
                    onClick={() => toggleShare(g)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      g.shareLocation
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'border border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {g.shareLocation ? 'Sharing ON' : 'Share My Location'}
                  </button>
                  <button
                    onClick={() => handleLeave(g.id)}
                    className="ml-auto inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Leave
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="card-surface p-5">
          <h2 className="mb-3 text-base font-bold">Group Members</h2>
          {!selectedGroupId ? (
            <p className="text-sm text-slate-500">Select a group to view members and permissions.</p>
          ) : (
            <div className="space-y-2.5">
              {members.map((m) => (
                <div key={m.membershipId} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700">
                  <div>
                    <p className="font-bold">
                      {m.fullName} <span className="capitalize text-slate-400">({m.role})</span>
                    </p>
                    <p className="text-slate-500">{m.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        m.shareLocation
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {m.shareLocation ? 'Sharing' : 'Private'}
                    </span>
                    {m.role !== 'owner' &&
                      groups.find((g) => g.id === selectedGroupId)?.myRole === 'owner' &&
                      m.userId !== user?._id && (
                        <button
                          onClick={() => handleRemove(selectedGroupId, m.userId)}
                          className="text-red-600 hover:underline"
                          aria-label="Remove member"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
