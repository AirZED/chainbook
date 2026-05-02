/// <reference types="vite/client" />
import { getDefaultConfig } from '@rainbow-me/rainbowkit'
import { mainnet, polygon, optimism, arbitrum, base } from 'wagmi/chains'
import { http } from 'wagmi'

const PROJECT_ID = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || 'b56e18d47c72ab683b10814fe9495694'

export const config = getDefaultConfig({
  appName: 'Chainbook',
  projectId: PROJECT_ID,
  chains: [mainnet, polygon, optimism, arbitrum, base],
  // Explicit transports bypass eth.merkle.io (RainbowKit's default RPC)
  // which doesn't allow CORS from localhost.
  transports: {
    [mainnet.id]:  http('https://cloudflare-eth.com'),
    [polygon.id]:  http('https://polygon-rpc.com'),
    [optimism.id]: http('https://mainnet.optimism.io'),
    [arbitrum.id]: http('https://arb1.arbitrum.io/rpc'),
    [base.id]:     http('https://mainnet.base.org'),
  },
  ssr: false,
})
