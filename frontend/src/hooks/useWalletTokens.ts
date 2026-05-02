/// <reference types="vite/client" />
import { useState, useEffect, useRef } from 'react'

const API_KEY  = import.meta.env.VITE_COINSTATS_API_KEY ?? ''
const BASE_URL = 'https://openapiv1.coinstats.app'

// ── Supported EVM chains ──────────────────────────────────────────────────────
// id must match CoinStats blockchain identifiers exactly

export const EVM_CHAINS = [
  { id: 'ethereum',     label: 'Ethereum',  shortLabel: 'ETH',   color: '#627EEA' },
  { id: 'polygon-pos',  label: 'Polygon',   shortLabel: 'POL',   color: '#8247E5' },
  { id: 'arbitrum-one', label: 'Arbitrum',  shortLabel: 'ARB',   color: '#28A0F0' },
  { id: 'base',         label: 'Base',      shortLabel: 'BASE',  color: '#0052FF' },
  { id: 'optimism',     label: 'Optimism',  shortLabel: 'OP',    color: '#FF0420' },
  { id: 'avalanche',    label: 'Avalanche', shortLabel: 'AVAX',  color: '#E84142' },
  { id: 'zksync',       label: 'zkSync',    shortLabel: 'ZK',    color: '#8C8DFC' },
  { id: 'linea',        label: 'Linea',     shortLabel: 'LINEA', color: '#61DFFF' },
  { id: 'scroll',       label: 'Scroll',    shortLabel: 'SCR',   color: '#EEB57D' },
] as const

export type ChainId = (typeof EVM_CHAINS)[number]['id']

export function getChain(id: string) {
  return EVM_CHAINS.find(c => c.id === id)
}

// ── CoinStats API shapes ──────────────────────────────────────────────────────

interface CSBalance {
  coinId:           string
  name:             string
  symbol:           string
  amount:           number
  price:            number
  pCh24h:           number
  imgUrl?:          string
  contractAddress?: string
}

interface CSWallet {
  blockchain: string
  address:    string
  balances:   CSBalance[]
}

// ── Public types ──────────────────────────────────────────────────────────────

export interface TokenBalance {
  contractAddress: string
  symbol:   string
  name:     string
  balance:  number
  value:    number
  change24h: number
  logo?:    string
  pct:      number
  chain:    string   // CoinStats blockchain id
}

export interface WalletPortfolio {
  tokens:       TokenBalance[]
  netWorth:     number
  change24h:    number
  activeChains: string[]  // chains that actually had balances
}

// ── 60-second cache ───────────────────────────────────────────────────────────

const cache = new Map<string, { data: WalletPortfolio; ts: number }>()
const CACHE_TTL = 60_000

// ── Core fetch ────────────────────────────────────────────────────────────────

export async function fetchPortfolio(address: string): Promise<WalletPortfolio> {
  // Query all EVM chains in a single request using the wallets param
  const walletsParam = EVM_CHAINS.map(c => `${c.id}:${address}`).join(',')
  const url          = `${BASE_URL}/wallet/balances?wallets=${encodeURIComponent(walletsParam)}`

  const res = await fetch(url, {
    headers: { 'X-API-KEY': API_KEY, Accept: 'application/json' },
  })

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`CoinStats ${res.status}: ${body}`)
  }

  const wallets: CSWallet[] = await res.json()

  // Flatten all chains into a single token list, carrying chain info
  const tokens: TokenBalance[] = wallets.flatMap(wallet =>
    (wallet.balances ?? [])
      .filter(b => b.amount > 0)
      .map(b => ({
        contractAddress: b.contractAddress?.toLowerCase() ?? b.coinId,
        symbol:   b.symbol,
        name:     b.name,
        balance:  b.amount,
        value:    b.amount * (b.price ?? 0),
        change24h: b.pCh24h ?? 0,
        logo:     b.imgUrl,
        chain:    wallet.blockchain,
        pct:      0,
      }))
  ).sort((a, b) => b.value - a.value)

  const netWorth  = tokens.reduce((s, t) => s + t.value, 0)
  const change24h = netWorth > 0
    ? tokens.reduce((s, t) => s + (t.value / netWorth) * t.change24h, 0)
    : 0

  // Unique chains that actually returned balances
  const activeChains = [...new Set(tokens.map(t => t.chain))]

  return {
    tokens:    tokens.map(t => ({ ...t, pct: netWorth > 0 ? (t.value / netWorth) * 100 : 0 })),
    netWorth,
    change24h,
    activeChains,
  }
}

// ── React hook ────────────────────────────────────────────────────────────────

export function useWalletTokens(address: string, enabled = true) {
  const [data,    setData]    = useState<WalletPortfolio | null>(null)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState<string | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    if (!enabled || !address) return

    const key = address.toLowerCase()
    const hit = cache.get(key)
    if (hit && Date.now() - hit.ts < CACHE_TTL) {
      setData(hit.data)
      return
    }

    setLoading(true)
    setError(null)

    fetchPortfolio(address)
      .then(p => {
        cache.set(key, { data: p, ts: Date.now() })
        if (mounted.current) { setData(p); setLoading(false) }
      })
      .catch(err => {
        if (mounted.current) {
          setError(err?.message ?? 'Failed to load portfolio')
          setLoading(false)
        }
      })
  }, [address, enabled])

  return { data, loading, error }
}
