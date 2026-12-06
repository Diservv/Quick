import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ContactRound, MessageSquare, Megaphone, RefreshCw, TrendingUp } from 'lucide-react';
import api from '../api';
import { useAuth } from '../auth';

const stages = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'];

const SalesDashboard = () => {
  const auth = useAuth();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/leads');
      setLeads(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeads();
  }, [auth.activeSectionId, loadLeads]);

  const wonLeads = leads.filter((lead) => lead.status === 'WON').length;
  const openLeads = leads.filter((lead) => !['WON', 'LOST'].includes(lead.status)).length;
  const newLeads = leads.filter((lead) => lead.status === 'NEW').length;

  return (
    <div className="p-6 md:p-8 max-w-[1400px] mx-auto">
      <div className="flex items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Sales Dashboard</h1>
          <p className="text-slate-400 mt-2 text-sm">Shared leads and pipeline for your selected section.</p>
        </div>
        <button onClick={loadLeads} className="flex items-center gap-2 bg-surface border border-border text-slate-300 px-4 py-2 rounded-lg text-sm hover:text-white">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error && <div role="alert" className="bg-danger-bg border border-danger/20 text-danger rounded-lg p-3 mb-6 text-sm">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        {[
          { label: 'Section leads', value: leads.length, icon: ContactRound, color: 'text-primary' },
          { label: 'Open pipeline', value: openLeads, icon: TrendingUp, color: 'text-info' },
          { label: 'Won', value: wonLeads, icon: ContactRound, color: 'text-success' }
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-surface border border-border rounded-xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{label}</p>
              <p className="text-3xl font-bold text-white mt-2">{loading ? '—' : value}</p>
            </div>
            <Icon size={24} className={color} />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-white">Pipeline</h2>
            <span className="text-xs text-slate-500">{newLeads} new</span>
          </div>
          <div className="space-y-3">
            {stages.map((stage) => {
              const count = leads.filter((lead) => lead.status === stage).length;
              return (
                <div key={stage} className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">{stage.replace('_', ' ')}</span>
                  <span className="text-white font-medium">{loading ? '—' : count}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-white">Quick access</h2>
          </div>
          <div className="grid gap-3">
            <Link to="/leads" className="flex items-center gap-3 p-3 rounded-lg bg-background border border-border text-slate-200 hover:border-primary">
              <ContactRound size={18} className="text-primary" /> Manage leads
            </Link>
            <Link to="/conversations" className="flex items-center gap-3 p-3 rounded-lg bg-background border border-border text-slate-200 hover:border-primary">
              <MessageSquare size={18} className="text-primary" /> Open conversations
            </Link>
            <Link to="/broadcast" className="flex items-center gap-3 p-3 rounded-lg bg-background border border-border text-slate-200 hover:border-primary">
              <Megaphone size={18} className="text-primary" /> Create a broadcast
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
};

export default SalesDashboard;
