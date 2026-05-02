import { useState } from 'react'
import {
  ArrowLeft, ExternalLink, Copy, Check,
  TrendingUp, TrendingDown, Search, Loader2, AlertCircle, Layers,
} from 'lucide-react'
import { useWalletTokens, EVM_CHAINS, getChain } from '../hooks/useWalletTokens'
import type { TokenBalance } from '../hooks/useWalletTokens'

interface Props { address: string }

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtVal(v: number) {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`
  if (v >= 1_000)     return `$${(v / 1_000).toFixed(2)}K`
  return `$${v.toFixed(2)}`
}

function fmtBal(n: number, sym: string) {
  const digits = n < 0.01 ? 6 : n < 1 ? 4 : 2
  return `${n.toLocaleString(undefined, { maximumFractionDigits: digits })} ${sym}`
}

function truncate(a: string) { return `${a.slice(0, 6)}...${a.slice(-4)}` }

// ── Chain badge ───────────────────────────────────────────────────────────────

function ChainBadge({ chainId, size = 'sm' }: { chainId: string; size?: 'xs' | 'sm' }) {
  const chain = getChain(chainId)
  if (!chain) return null
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap ${
        size === 'xs' ? 'text-[8px] px-1.5 py-0.5' : 'text-[9px] px-2 py-0.5'
      }`}
      style={{
        backgroundColor: `${chain.color}18`,
        color:           chain.color,
        border:          `1px solid ${chain.color}30`,
      }}
    >
      <span
        className="rounded-full flex-shrink-0"
        style={{ width: size === 'xs' ? 4 : 5, height: size === 'xs' ? 4 : 5, backgroundColor: chain.color }}
      />
      {chain.shortLabel}
    </span>
  )
}

// ── Token row ─────────────────────────────────────────────────────────────────

