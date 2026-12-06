import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Phone, GitBranch, Bot, Play, MessageSquare, MessagesSquare,
  Megaphone, Webhook, Code2, Cpu, Puzzle, Folder, BarChart2, Settings, Globe,
  FileText, Search, Moon, Sun, LogOut, ChevronDown, Menu, BotMessageSquare, Users, ContactRound, X
} from 'lucide-react';
import { io } from 'socket.io-client';
import { useAuth } from '../auth';
import { useTheme } from '../theme';
import { SOCKET_URL } from '../config';
import api from '../api';

const SidebarItem = ({ icon: Icon, label, to, active, badge, collapsed, onNavigate }) => {
  return (
    <Link 
      to={to} 
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      className={`flex items-center justify-between px-3 py-2.5 rounded-lg transition-colors group ${
        active 
          ? 'bg-primary text-white shadow-lg shadow-primary/20' 
          : 'text-slate-400 hover:bg-surface-hover hover:text-slate-200'
      } ${collapsed ? 'md:justify-center md:px-2' : ''}`}
    >
      <div className={`flex items-center ${collapsed ? 'md:justify-center md:space-x-0' : 'space-x-3'}`}>
        <Icon size={18} className={active ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'} />
        <span className={`text-sm font-medium ${collapsed ? 'md:hidden' : ''}`}>{label}</span>
      </div>
      {badge && !collapsed && (
        <span className="bg-success text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
          {badge}
        </span>
      )}
    </Link>
  );
};

const Sidebar = ({ mobileMenuOpen, sidebarCollapsed, onCloseMobileMenu }) => {
  const location = useLocation();
  const auth = useAuth();
  const path = location.pathname;
  const isAdminOrManager = ['ADMIN', 'MANAGER'].includes(auth.user?.role);
  const isAdmin = auth.user?.role === 'ADMIN';
  const item = (props) => (
    <SidebarItem {...props} collapsed={sidebarCollapsed} onNavigate={onCloseMobileMenu} />
  );

  return (
    <>
      {mobileMenuOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] md:hidden"
          onClick={onCloseMobileMenu}
          aria-label="Close navigation menu"
        />
      )}
      <aside
        id="app-navigation"
        onClick={onCloseMobileMenu}
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-[260px] shrink-0 flex-col border-r border-border bg-surface transition-transform duration-300 ease-in-out md:relative md:inset-auto md:z-auto md:translate-x-0 md:transition-[width] md:duration-300 ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} ${sidebarCollapsed ? 'md:w-0 md:overflow-hidden md:border-r-0' : 'md:w-[260px]'}`}
      >
      <div className={`h-16 flex items-center border-b border-border ${sidebarCollapsed ? 'px-4 md:justify-center md:px-2' : 'px-4'}`}>
        <div className="flex items-center space-x-2 text-primary">
          <div className="bg-primary p-1.5 rounded-lg shadow-lg shadow-primary/20">
            <BotMessageSquare size={20} className="text-white" />
          </div>
          <span className={`brand-font text-lg font-bold text-white tracking-wide ${sidebarCollapsed ? 'md:hidden' : ''}`}>Quicky Chat</span>
        </div>
        <button
          type="button"
          className="ml-auto text-slate-400 hover:text-white md:hidden"
          onClick={onCloseMobileMenu}
          aria-label="Close navigation menu"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
        <div className="space-y-1">
          {item({ icon: LayoutDashboard, label: 'Dashboard', to: '/', active: path === '/' })}
          {item({ icon: ContactRound, label: 'Leads', to: '/leads', active: path.startsWith('/leads') })}
          {isAdminOrManager && (
            <>
              {item({ icon: Phone, label: 'WhatsApp Sessions', to: '/sessions', active: path === '/sessions' })}
              {item({ icon: GitBranch, label: 'Flow Builder', to: '/flows', active: path === '/flows' })}
              {item({ icon: Bot, label: 'AI Agents', to: '/agents', active: path === '/agents' })}
              {item({ icon: Play, label: 'Executions', to: '/executions', active: path === '/executions' })}
              {item({ icon: Webhook, label: 'Webhooks', to: '/webhooks', active: path === '/webhooks' })}
              {item({ icon: Code2, label: 'REST API', to: '/api', active: path === '/api' })}
              {item({ icon: Cpu, label: 'AI Providers', to: '/ai-providers', active: path === '/ai-providers' })}
              {item({ icon: Puzzle, label: 'Plugins', to: '/plugins', active: path === '/plugins' })}
              {item({ icon: Folder, label: 'Files', to: '/files', active: path === '/files' })}
              {item({ icon: BarChart2, label: 'Analytics', to: '/analytics', active: path === '/analytics' })}
            </>
          )}
          {item({ icon: MessageSquare, label: 'Conversations', to: '/conversations', active: path === '/conversations' })}
          {item({ icon: MessagesSquare, label: 'Messages', to: '/messages', active: path === '/messages' })}
          {item({ icon: Megaphone, label: 'Broadcast', to: '/broadcast', active: path === '/broadcast' })}
        </div>

        {isAdminOrManager && <div>
          <div className={`text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-3 ${sidebarCollapsed ? 'md:hidden' : ''}`}>System</div>
          <div className="space-y-1">
            {isAdmin && item({ icon: Users, label: 'Users & Sections', to: '/admin', active: path === '/admin' })}
            {item({ icon: Settings, label: 'Settings', to: '/settings', active: path === '/settings' })}
            {isAdmin && item({ icon: Globe, label: 'Environment', to: '/env', active: path === '/env' })}
            {item({ icon: FileText, label: 'Logs', to: '/logs', active: path === '/logs' })}
          </div>
        </div>}
      </div>

      <div className="p-4 border-t border-border mt-auto">
        <div className="bg-background border border-border rounded-xl p-3 group cursor-pointer hover:border-slate-700 transition">
          <div className={`flex items-center space-x-3 ${sidebarCollapsed ? 'md:justify-center md:space-x-0' : ''}`}>
            <div className="w-2.5 h-2.5 rounded-full bg-success ring-4 ring-success/20 animate-pulse"></div>
            <div className={sidebarCollapsed ? 'md:hidden' : ''}>
              <div className="brand-font text-xs font-semibold text-white">Quicky Chat</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Support: +258 83 488 4185</div>
            </div>
          </div>
        </div>
      </div>
      </aside>
    </>
  );
};

const Topbar = ({ onOpenMobileMenu, onToggleSidebar, mobileMenuOpen, sidebarCollapsed }) => {
  const auth = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [connectedCount, setConnectedCount] = useState(0);

  useEffect(() => {
    if (!['ADMIN', 'MANAGER'].includes(auth.user?.role)) return undefined;
    api.get('/session').then(r => {
      setConnectedCount(r.data.filter(s => s.status === 'CONNECTED').length);
    }).catch(() => {});

    const sock = io(SOCKET_URL, { auth: { token: localStorage.getItem('waai.auth.token') } });
    const onStatus = () => {
      api.get('/session').then(r => {
        setConnectedCount(r.data.filter(s => s.status === 'CONNECTED').length);
      }).catch(() => {});
    };
    sock.on('status', onStatus);
    return () => { sock.off('status', onStatus); sock.disconnect(); };
  }, [auth.user?.role]);

  const waStatus = connectedCount > 0;

  return (
    <div className="h-16 bg-surface border-b border-border flex items-center justify-between px-3 sm:px-6 shrink-0">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-surface-hover hover:text-white md:hidden"
          aria-label="Open navigation menu"
          aria-expanded={mobileMenuOpen}
          aria-controls="app-navigation"
        >
          <Menu size={19} />
        </button>
        <button
          type="button"
          onClick={onToggleSidebar}
          className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-surface-hover hover:text-white md:inline-flex"
          aria-label={sidebarCollapsed ? 'Expand navigation menu' : 'Collapse navigation menu'}
          aria-expanded={!sidebarCollapsed}
          aria-controls="app-navigation"
        >
          <Menu size={19} />
        </button>
        <div className="relative hidden sm:block">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search anything..."
            className="bg-background border border-border text-sm text-slate-200 rounded-lg pl-9 pr-4 py-2 w-64 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition placeholder:text-slate-500"
          />
        </div>
      </div>

      <div className="flex items-center space-x-5">
        {auth.user?.sections?.length > 0 && (
          <label className="flex items-center gap-2 text-xs text-slate-400">
            <span>Section</span>
            <select
              value={auth.activeSectionId}
              onChange={(event) => auth.selectSection(event.target.value)}
              className="max-w-40 bg-background border border-border rounded-md px-2 py-1.5 text-slate-200"
              aria-label="Select section"
            >
              {auth.user.sections.map((section) => (
                <option key={section.id} value={section.id}>{section.name}</option>
              ))}
            </select>
          </label>
        )}
        {['ADMIN', 'MANAGER'].includes(auth.user?.role) && <Link to="/sessions" className="flex items-center space-x-2 group">
          <div className={`w-2 h-2 rounded-full ${waStatus ? 'bg-success animate-pulse' : 'bg-slate-600'}`} />
          <div className="flex flex-col">
            <span className="text-xs font-medium text-slate-200 group-hover:text-white transition">
              {waStatus ? `${connectedCount} Connected` : 'No Sessions'}
            </span>
            <span className="text-[10px] text-slate-500">WhatsApp</span>
          </div>
          <ChevronDown size={14} className="text-slate-500 group-hover:text-slate-300 ml-1" />
        </Link>}

        <div className="h-5 w-px bg-border" />

        <button onClick={toggleTheme} className="text-slate-400 hover:text-white transition" title="Toggle theme">
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <div className="h-5 w-px bg-border" />

        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-primary font-bold text-sm">
            {(auth.user?.username || 'A')[0].toUpperCase()}
          </div>
          <div className="hidden sm:flex flex-col">
            <span className="text-xs font-medium text-white">{auth.user?.username || 'Admin'}</span>
            <span className="text-[10px] text-slate-400">{auth.user?.role || 'User'}</span>
          </div>
          <button onClick={auth.logout} className="text-slate-500 hover:text-white" title="Sign out">
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

const Layout = ({ children }) => {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden font-sans">
      <Sidebar
        mobileMenuOpen={mobileMenuOpen}
        sidebarCollapsed={sidebarCollapsed}
        onCloseMobileMenu={() => setMobileMenuOpen(false)}
      />
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <Topbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onToggleSidebar={() => setSidebarCollapsed((collapsed) => !collapsed)}
          mobileMenuOpen={mobileMenuOpen}
          sidebarCollapsed={sidebarCollapsed}
        />
        <main className="flex-1 overflow-y-auto overflow-x-hidden relative custom-scrollbar">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
