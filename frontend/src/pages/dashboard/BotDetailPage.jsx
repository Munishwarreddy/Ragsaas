import { useEffect, useState, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Bot, Database, MessageSquare, Code2, Upload, Link as LinkIcon,
  Trash2, CheckCircle, AlertCircle, Clock, RefreshCw, Copy, Check,
  Send, Edit2, ArrowLeft, X
} from 'lucide-react'
import { useDropzone } from 'react-dropzone'
import toast from 'react-hot-toast'
import { botsApi, datasourcesApi, createChatStream } from '@api'
import CreateBotModal from '@components/chat/CreateBotModal'

const TABS = ['chat', 'sources', 'embed', 'settings']

// ── Status badge ─────────────────────────────────────────────
function StatusBadge({ status }) {
  const map = {
    ready:      { cls: 'badge-success', icon: CheckCircle,  label: 'Ready' },
    processing: { cls: 'badge-warning', icon: RefreshCw,    label: 'Processing' },
    pending:    { cls: 'badge-info',    icon: Clock,         label: 'Pending' },
    error:      { cls: 'badge-danger',  icon: AlertCircle,  label: 'Error' },
  }
  const { cls, icon: Icon, label } = map[status] || map.pending
  return (
    <span className={`badge ${cls}`}>
      <Icon className={`w-3 h-3 ${status === 'processing' ? 'animate-spin' : ''}`} />
      {label}
    </span>
  )
}

