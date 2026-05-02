import { useState, useEffect } from 'react'
import { LayoutGrid, MessageSquare } from 'lucide-react'
import TopNav from './components/TopNav'
import WalletCard from './components/WalletCard'
import WalletModal from './components/WalletModal'
import Chat from './components/Chat'
import PortfolioPage from './pages/PortfolioPage'
import type { WalletData } from './types'

const FEED: WalletData[] = [
  {
    address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
    ensName: 'whale.eth',
    netWorth: 2_847_502.30,
    change24h: 3.42,
    topTokens: [
      { symbol: 'ETH',  name: 'Ethereum',       balance: 485.5,   value: 1_683_250, change24h: 3.80, logo: '⟠' },
      { symbol: 'WBTC', name: 'Wrapped Bitcoin', balance: 6.8,    value: 414_125,   change24h: 1.20, logo: '₿' },
      { symbol: 'USDC', name: 'USD Coin',        balance: 750_000, value: 750_000,   change24h: 0.01, logo: '🔵' },
    ],
    followers: 12_470, following: 89, isFollowing: false, rank: 1,
  },
  {
    address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    ensName: 'vitalik.eth',
    netWorth: 1_524_300,
    change24h: -1.87,
    topTokens: [
      { symbol: 'ETH',  name: 'Ethereum', balance: 382.0,   value: 1_325_940, change24h: -1.90, logo: '⟠' },
      { symbol: 'USDT', name: 'Tether',   balance: 120_000, value: 120_000,   change24h: 0.00,  logo: '💵' },
      { symbol: 'LINK', name: 'Chainlink', balance: 4_980,  value: 78_360,    change24h: -3.20, logo: '🔷' },
    ],
    followers: 8_932, following: 234, isFollowing: true, rank: 2,
  },
  {
    address: '0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
    netWorth: 987_234.56,
    change24h: 7.23,
    topTokens: [
      { symbol: 'ETH', name: 'Ethereum', balance: 213.5,   value: 740_235, change24h: 5.10,  logo: '⟠' },
      { symbol: 'ARB', name: 'Arbitrum', balance: 125_000, value: 143_750, change24h: 12.40, logo: '🔵' },
      { symbol: 'OP',  name: 'Optimism', balance: 45_000,  value: 103_500, change24h: 8.90,  logo: '🔴' },
    ],
    followers: 5_621, following: 445, isFollowing: false, rank: 3,
  },
  {
    address: '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984',
    ensName: 'defi-degen.eth',
    netWorth: 456_789.12,
    change24h: -4.56,
    topTokens: [
      { symbol: 'AAVE', name: 'Aave',    balance: 890,    value: 116_270, change24h: -3.80, logo: '👻' },
      { symbol: 'UNI',  name: 'Uniswap', balance: 12_500, value: 87_500,  change24h: -5.20, logo: '🦄' },
      { symbol: 'CRV',  name: 'Curve',   balance: 78_000, value: 54_600,  change24h: -6.10, logo: '🔶' },
    ],
    followers: 3_241, following: 892, isFollowing: false, rank: 4,
  },
  {
    address: '0xBE0eB53F46cd790Cd13851d5EFf43D12404d33E8',
    ensName: 'nft-maxi.eth',
    netWorth: 312_456.78,
    change24h: 12.89,
    topTokens: [
      { symbol: 'ETH',  name: 'Ethereum', balance: 89.2,   value: 309_304, change24h: 13.10, logo: '⟠' },
      { symbol: 'BLUR', name: 'Blur',     balance: 45_000, value: 18_000,  change24h: 18.40, logo: '💫' },
      { symbol: 'APE',  name: 'ApeCoin',  balance: 4_200,  value: 5_152,   change24h: 9.70,  logo: '🦍' },
    ],
    followers: 2_187, following: 156, isFollowing: false, rank: 5,
  },
]

const FILTERS = ['All', 'Whales', 'DeFi', 'NFTs', 'L2s']

type MobileTab = 'feed' | 'chat'

