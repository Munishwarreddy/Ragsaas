import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import {
  Bot, Database, Lock, Settings, BarChart2, Zap,
  ChevronRight, Menu, X, Shield, Layers
} from 'lucide-react'

// ── Navbar ──────────────────────────────────────────────────
function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const navLinks = [
    { label: 'Features',        href: '#features' },
    { label: 'Product Mockup',  href: '#mockup' },
    { label: 'Pricing',         href: '#pricing' },
  ]

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'bg-[#0a0a14]/90 backdrop-blur-md border-b border-white/5' : 'bg-transparent'}`}>
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Bot className="w-4.5 h-4.5 text-white" />
          </div>
          <span className="font-bold text-lg text-white">
            Bot<span className="text-indigo-400">Forage</span>
          </span>
        </Link>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-8">
          {navLinks.map(l => (
            <a key={l.label} href={l.href} className="text-sm text-white/60 hover:text-white transition-colors">
              {l.label}
            </a>
          ))}
        </div>

        {/* Desktop actions */}
        <div className="hidden md:flex items-center gap-4">
          <Link to="/login" className="text-sm text-white/70 hover:text-white transition-colors font-medium">
            Sign In
          </Link>
          <Link to="/register" id="nav-get-started" className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 transition-all shadow-lg shadow-indigo-500/25">
            Get Started <Zap className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Mobile menu button */}
        <button onClick={() => setMenuOpen(!menuOpen)} className="md:hidden text-white/70 hover:text-white">
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden bg-[#0d0d1f]/95 backdrop-blur-md border-b border-white/5 px-6 py-4 space-y-3">
          {navLinks.map(l => (
            <a key={l.label} href={l.href} onClick={() => setMenuOpen(false)} className="block text-sm text-white/60 hover:text-white py-1.5">
              {l.label}
            </a>
          ))}
          <div className="pt-2 flex flex-col gap-2 border-t border-white/8">
            <Link to="/login" className="text-sm text-white/70 py-1.5">Sign In</Link>
            <Link to="/register" className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600">
              Get Started <Zap className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </nav>
  )
}

// ── Hero Section ─────────────────────────────────────────────
function Hero() {
  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center text-center px-6 pt-20 pb-16 overflow-hidden">
      {/* Background glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #6366f1 0%, transparent 70%)' }} />
      </div>

      {/* Badge */}
      <div className="relative inline-flex items-center gap-2 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 text-sm font-medium mb-10">
        <Zap className="w-3.5 h-3.5 text-cyan-400" />
        Introducing Themeable RAG Chatbots
      </div>

      {/* Headline */}
      <h1 className="relative text-5xl md:text-7xl font-extrabold text-white leading-[1.1] mb-6 max-w-4xl">
        Build Custom AI Chatbots<br />From Your<br />
        <span style={{ background: 'linear-gradient(135deg, #6366f1 0%, #22d3ee 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          Knowledge Base In<br />Seconds
        </span>
      </h1>

      {/* Sub */}
      <p className="relative text-lg text-white/50 max-w-xl mb-10 leading-relaxed">
        Ingest PDFs, Markdown, and TXT files, select your preferred LLM provider, and publish theme-customized RAG chatbots instantly. Secure, fast, and gorgeous.
      </p>

      {/* CTA buttons */}
      <div className="relative flex flex-col sm:flex-row gap-4 items-center">
        <Link to="/register" id="hero-get-started"
          className="flex items-center gap-2 px-7 py-3.5 rounded-xl text-base font-bold text-white transition-all hover:scale-105"
          style={{ background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)', boxShadow: '0 0 30px rgba(99,102,241,0.4)' }}>
          Build a Chatbot Free <ChevronRight className="w-4 h-4" />
        </Link>
        <a href="#mockup"
          className="flex items-center gap-2 px-7 py-3.5 rounded-xl text-base font-semibold text-white/80 border border-white/15 hover:border-white/30 hover:text-white transition-all">
          See Interface
        </a>
      </div>
    </section>
  )
}

// ── Product Mockup Section ────────────────────────────────────
function ProductMockup() {
  return (
    <section id="mockup" className="py-20 px-6">
      <div className="max-w-5xl mx-auto">
        {/* Chatbot UI mockup */}
        <div className="rounded-2xl border border-white/10 overflow-hidden shadow-2xl shadow-indigo-500/10"
          style={{ background: 'linear-gradient(180deg, #131325 0%, #0e0e1d 100%)' }}>
          {/* Window chrome */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/8"
            style={{ background: '#0f0f1e' }}>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500/80" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
              <div className="w-3 h-3 rounded-full bg-green-500/80" />
              <span className="ml-3 text-xs text-white/40 font-medium">AI Chatbot Agent Preview</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
              <Shield className="w-3 h-3" /> SSL PROTECTED
            </div>
          </div>

          {/* Chatbot body */}
          <div className="flex" style={{ minHeight: 380 }}>
            {/* Sidebar */}
            <div className="w-52 border-r border-white/8 p-4 flex flex-col gap-3" style={{ background: '#0d0d1e' }}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center">
                  <Bot className="w-3.5 h-3.5 text-white" />
                </div>
                <span className="text-xs font-semibold text-white">BotForage Platform</span>
              </div>
              {[
                { icon: '💬', label: 'Quarterly Sales QA', active: true },
                { icon: '💬', label: 'Technical Spec Guide' },
              ].map(item => (
                <div key={item.label}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs cursor-pointer transition-all ${item.active ? 'bg-indigo-500/20 text-white' : 'text-white/40 hover:text-white/70'}`}>
                  <span>{item.icon}</span> {item.label}
                </div>
              ))}
            </div>

            {/* Chat area */}
            <div className="flex-1 flex flex-col p-5 gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">Fintech_Assistant_v2</p>
                  <p className="text-xs text-white/40 mt-0.5">RAG Context: 14 documents indexed</p>
                </div>
                <span className="px-2.5 py-1 rounded-md text-xs font-medium text-white/60 border border-white/10" style={{ background: '#1a1a2e' }}>
                  Groq Llama-3
                </span>
              </div>

              {/* User message */}
              <div className="flex justify-end">
                <div className="max-w-sm px-4 py-3 rounded-2xl rounded-tr-sm text-sm text-white"
                  style={{ background: '#5c5ff3' }}>
                  Summarize the company's 2026 Q1 expansion plans from the financial PDF.
                </div>
              </div>

              {/* Bot message */}
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-3.5 h-3.5 text-white" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-white mb-1.5">Fintech_Assistant_v2</p>
                  <div className="text-sm text-white/70 leading-relaxed p-3.5 rounded-xl border border-white/8" style={{ background: '#131325' }}>
                    Based on <strong className="text-white">**Financial_Report_Q1_2026.pdf**</strong>, the company intends to expand into EMEA and APAC regions starting June 2026.
                    <p className="text-xs text-white/35 mt-2">Sources matched: 'Page 4 (EMEA Regional Strategy)', 'Page 9 (APAC Finance Allocation)'</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ── Features Section ─────────────────────────────────────────
