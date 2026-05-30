import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Bot, ChevronDown } from 'lucide-react'
import toast from 'react-hot-toast'
import { botsApi } from '@api'

const PROVIDERS = [
  { value: 'openai', label: 'OpenAI', models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'] },
  { value: 'groq',   label: 'Groq',   models: ['llama3-70b-8192', 'llama3-8b-8192', 'mixtral-8x7b-32768'] },
  { value: 'ollama', label: 'Ollama (Local)', models: ['llama3', 'mistral', 'phi3', 'gemma2'] },
]

const DEFAULT_FORM = {
  name: '',
  description: '',
  is_public: true,
  embed_password: '',
  llm_config: {
    provider: 'openai',
    model: 'gpt-4o',
    temperature: 0.7,
    max_tokens: 1024,
    api_key: '',
    system_prompt: 'You are a helpful AI assistant. Answer questions based on the provided context. If you don\'t know the answer, say so honestly.',
  },
}

export default function CreateBotModal({ open, onClose, onCreated, initialBot = null }) {
  const isEdit = !!initialBot
  const [form, setForm] = useState(initialBot || DEFAULT_FORM)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('basic') // basic | llm | prompt

  const selectedProvider = PROVIDERS.find((p) => p.value === form.llm_config.provider)

  const setLLM = (key, val) =>
    setForm((f) => ({ ...f, llm_config: { ...f.llm_config, [key]: val } }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) { toast.error('Bot name is required.'); return }
    setLoading(true)
    try {
      const payload = { ...form }
      if (!payload.embed_password) delete payload.embed_password
      const { data } = isEdit
        ? await botsApi.update(initialBot.id, payload)
        : await botsApi.create(payload)
      toast.success(isEdit ? 'Bot updated!' : `"${data.name}" created!`)
      onCreated(data)
      onClose()
      if (!isEdit) setForm(DEFAULT_FORM)
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to save bot.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div
              className="glass-card w-full max-w-lg max-h-[90vh] overflow-y-auto pointer-events-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-white/8">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-brand-gradient flex items-center justify-center shadow-glow-sm">
                    <Bot className="w-4.5 h-4.5 text-white" />
                  </div>
                  <h2 className="text-lg font-semibold text-white">
                    {isEdit ? 'Edit Bot' : 'Create New Bot'}
                  </h2>
                </div>
                <button onClick={onClose} className="text-white/40 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex gap-1 p-4 pb-0">
                {['basic', 'llm', 'prompt'].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                      tab === t
                        ? 'bg-brand-500/20 text-brand-400 border border-brand-500/30'
                        : 'text-white/40 hover:text-white/70 hover:bg-white/5'
                    }`}
                  >
                    {t === 'basic' ? 'Basic Info' : t === 'llm' ? 'LLM Config' : 'System Prompt'}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-5">
                {/* Basic Tab */}
                {tab === 'basic' && (
                  <>
                    <div>
                      <label className="form-label">Bot Name *</label>
                      <input
                        id="bot-name"
                        type="text"
                        required
                        placeholder="My Support Bot"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="form-label">Description</label>
                      <textarea
                        placeholder="What does this bot do?"
                        value={form.description || ''}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        rows={3}
                        className="input-field resize-none"
                      />
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl bg-white/3 border border-white/8">
                      <div>
                        <p className="text-sm font-medium text-white">Public Access</p>
                        <p className="text-xs text-white/40 mt-0.5">Allow embedding on external websites</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, is_public: !form.is_public })}
                        className={`relative w-11 h-6 rounded-full transition-colors ${form.is_public ? 'bg-brand-500' : 'bg-white/15'}`}
                      >
                        <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${form.is_public ? 'left-6' : 'left-1'}`} />
                      </button>
                    </div>
                    {form.is_public && (
                      <div>
                        <label className="form-label">Embed Password (optional)</label>
                        <input
                          type="password"
                          placeholder="Leave blank for open access"
                          value={form.embed_password || ''}
                          onChange={(e) => setForm({ ...form, embed_password: e.target.value })}
                          className="input-field"
                        />
                      </div>
                    )}
                  </>
                )}

                {/* LLM Config Tab */}
                {tab === 'llm' && (
                  <>
                    <div>
                      <label className="form-label">LLM Provider</label>
                      <select
                        id="llm-provider"
                        value={form.llm_config.provider}
                        onChange={(e) => {
                          const p = PROVIDERS.find(x => x.value === e.target.value)
                          setLLM('provider', e.target.value)
                          setLLM('model', p?.models[0] || '')
                        }}
                        className="input-field"
                      >
                        {PROVIDERS.map((p) => (
                          <option key={p.value} value={p.value}>{p.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label">Model</label>
                      <select
                        id="llm-model"
                        value={form.llm_config.model}
                        onChange={(e) => setLLM('model', e.target.value)}
                        className="input-field"
                      >
                        {selectedProvider?.models.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label">
                        Temperature: <span className="text-brand-400">{form.llm_config.temperature}</span>
                      </label>
                      <input
                        type="range" min="0" max="2" step="0.1"
                        value={form.llm_config.temperature}
                        onChange={(e) => setLLM('temperature', parseFloat(e.target.value))}
                        className="w-full accent-brand-500"
                      />
                      <div className="flex justify-between text-xs text-white/30 mt-1">
                        <span>Precise (0)</span><span>Creative (2)</span>
                      </div>
                    </div>
                    <div>
                      <label className="form-label">Max Tokens: <span className="text-brand-400">{form.llm_config.max_tokens}</span></label>
                      <input
                        type="range" min="64" max="4096" step="64"
                        value={form.llm_config.max_tokens}
                        onChange={(e) => setLLM('max_tokens', parseInt(e.target.value))}
                        className="w-full accent-brand-500"
                      />
                    </div>
                    {form.llm_config.provider !== 'ollama' && (
                      <div>
                        <label className="form-label">API Key (optional — uses platform key if blank)</label>
                        <input
                          type="password"
                          placeholder={form.llm_config.provider === 'openai' ? 'sk-...' : 'gsk_...'}
                          value={form.llm_config.api_key || ''}
                          onChange={(e) => setLLM('api_key', e.target.value)}
                          className="input-field font-mono text-sm"
                        />
                      </div>
                    )}
                  </>
                )}

                {/* System Prompt Tab */}
                {tab === 'prompt' && (
                  <div>
                    <label className="form-label">System Prompt</label>
                    <textarea
                      id="system-prompt"
                      value={form.llm_config.system_prompt}
                      onChange={(e) => setLLM('system_prompt', e.target.value)}
                      rows={10}
                      placeholder="You are a helpful AI assistant..."
                      className="input-field resize-none font-mono text-sm leading-relaxed"
                    />
                    <p className="text-xs text-white/30 mt-2">
                      The system prompt shapes your bot's personality and behavior. Context from your knowledge base will be injected automatically.
                    </p>
                  </div>
                )}

                {/* Footer buttons */}
                <div className="flex gap-3 pt-2 border-t border-white/8">
                  <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">
                    Cancel
                  </button>
                  <button
                    id="save-bot-btn"
                    type="submit"
                    disabled={loading}
                    className="btn-primary flex-1 justify-center"
                  >
                    {loading
                      ? <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/></svg>
                      : isEdit ? 'Save Changes' : 'Create Bot'
                    }
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