function getPortfolioFromHash() {
  const m = window.location.hash.match(/^#portfolio\/(.+)$/)
  return m ? m[1] : null
}

export default function App() {
  const [activeFilter, setActiveFilter] = useState(0)
  const [selectedWallet, setSelectedWallet] = useState<WalletData | null>(null)
  const [mobileTab, setMobileTab] = useState<MobileTab>('feed')
  const [portfolioAddress, setPortfolioAddress] = useState<string | null>(getPortfolioFromHash)

  // Sync portfolio route with URL hash
  useEffect(() => {
    const onHash = () => setPortfolioAddress(getPortfolioFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Portfolio page takes over the full view
  if (portfolioAddress) {
    return (
      <>
        <TopNav />
        <PortfolioPage address={portfolioAddress} />
      </>
    )
  }

  return (
    <div className="bg-[#080810] text-white">
      <TopNav />

      {/*
        h-dvh = 100dvh (dynamic viewport height — handles iOS Safari chrome correctly)
        pt-[65px] offsets the fixed TopNav
        pb-14 on mobile offsets the fixed bottom nav (56px = h-14)
      */}
      <div className="h-dvh pt-[65px] pb-14 lg:pb-0 flex overflow-hidden">

        {/* ── Feed column ──────────────────────────────────────────────────── */}
        <main
          className={`flex-1 overflow-y-auto min-w-0 ${
            mobileTab === 'chat' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="max-w-xl mx-auto px-4 py-6">
            <div className="mb-5">
              <h1 className="text-xl font-bold text-white">Trending Wallets</h1>
              <p className="text-sm text-gray-500 mt-0.5">Top portfolios ranked by 24h performance</p>
            </div>

            {/* Filter pills */}
            <div className="flex items-center gap-2 mb-5 overflow-x-auto scrollbar-none pb-1">
              {FILTERS.map((f, i) => (
                <button
                  key={f}
                  onClick={() => setActiveFilter(i)}
                  className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all duration-150 flex-shrink-0 ${
                    activeFilter === i
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                      : 'bg-white/[0.04] text-gray-400 hover:text-white hover:bg-white/[0.08] border border-white/[0.06]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {/* Cards */}
            <div className="space-y-4 pb-4">
              {FEED.map(wallet => (
                <WalletCard
                  key={wallet.address}
                  wallet={wallet}
                  onViewDetails={setSelectedWallet}
                />
              ))}
            </div>
          </div>
        </main>

        {/* ── Chat column ──────────────────────────────────────────────────── */}
        {/*
          Desktop: fixed sidebar (w-80/96), always visible.
          Mobile:  full-width, only visible when mobileTab === 'chat'.
        */}
        <aside
          className={`flex-col overflow-hidden border-l border-white/[0.05] ${
            mobileTab === 'chat'
              ? 'flex w-full lg:w-80 xl:w-96'
              : 'hidden lg:flex lg:w-80 xl:w-96'
          }`}
        >
          <Chat />
        </aside>
      </div>

      {/* ── Mobile bottom navigation bar ─────────────────────────────────── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 border-t border-white/[0.05] bg-[#080810]/95 backdrop-blur-xl flex safe-area-bottom">
        <MobileTabButton
          active={mobileTab === 'feed'}
          onClick={() => setMobileTab('feed')}
          icon={<LayoutGrid className="w-5 h-5" />}
          label="Feed"
        />
        <MobileTabButton
          active={mobileTab === 'chat'}
          onClick={() => setMobileTab('chat')}
          icon={<MessageSquare className="w-5 h-5" />}
          label="Chat"
        />
      </nav>

      {/* Wallet detail modal */}
      {selectedWallet && (
        <WalletModal
          wallet={selectedWallet}
          onClose={() => setSelectedWallet(null)}
        />
      )}
    </div>
  )
}

function MobileTabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors duration-150 ${
        active ? 'text-indigo-400' : 'text-gray-500 hover:text-gray-300'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}
