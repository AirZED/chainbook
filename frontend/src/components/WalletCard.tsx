import { useState } from 'react'
import { useAccount } from 'wagmi'
import { TrendingUp, TrendingDown, Users, Eye, Heart, Copy, Check } from 'lucide-react'
import type { WalletData } from '../types'

interface Props {
  wallet: WalletData
  onViewDetails: (wallet: WalletData) => void
}

function truncate(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

function fmtVal(value: number) {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`
  return `$${value.toFixed(2)}`
}

const RANK_COLORS: Record<number, string> = {
  1: 'from-yellow-400 to-amber-500',
  2: 'from-slate-300 to-slate-400',
  3: 'from-orange-400 to-amber-600',
}

export default function WalletCard({ wallet, onViewDetails }: Props) {
  const { isConnected } = useAccount()
  const [following, setFollowing] = useState(wallet.isFollowing)
  const [followerCount, setFollowerCount] = useState(wallet.followers)
  const [copied, setCopied] = useState(false)

  const handleFollow = () => {
    if (!isConnected) return alert('Connect your wallet to follow')
    setFollowing(f => !f)
    setFollowerCount(c => following ? c - 1 : c + 1)
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(wallet.address)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const positive = wallet.change24h >= 0

  return (
    <div className="group relative rounded-2xl glass glass-hover p-5 animate-fade-in overflow-hidden">
      {/* Gradient shimmer on hover */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

      {/* Header row */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          {/* Avatar + rank badge */}
          <div className="relative flex-shrink-0">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500/15 to-violet-600/15 border border-white/10 overflow-hidden flex items-center justify-center">
              <img
                src={`https://api.dicebear.com/7.x/identicon/svg?seed=${wallet.address}&backgroundColor=transparent`}
                alt="avatar"
                className="w-10 h-10"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
              />
            </div>
            {wallet.rank <= 3 && (
              <div className={`absolute -top-1.5 -right-1.5 w-[22px] h-[22px] rounded-full bg-gradient-to-br ${RANK_COLORS[wallet.rank]} border-2 border-[#080810] flex items-center justify-center`}>
                <span className="text-[9px] font-bold text-white leading-none">{wallet.rank}</span>
              </div>
            )}
          </div>

          {/* Name & stats */}
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-white text-sm leading-tight">
                {wallet.ensName || truncate(wallet.address)}
              </span>
              <button onClick={handleCopy} className="text-gray-600 hover:text-gray-400 transition-colors">
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
            {wallet.ensName && (
              <div className="text-xs text-gray-600 font-mono mt-0.5">{truncate(wallet.address)}</div>
            )}
            <div className="flex items-center gap-3 mt-1.5">
              <span className="text-xs text-gray-500">
                <span className="text-gray-300 font-medium">{followerCount.toLocaleString()}</span> followers
              </span>
              <span className="text-xs text-gray-500">
                <span className="text-gray-300 font-medium">{wallet.following}</span> following
              </span>
            </div>
          </div>
        </div>

        {/* Follow button */}
        <button
          onClick={handleFollow}
          className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 flex-shrink-0 ${
            following
              ? 'bg-white/[0.07] text-gray-300 hover:bg-white/[0.12] border border-white/10'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/30'
          }`}
        >
          {following ? 'Following' : 'Follow'}
        </button>
      </div>

      {/* Portfolio value */}
      <div className="mb-4 p-4 rounded-xl bg-white/[0.025] border border-white/[0.05]">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-1">Portfolio Value</p>
            <p className="text-[26px] font-bold text-white leading-none">{fmtVal(wallet.netWorth)}</p>
          </div>
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold ${
            positive
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-red-500/10 text-red-400 border border-red-500/20'
          }`}>
            {positive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            {positive ? '+' : ''}{wallet.change24h.toFixed(2)}%
          </div>
        </div>
      </div>

      {/* Top holdings */}
      <div className="mb-4">
        <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest mb-3">Top Holdings</p>
        <div className="space-y-2.5">
          {wallet.topTokens.slice(0, 3).map(token => (
            <div key={token.symbol} className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-white/[0.08] border border-white/10 flex items-center justify-center text-sm leading-none select-none">
                  {token.logo}
                </div>
                <div>
                  <span className="text-sm font-semibold text-white">{token.symbol}</span>
                  <span className="ml-2 text-xs text-gray-600">
                    {token.balance.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-semibold text-white">{fmtVal(token.value)}</div>
                <div className={`text-xs font-medium ${token.change24h >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {token.change24h >= 0 ? '+' : ''}{token.change24h.toFixed(2)}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer actions */}
      <div className="flex items-center justify-between pt-4 border-t border-white/[0.05]">
        <div className="flex items-center gap-4">
          <button className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-rose-400 transition-colors group/like">
            <Heart className="w-3.5 h-3.5 transition-transform group-hover/like:scale-110" />
            Like
          </button>
          <button className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-cyan-400 transition-colors">
            <Users className="w-3.5 h-3.5" />
            Mirror
          </button>
        </div>
        <button
          onClick={() => onViewDetails(wallet)}
          className="flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition-colors"
        >
          <Eye className="w-3.5 h-3.5" />
          View Details
        </button>
      </div>
    </div>
  )
}
