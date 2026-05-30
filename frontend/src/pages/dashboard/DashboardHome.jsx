import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bot, Database, MessageSquare, Plus, TrendingUp, Zap } from 'lucide-react'
import { botsApi } from '@api'
import { useAuthStore } from '@store/authStore'

const StatCard = ({ icon: Icon, label, value, color, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.4 }}
    className="glass-card p-6 flex items-center gap-4"
  >
    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${color}`}>
      <Icon className="w-6 h-6 text-white" />
    </div>
    <div>
      <p className="text-white/50 text-sm">{label}</p>
      <p className="text-2xl font-bold text-white mt-0.5">{value}</p>
    </div>
  </motion.div>
)

export default function DashboardHome() {
  const user = useAuthStore((s) => s.user)
  const [bots, setBots] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    botsApi.list({ limit: 5 })
      .then(({ data }) => setBots(data.bots || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const totalDatasources = bots.reduce((a, b) => a + (b.datasource_count || 0), 0)

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-bold text-white">
          Good {getGreeting()},{' '}
          <span className="gradient-text">{user?.full_name?.split(' ')[0]}</span> 👋
        </h1>
        <p className="text-white/40 mt-1">Here's what's happening with your bots today.</p>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard icon={Bot} label="Total Bots" value={bots.length} color="bg-brand-gradient" delay={0.05} />
        <StatCard icon={Database} label="Data Sources" value={totalDatasources} color="bg-gradient-to-br from-violet-500 to-purple-600" delay={0.1} />
        <StatCard icon={TrendingUp} label="Active Today" value={bots.filter(b => b.is_public).length} color="bg-gradient-to-br from-emerald-500 to-teal-600" delay={0.15} />
      </div>

      {/* Recent bots */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-white">Recent Bots</h2>
          <Link to="/dashboard/bots" className="btn-ghost text-sm px-3 py-1.5">
            View all
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => (
              <div key={i} className="skeleton h-16 rounded-xl" />
            ))}
          </div>
        ) : bots.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center mx-auto mb-4">
              <Bot className="w-7 h-7 text-white/20" />
            </div>
            <p className="text-white/40 mb-4">No bots yet. Create your first one!</p>
            <Link to="/dashboard/bots" className="btn-primary">
              <Plus className="w-4 h-4" /> Create Bot
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {bots.map((bot, i) => (
              <motion.div
                key={bot.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Link
                  to={`/dashboard/bots/${bot.id}`}
                  className="flex items-center gap-4 p-4 rounded-xl bg-white/3 hover:bg-white/6 border border-transparent hover:border-brand-500/20 transition-all duration-200 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-brand-gradient flex items-center justify-center shadow-glow-sm flex-shrink-0">
                    <Bot className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{bot.name}</p>
                    <p className="text-xs text-white/40 truncate">{bot.description || 'No description'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`badge ${bot.is_public ? 'badge-success' : 'badge-info'}`}>
                      {bot.is_public ? 'Public' : 'Private'}
                    </span>
                    <span className="text-xs text-white/30">{bot.datasource_count} sources</span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Quick actions */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link to="/dashboard/bots" className="glass-card p-5 flex items-center gap-4 hover:border-brand-500/30 hover:shadow-glow-sm transition-all duration-200 group">
          <div className="w-10 h-10 rounded-xl bg-brand-500/20 flex items-center justify-center group-hover:bg-brand-500/30 transition-colors">
            <Plus className="w-5 h-5 text-brand-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Create New Bot</p>
            <p className="text-xs text-white/40">Upload data and start chatting</p>
          </div>
        </Link>
        <Link to="/dashboard/conversations" className="glass-card p-5 flex items-center gap-4 hover:border-brand-500/30 hover:shadow-glow-sm transition-all duration-200 group">
          <div className="w-10 h-10 rounded-xl bg-accent-500/20 flex items-center justify-center group-hover:bg-accent-500/30 transition-colors">
            <MessageSquare className="w-5 h-5 text-accent-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">View Conversations</p>
            <p className="text-xs text-white/40">Browse chat history</p>
          </div>
        </Link>
      </div>
    </div>
  )
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'morning'
  if (h < 18) return 'afternoon'
  return 'evening'
}
