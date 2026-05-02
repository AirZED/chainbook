import { useEffect, useState, type ReactNode } from 'react'
import { X, ExternalLink, TrendingUp, TrendingDown, Wallet, Users, Award } from 'lucide-react'
import type { WalletData, Token } from '../types'

interface Props {
  wallet: WalletData | null
  onClose: () => void
}

function truncate(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

function fmtVal(value: number) {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`
  return `$${value.toFixed(2)}`
}

// Simulates an Alchemy/Moralis API response for wallet detail
function buildDetailTokens(wallet: WalletData): Token[] {
  const extras: Token[] = [
    { symbol: 'LINK', name: 'Chainlink', balance: 523.4, value: 8234.56, change24h: 5.67, logo: '🔷' },
    { symbol: 'UNI', name: 'Uniswap', balance: 890, value: 6230.0, change24h: -1.23, logo: '🦄' },
    { symbol: 'AAVE', name: 'Aave', balance: 45.2, value: 5904.0, change24h: 2.89, logo: '👻' },
    { symbol: 'MKR', name: 'Maker', balance: 2.1, value: 3822.0, change24h: -0.74, logo: '🏛️' },
  ]
  // Merge top tokens with extras, dedup by symbol
  const seen = new Set(wallet.topTokens.map(t => t.symbol))
  return [...wallet.topTokens, ...extras.filter(t => !seen.has(t.symbol))]
}

export default function WalletModal({ wallet, onClose }: Props) {
  const [tokens, setTokens] = useState<Token[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!wallet) return
    setLoading(true)
    setTokens([])
    const t = setTimeout(() => {
      setTokens(buildDetailTokens(wallet))
      setLoading(false)
    }, 750)
    return () => clearTimeout(t)
  }, [wallet])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  if (!wallet) return null

  const positive = wallet.change24h >= 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-[#0d0d1a] shadow-2xl shadow-black/80 animate-slide-up max-h-[88vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Gradient top accent */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500 to-transparent opacity-60" />

        {/* Modal header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500/15 to-violet-600/15 border border-white/10 overflow-hidden flex items-center justify-center">
              <img
                src={`https://api.dicebear.com/7.x/identicon/svg?seed=${wallet.address}&backgroundColor=transparent`}
                alt="avatar"
                className="w-9 h-9"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
              />
            </div>
            <div>
              <h2 className="font-bold text-white text-base">
                {wallet.ensName || truncate(wallet.address)}
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-gray-600 font-mono">{truncate(wallet.address)}</span>
                <a
                  href={`https://etherscan.io/address/${wallet.address}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-500 hover:text-indigo-300 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.07] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3 px-6 py-4 border-b border-white/[0.06]">
          <StatCard
            label="Portfolio"
            value={fmtVal(wallet.netWorth)}
            icon={<Wallet className="w-3.5 h-3.5 text-indigo-400" />}
            sub={
              <span className={`flex items-center gap-1 text-xs font-semibold ${positive ? 'text-emerald-400' : 'text-red-400'}`}>
                {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {positive ? '+' : ''}{wallet.change24h.toFixed(2)}%
              </span>
            }
          />
          <StatCard
            label="Followers"
            value={wallet.followers.toLocaleString()}
            icon={<Users className="w-3.5 h-3.5 text-violet-400" />}
            sub={<span className="text-xs text-gray-600">{wallet.following} following</span>}
          />
          <StatCard
            label="Rank"
            value={`#${wallet.rank}`}
            icon={<Award className="w-3.5 h-3.5 text-cyan-400" />}
            sub={<span className="text-xs text-gray-600">on Chainbook</span>}
          />
        </div>

        {/* Asset breakdown */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest mb-4">Asset Breakdown</p>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-[60px] rounded-xl bg-white/[0.03] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {tokens.map(token => {
                const pct = ((token.value / wallet.netWorth) * 100).toFixed(1)
                const up = token.change24h >= 0
                return (
                  <div key={token.symbol} className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.025] hover:bg-white/[0.05] border border-white/[0.04] transition-colors">
                    <div className="w-9 h-9 rounded-xl bg-white/[0.08] border border-white/10 flex items-center justify-center text-base leading-none select-none flex-shrink-0">
                      {token.logo}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-semibold text-white text-sm">{token.symbol}</span>
                        <span className="font-semibold text-white text-sm">{fmtVal(token.value)}</span>
                      </div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs text-gray-600">
                          {token.balance.toLocaleString(undefined, { maximumFractionDigits: 4 })} {token.symbol}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-600">{pct}%</span>
                          <span className={`text-xs font-semibold ${up ? 'text-emerald-400' : 'text-red-400'}`}>
                            {up ? '+' : ''}{token.change24h.toFixed(2)}%
                          </span>
                        </div>
                      </div>
                      <div className="h-1 rounded-full bg-white/[0.05] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
                          style={{ width: `${Math.min(parseFloat(pct), 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, icon, sub }: { label: string; value: string; icon: ReactNode; sub: ReactNode }) {
  return (
    <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.05]">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">{label}</span>
        {icon}
      </div>
      <div className="text-[17px] font-bold text-white leading-tight mb-1">{value}</div>
      {sub}
    </div>
  )
}
