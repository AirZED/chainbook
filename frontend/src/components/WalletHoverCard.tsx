import { useState, useRef, useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ExternalLink, TrendingUp, TrendingDown, Loader2, AlertCircle, ChevronRight } from 'lucide-react'
import { useWalletTokens, getChain } from '../hooks/useWalletTokens'
import type { TokenBalance } from '../hooks/useWalletTokens'

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtVal(v: number) {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`
  return `$${v.toFixed(0)}`
}

function truncate(a: string) { return `${a.slice(0, 6)}...${a.slice(-4)}` }

function navigateToPortfolio(address: string) {
  window.location.hash = `portfolio/${address}`
}

// ── Token row inside the hover card ──────────────────────────────────────────

function CardTokenRow({ token }: { token: TokenBalance }) {
  const up = token.change24h >= 0
  return (
    <div>
      <div className="flex items-center justify-between">
        {/* Left: logo + symbol + balance */}
        <div className="flex items-center gap-2">
          <div className="w-[22px] h-[22px] rounded-md overflow-hidden bg-white/[0.08] border border-white/10 flex items-center justify-center flex-shrink-0">
            {token.logo
              ? <img src={token.logo} alt={token.symbol} className="w-full h-full object-contain p-0.5" onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
              : <span className="text-[7px] font-black text-white leading-none">{token.symbol.slice(0, 2)}</span>
            }
          </div>
          <div className="leading-none">
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-semibold text-white">{token.symbol}</span>
              {(() => {
                const c = getChain(token.chain)
                return c ? (
                  <span className="text-[7px] font-bold px-1 py-px rounded-full leading-none"
                    style={{ backgroundColor: `${c.color}20`, color: c.color, border: `1px solid ${c.color}35` }}>
                    {c.shortLabel}
                  </span>
                ) : null
              })()}
            </div>
            <span className="text-[9px] text-gray-600">
              {token.balance.toLocaleString(undefined, { maximumFractionDigits: token.balance < 1 ? 4 : 2 })}
            </span>
          </div>
        </div>
        {/* Right: USD + 24h */}
        <div className="text-right leading-none">
          <span className="text-[11px] font-semibold text-white">{fmtVal(token.value)}</span>
          <span className={`text-[9px] font-medium ml-1.5 ${up ? 'text-emerald-400' : 'text-red-400'}`}>
            {up ? '+' : ''}{token.change24h.toFixed(1)}%
          </span>
        </div>
      </div>
      {/* Allocation bar */}
      <div className="mt-1 h-[3px] rounded-full bg-white/[0.05] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
          style={{ width: `${Math.min(token.pct, 100)}%`, opacity: 0.7, transition: 'width 0.4s ease' }}
        />
      </div>
    </div>
  )
}

// ── Skeleton loader ───────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <div className="space-y-3 px-3 py-2">
      {[60, 80, 45].map(w => (
        <div key={w} className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-[22px] h-[22px] rounded-md bg-white/[0.08] animate-pulse" />
            <div className="h-3 rounded bg-white/[0.08] animate-pulse" style={{ width: w }} />
          </div>
          <div className="h-3 w-14 rounded bg-white/[0.08] animate-pulse" />
        </div>
      ))}
    </div>
  )
}

// ── Floating card ─────────────────────────────────────────────────────────────

const CARD_W = 272
const CARD_H_EST = 330

interface Coords { left: number; top: number; bottom: number }

function FloatingCard({
  address, coords, onMouseEnter, onMouseLeave,
}: { address: string; coords: Coords; onMouseEnter: () => void; onMouseLeave: () => void }) {
  const { data, loading, error } = useWalletTokens(address, true)

  // Smart vertical flip
  const showAbove = coords.top > CARD_H_EST + 24
  const top = showAbove ? coords.top - CARD_H_EST - 10 : coords.bottom + 10
  const left = Math.max(8, Math.min(coords.left, window.innerWidth - CARD_W - 12))

  const preview = data?.tokens.slice(0, 4) ?? []
  const extraCount = (data?.tokens.length ?? 0) - preview.length
  const portfolioUp = (data?.change24h ?? 0) >= 0

  return (
    <div
      style={{ position: 'fixed', top, left, width: CARD_W, zIndex: 9999 }}
      className="animate-slide-up pointer-events-auto"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="rounded-2xl border border-white/10 bg-[#0c0c18]/[0.97] backdrop-blur-2xl shadow-2xl shadow-black/80 overflow-hidden">
        {/* Gradient accent */}
        <div className="h-px bg-gradient-to-r from-transparent via-indigo-500/80 to-transparent" />

        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-3.5 pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500/20 to-violet-600/20 border border-white/10 overflow-hidden flex-shrink-0">
              <img
                src={`https://api.dicebear.com/7.x/identicon/svg?seed=${address}&backgroundColor=transparent`}
                alt="avatar"
                className="w-full h-full"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
              />
            </div>
            <span className="text-[11px] font-semibold text-white font-mono">{truncate(address)}</span>
          </div>
          <a
            href={`https://etherscan.io/address/${address}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={e => e.stopPropagation()}
            className="text-gray-600 hover:text-indigo-400 transition-colors p-1 rounded-lg hover:bg-white/5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Net worth row — only when data is ready */}
        {data && (
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.04]">
            <span className="text-[9px] font-semibold uppercase tracking-widest text-gray-500">Holdings</span>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">{fmtVal(data.netWorth)}</span>
              <span className={`flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${
                portfolioUp
                  ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                  : 'text-red-400 bg-red-500/10 border-red-500/20'
              }`}>
                {portfolioUp ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                {portfolioUp ? '+' : ''}{data.change24h.toFixed(1)}%
              </span>
            </div>
          </div>
        )}

        {/* Content */}
        {loading && (
          <div className="py-3">
            <div className="flex items-center gap-2 px-4 pb-2">
              <Loader2 className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
              <span className="text-[10px] text-gray-500">Loading on-chain data…</span>
            </div>
            <Skeleton />
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center gap-2 px-4 py-5 text-center">
            <AlertCircle className="w-5 h-5 text-red-400" />
            <p className="text-[10px] text-gray-500 leading-relaxed">
              Could not load data.<br />
              Check <code className="text-indigo-400">VITE_ALCHEMY_API_KEY</code>.
            </p>
          </div>
        )}

        {data && (
          <div className="px-3 pt-2.5 pb-2 space-y-2.5">
            {preview.map(t => <CardTokenRow key={t.contractAddress} token={t} />)}
          </div>
        )}

        {/* Footer: extra count + view portfolio */}
        <div className="px-3 pb-3 pt-1 border-t border-white/[0.04] mt-1">
          <button
            onClick={() => navigateToPortfolio(address)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-indigo-600/10 hover:bg-indigo-600/20 border border-indigo-500/20 hover:border-indigo-500/40 transition-all group"
          >
            <span className="text-[11px] font-semibold text-indigo-300">
              {extraCount > 0
                ? `+${extraCount} more token${extraCount > 1 ? 's' : ''} · View full portfolio`
                : `View ${truncate(address)} portfolio`}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-indigo-400 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Public wrapper ────────────────────────────────────────────────────────────

export default function WalletHoverCard({ address, children }: { address: string; children: ReactNode }) {
  const [visible, setVisible] = useState(false)
  const [coords, setCoords] = useState<Coords>({ left: 0, top: 0, bottom: 0 })
  const triggerRef = useRef<HTMLSpanElement>(null)
  const showTimer = useRef<ReturnType<typeof setTimeout>>()
  const hideTimer = useRef<ReturnType<typeof setTimeout>>()

  const scheduleShow = () => {
    clearTimeout(hideTimer.current)
    showTimer.current = setTimeout(() => {
      if (triggerRef.current) {
        const r = triggerRef.current.getBoundingClientRect()
        setCoords({ left: r.left, top: r.top, bottom: r.bottom })
        setVisible(true)
      }
    }, 280)
  }

  const scheduleHide = () => {
    clearTimeout(showTimer.current)
    hideTimer.current = setTimeout(() => setVisible(false), 200)
  }

  useEffect(() => () => {
    clearTimeout(showTimer.current)
    clearTimeout(hideTimer.current)
  }, [])

  return (
    <>
      <span
        ref={triggerRef}
        className="cursor-pointer"
        onMouseEnter={scheduleShow}
        onMouseLeave={scheduleHide}
      >
        {children}
      </span>
      {visible && createPortal(
        <FloatingCard
          address={address}
          coords={coords}
          onMouseEnter={() => clearTimeout(hideTimer.current)}
          onMouseLeave={scheduleHide}
        />,
        document.body,
      )}
    </>
  )
}
