import React, { useCallback, useEffect, useState } from 'react';
import { Users, Plus, Building2, RefreshCw, ShieldCheck } from 'lucide-react';
import api from '../api';
import { useAuth } from '../auth';

const roles = ['ADMIN', 'MANAGER', 'SALES'];
const initialForm = { username: '', email: '', password: '', role: 'SALES', sectionIds: [] };

const AdminPage = () => {
  const auth = useAuth();
  const [sections, setSections] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [sectionName, setSectionName] = useState('');
  const [editingUser, setEditingUser] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sectionResponse, userResponse] = await Promise.all([
        api.get('/auth/sections'),
        api.get('/auth/users')
      ]);
      setSections(sectionResponse.data);
      setUsers(userResponse.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const createSection = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.post('/auth/sections', { name: sectionName });
      setSectionName('');
      await auth.refreshUser();
      await load();
      setNotice('Section created.');
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    }
  };

  const createUser = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.post('/auth/users', form);
      setForm(initialForm);
      await load();
      setNotice('User created. Share the temporary password securely.');
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    }
  };

  const toggleUser = async (user) => {
    setError('');
    try {
      await api.patch(`/auth/users/${user.id}`, { isActive: !user.isActive });
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    }
  };

  const renameSection = async (section) => {
    const name = window.prompt('New section name', section.name);
    if (name === null || !name.trim()) return;
    setError('');
    try {
      await api.patch(`/auth/sections/${section.id}`, { name: name.trim() });
      await auth.refreshUser();
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    }
  };

  const saveUserAccess = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const { id, password, ...userData } = editingUser;
      await api.patch(`/auth/users/${id}`, {
        ...userData,
        ...(password ? { password } : {})
      });
      setEditingUser(null);
      await load();
      setNotice('User access updated.');
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    }
  };

  const toggleSection = (sectionId) => {
    setForm((current) => ({
      ...current,
      sectionIds: current.sectionIds.includes(sectionId)
        ? current.sectionIds.filter((id) => id !== sectionId)
        : [...current.sectionIds, sectionId]
    }));
  };

  return (
    <div className="p-6 md:p-8 max-w-[1400px] mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center text-primary"><ShieldCheck size={22} /></div>
            <div>
              <h1 className="text-3xl font-bold text-white">Users & sections</h1>
              <p className="text-slate-400 text-sm mt-1">Manage company access and section membership.</p>
            </div>
          </div>
        </div>
        <button onClick={load} className="bg-surface border border-border rounded-lg px-3 py-2 text-slate-300 hover:text-white" aria-label="Refresh">
          <RefreshCw size={17} />
        </button>
      </div>

      {error && <div role="alert" className="bg-danger-bg border border-danger/20 text-danger rounded-lg p-3 mb-4 text-sm">{error}</div>}
      {notice && <div role="status" className="bg-success-bg border border-success/20 text-success rounded-lg p-3 mb-4 text-sm">{notice}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-5">
        <div className="space-y-5">
          <form onSubmit={createSection} className="bg-surface border border-border rounded-xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-white flex items-center gap-2"><Building2 size={17} /> Create section</h2>
            <input required value={sectionName} onChange={(event) => setSectionName(event.target.value)} placeholder="e.g. Sales, Support" className="w-full bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200" />
            <button className="inline-flex items-center gap-2 bg-primary text-white rounded-lg px-4 py-2 text-sm"><Plus size={15} /> Add section</button>
          </form>

          <form onSubmit={createUser} className="bg-surface border border-border rounded-xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-white flex items-center gap-2"><Users size={17} /> Add user</h2>
            <input required value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} placeholder="Username" autoComplete="off" className="w-full bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200" />
            <input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="Email (optional)" autoComplete="off" className="w-full bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200" />
            <input required type="password" minLength={12} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Temporary password (12+ characters)" autoComplete="new-password" className="w-full bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200" />
            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} className="w-full bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200">
              {roles.map((role) => <option key={role} value={role}>{role}</option>)}
            </select>
            {form.role === 'SALES' && (
              <fieldset className="space-y-2">
                <legend className="text-xs text-slate-400 mb-2">Access to sections</legend>
                {sections.map((section) => (
                  <label key={section.id} className="flex items-center gap-2 text-sm text-slate-300">
                    <input type="checkbox" checked={form.sectionIds.includes(section.id)} onChange={() => toggleSection(section.id)} />
                    {section.name}
                  </label>
                ))}
                {sections.length === 0 && <p className="text-xs text-slate-500">Create a section first.</p>}
              </fieldset>
            )}
            <button disabled={loading || sections.length === 0} className="inline-flex items-center gap-2 bg-primary text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50">
              <Plus size={15} /> Create user
            </button>
          </form>
        </div>

        <div className="space-y-5">
          <section className="bg-surface border border-border rounded-xl p-5">
            <h2 className="text-base font-semibold text-white mb-4">Sections</h2>
            {sections.length === 0 ? <p className="text-sm text-slate-500">No sections created.</p> : (
              <div className="flex flex-wrap gap-2">
                {sections.map((section) => (
                  <button key={section.id} onClick={() => renameSection(section)} className="bg-background border border-border rounded-lg px-3 py-2 text-sm text-slate-300 hover:text-white">
                    {section.name} · Rename
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="bg-surface border border-border rounded-xl overflow-hidden">
            <div className="p-5 border-b border-border flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Company users</h2>
              <span className="text-xs text-slate-500">{users.length} accounts</span>
            </div>
            {loading ? <div className="p-8 text-center text-sm text-slate-500">Loading…</div> : users.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No user accounts found.</div>
            ) : (
              <div className="divide-y divide-border">
                {users.map((user) => (
                  <React.Fragment key={user.id}>
                  <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-white">{user.username}{user.id === auth.user?.id ? ' (you)' : ''}</div>
                      <div className="text-xs text-slate-500 mt-1">{user.email || 'No email'} · {user.role}</div>
                      <div className="text-xs text-slate-400 mt-1">{['ADMIN', 'MANAGER'].includes(user.role) ? 'All sections' : user.sections.map((section) => section.name).join(', ')}</div>
                    </div>
                    {user.id !== auth.user?.id && <div className="flex gap-2">
                      <button
                        onClick={() => setEditingUser({
                          id: user.id,
                          role: user.role,
                          sectionIds: user.sections.map((section) => section.id),
                          password: ''
                        })}
                        className="border border-border rounded-lg px-3 py-1.5 text-xs text-slate-300 hover:text-white"
                      >
                        Edit access
                      </button>
                      <button onClick={() => toggleUser(user)} className={`rounded-lg px-3 py-1.5 text-xs ${user.isActive ? 'bg-danger-bg text-danger' : 'bg-success-bg text-success'}`}>
                        {user.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>}
                  </div>
                  {editingUser?.id === user.id && (
                    <form onSubmit={saveUserAccess} className="px-5 pb-4 space-y-3">
                      <select value={editingUser.role} onChange={(event) => setEditingUser({ ...editingUser, role: event.target.value })} className="bg-background border border-border rounded-lg p-2 text-sm text-slate-200">
                        {roles.map((role) => <option key={role} value={role}>{role}</option>)}
                      </select>
                      {editingUser.role === 'SALES' && (
                        <div className="flex flex-wrap gap-4">
                          {sections.map((section) => (
                            <label key={section.id} className="flex items-center gap-2 text-xs text-slate-300">
                              <input
                                type="checkbox"
                                checked={editingUser.sectionIds.includes(section.id)}
                                onChange={() => setEditingUser({
                                  ...editingUser,
                                  sectionIds: editingUser.sectionIds.includes(section.id)
                                    ? editingUser.sectionIds.filter((id) => id !== section.id)
                                    : [...editingUser.sectionIds, section.id]
                                })}
                              />
                              {section.name}
                            </label>
                          ))}
                        </div>
                      )}
                      <input type="password" minLength={12} value={editingUser.password} onChange={(event) => setEditingUser({ ...editingUser, password: event.target.value })} placeholder="New password (optional, 12+ characters)" className="w-full bg-background border border-border rounded-lg p-2 text-sm text-slate-200" />
                      <div className="flex gap-2">
                        <button className="bg-primary text-white rounded-lg px-3 py-1.5 text-xs">Save access</button>
                        <button type="button" onClick={() => setEditingUser(null)} className="border border-border rounded-lg px-3 py-1.5 text-xs text-slate-300">Cancel</button>
                      </div>
                    </form>
                  )}
                  </React.Fragment>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default AdminPage;
