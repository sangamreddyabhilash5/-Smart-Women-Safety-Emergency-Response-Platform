import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import type { User } from '../../types';

export function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');

  const load = (q = '') => {
    api.get('/admin/users', { params: q ? { search: q } : {} }).then((res) => setUsers(res.data.users || []));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleActive = async (u: User) => {
    await api.patch(`/admin/users/${u._id}`, { isActive: !u.isActive });
    load(search);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">User Management</h1>
          <p className="text-xs text-slate-500">Private live GPS coordinates are intentionally hidden from bulk admin views.</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(search);
          }}
          className="flex gap-2"
        >
          <input className="input-field w-56" placeholder="Search name or email..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn-primary text-xs">Search</button>
        </form>
      </div>

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/40">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.map((u) => (
              <tr key={u._id}>
                <td className="px-4 py-3 font-semibold">{u.fullName}</td>
                <td className="px-4 py-3 text-slate-500">{u.email}</td>
                <td className="px-4 py-3 capitalize">{u.role}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={u.isActive ? 'active' : 'cancelled'} />
                </td>
                <td className="px-4 py-3">
                  <button onClick={() => toggleActive(u)} className="btn-secondary px-3 py-1 text-xs">
                    {u.isActive ? 'Deactivate' : 'Reactivate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
