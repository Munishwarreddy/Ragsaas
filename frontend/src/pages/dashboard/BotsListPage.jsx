import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Bot, Trash2, Edit2, Database, Search, Globe, Lock } from 'lucide-react'
import toast from 'react-hot-toast'
import { botsApi } from '@api'
import CreateBotModal from '@components/chat/CreateBotModal'

export default function BotsListPage() {
  const [bots, setBots] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [deleting, setDeleting] = useState(null)

  const fetchBots = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await botsApi.list({ limit: 50 })
      setBots(data.bots || [])
      setTotal(data.total || 0)
    } catch {
      toast.error('Failed to load bots.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchBots() }, [fetchBots])

  const handleDelete = async (bot) => {
    if (!window.confirm(`Delete "${bot.name}"? This will remove all its data and vectors.`)) return
    setDeleting(bot.id)
    try {
      await botsApi.delete(bot.id)
      setBots((prev) => prev.filter((b) => b.id !== bot.id))
      toast.success(`"${bot.name}" deleted.`)
    } catch {
      toast.error('Failed to delete bot.')
    } finally {
      setDeleting(null)
    }
  }

  const filtered = bots.filter((b) =>
    b.name.toLowerCase().includes(search.toLowerCase()) ||
    (b.description || '').toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="section-title">My Bots</h1>
          <p className="text-white/40 text-sm mt-1">{total} bot{total !== 1 ? 's' : ''} total</p>
        </div>
        <button id="create-bot-btn" onClick={() => setShowCreate(true)} className="btn-primary">
          <Plus className="w-4 h-4" /> Create Bot
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
        <input
          type="text"
          placeholder="Search bots..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-field pl-10 max-w-sm"
        />
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3,4,5,6].map(i => <div key={i} className="skeleton h-44 rounded-2xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mx-auto mb-4">
            <Bot className="w-8 h-8 text-white/20" />
          </div>
          <p className="text-white/50 text-lg font-medium mb-2">
            {search ? 'No bots match your search' : 'No bots yet'}
          </p>
          {!search && (
            <button onClick={() => setShowCreate(true)} className="btn-primary mt-4">
              <Plus className="w-4 h-4" /> Create your first bot
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {filtered.map((bot, i) => (
              <motion.div
                key={bot.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ delay: i * 0.04 }}
                className="glass-card-hover p-6 flex flex-col gap-4"
              >
                {/* Bot header */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-brand-gradient flex items-center justify-center shadow-glow-sm flex-shrink-0">
                    <Bot className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-white truncate">{bot.name}</h3>
                    <p className="text-xs text-white/40 truncate mt-0.5">
                      {bot.description || 'No description'}
                    </p>
                  </div>
                  <span className={`badge ${bot.is_public ? 'badge-success' : 'badge-info'}`}>
                    {bot.is_public ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    {bot.is_public ? 'Public' : 'Private'}
                  </span>
                </div>

                {/* Metadata */}
                <div className="flex items-center gap-4 text-xs text-white/40">
                  <span className="flex items-center gap-1">
                    <Database className="w-3.5 h-3.5" /> {bot.datasource_count} sources
                  </span>
                  <span className="capitalize">{bot.llm_config?.provider}</span>
                  <span>{bot.llm_config?.model}</span>
                </div>

                {/* Actions */}
                <div className="flex gap-2 mt-auto pt-2 border-t border-white/6">
                  <Link
                    to={`/dashboard/bots/${bot.id}`}
                    className="btn-secondary flex-1 justify-center text-xs py-2"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Manage
                  </Link>
                  <button
                    onClick={() => handleDelete(bot)}
                    disabled={deleting === bot.id}
                    className="btn-ghost text-red-400 hover:text-red-300 hover:bg-red-500/10 px-3 py-2 text-xs"
                  >
                    {deleting === bot.id
                      ? <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/></svg>
                      : <Trash2 className="w-3.5 h-3.5" />
                    }
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Create Bot Modal */}
      <CreateBotModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(bot) => { setBots((p) => [bot, ...p]); setTotal((t) => t + 1) }}
      />
    </div>
  )
}