// ── Chat message bubble ───────────────────────────────────────
function ChatBubble({ role, content, isStreaming }) {
  return (
    <div className={`flex gap-3 ${role === 'user' ? 'justify-end' : 'justify-start'}`}>
      {role === 'assistant' && (
        <div className="w-7 h-7 rounded-lg bg-brand-gradient flex items-center justify-center flex-shrink-0 mt-1 shadow-glow-sm">
          <Bot className="w-3.5 h-3.5 text-white" />
        </div>
      )}
      <div
        className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
          role === 'user'
            ? 'bg-brand-500 text-white rounded-tr-sm'
            : 'bg-white/8 text-white/90 border border-white/10 rounded-tl-sm'
        } ${isStreaming ? 'typing-cursor' : ''}`}
      >
        {content || (isStreaming ? '' : '…')}
      </div>
    </div>
  )
}

export default function BotDetailPage() {
  const { id: botId } = useParams()
  const navigate = useNavigate()

  const [bot, setBot] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('chat')
  const [showEdit, setShowEdit] = useState(false)
  const [copied, setCopied] = useState(false)

  // Datasources
  const [sources, setSources] = useState([])
  const [urlInput, setUrlInput] = useState('')
  const [urlName, setUrlName] = useState('')
  const [addingUrl, setAddingUrl] = useState(false)
  const [uploadingFile, setUploadingFile] = useState(false)

  // Chat
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sessionId, setSessionId] = useState(null)
  const [streaming, setStreaming] = useState(false)
  const chatEndRef = useRef(null)

  // Embed
  const [embedScript, setEmbedScript] = useState(null)

  const fetchBot = useCallback(async () => {
    try {
      const { data } = await botsApi.get(botId)
      setBot(data)
    } catch { navigate('/dashboard/bots') }
    finally { setLoading(false) }
  }, [botId])

  const fetchSources = useCallback(async () => {
    try {
      const { data } = await datasourcesApi.list(botId)
      setSources(data.datasources || [])
    } catch {}
  }, [botId])

  useEffect(() => { fetchBot(); fetchSources() }, [fetchBot, fetchSources])

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Dropzone
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'application/pdf': ['.pdf'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'], 'text/plain': ['.txt'] },
    maxFiles: 1,
    onDrop: async (accepted) => {
      if (!accepted[0]) return
      setUploadingFile(true)
      try {
        const { data } = await datasourcesApi.uploadFile(botId, accepted[0])
        setSources((p) => [data, ...p])
        toast.success(`"${accepted[0].name}" uploaded — indexing in background.`)
      } catch (e) {
        toast.error(e.response?.data?.detail || 'Upload failed.')
      } finally { setUploadingFile(false) }
    },
  })

  const handleAddUrl = async (e) => {
    e.preventDefault()
    if (!urlInput.trim()) return
    setAddingUrl(true)
    try {
      const { data } = await datasourcesApi.addUrl(botId, { url: urlInput, name: urlName || undefined })
      setSources((p) => [data, ...p])
      setUrlInput(''); setUrlName('')
      toast.success('URL queued for indexing.')
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Failed to add URL.')
    } finally { setAddingUrl(false) }
  }

  const handleDeleteSource = async (ds) => {
    if (!window.confirm(`Remove "${ds.name}"?`)) return
    try {
      await datasourcesApi.delete(botId, ds.id)
      setSources((p) => p.filter((s) => s.id !== ds.id))
      toast.success('Data source removed.')
    } catch { toast.error('Failed to remove source.') }
  }

  const handleSendMessage = async () => {
    if (!input.trim() || streaming) return
    const userMsg = input.trim()
    setInput('')
    setMessages((p) => [...p, { role: 'user', content: userMsg }])
    setStreaming(true)

    let assistantIdx = null
    setMessages((p) => {
      assistantIdx = p.length
      return [...p, { role: 'assistant', content: '', streaming: true }]
    })

    const abort = createChatStream(
      botId, userMsg, sessionId,
      (token, data) => {
        setMessages((p) => {
          const updated = [...p]
          const last = updated[updated.length - 1]
          if (last?.role === 'assistant') last.content += token
          return updated
        })
        if (data?.session_id && !sessionId) setSessionId(data.session_id)
      },
      (data) => {
        if (data?.session_id && !sessionId) setSessionId(data.session_id)
        setMessages((p) => {
          const updated = [...p]
          const last = updated[updated.length - 1]
          if (last?.role === 'assistant') last.streaming = false
          return updated
        })
        setStreaming(false)
      },
      (err) => {
        toast.error(`Chat error: ${err}`)
        setStreaming(false)
        setMessages((p) => {
          const updated = [...p]
          const last = updated[updated.length - 1]
          if (last?.role === 'assistant') { last.content = 'An error occurred.'; last.streaming = false }
          return updated
        })
      }
    )
  }

  const handleGetEmbed = async () => {
    try {
      const { data } = await botsApi.embedScript(botId)
      setEmbedScript(data)
    } catch { toast.error('Failed to load embed script.') }
  }

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    toast.success('Copied to clipboard!')
    setTimeout(() => setCopied(false), 2000)
  }

  if (loading) return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="skeleton h-12 w-48 rounded-xl mb-8" />
      <div className="skeleton h-96 rounded-2xl" />
    </div>
  )

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button onClick={() => navigate('/dashboard/bots')} className="btn-ghost p-2">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="w-10 h-10 rounded-xl bg-brand-gradient flex items-center justify-center shadow-glow-sm">
          <Bot className="w-5 h-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-white truncate">{bot?.name}</h1>
          <p className="text-white/40 text-sm truncate">{bot?.description || 'No description'}</p>
        </div>
        <button onClick={() => setShowEdit(true)} className="btn-secondary gap-2">
          <Edit2 className="w-4 h-4" /> Edit
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-white/4 p-1 rounded-xl w-fit">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => { setActiveTab(t); if (t === 'embed') handleGetEmbed() }}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
              activeTab === t
                ? 'bg-brand-500 text-white shadow-glow-sm'
                : 'text-white/50 hover:text-white hover:bg-white/5'
            }`}
          >
            {t === 'chat' && <MessageSquare className="w-3.5 h-3.5 inline mr-1.5" />}
            {t === 'sources' && <Database className="w-3.5 h-3.5 inline mr-1.5" />}
            {t === 'embed' && <Code2 className="w-3.5 h-3.5 inline mr-1.5" />}
            {t === 'settings' && <Edit2 className="w-3.5 h-3.5 inline mr-1.5" />}
            {t}
          </button>
        ))}
      </div>

      {/* ── CHAT TAB ───────────────────────────────────────── */}
      {activeTab === 'chat' && (
        <div className="glass-card flex flex-col h-[600px]">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-sm text-white/60">Chat Playground</span>
            </div>
            {sessionId && (
              <button
                onClick={() => { setMessages([]); setSessionId(null) }}
                className="btn-ghost text-xs gap-1.5 text-white/30 hover:text-white/60"
              >
                <RefreshCw className="w-3 h-3" /> New session
              </button>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="w-14 h-14 rounded-2xl bg-brand-500/10 flex items-center justify-center mb-4">
                  <MessageSquare className="w-7 h-7 text-brand-400/60" />
                </div>
                <p className="text-white/30 text-sm">
                  {sources.length === 0
                    ? 'Add data sources first, then start chatting!'
                    : 'Ask anything about your knowledge base…'}
                </p>
              </div>
            )}
            {messages.map((m, i) => (
              <ChatBubble key={i} role={m.role} content={m.content} isStreaming={m.streaming} />
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Input */}
          <div className="p-4 border-t border-white/8">
            <div className="flex gap-3">
              <input
                id="chat-input"
                type="text"
                placeholder="Ask a question…"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                disabled={streaming}
                className="input-field flex-1"
              />
              <button
                id="chat-send"
                onClick={handleSendMessage}
                disabled={!input.trim() || streaming}
                className="btn-primary px-4 py-2.5 disabled:opacity-40"
              >
                {streaming
                  ? <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/></svg>
                  : <Send className="w-4 h-4" />
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SOURCES TAB ────────────────────────────────────── */}
      {activeTab === 'sources' && (
        <div className="space-y-6">
          {/* Upload dropzone */}
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
              isDragActive ? 'border-brand-500 bg-brand-500/10' : 'border-white/15 hover:border-brand-500/50 hover:bg-white/3'
            } ${uploadingFile ? 'opacity-50 pointer-events-none' : ''}`}
          >
            <input {...getInputProps()} />
            <Upload className="w-8 h-8 text-white/30 mx-auto mb-3" />
            <p className="text-white/60 font-medium">
              {isDragActive ? 'Drop file here!' : 'Drop PDF, DOCX, or TXT here'}
            </p>
            <p className="text-white/30 text-sm mt-1">or click to browse · Max {bot ? '50' : '?'}MB</p>
            {uploadingFile && <p className="text-brand-400 text-sm mt-2 animate-pulse">Uploading…</p>}
          </div>

          {/* URL form */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <LinkIcon className="w-4 h-4 text-brand-400" /> Add URL
            </h3>
            <form onSubmit={handleAddUrl} className="space-y-3">
              <input
                id="url-input"
                type="url"
                placeholder="https://docs.example.com/..."
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="input-field"
              />
              <div className="flex gap-3">
                <input
                  type="text"
                  placeholder="Label (optional)"
                  value={urlName}
                  onChange={(e) => setUrlName(e.target.value)}
                  className="input-field flex-1"
                />
                <button id="add-url-btn" type="submit" disabled={addingUrl || !urlInput} className="btn-primary">
                  {addingUrl ? 'Adding…' : 'Add URL'}
                </button>
              </div>
            </form>
          </div>

          {/* Source list */}
          <div className="glass-card divide-y divide-white/6">
            <div className="px-5 py-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Data Sources ({sources.length})</h3>
              <button onClick={fetchSources} className="btn-ghost text-xs gap-1.5">
                <RefreshCw className="w-3 h-3" /> Refresh
              </button>
            </div>
            {sources.length === 0 ? (
              <div className="px-5 py-8 text-center text-white/30 text-sm">No data sources yet.</div>
            ) : (
              sources.map((ds) => (
                <div key={ds.id} className="px-5 py-4 flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{ds.name}</p>
                    <p className="text-xs text-white/30 mt-0.5">
                      {ds.chunk_count} chunks · {ds.type.toUpperCase()}
                      {ds.error_message && <span className="text-red-400"> · {ds.error_message}</span>}
                    </p>
                  </div>
                  <StatusBadge status={ds.status} />
                  <button
                    onClick={() => handleDeleteSource(ds)}
                    className="text-white/20 hover:text-red-400 transition-colors ml-2"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ── EMBED TAB ──────────────────────────────────────── */}
      {activeTab === 'embed' && (
        <div className="space-y-6">
          {!bot?.is_public ? (
            <div className="glass-card p-8 text-center">
              <p className="text-white/50 mb-4">Enable public access in Settings to get the embed script.</p>
              <button onClick={() => setActiveTab('settings')} className="btn-primary">Go to Settings</button>
            </div>
          ) : embedScript ? (
            <>
              <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-white">Script Tag</h3>
                  <button onClick={() => copyToClipboard(embedScript.script_tag)} className="btn-ghost text-xs gap-1.5">
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    Copy
                  </button>
                </div>
                <pre className="bg-surface-900 rounded-xl p-4 text-xs text-brand-300 font-mono overflow-x-auto whitespace-pre-wrap break-all">
                  {embedScript.script_tag}
                </pre>
              </div>
              <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-white">iFrame Embed</h3>
                  <button onClick={() => copyToClipboard(embedScript.iframe_tag)} className="btn-ghost text-xs gap-1.5">
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                </div>
                <pre className="bg-surface-900 rounded-xl p-4 text-xs text-brand-300 font-mono overflow-x-auto whitespace-pre-wrap break-all">
                  {embedScript.iframe_tag}
                </pre>
              </div>
              <div className="glass-card p-5">
                <h3 className="text-sm font-semibold text-white mb-3">Instructions</h3>
                <pre className="text-xs text-white/50 whitespace-pre-wrap">{embedScript.instructions}</pre>
              </div>
            </>
          ) : (
            <div className="flex justify-center py-12">
              <svg className="animate-spin w-6 h-6 text-brand-400" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
              </svg>
            </div>
          )}
        </div>
      )}

      {/* ── SETTINGS TAB ───────────────────────────────────── */}
      {activeTab === 'settings' && (
        <div className="glass-card p-6 text-center">
          <p className="text-white/50 mb-4">Edit bot name, description, LLM config and public settings.</p>
          <button onClick={() => setShowEdit(true)} className="btn-primary">
            <Edit2 className="w-4 h-4" /> Open Edit Panel
          </button>
        </div>
      )}

      {/* Edit modal */}
      <CreateBotModal
        open={showEdit}
        onClose={() => setShowEdit(false)}
        initialBot={bot}
        onCreated={(updated) => setBot(updated)}
      />
    </div>
  )
}
