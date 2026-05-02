import type { ReactNode } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { Link2, TrendingUp, Zap } from 'lucide-react'

export default function TopNav() {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-white/[0.05] bg-[#080810]/80 backdrop-blur-xl">
      <div className="flex items-center justify-between px-6 py-3.5">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/30">
            <Link2 className="w-[18px] h-[18px] text-white" strokeWidth={2.5} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[17px] font-bold tracking-tight text-white">chainbook</span>
            <span className="text-[10px] font-semibold text-indigo-400 bg-indigo-500/10 border border-indigo-500/25 rounded-full px-2 py-0.5 leading-none">
              BETA
            </span>
          </div>
        </div>

        {/* Nav links */}
        <nav className="hidden md:flex items-center gap-1">
          <NavItem icon={<TrendingUp className="w-4 h-4" />} label="Feed" active />
          <NavItem icon={<Zap className="w-4 h-4" />} label="Trending" />
        </nav>

        {/* Wallet connect — showBalance=false prevents eth.merkle.io price fetches */}
        <ConnectButton showBalance={false} />
      </div>
    </header>
  )
}

function NavItem({ icon, label, active }: { icon: ReactNode; label: string; active?: boolean }) {
  return (
    <button
      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-150 ${
        active
          ? 'bg-white/[0.08] text-white'
          : 'text-gray-400 hover:text-white hover:bg-white/[0.05]'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}