function TokenRow({ token }: { token: TokenBalance }) {
  const up = token.change24h >= 0
  return (
    <div className="flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 hover:bg-white/[0.03] transition-colors border-b border-white/[0.04] last:border-0">
      {/* Logo */}
      <div className="w-9 h-9 rounded-xl overflow-hidden bg-white/[0.08] border border-white/10 flex items-center justify-center flex-shrink-0">
        {token.logo
          ? <img src={token.logo} alt={token.symbol} className="w-full h-full object-contain p-0.5"
              onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
          : <span className="text-[10px] font-black text-white">{token.symbol.slice(0, 3)}</span>
        }
      </div>

      {/* Name + chain + allocation bar */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-white">{token.symbol}</span>
          <span className="text-xs text-gray-600 truncate hidden sm:inline">{token.name}</span>
          <ChainBadge chainId={token.chain} size="xs" />
        </div>
        <div className="mt-1.5">
          <div className="h-1 rounded-full bg-white/[0.05] overflow-hidden w-full max-w-[120px]">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(token.pct, 100)}%`,
                backgroundColor: getChain(token.chain)?.color ?? '#6366f1',
                opacity: 0.7,
              }}
            />
          </div>
        </div>
      </div>

      {/* Balance — hidden on very small screens */}
      <div className="hidden md:block text-right min-w-[120px]">
        <p className="text-xs text-gray-500 tabular-nums">{fmtBal(token.balance, token.symbol)}</p>
        <p className="text-[10px] text-gray-700">{token.pct.toFixed(1)}% of portfolio</p>
      </div>

      {/* Value + 24h */}
      <div className="text-right flex-shrink-0 min-w-[80px]">
        <p className="text-sm font-semibold text-white tabular-nums">{fmtVal(token.value)}</p>
        <p className={`text-xs font-medium flex items-center justify-end gap-0.5 ${up ? 'text-emerald-400' : 'text-red-400'}`}>
          {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
          {up ? '+' : ''}{token.change24h.toFixed(2)}%
        </p>
      </div>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function PortfolioPage({ address }: Props) {
  const { data, loading, error } = useWalletTokens(address, true)
  const [search,      setSearch]      = useState('')
  const [activeChain, setActiveChain] = useState<string | null>(null)
  const [copied,      setCopied]      = useState(false)

  const goBack = () => { window.location.hash = '' }

  const copyAddr = async () => {
    await navigator.clipboard.writeText(address)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  // Chains that actually have balances, in EVM_CHAINS display order
  const chainsWithBalances = EVM_CHAINS.filter(c =>
    data?.activeChains.includes(c.id)
  )

  // Apply chain + search filters
  const filtered = (data?.tokens ?? []).filter(t => {
    const chainMatch  = !activeChain || t.chain === activeChain
    const searchMatch = !search ||
      t.symbol.toLowerCase().includes(search.toLowerCase()) ||
      t.name.toLowerCase().includes(search.toLowerCase())
    return chainMatch && searchMatch
  })

  // Stats for the currently filtered view
  const filteredWorth   = filtered.reduce((s, t) => s + t.value, 0)
  const filteredChange  = filteredWorth > 0
    ? filtered.reduce((s, t) => s + (t.value / filteredWorth) * t.change24h, 0)
    : 0
  const portfolioUp     = filteredChange >= 0

  const activeChainMeta = getChain(activeChain ?? '')

  return (
    <div className="min-h-screen bg-[#080810] text-white pt-[65px]">
      <div className="max-w-3xl mx-auto px-4 py-6">

        {/* Back */}
        <button onClick={goBack}
          className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors mb-6 group">
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          Back to Feed
        </button>

        {/* Address header */}
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-600/20 border border-white/10 overflow-hidden flex-shrink-0">
            <img
              src={`https://api.dicebear.com/7.x/identicon/svg?seed=${address}&backgroundColor=transparent`}
              alt="avatar" className="w-full h-full"
              onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
            />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white leading-tight">{truncate(address)}</h1>
            {/* Active chain indicator */}
            {activeChainMeta && (
              <div className="flex items-center gap-1.5 mt-0.5 mb-1">
                <span className="text-xs text-gray-500">Viewing</span>
                <ChainBadge chainId={activeChainMeta.id} />
              </div>
            )}
            <div className="flex items-center gap-3 mt-1">
              <button onClick={copyAddr}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-white transition-colors">
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy address'}
              </button>
              <a href={`https://etherscan.io/address/${address}`} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-indigo-400 transition-colors">
                <ExternalLink className="w-3.5 h-3.5" />
                Etherscan
              </a>
            </div>
          </div>
        </div>

        {/* Stats row */}
        {data && (
          <div className="grid grid-cols-3 gap-3 mb-5">
            <StatCard
              label={activeChain ? `${activeChainMeta?.label} Worth` : 'Total Net Worth'}
              value={fmtVal(filteredWorth)}
              sub={
                <span className={`flex items-center gap-1 text-xs font-semibold ${portfolioUp ? 'text-emerald-400' : 'text-red-400'}`}>
                  {portfolioUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {portfolioUp ? '+' : ''}{filteredChange.toFixed(2)}% 24h
                </span>
              }
            />
            <StatCard
              label="Tokens"
              value={String(filtered.length)}
              sub={
                <span className="text-xs text-gray-600">
                  {activeChain ? activeChainMeta?.label : `${data.activeChains.length} chains`}
                </span>
              }
            />
            <StatCard
              label="Top Asset"
              value={filtered[0]?.symbol ?? '—'}
              sub={
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-xs text-gray-600">{filtered[0]?.pct.toFixed(1) ?? 0}%</span>
                  {filtered[0] && <ChainBadge chainId={filtered[0].chain} size="xs" />}
                </div>
              }
            />
          </div>
        )}

        {/* Token list card */}
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] overflow-hidden">

          {/* Chain filter row */}
          {data && chainsWithBalances.length > 1 && (
            <div className="flex items-center gap-2 px-4 py-3 border-b border-white/[0.06] overflow-x-auto scrollbar-none">
              <Layers className="w-3.5 h-3.5 text-gray-600 flex-shrink-0" />
              {/* All */}
              <button
                onClick={() => setActiveChain(null)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all flex-shrink-0 ${
                  !activeChain
                    ? 'bg-white/10 text-white border border-white/20'
                    : 'text-gray-500 hover:text-gray-300 hover:bg-white/[0.05]'
                }`}
              >
                All chains
              </button>

              {/* One pill per chain with balances */}
              {chainsWithBalances.map(chain => {
                const isActive  = activeChain === chain.id
                const chainTokenCount = data.tokens.filter(t => t.chain === chain.id).length
                return (
                  <button
                    key={chain.id}
                    onClick={() => setActiveChain(isActive ? null : chain.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all flex-shrink-0 border"
                    style={isActive ? {
                      backgroundColor: `${chain.color}25`,
                      color:           chain.color,
                      borderColor:     `${chain.color}50`,
                    } : {
                      color:       '#6b7280',
                      borderColor: 'rgba(255,255,255,0.08)',
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: chain.color }}
                    />
                    {chain.label}
                    <span className="opacity-60">{chainTokenCount}</span>
                  </button>
                )
              })}
            </div>
          )}

          {/* Search */}
          <div className="flex items-center gap-3 px-5 py-3.5 border-b border-white/[0.06]">
            <Search className="w-4 h-4 text-gray-600 flex-shrink-0" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={activeChain ? `Search ${activeChainMeta?.label} tokens…` : 'Search all tokens…'}
              className="flex-1 bg-transparent text-sm text-white placeholder-gray-700 outline-none"
            />
            {data && (
              <span className="text-xs text-gray-600 flex-shrink-0">
                {filtered.length} token{filtered.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>

          {/* States */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
              <p className="text-sm text-gray-500">Fetching balances across all EVM chains…</p>
            </div>
          )}

          {error && (
            <div className="flex flex-col items-center justify-center py-20 gap-3 px-8 text-center">
              <AlertCircle className="w-8 h-8 text-red-400" />
              <p className="text-sm text-gray-400 font-medium">Could not load portfolio</p>
              <p className="text-xs text-gray-600">{error}</p>
            </div>
          )}

          {!loading && !error && filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 gap-2">
              <p className="text-sm text-gray-500">No tokens found</p>
              {(search || activeChain) && (
                <button onClick={() => { setSearch(''); setActiveChain(null) }}
                  className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors mt-1">
                  Clear filters
                </button>
              )}
            </div>
          )}

          {!loading && filtered.length > 0 && (
            <div>
              {filtered.map(token => (
                <TokenRow key={`${token.chain}-${token.contractAddress}`} token={token} />
              ))}
            </div>
          )}
        </div>

        <p className="text-[10px] text-gray-700 text-center mt-4">
          Powered by CoinStats · {EVM_CHAINS.length} EVM chains · Real-time balances &amp; prices
        </p>
      </div>
    </div>
  )
}

function StatCard({ label, value, sub }: { label: string; value: string; sub: React.ReactNode }) {
  return (
    <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
      <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5 truncate">{label}</p>
      <p className="text-[17px] font-bold text-white leading-tight mb-1">{value}</p>
      {sub}
    </div>
  )
}
