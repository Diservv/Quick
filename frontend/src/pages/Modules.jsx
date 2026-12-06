import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot, Play, MessageSquare, MessagesSquare, Megaphone, Webhook, Code2,
  Cpu, Puzzle, Folder, BarChart2, Settings, Globe, FileText, Plus, Trash2,
  RefreshCw, Save, Send, Upload, Power, Copy, CheckCircle2, XCircle, ChevronRight,
  Mic, Square, Check, FileSpreadsheet, Edit3, AlertTriangle, Clock, Search, ContactRound,
  ArrowLeft, ExternalLink, File, Image as ImageIcon, Info,
  MessageSquarePlus, Music, Paperclip, Video, X, Smile
} from 'lucide-react';
import { BarChart, Bar, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { io } from 'socket.io-client';
import { API_BASE_URL, SOCKET_URL } from '../config';
import api from '../api';
import { useAuth } from '../auth';

const formatDate = (value) => value ? new Date(value).toLocaleString() : '-';
const parseChatAttachment = (text) => {
  try {
    const value = JSON.parse(text || '');
    return value?.__quickyChatAttachment === 1 ? value : null;
  } catch {
    return null;
  }
};

const publicFileUrl = (attachment) => {
  if (!attachment?.url || !attachment.url.startsWith('/uploads/')) return null;
  const apiOrigin = new URL(API_BASE_URL, window.location.origin).origin;
  return new URL(attachment.url, apiOrigin).toString();
};

const formatFileSize = (size) => {
  if (!Number.isFinite(Number(size))) return '';
  const value = Number(size);
  return value >= 1024 * 1024
    ? `${(value / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(value / 1024))} KB`;
};

const getChatPreview = (text) => {
  const attachment = parseChatAttachment(text);
  if (!attachment) return text || 'Start a conversation';
  return attachment.caption || ({
    image: 'Photo',
    video: 'Video',
    audio: 'Audio',
    document: 'Document',
    sticker: 'Sticker',
    gif: 'GIF'
  }[attachment.type] || 'Attachment');
};

const ChatAttachmentPreview = ({ attachment, compact = false }) => {
  const url = publicFileUrl(attachment);
  if (!url) {
    return <div className="chat-attachment-unavailable">Attachment preview unavailable</div>;
  }

  if (attachment.type === 'image') {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="chat-attachment-image-link">
        <img src={url} alt={attachment.fileName || 'Shared image'} className={compact ? 'chat-attachment-image compact' : 'chat-attachment-image'} />
        {!compact && attachment.caption && <span className="chat-attachment-caption">{attachment.caption}</span>}
      </a>
    );
  }

  if (attachment.type === 'video' || attachment.type === 'gif') {
    return (
      <div className="chat-attachment-video-wrap">
        <video src={url} controls playsInline preload="metadata" className="chat-attachment-video" />
        {!compact && attachment.caption && <span className="chat-attachment-caption">{attachment.caption}</span>}
      </div>
    );
  }

  if (attachment.type === 'audio') {
    return <audio src={url} controls preload="metadata" className="chat-attachment-audio" />;
  }

  return (
    <a href={url} target="_blank" rel="noreferrer" className="chat-attachment-file">
      <span className="chat-attachment-file-icon"><File size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{attachment.fileName || 'Shared file'}</span>
        <span className="block text-xs text-slate-500">{formatFileSize(attachment.size) || attachment.mimeType || 'Open file'}</span>
      </span>
      <ExternalLink size={15} className="shrink-0 text-slate-500" />
    </a>
  );
};

const Page = ({ title, description, icon: Icon, actions, children }) => (
  <div className="p-6 md:p-8 max-w-[1600px] mx-auto">
    <div className="page-heading flex flex-col md:flex-row md:items-end justify-between gap-4">
      <div>
        <div className="flex items-center gap-3">
          <div className="page-icon-shell">
            <Icon size={22} />
          </div>
          <div>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
    {children}
  </div>
);

const Panel = ({ title, children, className = '' }) => (
  <section className={`module-panel bg-surface border border-border rounded-xl p-5 ${className}`}>
    {title && <h2 className="mb-4 text-base font-semibold text-foreground">{title}</h2>}
    {children}
  </section>
);

const Button = ({ children, variant = 'primary', className = '', ...props }) => {
  const styles = {
    primary: 'bg-primary hover:bg-primary-hover text-white shadow-primary/20',
    secondary: 'bg-background border border-border text-slate-300 hover:text-white hover:border-slate-600',
    danger: 'bg-danger-bg text-danger hover:bg-danger/20',
    success: 'bg-success text-white hover:bg-[#555555]',
    warning: 'bg-warning/20 text-warning hover:bg-warning/30'
  };
  return (
    <button {...props} className={`module-button inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50 ${styles[variant]} ${className}`}>
      {children}
    </button>
  );
};

const Input = (props) => (
  <input {...props} className={`module-field w-full bg-background border border-border text-foreground rounded-lg p-2.5 outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 placeholder:text-slate-500 ${props.className || ''}`} />
);

const Textarea = (props) => (
  <textarea {...props} className={`module-field w-full bg-background border border-border text-foreground rounded-lg p-2.5 outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 placeholder:text-slate-500 ${props.className || ''}`} />
);

const Select = (props) => (
  <select {...props} className={`module-field w-full bg-background border border-border text-foreground rounded-lg p-2.5 outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 ${props.className || ''}`} />
);

const Empty = ({ text = 'No records found.' }) => (
  <div className="text-sm text-slate-500 text-center py-8 border border-dashed border-border rounded-lg">{text}</div>
);

const StatusPill = ({ status }) => {
  const upper = String(status || 'UNKNOWN').toUpperCase();
  const cls = upper.includes('CONNECTED') || upper.includes('COMPLETED') || upper === 'ACTIVE'
    ? 'bg-success-bg text-success'
    : upper.includes('FAILED') || upper.includes('DISABLED')
      ? 'bg-danger-bg text-danger'
      : upper === 'PARTIAL' || upper === 'CANCELLED'
        ? 'bg-warning/20 text-warning'
        : 'bg-warning/20 text-warning';
  return <span className={`inline-flex px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${cls}`}>{upper}</span>;
};

const useResource = (path, initial = []) => {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(path);
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { data, setData, loading, error, load };
};

