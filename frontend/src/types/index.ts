export interface Token {
  symbol: string
  name: string
  balance: number
  value: number
  change24h: number
  logo: string
}

export interface WalletData {
  address: string
  ensName?: string
  netWorth: number
  change24h: number
  topTokens: Token[]
  followers: number
  following: number
  isFollowing: boolean
  rank: number
}

export interface ChatMessage {
  id: string
  address: string
  content: string
  timestamp: string
}

export interface WsIncoming {
  type: 'history' | 'message'
  messages?: ChatMessage[]
  message?: ChatMessage
}
