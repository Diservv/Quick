import React, { useCallback, useEffect, useState } from 'react';
import { ContactRound, Plus, Search, RefreshCw, X, Clock3, Save } from 'lucide-react';
import { useAuth } from '../auth';
import api from '../api';

const stages = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'];
const activityTypes = ['NOTE', 'CALL', 'EMAIL', 'WHATSAPP', 'MEETING'];
const blankLead = { name: '', phone: '', email: '', company: '', source: '', status: 'NEW' };
const dateLabel = (value) => new Date(value).toLocaleString();

const LeadsPage = () => {
  const auth = useAuth();
  const canEdit = ['ADMIN', 'MANAGER', 'SALES'].includes(auth.user?.role);
  const [leads, setLeads] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState(null);
  const [saving, setSaving] = useState(false);
  const [selectedLead, setSelectedLead] = useState(null);
  const [activities, setActivities] = useState([]);
  const [messages, setMessages] = useState([]);
  const [whatsappSessions, setWhatsappSessions] = useState([]);
  const [messageSessionId, setMessageSessionId] = useState('');
  const [messageDraft, setMessageDraft] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [assignees, setAssignees] = useState([]);
  const [activity, setActivity] = useState({ type: 'NOTE', content: '' });
  const [activityLoading, setActivityLoading] = useState(false);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.q = search.trim();
      if (statusFilter) params.status = statusFilter;
      const response = await api.get('/leads', { params });
      setLeads(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, auth.activeSectionId]);

  useEffect(() => { loadLeads(); }, [loadLeads]);

  const openEditor = async (lead) => {
    setEditor(lead);
    if (['ADMIN', 'MANAGER'].includes(auth.user?.role)) {
      try {
        const response = await api.get('/leads/assignees');
        setAssignees(response.data);
      } catch (requestError) {
        setError(requestError.response?.data?.error || requestError.message);
      }
    }
  };

  const saveLead = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editor.id) {
        await api.patch(`/leads/${editor.id}`, editor);
      } else {
        await api.post('/leads', editor);
      }
      setEditor(null);
      await loadLeads();
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const changeStage = async (lead, status) => {
    try {
      await api.patch(`/leads/${lead.id}`, { status });
      await loadLeads();
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    }
  };

  const openActivities = async (lead) => {
    setSelectedLead(lead);
    setActivities([]);
    setMessages([]);
    setWhatsappSessions([]);
    setError('');
    try {
      const [activityResponse, messageResponse, sessionResponse] = await Promise.all([
        api.get(`/leads/${lead.id}/activities`),
        api.get(`/leads/${lead.id}/messages`),
        api.get(`/leads/${lead.id}/whatsapp-sessions`)
      ]);
      setActivities(activityResponse.data);
      setMessages(messageResponse.data);
      setWhatsappSessions(sessionResponse.data);
      setMessageSessionId(sessionResponse.data[0]?.id || '');
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    }
  };

  const sendWhatsAppMessage = async (event) => {
    event.preventDefault();
    if (!selectedLead || !messageDraft.trim() || !messageSessionId) return;
    setSendingMessage(true);
    setError('');
    try {
      const response = await api.post(`/leads/${selectedLead.id}/whatsapp-messages`, {
        sessionId: messageSessionId,
        text: messageDraft
      });
      setMessages((current) => [response.data, ...current]);
      setMessageDraft('');
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    } finally {
      setSendingMessage(false);
    }
  };

  const addActivity = async (event) => {
    event.preventDefault();
    if (!selectedLead || !activity.content.trim()) return;
    setActivityLoading(true);
    setError('');
    try {
      const response = await api.post(`/leads/${selectedLead.id}/activities`, activity);
      setActivities((current) => [response.data, ...current]);
      setActivity({ type: 'NOTE', content: '' });
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    } finally {
      setActivityLoading(false);
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-[1600px] mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center text-primary">
              <ContactRound size={22} />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">Lead management</h1>
              <p className="text-slate-400 text-sm mt-1">Track prospects and their progress by section.</p>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={loadLeads} className="bg-surface border border-border rounded-lg px-3 py-2 text-slate-300 hover:text-white" aria-label="Refresh leads">
            <RefreshCw size={17} />
          </button>
          {canEdit && (
            <button onClick={() => openEditor({ ...blankLead, ownerId: '' })} className="inline-flex items-center gap-2 bg-primary hover:bg-primary-hover text-white rounded-lg px-4 py-2 text-sm font-medium">
              <Plus size={16} /> Add lead
            </button>
          )}
        </div>
      </div>

      {error && <div role="alert" className="bg-danger-bg border border-danger/20 text-danger rounded-lg p-3 mb-5 text-sm">{error}</div>}

      <div className="bg-surface border border-border rounded-xl p-4 mb-5 flex flex-col md:flex-row gap-3">
        <label className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, phone, company or email" className="w-full bg-background border border-border rounded-lg pl-9 pr-3 py-2 text-sm text-slate-200 outline-none focus:border-primary" />
        </label>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="bg-background border border-border rounded-lg px-3 py-2 text-sm text-slate-200">
          <option value="">All stages</option>
          {stages.map((stage) => <option key={stage} value={stage}>{stage}</option>)}
        </select>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        {loading ? <div className="p-10 text-center text-sm text-slate-500">Loading leads…</div> : leads.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">No leads in this section yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs uppercase text-slate-500 bg-background/60">
                <tr>
                  <th className="text-left px-5 py-3">Lead</th>
                  <th className="text-left px-5 py-3">Company</th>
                  <th className="text-left px-5 py-3">Owner</th>
                  <th className="text-left px-5 py-3">Stage</th>
                  <th className="text-left px-5 py-3">Updated</th>
                  <th className="text-right px-5 py-3">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-background/40">
                    <td className="px-5 py-4">
                      <div className="font-medium text-white">{lead.name}</div>
                      <div className="text-xs text-slate-500 mt-1">{lead.phone || lead.email || 'No contact details'}</div>
                    </td>
                    <td className="px-5 py-4 text-slate-300">{lead.company || '—'}</td>
                    <td className="px-5 py-4 text-slate-300">{lead.owner?.username || 'Unassigned'}</td>
                    <td className="px-5 py-4">
                      {canEdit ? (
                        <select value={lead.status} onChange={(event) => changeStage(lead, event.target.value)} className="bg-background border border-border rounded-md px-2 py-1 text-xs text-slate-200">
                          {stages.map((stage) => <option key={stage} value={stage}>{stage}</option>)}
                        </select>
                      ) : <span className="text-xs text-slate-300">{lead.status}</span>}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500">{dateLabel(lead.updatedAt)}</td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <button onClick={() => openActivities(lead)} className="text-primary hover:text-white text-xs mr-3">
                        Activity ({lead._count.activities})
                      </button>
                      {canEdit && <button onClick={() => openEditor({ ...lead, ownerId: lead.ownerId || '' })} className="text-slate-400 hover:text-white text-xs">Edit</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editor && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={saveLead} className="w-full max-w-xl bg-surface border border-border rounded-xl p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-white">{editor.id ? 'Edit lead' : 'New lead'}</h2>
              <button type="button" onClick={() => setEditor(null)} className="text-slate-400 hover:text-white" aria-label="Close"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required placeholder="Full name *" value={editor.name} onChange={(event) => setEditor({ ...editor, name: event.target.value })} className="bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200" />
              <input placeholder="Phone" value={editor.phone || ''} onChange={(event) => setEditor({ ...editor, phone: event.target.value })} className="bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200" />
              <input type="email" placeholder="Email" value={editor.email || ''} onChange={(event) => setEditor({ ...editor, email: event.target.value })} className="bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200" />
              <input placeholder="Company" value={editor.company || ''} onChange={(event) => setEditor({ ...editor, company: event.target.value })} className="bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200" />
              <input placeholder="Lead source" value={editor.source || ''} onChange={(event) => setEditor({ ...editor, source: event.target.value })} className="bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200" />
              <select value={editor.status} onChange={(event) => setEditor({ ...editor, status: event.target.value })} className="bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200">
                {stages.map((stage) => <option key={stage} value={stage}>{stage}</option>)}
              </select>
              {['ADMIN', 'MANAGER'].includes(auth.user?.role) && (
                <select value={editor.ownerId || ''} onChange={(event) => setEditor({ ...editor, ownerId: event.target.value })} className="bg-background border border-border rounded-lg p-2.5 text-sm text-slate-200">
                  <option value="">Unassigned</option>
                  {assignees.map((assignee) => <option key={assignee.id} value={assignee.id}>{assignee.username}</option>)}
                </select>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditor(null)} className="px-4 py-2 text-sm text-slate-300 border border-border rounded-lg">Cancel</button>
              <button disabled={saving} className="inline-flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">
                <Save size={15} /> {saving ? 'Saving…' : 'Save lead'}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedLead && (
        <div className="fixed inset-0 z-50 bg-black/60 flex justify-end">
          <section className="bg-surface border-l border-border w-full max-w-lg h-full overflow-y-auto p-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-xl font-bold text-white">{selectedLead.name}</h2>
                <p className="text-sm text-slate-400 mt-1">{selectedLead.company || selectedLead.phone || selectedLead.email}</p>
              </div>
              <button onClick={() => setSelectedLead(null)} className="text-slate-400 hover:text-white" aria-label="Close activity panel"><X size={18} /></button>
            </div>
            {canEdit && (
              <form onSubmit={addActivity} className="bg-background border border-border rounded-xl p-4 mb-6 space-y-3">
                <h3 className="text-sm font-semibold text-white">Log activity</h3>
                <select value={activity.type} onChange={(event) => setActivity({ ...activity, type: event.target.value })} className="w-full bg-surface border border-border rounded-lg p-2 text-sm text-slate-200">
                  {activityTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
                <textarea required rows={3} value={activity.content} onChange={(event) => setActivity({ ...activity, content: event.target.value })} placeholder="What happened?" className="w-full bg-surface border border-border rounded-lg p-2 text-sm text-slate-200" />
                <button disabled={activityLoading} className="bg-primary text-white rounded-lg px-3 py-2 text-sm disabled:opacity-50">Add to history</button>
              </form>
            )}
            {canEdit && selectedLead.normalizedPhone && (
              <form onSubmit={sendWhatsAppMessage} className="bg-background border border-border rounded-xl p-4 mb-6 space-y-3">
                <h3 className="text-sm font-semibold text-white">Send WhatsApp message</h3>
                {whatsappSessions.length === 0 ? (
                  <p className="text-xs text-slate-500">No connected WhatsApp session is assigned to this section. Ask an admin to assign one in WhatsApp Sessions.</p>
                ) : (
                  <>
                    <select value={messageSessionId} onChange={(event) => setMessageSessionId(event.target.value)} className="w-full bg-surface border border-border rounded-lg p-2 text-sm text-slate-200">
                      {whatsappSessions.map((session) => <option key={session.id} value={session.id}>{session.name}</option>)}
                    </select>
                    <textarea required maxLength={4096} rows={3} value={messageDraft} onChange={(event) => setMessageDraft(event.target.value)} placeholder="Write a WhatsApp message…" className="w-full bg-surface border border-border rounded-lg p-2 text-sm text-slate-200" />
                    <button disabled={sendingMessage || !messageDraft.trim()} className="bg-success text-white rounded-lg px-3 py-2 text-sm disabled:opacity-50">
                      {sendingMessage ? 'Sending…' : 'Send message'}
                    </button>
                  </>
                )}
              </form>
            )}
            {canEdit && !selectedLead.normalizedPhone && (
              <p className="text-xs text-slate-500 mb-6">Add a valid phone number to this lead to enable WhatsApp messaging.</p>
            )}
            <h3 className="text-sm font-semibold text-white mb-3">Timeline</h3>
            {messages.length > 0 && (
              <div className="space-y-2 mb-5">
                <h4 className="text-xs uppercase tracking-wide text-slate-500">WhatsApp messages</h4>
                {messages.map((message) => (
                  <article key={message.id} className="border border-border rounded-lg p-3">
                    <div className="flex justify-between gap-3 text-xs text-slate-500">
                      <span>{message.sender === message.remoteJid ? selectedLead.name : 'Team'}</span>
                      <span>{dateLabel(message.createdAt)}</span>
                    </div>
                    <p className="text-sm text-slate-300 whitespace-pre-wrap mt-2">{message.text || '(message without text)'}</p>
                  </article>
                ))}
              </div>
            )}
            <div className="space-y-3">
              {activities.length === 0 ? <p className="text-sm text-slate-500">No activity recorded yet.</p> : activities.map((item) => (
                <article key={item.id} className="border border-border rounded-lg p-3">
                  <div className="flex justify-between gap-3 text-xs">
                    <span className="text-primary font-semibold">{item.type} · {item.user.username}</span>
                    <span className="text-slate-500 inline-flex items-center gap-1"><Clock3 size={12} />{dateLabel(item.createdAt)}</span>
                  </div>
                  <p className="text-sm text-slate-300 whitespace-pre-wrap mt-2">{item.content}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default LeadsPage;