const useSessions = () => {
  const [sessions, setSessions] = useState([]);
  const load = useCallback(() => {
    api.get('/session').then((res) => setSessions(res.data)).catch(() => setSessions([]));
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [load]);
  return sessions;
};

const BLANK_AGENT = { name: '', description: '', provider: 'openai', model: 'gpt-4o', systemPrompt: 'You are a helpful WhatsApp assistant.', temperature: 0.7 };

export const AgentsPage = () => {
  const { data: agents, loading, error, load } = useResource('/modules/agents');
  const [form, setForm] = useState(BLANK_AGENT);
  const [editId, setEditId] = useState(null);

  const startEdit = (agent) => {
    setEditId(agent.id);
    setForm({ name: agent.name, description: agent.description || '', provider: agent.provider, model: agent.model, systemPrompt: agent.systemPrompt, temperature: agent.temperature });
  };

  const cancelEdit = () => { setEditId(null); setForm(BLANK_AGENT); };

  const save = async () => {
    if (editId) {
      await api.put(`/modules/agents/${editId}`, form);
      setEditId(null); setForm(BLANK_AGENT);
    } else {
      await api.post('/modules/agents', form);
      setForm(BLANK_AGENT);
    }
    load();
  };

  const toggle = async (agent) => {
    await api.put(`/modules/agents/${agent.id}`, { isActive: !agent.isActive });
    load();
  };

  const remove = async (agent) => {
    if (!window.confirm(`Delete agent "${agent.name}"?`)) return;
    await api.delete(`/modules/agents/${agent.id}`);
    load();
  };

  return (
    <Page title="AI Agents" description="Create reusable agent profiles for AI-powered WhatsApp flows." icon={Bot}>
      <div className="grid grid-cols-1 xl:grid-cols-[420px_1fr] gap-5">
        <Panel title={editId ? 'Edit Agent' : 'Create Agent'}>
          <div className="space-y-3">
            <Input placeholder="Agent name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input placeholder="Short description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}>
                <option value="openai">OpenAI</option>
                <option value="gemini">Gemini</option>
                <option value="anthropic">Anthropic Claude</option>
                <option value="deepseek">DeepSeek</option>
                <option value="groq">Groq</option>
                <option value="ollama">Ollama</option>
              </Select>
              <Input placeholder="Model" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
            </div>
            <Textarea rows={5} placeholder="System prompt" value={form.systemPrompt} onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })} />
            <label className="block text-xs text-slate-400">Temperature: {form.temperature}</label>
            <Input type="range" min="0" max="2" step="0.1" value={form.temperature} onChange={(e) => setForm({ ...form, temperature: parseFloat(e.target.value) })} />
            <div className="flex gap-2">
              <Button onClick={save} disabled={!form.name}>{editId ? <><Save size={16} /> Update</> : <><Plus size={16} /> Create Agent</>}</Button>
              {editId && <Button variant="secondary" onClick={cancelEdit}>Cancel</Button>}
            </div>
          </div>
        </Panel>
        <Panel title="Agents">
          {error && <div className="text-danger text-sm mb-3">{error}</div>}
          {loading ? <Empty text="Loading agents..." /> : agents.length === 0 ? <Empty /> : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {agents.map((agent) => (
                <div key={agent.id} className={`bg-background border rounded-lg p-4 transition ${editId === agent.id ? 'border-primary/50' : 'border-border'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-white font-semibold">{agent.name}</h3>
                      <p className="text-sm text-slate-400 mt-1">{agent.description || 'No description'}</p>
                    </div>
                    <StatusPill status={agent.isActive ? 'active' : 'disabled'} />
                  </div>
                  <div className="text-xs text-slate-500 mt-3">{agent.provider} / {agent.model} / temp {agent.temperature}</div>
                  <div className="flex gap-2 mt-4">
                    <Button variant="secondary" onClick={() => startEdit(agent)}><Save size={14} /> Edit</Button>
                    <Button variant="secondary" onClick={() => toggle(agent)}><Power size={14} /> Toggle</Button>
                    <Button variant="danger" onClick={() => remove(agent)}><Trash2 size={14} /> Delete</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </Page>
  );
};

export const ExecutionsPage = () => {
  const { data, loading, error, load } = useResource('/modules/executions');
  const [selected, setSelected] = useState(null);
  return (
    <Page title="Executions" description="Inspect flow run history and node-level execution logs." icon={Play} actions={<Button variant="secondary" onClick={load}><RefreshCw size={16} /> Refresh</Button>}>
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_420px] gap-5">
        <Panel title="Recent Executions">
          {error && <div className="text-danger text-sm mb-3">{error}</div>}
          {loading ? <Empty text="Loading executions..." /> : data.length === 0 ? <Empty /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-slate-500 text-xs uppercase">
                  <tr><th className="text-left p-3">Flow</th><th className="text-left p-3">Status</th><th className="text-left p-3">Started</th><th className="text-right p-3">Logs</th></tr>
                </thead>
                <tbody>
                  {data.map((item) => (
                    <tr key={item.id} onClick={() => setSelected(item)} className="border-t border-border hover:bg-background cursor-pointer">
                      <td className="p-3 text-white">{item.Flow?.name || item.flowId}</td>
                      <td className="p-3"><StatusPill status={item.status} /></td>
                      <td className="p-3 text-slate-400">{formatDate(item.createdAt)}</td>
                      <td className="p-3 text-right text-slate-400">{item.logs?.length || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel title="Execution Logs">
          {!selected ? <Empty text="Select an execution to inspect logs." /> : (
            <div className="space-y-3">
              <div className="flex justify-between"><span className="text-slate-400">Status</span><StatusPill status={selected.status} /></div>
              <div className="text-xs text-slate-500 break-all">{selected.id}</div>
              <div className="space-y-2">
                {(selected.logs || []).map((log, index) => (
                  <div key={index} className="bg-background border border-border rounded-lg p-3">
                    <div className="flex justify-between gap-3"><StatusPill status={log.status} /><span className="text-xs text-slate-500">{formatDate(log.time)}</span></div>
                    <div className="text-sm text-slate-300 mt-2">{log.plugin || log.message || 'Execution step'}</div>
                    {log.error && <div className="text-sm text-danger mt-1">{log.error}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Panel>
      </div>
    </Page>
  );
};

export const ConversationsPage = () => {
  const { data: conversations, loading: conversationsLoading, error: conversationsError, load } = useResource('/modules/conversations');
  const auth = useAuth();
  const sessions = useSessions();
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState({ sessionId: '', text: '' });
  const [leads, setLeads] = useState([]);
  const [leadSearch, setLeadSearch] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [messageSearch, setMessageSearch] = useState('');
  const [chatFilter, setChatFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('chat');
  const [showLeadPicker, setShowLeadPicker] = useState(false);
  const [showMessageSearch, setShowMessageSearch] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [leadLoading, setLeadLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [attachmentPreview, setAttachmentPreview] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const recorderRef = useRef(null);
  const selectedRef = useRef(null);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  const loadLeads = useCallback(async () => {
    setLeadLoading(true);
    setChatError('');
    try {
      const response = await api.get('/leads');
      setLeads(response.data);
    } catch (error) {
      setChatError(error.response?.data?.error || error.message);
    } finally {
      setLeadLoading(false);
    }
  }, [auth.activeSectionId]);

  const open = useCallback(async (conversation) => {
    setSelected(conversation);
    setActiveTab('chat');
    setMessages([]);
    setChatError('');
    setMessagesLoading(true);
    try {
      const res = await api.get(`/modules/messages?remoteJid=${encodeURIComponent(conversation.remoteJid)}`);
      setMessages(res.data.reverse());
    } catch (error) {
      setChatError(error.response?.data?.error || error.message);
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  useEffect(() => { loadLeads(); }, [loadLeads]);

  useEffect(() => {
    if (!sessions.length) return;
    setReply((current) => {
      if (sessions.some((session) => session.sessionId === current.sessionId)) return current;
      const preferred = sessions.find((session) => session.status === 'CONNECTED') || sessions[0];
      return { ...current, sessionId: preferred.sessionId };
    });
  }, [sessions]);

  useEffect(() => {
    if (auth.user?.role === 'SALES') {
      const interval = setInterval(() => {
        load();
        if (selectedRef.current) open(selectedRef.current);
      }, 5000);
      return () => clearInterval(interval);
    }

    const socket = io(SOCKET_URL, {
      auth: { token: localStorage.getItem('waai.auth.token') }
    });

    socket.on('message:new', (newMsg) => {
      if (selectedRef.current?.remoteJid === newMsg.remoteJid) {
        setMessages((current) => current.some((message) => message.id === newMsg.id)
          ? current
          : [...current, newMsg]);
      }
      load();
    });

    socket.on('chat:update', () => {
      load();
    });

    return () => {
      socket.off('message:new');
      socket.off('chat:update');
      socket.disconnect();
    };
  }, [auth.user?.role, load, open]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!attachmentFile) {
      setAttachmentPreview('');
      return undefined;
    }
    const previewUrl = URL.createObjectURL(attachmentFile);
    setAttachmentPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [attachmentFile]);

  useEffect(() => () => {
    recorderRef.current?.stream?.getTracks().forEach((track) => track.stop());
  }, []);

  const sendReply = async () => {
    if (!selected || !reply.text.trim() || sending) return;
    const textToSend = reply.text.trim();
    setSending(true);
    setChatError('');
    try {
      const response = await api.post('/modules/messages', {
        sessionId: reply.sessionId || undefined,
        to: selected.remoteJid,
        text: textToSend
      });
      setReply((current) => ({ ...current, text: '' }));
      setMessages((current) => current.some((message) => message.id === response.data.id)
        ? current
        : [...current, response.data]);
      load();
    } catch (err) {
      setChatError(err.response?.data?.error || err.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const startConversation = async (lead) => {
    const phone = String(lead.normalizedPhone || lead.phone || '').replace(/\D/g, '');
    if (!phone) {
      setChatError('This lead does not have a valid phone number.');
      return;
    }
    const remoteJid = `${phone}@s.whatsapp.net`;
    const existing = conversations.find((conversation) =>
      conversation.leadId === lead.id || conversation.remoteJid === remoteJid
    );
    await open(existing || {
      remoteJid,
      leadId: lead.id,
      contactName: lead.name,
      company: lead.company,
      phone: lead.phone || phone,
      lastText: '',
      lastMessageAt: lead.updatedAt,
      messageCount: 0
    });
    setShowLeadPicker(false);
    setLeadSearch('');
  };

  const startPhoneConversation = async () => {
    const phone = leadSearch.replace(/\D/g, '');
    if (phone.length < 6) {
      setChatError('Enter a full phone number, including the country code.');
      return;
    }
    const remoteJid = `${phone}@s.whatsapp.net`;
    const existing = conversations.find((conversation) => conversation.remoteJid === remoteJid);
    await open(existing || {
      remoteJid,
      leadId: null,
      contactName: null,
      company: null,
      phone,
      lastText: '',
      lastMessageAt: new Date().toISOString(),
      messageCount: 0
    });
    setShowLeadPicker(false);
    setLeadSearch('');
  };

  const filteredConversations = conversations.filter((conversation) => {
    const search = chatSearch.trim().toLowerCase();
    const matchesSearch = !search || [
      conversation.contactName,
      conversation.company,
      conversation.phone,
      conversation.remoteJid,
      getChatPreview(conversation.lastText)
    ].some((value) => String(value || '').toLowerCase().includes(search));
    const matchesFilter = chatFilter === 'all'
      || (chatFilter === 'leads' && Boolean(conversation.leadId))
      || (chatFilter === 'other' && !conversation.leadId);
    return matchesSearch && matchesFilter;
  });
  const filteredLeads = leads.filter((lead) => {
    const search = leadSearch.trim().toLowerCase();
    return !search || [lead.name, lead.company, lead.phone].some((value) => String(value || '').toLowerCase().includes(search));
  });

  const uploadAndSend = async (file, ptt = false) => {
    if (!selected || !file || !reply.sessionId) {
      setChatError('Choose a connected WhatsApp session before sending a file.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setChatError('Files must be 25 MB or smaller.');
      return;
    }

    setSending(true);
    setChatError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const uploadResponse = await api.post('/modules/files', formData);
      const asset = uploadResponse.data;
      const category = file.type.split('/')[0];
      const type = ['image', 'video', 'audio'].includes(category) ? category : 'document';
      const response = await api.post('/modules/messaging/send', {
        sessionId: reply.sessionId,
        to: selected.remoteJid,
        type,
        text: reply.text.trim(),
        ptt,
        fileAssetId: asset.id,
        media: {
          fileName: asset.originalName,
          mimetype: asset.mimeType
        }
      });
      if (response.data.message) {
        setMessages((current) => current.some((message) => message.id === response.data.message.id)
          ? current
          : [...current, response.data.message]);
      }
      setAttachmentFile(null);
      setReply((current) => ({ ...current, text: '' }));
      load();
    } catch (error) {
      setChatError(error.response?.data?.error || error.message || 'Failed to send attachment');
    } finally {
      setSending(false);
    }
  };

  const onFileSelected = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setChatError('Files must be 25 MB or smaller.');
      return;
    }
    setChatError('');
    setAttachmentFile(file);
  };

  const startVoiceRecording = async () => {
    if (!reply.sessionId) {
      setChatError('Choose a connected WhatsApp session to record a voice note.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const extension = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'm4a' : 'webm';
        const file = new File([new Blob(chunks, { type: mimeType })], `voice-${Date.now()}.${extension}`, { type: mimeType });
        await uploadAndSend(file, true);
        stream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;
      };
      recorder.start();
      recorderRef.current = recorder;
      setIsRecording(true);
      setChatError('');
    } catch (error) {
      setChatError(error.message || 'Microphone permission is required for voice notes.');
    }
  };

  const stopVoiceRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const selectedName = selected?.contactName || selected?.phone || selected?.remoteJid?.split('@')[0] || '';
  const connectedSessions = sessions.filter((session) => session.status === 'CONNECTED').length;
  const attachmentMessages = messages
    .map((message) => ({ message, attachment: parseChatAttachment(message.text) }))
    .filter((item) => item.attachment);
  const mediaMessages = attachmentMessages.filter(({ attachment }) => ['image', 'video', 'gif'].includes(attachment.type));
  const fileMessages = attachmentMessages.filter(({ attachment }) => !['image', 'video', 'gif'].includes(attachment.type));
  const matchingMessages = messages.filter((message) => {
    const attachment = parseChatAttachment(message.text);
    const searchable = [message.text, attachment?.fileName, attachment?.caption].filter(Boolean).join(' ').toLowerCase();
    return !messageSearch.trim() || searchable.includes(messageSearch.trim().toLowerCase());
  });
  const fileIcon = (file) => {
    if (file?.type.startsWith('image/')) return <ImageIcon size={17} />;
    if (file?.type.startsWith('video/')) return <Video size={17} />;
    if (file?.type.startsWith('audio/')) return <Music size={17} />;
    return <FileText size={17} />;
  };
  const messageDay = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString();
  };
  const shortTime = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className={`conversation-app ${selected ? 'has-selected-chat' : ''} ${showDetails ? 'has-contact-details' : ''}`}>
      <aside className={`conversation-sidebar ${selected ? 'mobile-hidden' : ''}`}>
        <header className="conversation-sidebar-header">
          <div>
            <div className="conversation-eyebrow">QUICKY · MESSAGING</div>
            <h1>{showLeadPicker ? 'New chat' : 'Chats'}</h1>
          </div>
          <div className="conversation-header-actions">
            <button
              type="button"
              onClick={() => {
                setShowLeadPicker((current) => !current);
                setChatError('');
                setLeadSearch('');
                if (!showLeadPicker) loadLeads();
              }}
              className="conversation-icon-button conversation-new-chat"
              aria-label={showLeadPicker ? 'Back to chats' : 'Start a new chat'}
              title={showLeadPicker ? 'Back to chats' : 'Start a new chat'}
            >
              {showLeadPicker ? <ArrowLeft size={18} /> : <MessageSquarePlus size={18} />}
            </button>
            {!showLeadPicker && (
              <button
                type="button"
                onClick={load}
                className="conversation-icon-button"
                aria-label="Refresh conversations"
                title="Refresh conversations"
              >
                <RefreshCw size={17} />
              </button>
            )}
          </div>
        </header>

        <div className="conversation-search">
          <Search size={16} />
          <input
            value={showLeadPicker ? leadSearch : chatSearch}
            onChange={(event) => showLeadPicker ? setLeadSearch(event.target.value) : setChatSearch(event.target.value)}
            placeholder={showLeadPicker ? 'Search contacts or enter a number' : 'Search chats'}
            aria-label={showLeadPicker ? 'Search contacts' : 'Search conversations'}
          />
          {chatSearch && !showLeadPicker && (
            <button type="button" onClick={() => setChatSearch('')} aria-label="Clear chat search"><X size={15} /></button>
          )}
        </div>

        {!showLeadPicker && (
          <div className="conversation-filters" role="tablist" aria-label="Conversation filters">
            {[
              ['all', 'All'],
              ['leads', 'Leads'],
              ['other', 'Other']
            ].map(([filter, label]) => (
              <button
                key={filter}
                type="button"
                role="tab"
                aria-selected={chatFilter === filter}
                onClick={() => setChatFilter(filter)}
                className={chatFilter === filter ? 'active' : ''}
              >
                {label}
              </button>
            ))}
            <span className="conversation-count">{filteredConversations.length}</span>
          </div>
        )}

        {(chatError || conversationsError) && (
          <div className="conversation-inline-error" role="alert">{chatError || conversationsError}</div>
        )}

        <div className="conversation-list custom-scrollbar">
          {showLeadPicker ? (
            <>
              {leadSearch.replace(/\D/g, '').length >= 6 && (
                <button type="button" className="conversation-phone-result" onClick={startPhoneConversation}>
                  <span className="conversation-avatar"><MessageSquarePlus size={17} /></span>
                  <span className="min-w-0 flex-1">
                    <strong>Start chat with {leadSearch.replace(/\D/g, '')}</strong>
                    <small>New WhatsApp contact</small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              )}
              {leadLoading ? <Empty text="Loading contacts..." /> : filteredLeads.length === 0 ? (
                <Empty text={leadSearch.replace(/\D/g, '').length >= 6 ? 'No matching CRM contact. Start a chat using the number above.' : 'No CRM contacts found.'} />
              ) : filteredLeads.map((lead) => (
                <button
                  key={lead.id}
                  type="button"
                  onClick={() => startConversation(lead)}
                  disabled={!lead.phone && !lead.normalizedPhone}
                  className="conversation-list-item"
                >
                  <span className="conversation-avatar">{lead.name?.slice(0, 1)?.toUpperCase() || <ContactRound size={18} />}</span>
                  <span className="conversation-list-copy">
                    <span className="conversation-list-title">{lead.name}</span>
                    <span className="conversation-list-preview">{lead.company || lead.phone || 'No phone number'}</span>
                  </span>
                </button>
              ))}
            </>
          ) : conversationsLoading && conversations.length === 0 ? (
            <Empty text="Loading conversations..." />
          ) : filteredConversations.length === 0 ? (
            <Empty text={chatSearch ? 'No chats match your search.' : 'No conversations yet. Start one from a contact.'} />
          ) : filteredConversations.map((item) => {
            const name = item.contactName || item.phone || item.remoteJid.split('@')[0];
            const preview = getChatPreview(item.lastText);
            return (
              <button
                key={item.remoteJid}
                type="button"
                onClick={() => open(item)}
                className={`conversation-list-item ${selected?.remoteJid === item.remoteJid ? 'selected' : ''}`}
                aria-current={selected?.remoteJid === item.remoteJid ? 'true' : undefined}
              >
                <span className="conversation-avatar">{name?.slice(0, 1)?.toUpperCase() || <ContactRound size={18} />}</span>
                <span className="conversation-list-copy">
                  <span className="conversation-list-topline">
                    <span className="conversation-list-title">{name}</span>
                    <time>{item.messageCount && item.lastMessageAt ? shortTime(item.lastMessageAt) : ''}</time>
                  </span>
                  <span className="conversation-list-subtitle">{item.company || item.phone || item.remoteJid}</span>
                  <span className="conversation-list-preview">
                    {item.sender && !String(item.sender).includes('@s.whatsapp.net') ? 'You: ' : ''}
                    {preview}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <footer className="conversation-sidebar-footer">
          <span className={`connection-indicator ${connectedSessions ? 'connected' : ''}`} />
          <span>{connectedSessions ? `${connectedSessions} WhatsApp session${connectedSessions === 1 ? '' : 's'} connected` : 'No connected WhatsApp session'}</span>
        </footer>
      </aside>

      <main className="conversation-main">
        {!selected ? (
          <div className="conversation-empty-state">
            <div className="conversation-empty-icon"><MessagesSquare size={30} /></div>
            <h2>Your conversations</h2>
            <p>Select a chat to read and reply, or start a new conversation with a CRM contact.</p>
            <button
              type="button"
              className="conversation-primary-button"
              onClick={() => {
                setShowLeadPicker(true);
                loadLeads();
              }}
            >
              <MessageSquarePlus size={17} /> Start a conversation
            </button>
          </div>
        ) : (
          <>
            <header className="conversation-chat-header">
              <button type="button" className="conversation-icon-button conversation-back-button" onClick={() => setSelected(null)} aria-label="Back to chat list">
                <ArrowLeft size={19} />
              </button>
              <span className="conversation-avatar large">{selectedName.slice(0, 1).toUpperCase() || <ContactRound size={20} />}</span>
              <div className="conversation-contact-heading">
                <h2>{selectedName}</h2>
                <p>{selected.company ? `${selected.company} · ` : ''}{selected.phone || selected.remoteJid}</p>
              </div>
              <div className="conversation-header-actions">
                <button
                  type="button"
                  className={`conversation-icon-button ${showMessageSearch ? 'active' : ''}`}
                  onClick={() => setShowMessageSearch((current) => !current)}
                  aria-label="Search messages in this chat"
                  title="Search messages"
                >
                  <Search size={18} />
                </button>
                <button
                  type="button"
                  className={`conversation-icon-button ${showDetails ? 'active' : ''}`}
                  onClick={() => setShowDetails((current) => !current)}
                  aria-label="Toggle contact details"
                  title="Contact details"
                >
                  <Info size={18} />
                </button>
              </div>
            </header>

            {showMessageSearch && (
              <div className="conversation-message-search">
                <Search size={15} />
                <input
                  autoFocus
                  value={messageSearch}
                  onChange={(event) => setMessageSearch(event.target.value)}
                  placeholder="Search in conversation"
                  aria-label="Search messages in this conversation"
                />
                {messageSearch && <button type="button" onClick={() => setMessageSearch('')} aria-label="Clear message search"><X size={15} /></button>}
              </div>
            )}

            <div className="conversation-content-tabs" role="tablist" aria-label="Conversation content">
              {[
                ['chat', 'Messages', messages.length],
                ['media', 'Media', mediaMessages.length],
                ['files', 'Files', fileMessages.length]
              ].map(([tab, label, count]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab}
                  onClick={() => setActiveTab(tab)}
                  className={activeTab === tab ? 'active' : ''}
                >
                  {label}<span>{count}</span>
                </button>
              ))}
            </div>

            {activeTab === 'chat' ? (
              <div className="conversation-message-list custom-scrollbar" aria-live="polite">
                {messagesLoading ? <Empty text="Loading messages..." /> : matchingMessages.length === 0 ? (
                  <div className="conversation-no-messages">
                    <span className="conversation-date-chip">{messageSearch ? 'Search' : 'Today'}</span>
                    <p>{messageSearch ? 'No messages match that search.' : 'Messages you send and receive will appear here.'}</p>
                  </div>
                ) : matchingMessages.map((message, index) => {
                  const attachment = parseChatAttachment(message.text);
                  const isOut = Boolean(message.sessionId || message.sender === 'manual');
                  const previous = matchingMessages[index - 1];
                  const showDate = !previous || new Date(previous.createdAt).toDateString() !== new Date(message.createdAt).toDateString();
                  const bodyText = attachment?.caption || (attachment ? '' : message.text);
                  return (
                    <React.Fragment key={message.id}>
                      {showDate && <div className="conversation-date-chip">{messageDay(message.createdAt)}</div>}
                      <article className={`conversation-message-row ${isOut ? 'outgoing' : 'incoming'}`}>
                        <div className={`conversation-message-bubble ${isOut ? 'outgoing' : 'incoming'}`}>
                          {attachment && <ChatAttachmentPreview attachment={attachment} />}
                          {bodyText && <p className="conversation-message-text">{bodyText}</p>}
                          {!attachment && !bodyText && <p className="conversation-message-text message-placeholder">Media message</p>}
                          <div className="conversation-message-meta">
                            <time>{shortTime(message.createdAt)}</time>
                            {isOut && <Check size={13} aria-label="Sent" />}
                          </div>
                        </div>
                      </article>
                    </React.Fragment>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            ) : (
              <div className="conversation-shared-assets custom-scrollbar">
                {(activeTab === 'media' ? mediaMessages : fileMessages).length === 0 ? (
                  <div className="conversation-no-messages">
                    <div className="conversation-empty-icon">{activeTab === 'media' ? <ImageIcon size={24} /> : <FileText size={24} />}</div>
                    <p>No {activeTab === 'media' ? 'shared media' : 'files'} in this conversation yet.</p>
                  </div>
                ) : (
                  <div className="conversation-assets-grid">
                    {(activeTab === 'media' ? mediaMessages : fileMessages).map(({ message, attachment }) => (
                      <article key={message.id} className="conversation-asset-card">
                        <ChatAttachmentPreview attachment={attachment} compact />
                        <div className="conversation-asset-caption">
                          <span className="truncate">{attachment.caption || attachment.fileName || attachment.type}</span>
                          <time>{shortTime(message.createdAt)}</time>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'chat' && (
              <footer className="conversation-composer-area">
                {chatError && <div className="conversation-inline-error composer-error" role="alert">{chatError}</div>}
                {attachmentFile && (
                  <div className="conversation-attachment-pending">
                    {attachmentPreview && attachmentFile.type.startsWith('image/') && (
                      <img src={attachmentPreview} alt="" className="conversation-pending-thumbnail" />
                    )}
                    <span className="pending-file-icon">{fileIcon(attachmentFile)}</span>
                    <span className="min-w-0 flex-1">
                      <strong>{attachmentFile.name}</strong>
                      <small>{formatFileSize(attachmentFile.size)} · Ready to send</small>
                    </span>
                    <button type="button" onClick={() => setAttachmentFile(null)} aria-label="Remove attachment"><X size={17} /></button>
                  </div>
                )}
                <div className="conversation-composer-toolbar">
                  <label htmlFor="conversation-session" className="sr-only">WhatsApp sending session</label>
                  <select
                    id="conversation-session"
                    value={reply.sessionId}
                    onChange={(event) => setReply((current) => ({ ...current, sessionId: event.target.value }))}
                    aria-label="WhatsApp sending session"
                  >
                    {auth.user?.role !== 'SALES' && <option value="">Save only · no WhatsApp send</option>}
                    {sessions.map((session) => (
                      <option key={session.id} value={session.sessionId}>
                        {session.name} · {session.status === 'CONNECTED' ? 'Connected' : session.status}
                      </option>
                    ))}
                  </select>
                  {reply.sessionId && (
                    <span className={`composer-session-status ${sessions.find((session) => session.sessionId === reply.sessionId)?.status === 'CONNECTED' ? 'connected' : ''}`}>
                      {sessions.find((session) => session.sessionId === reply.sessionId)?.status || ''}
                    </span>
                  )}
                  <span className="composer-toolbar-spacer" />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip"
                    onChange={onFileSelected}
                    className="sr-only"
                    aria-label="Choose a file to attach"
                  />
                  <button
                    type="button"
                    className="conversation-icon-button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={!reply.sessionId || sending}
                    aria-label="Attach an image, video, audio or document"
                    title="Attach file"
                  >
                    <Paperclip size={18} />
                  </button>
                  <button
                    type="button"
                    className="conversation-icon-button"
                    onClick={() => setReply((current) => ({ ...current, text: `${current.text}${current.text ? ' ' : ''}🙂` }))}
                    aria-label="Add smile emoji"
                    title="Add emoji"
                  >
                    <Smile size={18} />
                  </button>
                </div>
                <div className="conversation-composer">
                  <textarea
                    value={reply.text}
                    onChange={(event) => setReply((current) => ({ ...current, text: event.target.value }))}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        attachmentFile ? uploadAndSend(attachmentFile) : sendReply();
                      }
                    }}
                    rows={Math.min(4, Math.max(1, reply.text.split('\n').length))}
                    placeholder={attachmentFile ? 'Add a caption...' : 'Write a message'}
                    aria-label="Message"
                  />
                  {attachmentFile ? (
                    <button
                      type="button"
                      className="conversation-send-button"
                      onClick={() => uploadAndSend(attachmentFile)}
                      disabled={sending || !reply.sessionId}
                      aria-label="Send attachment"
                      title="Send attachment"
                    >
                      <Send size={18} />
                    </button>
                  ) : reply.text.trim() ? (
                    <button
                      type="button"
                      className="conversation-send-button"
                      onClick={sendReply}
                      disabled={sending || (auth.user?.role === 'SALES' && !reply.sessionId)}
                      aria-label="Send message"
                      title="Send message"
                    >
                      <Send size={18} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={`conversation-send-button voice-button ${isRecording ? 'recording' : ''}`}
                      onClick={isRecording ? stopVoiceRecording : startVoiceRecording}
                      disabled={!reply.sessionId || sending}
                      aria-label={isRecording ? 'Stop and send voice message' : 'Record voice message'}
                      title={isRecording ? 'Stop and send voice message' : 'Record voice message'}
                    >
                      {isRecording ? <Square size={17} /> : <Mic size={19} />}
                    </button>
                  )}
                </div>
                <div className="conversation-composer-hint">
                  <span>Enter to send</span><span>Shift + Enter for a new line</span>
                  {reply.sessionId && !sessions.find((session) => session.sessionId === reply.sessionId)?.status?.includes('CONNECTED') && (
                    <span className="composer-disconnected">Session is not connected</span>
                  )}
                </div>
              </footer>
            )}
          </>
        )}
      </main>

      {showDetails && selected && (
        <aside className="conversation-details">
          <header>
            <h2>Contact info</h2>
            <button type="button" className="conversation-icon-button" onClick={() => setShowDetails(false)} aria-label="Close contact details"><X size={17} /></button>
          </header>
          <div className="conversation-details-profile">
            <span className="conversation-avatar profile">{selectedName.slice(0, 1).toUpperCase() || <ContactRound size={26} />}</span>
            <h3>{selectedName}</h3>
            <p>{selected.phone || selected.remoteJid}</p>
          </div>
          <div className="conversation-details-section">
            <span>Company</span><strong>{selected.company || 'Not linked to a company'}</strong>
          </div>
          <div className="conversation-details-section">
            <span>Phone number</span><strong>{selected.phone || selected.remoteJid}</strong>
          </div>
          <div className="conversation-details-section">
            <span>CRM contact</span><strong>{selected.leadId ? 'Linked lead' : 'Not linked'}</strong>
          </div>
          <div className="conversation-details-section">
            <span>Messages</span><strong>{messages.length}</strong>
          </div>
          <div className="conversation-details-session">
            <span className={`connection-indicator ${sessions.find((session) => session.sessionId === reply.sessionId)?.status === 'CONNECTED' ? 'connected' : ''}`} />
            <span>{sessions.find((session) => session.sessionId === reply.sessionId)?.name || 'No session selected'}</span>
          </div>
        </aside>
      )}
    </div>
  );
};

export const MessagesPage = () => {
  const { data: messages, load, setData } = useResource('/modules/messages');
  const auth = useAuth();
  const sessions = useSessions();
  const [form, setForm] = useState({ sessionId: '', to: '', type: 'text', text: '', payload: '{}' });
  const [schedule, setSchedule] = useState({ delayMs: '', scheduledTime: '' });
  const [autoReplyRules, setAutoReplyRules] = useState('[]');
  const [utility, setUtility] = useState({ action: 'search', value: '', result: '' });
  const utilityActions = auth.user?.role === 'SALES'
    ? ['jid', 'typing', 'vcard', 'status', 'group', 'privacy']
    : ['search', 'deleted', 'jid', 'typing', 'vcard', 'status', 'group', 'privacy'];

  useEffect(() => {
    if (auth.user?.role === 'SALES') {
      setUtility((current) => ({ ...current, action: 'jid' }));
      const interval = setInterval(load, 5000);
      return () => clearInterval(interval);
    }

    api.get('/modules/auto-replies')
      .then((res) => setAutoReplyRules(JSON.stringify(res.data, null, 2)))
      .catch(() => setAutoReplyRules('[]'));

    const socket = io(SOCKET_URL, {
      auth: { token: localStorage.getItem('waai.auth.token') }
    });

    socket.on('message:new', (newMsg) => {
      setData(prev => [newMsg, ...prev]);
    });

    return () => {
      socket.off('message:new');
      socket.disconnect();
    };
  }, [auth.user?.role, load, setData]);

  const parsePayload = () => {
    try {
      return form.payload ? JSON.parse(form.payload) : {};
    } catch {
      alert('Payload JSON is invalid');
      return null;
    }
  };

  const send = async () => {
    const payload = parsePayload();
    if (!payload) return;
    await api.post('/modules/messages', { ...payload, ...form, sessionId: form.sessionId || undefined });
    setForm({ ...form, text: '' });
    load();
  };

  const scheduleMessage = async () => {
    const payload = parsePayload();
    if (!payload) return;
    await api.post('/modules/scheduler', {
      ...payload,
      ...form,
      delayMs: schedule.delayMs || undefined,
      scheduledTime: schedule.scheduledTime || undefined
    });
    setSchedule({ delayMs: '', scheduledTime: '' });
  };

  const saveAutoReplies = async () => {
    try {
      await api.put('/modules/auto-replies', { rules: JSON.parse(autoReplyRules) });
      alert('Auto-reply rules saved');
    } catch {
      alert('Auto-reply JSON is invalid');
    }
  };

  const runUtility = async () => {
    const action = utility.action;
    let res;
    if (action === 'search') res = await api.get(`/modules/search?q=${encodeURIComponent(utility.value)}`);
    if (action === 'deleted') res = await api.get('/modules/deleted-messages');
    if (action === 'jid') res = await api.post('/modules/jid/plot', { value: utility.value });
    if (action === 'typing') res = await api.post('/modules/typing', { sessionId: form.sessionId, jid: form.to, duration: 1500 });
    if (action === 'vcard') res = await api.post('/modules/vcard', { fullName: utility.value || 'Contact', phones: [{ number: form.to }] });
    if (action === 'status') res = await api.post('/modules/status', { sessionId: form.sessionId, type: 'text', text: utility.value || form.text });
    if (action === 'group') res = await api.post('/modules/groups', { sessionId: form.sessionId, action: 'metadata', jid: utility.value });
    if (action === 'privacy') res = await api.post('/modules/privacy', { sessionId: form.sessionId, action: 'settings' });
    setUtility({ ...utility, result: JSON.stringify(res?.data, null, 2) });
  };

  return (
    <Page title="Messages" description={auth.user?.role === 'SALES' ? 'Send and review messages for your assigned WhatsApp sessions.' : 'Send all supported Baileys message types and manage messaging automation.'} icon={MessagesSquare}>
      <Panel title="Send Message" className="mb-5">
        <div className="grid grid-cols-1 md:grid-cols-[220px_1fr_180px_2fr_auto] gap-3">
          <Select value={form.sessionId} onChange={(e) => setForm({ ...form, sessionId: e.target.value })}>
            {auth.user?.role !== 'SALES' && <option value="">Record only</option>}
            {sessions.map((session) => <option key={session.id} value={session.sessionId}>{session.name}</option>)}
          </Select>
          <Input placeholder="Recipient JID" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />
          <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {['text', 'template', 'markdown', 'code', 'image', 'video', 'gif', 'audio', 'document', 'sticker', 'location', 'contact', 'contacts', 'poll', 'buttons', 'urlButtons', 'copyButton', 'combinedButtons', 'list', 'nativeFlow', 'richMessage', 'product', 'shop', 'collection', 'payment', 'raw'].map((type) => <option key={type} value={type}>{type}</option>)}
          </Select>
          <Input placeholder="Message text" value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
          <Button onClick={send} disabled={!form.to || (!form.text && form.payload === '{}') || (auth.user?.role === 'SALES' && !form.sessionId)}><Send size={16} /> Send</Button>
        </div>
        <Textarea className="mt-3 font-mono text-xs" rows={5} value={form.payload} onChange={(e) => setForm({ ...form, payload: e.target.value })} placeholder='Extra JSON, for example {"url":"https://...","caption":"Hello"}' />
        <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 mt-3">
          <Input placeholder="Delay ms" value={schedule.delayMs} onChange={(e) => setSchedule({ ...schedule, delayMs: e.target.value })} />
          <Input type="datetime-local" value={schedule.scheduledTime} onChange={(e) => setSchedule({ ...schedule, scheduledTime: e.target.value })} />
          <Button variant="secondary" onClick={scheduleMessage} disabled={!form.sessionId || !form.to}><Play size={16} /> Schedule</Button>
        </div>
      </Panel>
      <div className={`grid grid-cols-1 ${auth.user?.role === 'SALES' ? '' : 'xl:grid-cols-2'} gap-5 mb-5`}>
        {auth.user?.role !== 'SALES' && <Panel title="Auto Reply Rules">
          <Textarea rows={8} className="font-mono text-xs" value={autoReplyRules} onChange={(e) => setAutoReplyRules(e.target.value)} placeholder='[{"keywords":["hi"],"response":{"type":"text","text":"Hello!"},"cooldown":3000,"active":true}]' />
          <Button className="mt-3" onClick={saveAutoReplies}><Save size={16} /> Save Rules</Button>
        </Panel>}
        <Panel title="Utilities">
          <div className="grid grid-cols-1 md:grid-cols-[180px_1fr_auto] gap-3">
            <Select value={utility.action} onChange={(e) => setUtility({ ...utility, action: e.target.value })}>
              {utilityActions.map((item) => <option key={item} value={item}>{item}</option>)}
            </Select>
            <Input placeholder="Query, JID, group JID, or status text" value={utility.value} onChange={(e) => setUtility({ ...utility, value: e.target.value })} />
            <Button variant="secondary" onClick={runUtility}><RefreshCw size={16} /> Run</Button>
          </div>
          <Textarea rows={8} readOnly className="mt-3 font-mono text-xs" value={utility.result} placeholder="Utility result" />
        </Panel>
      </div>
      <Panel title="Message Log">
        {messages.length === 0 ? <Empty /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-slate-500 text-xs uppercase"><tr><th className="text-left p-3">Contact</th><th className="text-left p-3">Text</th><th className="text-left p-3">Sender</th><th className="text-left p-3">Time</th></tr></thead>
              <tbody>{messages.map((message) => <tr key={message.id} className="border-t border-border"><td className="p-3 text-white">{message.remoteJid}</td><td className="p-3 text-slate-300">{message.text}</td><td className="p-3 text-slate-400">{message.sender}</td><td className="p-3 text-slate-500">{formatDate(message.createdAt)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Panel>
    </Page>
  );
};

const TabBtn = ({ id, label, active, onClick }) => (
  <button onClick={onClick}
    className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${active ? 'bg-primary text-white shadow' : 'text-slate-400 hover:text-white'}`}>
    {label}
  </button>
);

const MSG_TYPES = [
  { id: 'text', label: 'Text', icon: '💬' },
  { id: 'image', label: 'Image', icon: '🖼️' },
  { id: 'video', label: 'Video', icon: '🎬' },
  { id: 'document', label: 'Doc', icon: '📄' },
  { id: 'buttons', label: 'Buttons', icon: '🔘' },
  { id: 'list', label: 'List', icon: '📋' },
];

export const BroadcastPage = () => {
  const { data: broadcasts, load } = useResource('/modules/broadcasts');
  const auth = useAuth();
  const sessions = useSessions();
  const BLANK = {
    name: '', sessionId: '', recipients: '', text: '', delayMs: '2000',
    messageType: 'text',
    mediaUrl: '', fileName: 'document',
    footer: '',
    btn1: '', btn2: '', btn3: '',
    listButtonText: 'View Options',
    listItem1: '', listItem2: '', listItem3: '', listItem4: '', listItem5: '',
  };
  const [form, setForm] = useState(BLANK);
  const [editId, setEditId] = useState(null);
  const [tab, setTab] = useState('compose');
  const [creating, setCreating] = useState(false);
  const [runningId, setRunningId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const csvFileRef = useRef(null);

  const parsedRecipients = useMemo(() =>
    form.recipients.split(/\n|,/).map(r => r.trim()).filter(Boolean),
  [form.recipients]);

  useEffect(() => {
    const t = setInterval(() => {
      if (broadcasts.some(b => b.status === 'RUNNING')) load();
    }, 3000);
    return () => clearInterval(t);
  }, [broadcasts.length, load]);

  useEffect(() => {
    if (selected) setSelected(broadcasts.find(b => b.id === selected.id) || null);
  }, [broadcasts, selected]);

  const buildMessageData = () => {
    switch (form.messageType) {
      case 'image': case 'video':
        return { url: form.mediaUrl };
      case 'document':
        return { url: form.mediaUrl, fileName: form.fileName || 'document' };
      case 'buttons':
        return {
          buttons: [form.btn1, form.btn2, form.btn3].filter(Boolean),
          footer: form.footer
        };
      case 'list':
        return {
          title: form.name,
          buttonText: form.listButtonText || 'View Options',
          footer: form.footer,
          sections: [{
            title: 'Options',
            rows: [form.listItem1, form.listItem2, form.listItem3, form.listItem4, form.listItem5]
              .filter(Boolean)
              .map((item, i) => ({ rowId: `item_${i}`, title: item }))
          }]
        };
      default:
        return null;
    }
  };

  const createOrUpdate = async () => {
    if (!form.name.trim()) { setError('Campaign name is required'); return; }
    if (auth.user?.role === 'SALES' && !form.sessionId) { setError('Select a WhatsApp session assigned to your section'); return; }
    if (!parsedRecipients.length) { setError('Add at least one recipient'); return; }
    if (!form.text.trim()) { setError('Message text is required'); return; }

    setCreating(true); setError('');
    try {
      const messageData = buildMessageData();
      const payload = {
        name: form.name,
        sessionId: form.sessionId,
        recipients: parsedRecipients,
        text: form.text,
        delayMs: parseInt(form.delayMs) || 2000,
        messageType: form.messageType,
        messageData,
      };

      if (editId) {
        await api.put(`/modules/broadcasts/${editId}`, payload);
        setEditId(null);
      } else {
        await api.post('/modules/broadcasts', payload);
      }

      setForm(BLANK);
      setTab('compose');
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save campaign');
    } finally {
      setCreating(false);
    }
  };

  const handleEditDraft = (b) => {
    setEditId(b.id);
    setForm({
      name: b.name,
      sessionId: b.sessionId || '',
      recipients: (b.recipients || []).join('\n'),
      text: b.text || '',
      delayMs: String(b.delayMs || 2000),
      messageType: b.messageType || 'text',
      mediaUrl: b.messageData?.url || '',
      fileName: b.messageData?.fileName || 'document',
      footer: b.messageData?.footer || '',
      btn1: b.messageData?.buttons?.[0]?.displayText || '',
      btn2: b.messageData?.buttons?.[1]?.displayText || '',
      btn3: b.messageData?.buttons?.[2]?.displayText || '',
      listButtonText: b.messageData?.buttonText || 'View Options',
      listItem1: b.messageData?.sections?.[0]?.rows?.[0]?.title || '',
      listItem2: b.messageData?.sections?.[0]?.rows?.[1]?.title || '',
      listItem3: b.messageData?.sections?.[0]?.rows?.[2]?.title || '',
      listItem4: b.messageData?.sections?.[0]?.rows?.[3]?.title || '',
      listItem5: b.messageData?.sections?.[0]?.rows?.[4]?.title || '',
    });
    setTab('compose');
  };

  const cancelCampaign = async (broadcast, e) => {
    e.stopPropagation();
    if (!window.confirm(`Cancel running campaign "${broadcast.name}"?`)) return;
    try {
      await api.post(`/modules/broadcasts/${broadcast.id}/cancel`);
      load();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to cancel broadcast');
    }
  };

  const handleCsvUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target.result;
      const lines = text.split(/\r?\n/);
      const numbers = [];
      for (const line of lines) {
        const parts = line.split(',');
        const num = parts[0]?.trim();
        if (num && num.match(/\d+/)) {
          const jid = num.includes('@') ? num : `${num.replace(/[^0-9]/g, '')}@s.whatsapp.net`;
          numbers.push(jid);
        }
      }
      if (numbers.length) {
        setForm(prev => ({
          ...prev,
          recipients: prev.recipients ? `${prev.recipients}\n${numbers.join('\n')}` : numbers.join('\n')
        }));
      }
    };
    reader.readAsText(file);
  };

  const run = async (broadcast) => {
    const total = broadcast.recipients.length;
    const estSec = Math.ceil(total * (broadcast.delayMs || 2000) / 1000);
    if (!window.confirm(`Send "${broadcast.name}" to ${total} contacts?\nEstimated time: ~${estSec}s with ${(broadcast.delayMs || 2000) / 1000}s delay`)) return;
    setRunningId(broadcast.id); setError('');
    try { await api.post(`/modules/broadcasts/${broadcast.id}/run`); load(); }
    catch (err) { setError(err.response?.data?.error || 'Failed to start'); }
    finally { setRunningId(null); }
  };

  const remove = async (broadcast) => {
    if (!window.confirm(`Delete campaign "${broadcast.name}"?`)) return;
    if (selected?.id === broadcast.id) setSelected(null);
    await api.delete(`/modules/broadcasts/${broadcast.id}`).catch(() => {});
    load();
  };

  const stats = (item) => {
    const r = Array.isArray(item.result) ? item.result : [];
    return { ok: r.filter(x => x.success).length, fail: r.filter(x => !x.success).length, total: r.length };
  };

  const typeIcon = MSG_TYPES.find(t => t.id === form.messageType)?.icon || '💬';

  return (
    <Page title="Broadcast" description="Send bulk WhatsApp messages with pause/cancel controls and CSV contact import." icon={Megaphone}
      actions={<Button variant="secondary" onClick={load}><RefreshCw size={16} /> Refresh</Button>}>
      <div className="grid grid-cols-1 xl:grid-cols-[480px_1fr] gap-6">

        <div className="space-y-5">
          <Panel title={editId ? 'Edit Campaign Draft' : 'New Campaign'}>
            <div className="flex gap-1 bg-background rounded-lg p-1 mb-5">
              <TabBtn id="compose" label="✏️ Compose" active={tab === 'compose'} onClick={() => setTab('compose')} />
              <TabBtn id="preview" label="👁️ Preview" active={tab === 'preview'} onClick={() => setTab('preview')} />
            </div>

            {error && (
              <div className="bg-danger-bg border border-danger/30 text-danger rounded-lg p-3 mb-4 flex items-center gap-2 text-sm">
                ⚠ {error}
                <button onClick={() => setError('')} className="ml-auto opacity-60 hover:opacity-100">✕</button>
              </div>
            )}

            {tab === 'compose' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Campaign Name</label>
                  <Input placeholder="e.g. July Promo Campaign" value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })} />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">WhatsApp Session</label>
                  <Select value={form.sessionId} onChange={e => setForm({ ...form, sessionId: e.target.value })}>
                    <option value="">⚠️ Dry run — no messages sent</option>
                    {sessions.map(s => <option key={s.id} value={s.sessionId}>{s.name} ({s.status})</option>)}
                  </Select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Message Type</label>
                  <div className="flex flex-wrap gap-1.5">
                    {MSG_TYPES.map(t => (
                      <button key={t.id} type="button"
                        onClick={() => setForm({ ...form, messageType: t.id })}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          form.messageType === t.id
                            ? 'bg-primary/20 border-primary/50 text-primary'
                            : 'bg-background border-border text-slate-400 hover:border-slate-500 hover:text-slate-200'
                        }`}>
                        <span>{t.icon}</span> {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Recipients</label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => csvFileRef.current?.click()}
                        className="text-[11px] text-primary hover:text-white flex items-center gap-1 bg-surface px-2 py-0.5 rounded border border-border"
                      >
                        <FileSpreadsheet size={12} /> Import CSV
                      </button>
                      <input ref={csvFileRef} type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${parsedRecipients.length > 0 ? 'bg-success/15 text-success' : 'bg-slate-800 text-slate-500'}`}>
                        {parsedRecipients.length} contacts
                      </span>
                    </div>
                  </div>
                  <Textarea rows={5} value={form.recipients}
                    onChange={e => setForm({ ...form, recipients: e.target.value })}
                    placeholder={'One per line or comma-separated:\n923001234567@s.whatsapp.net\n923009876543@s.whatsapp.net'} />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      {form.messageType === 'list' ? 'Description' : form.messageType === 'buttons' ? 'Message Body' : 'Caption / Message'}
                    </label>
                    <span className="text-[11px] text-slate-600">{form.text.length} chars</span>
                  </div>
                  <Textarea rows={4} value={form.text}
                    onChange={e => setForm({ ...form, text: e.target.value })}
                    placeholder="Hello! This is a special announcement from our team..." />
                </div>

                {['image', 'video', 'document'].includes(form.messageType) && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Media URL</label>
                    <Input placeholder="https://example.com/file.jpg" value={form.mediaUrl}
                      onChange={e => setForm({ ...form, mediaUrl: e.target.value })} />
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Delay Between Messages</label>
                    <span className="text-sm text-white font-bold">{(parseInt(form.delayMs) / 1000).toFixed(1)}s</span>
                  </div>
                  <input type="range" min="500" max="10000" step="500" value={form.delayMs}
                    onChange={e => setForm({ ...form, delayMs: e.target.value })}
                    className="w-full accent-primary" />
                </div>

                <div className="flex gap-2">
                  <Button onClick={createOrUpdate} disabled={creating} className="flex-1 justify-center py-2.5">
                    {creating ? <><RefreshCw size={15} className="animate-spin" /> Saving…</> : editId ? <><Save size={15} /> Update Campaign</> : <><Plus size={15} /> Create Campaign</>}
                  </Button>
                  {editId && (
                    <Button variant="secondary" onClick={() => { setEditId(null); setForm(BLANK); }}>
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            )}

            {tab === 'preview' && (
              <div className="space-y-4">
                <div className="flex justify-center">
                  <div className="bg-background border border-border rounded-2xl p-4 w-[300px]">
                    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border">
                      <div className="w-9 h-9 rounded-full bg-success/20 flex items-center justify-center text-success font-bold">
                        {(form.name || 'C')[0].toUpperCase()}
                      </div>
                      <div>
                        <div className="text-white text-sm font-semibold">{form.name || 'Campaign Name'}</div>
                        <div className="text-[10px] text-slate-500">WhatsApp Broadcast</div>
                      </div>
                    </div>
                    <div className="bg-primary/15 border border-primary/20 rounded-xl rounded-tl-none p-3 text-sm text-slate-200 leading-relaxed">
                      <div className="whitespace-pre-wrap min-h-[40px]">
                        {form.text || <span className="text-slate-600 italic">No message preview…</span>}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title={`Campaigns (${broadcasts.length})`}>
            {broadcasts.length === 0
              ? <Empty text="No campaigns yet. Create one on the left." />
              : <div className="space-y-3">
                  {broadcasts.map(item => {
                    const s = stats(item);
                    const isRunning = item.status === 'RUNNING';
                    const sentPct = item.recipients.length > 0 ? Math.round((s.total / item.recipients.length) * 100) : 0;
                    const okPct = s.total > 0 ? Math.round((s.ok / s.total) * 100) : 0;
                    return (
                      <div key={item.id} onClick={() => setSelected(selected?.id === item.id ? null : item)}
                        className={`border rounded-xl p-4 cursor-pointer transition ${selected?.id === item.id ? 'border-primary/50 bg-primary/5' : 'border-border bg-background hover:border-slate-600'}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-white font-semibold truncate">{item.name}</h3>
                            <p className="text-xs text-slate-500 truncate mt-0.5 max-w-[280px]">
                              {item.text || '—'}
                            </p>
                          </div>
                          <StatusPill status={item.status} />
                        </div>

                        <div className="flex items-center gap-4 mt-2.5 text-xs text-slate-500 flex-wrap">
                          <span>👥 {item.recipients.length} contacts</span>
                          <span>⏱ {((item.delayMs || 2000) / 1000).toFixed(1)}s delay</span>
                          {s.total > 0 && <>
                            <span className="text-success font-medium">✓ {s.ok} sent</span>
                            {s.fail > 0 && <span className="text-danger font-medium">✗ {s.fail} failed</span>}
                          </>}
                          {isRunning && <span className="text-warning font-medium animate-pulse">{s.total}/{item.recipients.length} sending…</span>}
                        </div>

                        {(isRunning || s.total > 0) && (
                          <div className="mt-3">
                            <div className="h-2 bg-border rounded-full overflow-hidden flex">
                              <div className="h-full bg-success transition-all rounded-full"
                                style={{ width: `${Math.round(s.ok / Math.max(item.recipients.length, 1) * 100)}%` }} />
                              {s.fail > 0 && <div className="h-full bg-danger"
                                style={{ width: `${Math.round(s.fail / Math.max(item.recipients.length, 1) * 100)}%` }} />}
                            </div>
                            <div className="flex justify-between text-[10px] text-slate-600 mt-0.5">
                              <span>{sentPct}% sent</span>
                              {s.total > 0 && <span>{okPct}% success</span>}
                            </div>
                          </div>
                        )}

                        <div className="flex gap-2 mt-3" onClick={e => e.stopPropagation()}>
                          {!isRunning ? (
                            <>
                              <Button variant="success" onClick={() => run(item)} disabled={runningId === item.id} className="text-xs py-1.5">
                                {runningId === item.id ? <RefreshCw size={12} className="animate-spin" /> : <Play size={12} />}
                                {item.status === 'DRAFT' ? 'Send Now' : 'Re-run'}
                              </Button>
                              <Button variant="secondary" onClick={() => handleEditDraft(item)} className="text-xs py-1.5">
                                <Edit3 size={12} /> Edit
                              </Button>
                            </>
                          ) : (
                            <Button variant="danger" onClick={(e) => cancelCampaign(item, e)} className="text-xs py-1.5">
                              <Square size={12} /> Stop / Cancel
                            </Button>
                          )}
                          <Button variant="danger" onClick={() => remove(item)} className="text-xs py-1.5">
                            <Trash2 size={12} /> Delete
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
            }
          </Panel>

          {selected && (() => {
            const results = Array.isArray(selected.result) ? selected.result : [];
            const ok = results.filter(r => r.success);
            const fail = results.filter(r => !r.success);
            return (
              <Panel title={`📊 Results — ${selected.name}`}>
                {results.length === 0
                  ? <Empty text="No results yet. Click 'Send Now' to run this campaign." />
                  : <div className="space-y-4">
                      <div className="grid grid-cols-3 gap-3">
                        {[['Total', results.length, 'text-white'], ['Delivered', ok.length, 'text-success'], ['Failed', fail.length, 'text-danger']].map(([l, v, c]) => (
                          <div key={l} className="bg-background border border-border rounded-xl p-3 text-center">
                            <div className={`text-3xl font-bold ${c}`}>{v}</div>
                            <div className="text-xs text-slate-500 mt-1">{l}</div>
                          </div>
                        ))}
                      </div>
                      {fail.length > 0 && (
                        <div>
                          <div className="text-xs font-semibold text-danger uppercase tracking-wider mb-2">Failed</div>
                          <div className="space-y-1 max-h-48 overflow-y-auto">
                            {fail.map((r, i) => (
                              <div key={i} className="bg-background border border-danger/20 rounded-lg p-2 flex justify-between gap-2 text-xs">
                                <code className="text-slate-400 truncate">{r.to}</code>
                                <span className="text-danger shrink-0">{r.error}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                }
              </Panel>
            );
          })()}
        </div>
      </div>
    </Page>
  );
};

const CodeBlock = ({ code, lang = 'bash' }) => {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard?.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <div className="relative bg-background border border-border rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border">
        <span className="text-[10px] uppercase text-slate-500 tracking-wider font-bold">{lang}</span>
        <button onClick={copy} className="text-xs text-slate-500 hover:text-white transition flex items-center gap-1.5">
          {copied ? <><CheckCircle2 size={11} className="text-success" /> Copied</> : <><Copy size={11} /> Copy</>}
        </button>
      </div>
      <pre className="p-4 text-xs text-slate-300 overflow-x-auto leading-relaxed font-mono">{code}</pre>
    </div>
  );
};

export const WebhooksPage = () => {
  const { data, load } = useResource('/modules/webhooks');
  const [testResult, setTestResult] = useState({});
  const [testBody, setTestBody] = useState('{\n  "sender": "923001234567@s.whatsapp.net",\n  "message": "Hello"\n}');
  const fullUrl = (path) => `${API_BASE_URL.replace(/\/api\/?$/, '')}${path}`;

  const testWebhook = async (item) => {
    setTestResult({ [item.id]: { loading: true } });
    try {
      let body = {};
      try { body = JSON.parse(testBody); } catch {}
      const res = await fetch(fullUrl(item.url), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json().catch(() => ({}));
      setTestResult({ [item.id]: { ok: res.ok, data: JSON.stringify(data, null, 2) } });
    } catch (err) {
      setTestResult({ [item.id]: { ok: false, data: err.message } });
    }
  };

  return (
    <Page title="Webhooks" description="Trigger active flows from external systems using generated webhook URLs." icon={Webhook} actions={<Button variant="secondary" onClick={load}><RefreshCw size={16} /> Refresh</Button>}>
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-5 mb-5">
        <div className="space-y-5">
          <Panel title="Flow Webhooks">
            {data.length === 0 ? <Empty text="Create and save a flow first to generate its webhook URL." /> : (
              <div className="space-y-4">
                {data.map((item) => {
                  const url = fullUrl(item.url);
                  const curlExample = `curl -X POST "${url}" \\\n  -H "Content-Type: application/json" \\\n  -d '${testBody.replace(/\n/g, ' ')}'`;
                  const jsExample = `await fetch("${url}", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify(${testBody})\n});`;
                  const res = testResult[item.id];
                  return (
                    <div key={item.id} className="bg-background border border-border rounded-xl p-5 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-white font-semibold">{item.name}</h3>
                          <code className="text-xs text-slate-400 mt-1 block break-all">{url}</code>
                        </div>
                        <StatusPill status={item.isActive ? 'active' : 'disabled'} />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" onClick={() => navigator.clipboard?.writeText(url)}><Copy size={13} /> Copy URL</Button>
                        <Button variant="secondary" onClick={() => testWebhook(item)}><Play size={13} /> Test</Button>
                      </div>
                      {res && (
                        <div className={`rounded-lg border p-3 text-xs font-mono ${res.loading ? 'border-border text-slate-500' : res.ok ? 'border-success/30 bg-success/5 text-success' : 'border-danger/30 bg-danger/5 text-danger'}`}>
                          {res.loading ? 'Sending…' : res.data}
                        </div>
                      )}
                      <details className="group">
                        <summary className="text-xs text-slate-500 cursor-pointer hover:text-slate-300 list-none flex items-center gap-1">
                          <ChevronRight size={11} className="group-open:rotate-90 transition" /> Code examples
                        </summary>
                        <div className="mt-3 space-y-3">
                          <CodeBlock lang="curl" code={curlExample} />
                          <CodeBlock lang="javascript" code={jsExample} />
                        </div>
                      </details>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <Panel title="Test Payload">
            <p className="text-sm text-slate-400 mb-3">JSON body sent when you click <strong className="text-white">Test</strong> on a webhook above.</p>
            <Textarea rows={6} className="font-mono text-xs" value={testBody} onChange={(e) => setTestBody(e.target.value)} />
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="Payload Reference">
            <div className="space-y-3 text-sm">
              <p className="text-slate-400">Every webhook accepts a JSON body. The fields are mapped to flow template variables automatically.</p>
              <div className="space-y-1.5">
                {[
                  ['{{sender}}', 'WhatsApp JID of the contact (set this to simulate a real trigger)'],
                  ['{{message}}', 'Plain-text message body'],
                  ['{{messageId}}', 'Unique message ID'],
                  ['{{webhookPayload.*}}', 'Any field in the POST body, e.g. {{webhookPayload.type}}'],
                  ['{{httpResponse}}', 'Body from the last HTTP Request node'],
                  ['{{aiResponse}}', 'Text from the last AI Chat node'],
                  ['{{formattedText}}', 'Output of the last Text Formatter node'],
                ].map(([v, d]) => (
                  <div key={v} className="bg-background border border-border rounded-lg p-2.5">
                    <code className="text-primary text-xs">{v}</code>
                    <p className="text-xs text-slate-500 mt-0.5">{d}</p>
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </Page>
  );
};

export const ApiPage = () => {
  const { data } = useResource('/modules/api-docs', { endpoints: [] });
  const baseUrl = data.baseUrl || (window.location.origin + '/api');

  return (
    <Page title="REST API" description="Complete reference for all endpoints exposed by this WAAI Flow instance." icon={Code2}>
      <Panel title="API Endpoints">
        <div className="space-y-3">
          {(data.endpoints || []).map(([method, route, desc], idx) => (
            <div key={idx} className="bg-background border border-border p-3 rounded-lg flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="bg-primary/20 text-primary px-2 py-0.5 rounded font-bold">{method}</span>
                <code className="text-white font-mono">{route}</code>
              </div>
              <span className="text-slate-400">{desc}</span>
            </div>
          ))}
        </div>
      </Panel>
    </Page>
  );
};

export const ProvidersPage = () => {
  const { data, load } = useResource('/modules/providers', { providers: [] });
  const [edits, setEdits] = useState({});
  const [savingProvider, setSavingProvider] = useState(null);
  const [saveStates, setSaveStates] = useState({});

  const updateProviderEdit = (providerId, patch) => {
    setEdits((current) => ({
      ...current,
      [providerId]: { ...(current[providerId] || {}), ...patch }
    }));
    setSaveStates((current) => ({ ...current, [providerId]: null }));
  };

  const save = async (provider) => {
    setSavingProvider(provider.id);
    setSaveStates((current) => ({ ...current, [provider.id]: null }));
    try {
      await api.put(`/modules/providers/${provider.id}`, edits[provider.id] || {});
      setEdits((current) => {
        const next = { ...current };
        delete next[provider.id];
        return next;
      });
      await load();
      setSaveStates((current) => ({ ...current, [provider.id]: { type: 'success', message: 'Changes saved.' } }));
    } catch (error) {
      setSaveStates((current) => ({
        ...current,
        [provider.id]: {
          type: 'error',
          message: error.response?.data?.error || error.message || 'Could not save provider settings.'
        }
      }));
    } finally {
      setSavingProvider(null);
    }
  };
  return (
    <Page title="AI Providers" description="Enable providers (OpenAI, Gemini, Claude, DeepSeek, Groq, Ollama) and configure models or API keys." icon={Cpu}>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {(data.providers || []).map((provider) => {
          const edit = edits[provider.id] || {};
          const saveState = saveStates[provider.id];
          const isSaving = savingProvider === provider.id;
          return (
            <Panel key={provider.id} title={provider.name}>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <StatusPill status={provider.enabled ? 'active' : 'disabled'} />
                  {provider.hasApiKey ? <CheckCircle2 className="text-success" size={18} /> : <XCircle className="text-danger" size={18} />}
                </div>
                <Input placeholder={provider.model} value={edit.model ?? provider.model} onChange={(e) => updateProviderEdit(provider.id, { model: e.target.value })} />
                <div>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    placeholder={provider.id === 'ollama' ? 'Not required for Ollama' : provider.hasApiKey ? 'Replace stored API key' : 'Enter API key'}
                    value={edit.apiKey ?? ''}
                    disabled={provider.id === 'ollama'}
                    onChange={(e) => updateProviderEdit(provider.id, { apiKey: e.target.value })}
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    {provider.id === 'ollama'
                      ? 'Ollama runs locally and does not require an API key.'
                      : provider.hasApiKey
                        ? 'A key is stored. Leave blank to keep it unchanged.'
                        : 'No API key is stored yet.'}
                  </p>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input type="checkbox" checked={edit.enabled ?? provider.enabled} onChange={(e) => updateProviderEdit(provider.id, { enabled: e.target.checked })} />
                  Enabled
                </label>
                <Button onClick={() => save(provider)} disabled={isSaving}>
                  <Save size={16} /> {isSaving ? 'Saving…' : 'Save'}
                </Button>
                {saveState && (
                  <p role={saveState.type === 'error' ? 'alert' : 'status'} className={`text-xs ${saveState.type === 'error' ? 'text-danger' : 'text-success'}`}>
                    {saveState.message}
                  </p>
                )}
              </div>
            </Panel>
          );
        })}
      </div>
    </Page>
  );
};

export const PluginsPage = () => {
  const { data, load } = useResource('/modules/plugins');
  const toggle = async (plugin) => {
    await api.put(`/modules/plugins/${plugin.id}`, { isActive: !plugin.isActive });
    load();
  };
  return (
    <Page title="Plugins" description="View and enable node plugins loaded by the backend." icon={Puzzle}>
      <Panel title="Installed Plugins">
        {data.length === 0 ? <Empty /> : <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">{data.map((plugin) => (
          <div key={plugin.id} className="bg-background border border-border rounded-lg p-4">
            <div className="flex justify-between gap-3"><h3 className="text-white font-semibold">{plugin.name}</h3><StatusPill status={plugin.isActive ? 'active' : 'disabled'} /></div>
            <p className="text-sm text-slate-400 mt-2">{plugin.description || 'Plugin'}</p>
            <Button className="mt-4" variant="secondary" onClick={() => toggle(plugin)}><Power size={14} /> Toggle</Button>
          </div>
        ))}</div>}
      </Panel>
    </Page>
  );
};

export const FilesPage = () => {
  const { data, load } = useResource('/modules/files');
  const [file, setFile] = useState(null);
  const upload = async () => {
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    await api.post('/modules/files', body);
    setFile(null);
    load();
  };
  const remove = async (item) => {
    await api.delete(`/modules/files/${item.id}`);
    load();
  };
  return (
    <Page title="Files" description="Upload and manage media assets for future message flows." icon={Folder}>
      <Panel title="Upload" className="mb-5">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3">
          <Input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <Button onClick={upload} disabled={!file}><Upload size={16} /> Upload</Button>
        </div>
      </Panel>
      <Panel title="Assets">
        {data.length === 0 ? <Empty /> : <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">{data.map((item) => (
          <div key={item.id} className="bg-background border border-border rounded-lg p-4">
            <h3 className="text-white font-medium truncate">{item.originalName}</h3>
            <p className="text-xs text-slate-500 mt-1">{item.mimeType} / {(item.size / 1024).toFixed(1)} KB</p>
            <Button className="mt-4" variant="danger" onClick={() => remove(item)}><Trash2 size={14} /> Delete</Button>
          </div>
        ))}</div>}
      </Panel>
    </Page>
  );
};

export const AnalyticsPage = () => {
  const { data, load } = useResource('/modules/analytics', { totals: {}, recentMessagesByDay: {} });
  const chartData = useMemo(() => Object.entries(data.recentMessagesByDay || {}).map(([name, value]) => ({ name, value })), [data]);
  return (
    <Page title="Analytics" description="Track platform totals and recent message activity." icon={BarChart2} actions={<Button variant="secondary" onClick={load}><RefreshCw size={16} /> Refresh</Button>}>
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4 mb-5">
        {Object.entries(data.totals || {}).map(([key, value]) => (
          <Panel key={key}><div className="text-xs uppercase text-slate-500">{key}</div><div className="text-2xl font-bold text-white mt-2">{value}</div></Panel>
        ))}
      </div>
      <Panel title="Recent Messages">
        <div className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="name" stroke="#777777" fontSize={11} />
              <YAxis stroke="#777777" fontSize={11} />
              <Tooltip cursor={{ fill: 'var(--color-surface-hover)' }} />
              <Bar dataKey="value" fill="#4a4a4a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </Page>
  );
};

export const SettingsPage = () => {
  const { data, load } = useResource('/modules/settings', {});
  const [form, setForm] = useState({ appName: '', defaultTimezone: '', retentionDays: '30' });
  useEffect(() => {
    setForm({
      appName: data['app.name'] || data.appName || 'WAAI Flow',
      defaultTimezone: data['app.timezone'] || data.defaultTimezone || 'UTC',
      retentionDays: data['app.retentionDays'] || data.retentionDays || '30'
    });
  }, [data]);
  const save = async () => {
    await api.put('/modules/settings', {
      'app.name': form.appName,
      'app.timezone': form.defaultTimezone,
      'app.retentionDays': form.retentionDays
    });
    load();
  };
  return (
    <Page title="System Settings" description="Configure general self-hosted instance preferences." icon={Settings}>
      <Panel title="General">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input placeholder="App name" value={form.appName} onChange={(e) => setForm({ ...form, appName: e.target.value })} />
          <Input placeholder="Timezone" value={form.defaultTimezone} onChange={(e) => setForm({ ...form, defaultTimezone: e.target.value })} />
          <Input type="number" placeholder="Retention days" value={form.retentionDays} onChange={(e) => setForm({ ...form, retentionDays: e.target.value })} />
        </div>
        <Button className="mt-4" onClick={save}><Save size={16} /> Save Settings</Button>
      </Panel>
    </Page>
  );
};

export const EnvironmentPage = () => {
  const { data, load } = useResource('/modules/env', {});
  const [form, setForm] = useState({});
  useEffect(() => setForm(data || {}), [data]);
  const save = async () => {
    await api.put('/modules/env', form);
    load();
  };
  return (
    <Page title="Environment" description="Manage runtime environment values stored in backend .env." icon={Globe}>
      <Panel title="Variables">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Object.entries(form).map(([key, value]) => (
            <label key={key} className="block">
              <span className="text-xs text-slate-500 uppercase">{key}</span>
              <Input className="mt-1" value={value || ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          ))}
        </div>
        <Button className="mt-4" onClick={save}><Save size={16} /> Save Environment</Button>
      </Panel>
    </Page>
  );
};

export const LogsPage = () => {
  const { data, load } = useResource('/modules/logs');
  return (
    <Page title="System Logs" description="View recent backend log events captured in memory." icon={FileText} actions={<Button variant="secondary" onClick={load}><RefreshCw size={16} /> Refresh</Button>}>
      <Panel title="Recent Events">
        {data.length === 0 ? <Empty /> : <div className="space-y-2">{data.map((log, index) => (
          <div key={index} className="bg-background border border-border rounded-lg p-3 grid grid-cols-1 md:grid-cols-[180px_100px_1fr] gap-2 text-sm">
            <span className="text-slate-500">{formatDate(log.time)}</span>
            <span className="text-primary uppercase text-xs font-bold">{log.level}</span>
            <span className="text-slate-300 break-all">{log.message}</span>
          </div>
        ))}</div>}
      </Panel>
    </Page>
  );
};