const FEATURES = [
  {
    icon: Layers,
    title: 'Hierarchical Context RAG',
    desc: 'Smart document segmentation and parent-child vector matching ensures the LLM receives the most relevant semantic context without bloat.',
  },
  {
    icon: Settings,
    title: 'Flexible LLM Orchestrator',
    desc: 'Swap backend LLM providers instantly. Integrates directly with high-performance Groq APIs, OpenAI, and local Ollama models.',
  },
  {
    icon: Lock,
    title: 'Privacy Control Links',
    desc: 'Share your bot publicly with access password protection, safeguarding search capability and preventing unwanted LLM API cost hits.',
  },
  {
    icon: Shield,
    title: 'Cascade-Safe Message Actions',
    desc: 'Edit past user messages directly. Our backend automatically prunes subsequent conversation logs to keep vector context pristine.',
  },
  {
    icon: BarChart2,
    title: 'Real-Time Usage Analytics',
    desc: 'Track active chat sessions, total messages, and total LLM API calls with a clean administrative dashboard and metrics table.',
  },
  {
    icon: Zap,
    title: 'Dynamic Color Themes',
    desc: 'Switch between Midnight Glass, Neon Synth, Emerald Forest, and Rose Quartz instantly, complete with neon ambient glows.',
  },
]

function Features() {
  return (
    <section id="features" className="py-24 px-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <p className="text-xs font-bold tracking-widest text-indigo-400 uppercase mb-4">State-of-the-Art Architecture</p>
          <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-5">Packed with premium features</h2>
          <p className="text-white/50 max-w-lg mx-auto leading-relaxed">
            A comprehensive RAG system designed for developers, creators, and teams looking to deploy secure Q&A engines.
          </p>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div key={title}
              className="p-6 rounded-2xl border border-white/8 hover:border-indigo-500/30 transition-all duration-300 group"
              style={{ background: 'linear-gradient(135deg, #131325 0%, #0f0f1e 100%)' }}>
              <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/20 flex items-center justify-center mb-5 group-hover:bg-indigo-500/25 transition-colors">
                <Icon className="w-5 h-5 text-indigo-400" />
              </div>
              <h3 className="font-bold text-white mb-2.5 text-base">{title}</h3>
              <p className="text-sm text-white/50 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ── Pricing Section ──────────────────────────────────────────
const PLANS = [
  {
    name: 'Starter Sandbox',
    desc: 'Perfect for exploring custom RAG models.',
    price: '$0',
    period: '/ forever',
    cta: 'Get Started Free',
    ctaStyle: 'border',
    popular: false,
    features: [
      'Create up to 3 custom chatbots',
      '10MB total PDF/TXT/MD indexes',
      'Standard Groq or local Ollama support',
      'Basic analytics metrics',
    ],
  },
  {
    name: 'Production Scale',
    desc: 'Designed for businesses launching production Q&A widgets.',
    price: '$29',
    period: '/ month',
    cta: 'Upgrade to Pro',
    ctaStyle: 'gradient',
    popular: true,
    features: [
      'Unlimited chatbots',
      '500MB total index storage (parent-child optimized)',
      'Groq (all models) & OpenAI integration',
      'Full usage analytics, security password codes',
      'Premium visual themes (Neon, Emerald, Rose)',
    ],
  },
]

function Pricing() {
  return (
    <section id="pricing" className="py-24 px-6">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <p className="text-xs font-bold tracking-widest text-indigo-400 uppercase mb-4">Transparent Pricing</p>
          <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-5">Start building for free</h2>
          <p className="text-white/50 max-w-md mx-auto">
            No credit card required. Upgrade as your document indexes and query counts scale.
          </p>
        </div>

        {/* Cards */}
        <div className="grid md:grid-cols-2 gap-6 items-stretch">
          {PLANS.map(plan => (
            <div key={plan.name}
              className={`relative p-8 rounded-2xl border flex flex-col transition-all duration-300 ${
                plan.popular
                  ? 'border-indigo-500/60 shadow-2xl shadow-indigo-500/20'
                  : 'border-white/10 hover:border-white/20'
              }`}
              style={{ background: plan.popular ? 'linear-gradient(135deg, #14142b 0%, #0e0e1e 100%)' : '#111120' }}>
              {plan.popular && (
                <div className="absolute top-5 right-5 px-3 py-1 rounded-md text-xs font-bold bg-indigo-600 text-white tracking-wide">
                  POPULAR
                </div>
              )}

              <div className="mb-6">
                <h3 className="text-xl font-bold text-white mb-1.5">{plan.name}</h3>
                <p className="text-sm text-white/50">{plan.desc}</p>
              </div>

              <div className="flex items-baseline gap-2 mb-7">
                <span className="text-5xl font-extrabold text-white">{plan.price}</span>
                <span className="text-white/40 text-sm">{plan.period}</span>
              </div>

              <ul className="space-y-3 mb-8 flex-1">
                {plan.features.map(f => (
                  <li key={f} className="flex items-start gap-2.5 text-sm text-white/65">
                    <Zap className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>

              <Link to="/register"
                className={`w-full flex items-center justify-center py-3.5 rounded-xl font-semibold text-sm transition-all ${
                  plan.ctaStyle === 'gradient'
                    ? 'text-white hover:opacity-90'
                    : 'text-white/80 border border-white/20 hover:border-white/40 hover:text-white'
                }`}
                style={plan.ctaStyle === 'gradient' ? { background: 'linear-gradient(135deg, #6366f1, #22d3ee)' } : {}}>
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ── CTA Section ──────────────────────────────────────────────
function CTA() {
  return (
    <section className="py-16 px-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8 p-10 rounded-2xl"
          style={{ background: 'linear-gradient(135deg, #13132b 0%, #0f0f22 100%)', border: '1px solid rgba(99,102,241,0.15)' }}>
          <div className="max-w-lg">
            <h3 className="text-2xl md:text-3xl font-extrabold text-white mb-3">
              Launch your custom RAG chatbot today
            </h3>
            <p className="text-white/50 text-sm leading-relaxed">
              Join teams structuring knowledge bases, optimizing semantic search, and configuring personalized AI interfaces. Get started under 60 seconds.
            </p>
          </div>
          <Link to="/register"
            className="flex-shrink-0 flex items-center gap-2.5 px-7 py-4 rounded-xl text-base font-bold text-white transition-all hover:scale-105 hover:shadow-2xl"
            style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', boxShadow: '0 0 25px rgba(99,102,241,0.35)' }}>
            Start Building Free <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}

// ── Footer ───────────────────────────────────────────────────
function Footer() {
  return (
    <footer className="border-t border-white/6 py-7 px-6">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
        <p className="text-sm text-white/30">© 2026 BotForage Platform. All rights reserved.</p>
        <div className="flex items-center gap-6 text-sm text-white/30">
          <a href="#" className="hover:text-white/60 transition-colors">Privacy Policy</a>
          <a href="#" className="hover:text-white/60 transition-colors">Terms of Service</a>
        </div>
      </div>
    </footer>
  )
}

// ── Landing Page (assembled) ──────────────────────────────────
export default function LandingPage() {
  return (
    <div className="min-h-screen" style={{ background: '#0a0a12', color: 'white' }}>
      <Navbar />
      <Hero />
      <ProductMockup />
      <Features />
      <Pricing />
      <CTA />
      <Footer />
    </div>
  )
}
