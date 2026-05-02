import { useState, useEffect, useRef, useCallback } from 'react'
import { useAccount } from 'wagmi'
import { Send, Wifi, WifiOff, MessageCircle, Lock } from 'lucide-react'
import type { ChatMessage, WsIncoming } from '../types'
import WalletHoverCard from './WalletHoverCard'

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8080/ws'

const ADDRESS_COLORS = [
  'text-indigo-400', 'text-violet-400', 'text-cyan-400', 'text-emerald-400',
  'text-pink-400', 'text-orange-400', 'text-yellow-400', 'text-teal-400',
]

function truncate(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

function fmtTime(ts: string) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function addrColor(address: string) {
  return ADDRESS_COLORS[parseInt(address.slice(2, 4), 16) % ADDRESS_COLORS.length]
}

export default function Chat() {
  const { address, isConnected } = useAccount()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [wsConnected, setWsConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => { scrollToBottom() }, [messages, scrollToBottom])

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setWsConnected(true)
      if (retryRef.current) { clearTimeout(retryRef.current); retryRef.current = null }
    }

    ws.onmessage = (event: MessageEvent<string>) => {
      try {
        const data = JSON.parse(event.data) as WsIncoming
        if (data.type === 'history' && data.messages) {
          setMessages(data.messages)
        } else if (data.type === 'message' && data.message) {
          const incoming = data.message
          // Dedup by id: a message can arrive in both the history frame and
          // the live broadcast if it was sent while we were fetching history.
          setMessages(prev =>
            prev.some(m => m.id === incoming.id)
              ? prev
              : [...prev.slice(-99), incoming]
          )
        }
      } catch {
        // malformed frame, ignore
      }
    }

    ws.onclose = () => {
      setWsConnected(false)
      retryRef.current = setTimeout(connect, 3000)
    }

    ws.onerror = () => ws.close()
  }, [])

  useEffect(() => {
    connect()
    return () => {
      wsRef.current?.close()
      if (retryRef.current) clearTimeout(retryRef.current)
    }
  }, [connect])

  const sendMessage = () => {
    if (!input.trim() || !isConnected || !address) return
    if (wsRef.current?.readyState !== WebSocket.OPEN) return
    wsRef.current.send(JSON.stringify({ address, content: input.trim() }))
    setInput('')
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }

  return (
    <div className="flex flex-col h-full border-l border-white/[0.05]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-white/[0.05] flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
            <MessageCircle className="w-4 h-4 text-indigo-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white leading-tight">Live Chat</h3>
            <p className="text-[11px] text-gray-600">{messages.length} messages</p>
          </div>
        </div>
        <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
          wsConnected
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
            : 'bg-red-500/10 text-red-400 border-red-500/20'
        }`}>
          {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          {wsConnected ? 'Live' : 'Reconnecting…'}
        </div>
      </div>

      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center py-16">
            <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-center mb-3">
              <MessageCircle className="w-6 h-6 text-gray-700" />
            </div>
            <p className="text-sm text-gray-500 font-medium">No messages yet</p>
            <p className="text-xs text-gray-600 mt-1">Be the first to say something</p>
          </div>
        )}

        {messages.map(msg => {
          const isOwn = address?.toLowerCase() === msg.address.toLowerCase()
          return (
            <div key={msg.id} className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} animate-fade-in`}>
              <div className="flex items-center gap-1.5 mb-1 px-1">
                <WalletHoverCard address={msg.address}>
                  <span className={`text-xs font-semibold underline decoration-dotted underline-offset-2 decoration-current/40 ${addrColor(msg.address)}`}>
                    {truncate(msg.address)}
                  </span>
                </WalletHoverCard>
                <span className="text-[10px] text-gray-700">{fmtTime(msg.timestamp)}</span>
              </div>
              <div className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                isOwn
                  ? 'bg-indigo-600/70 text-white rounded-tr-sm border border-indigo-500/30'
                  : 'bg-white/[0.05] text-gray-200 rounded-tl-sm border border-white/[0.07]'
              }`}>
                {msg.content}
              </div>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div className="px-4 pb-4 pt-3 border-t border-white/[0.05] flex-shrink-0">
        {!isConnected ? (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
            <Lock className="w-4 h-4 text-gray-600 flex-shrink-0" />
            <p className="text-xs text-gray-500">Connect your wallet to send messages</p>
          </div>
        ) : (
          <>
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Say something…"
                rows={1}
                disabled={!wsConnected}
                className="flex-1 resize-none rounded-xl bg-white/[0.05] border border-white/[0.07] text-white placeholder-gray-700 text-sm px-4 py-2.5 focus:outline-none focus:border-indigo-500/50 focus:bg-white/[0.07] transition-all disabled:opacity-40 max-h-28 overflow-auto leading-relaxed"
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || !wsConnected}
                className="w-10 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-all shadow-md shadow-indigo-600/30 flex-shrink-0 mb-0.5"
              >
                <Send className="w-4 h-4 text-white" />
              </button>
            </div>
            {address && (
              <p className="text-[10px] text-gray-700 mt-2 text-center">
                Chatting as <span className={addrColor(address)}>{truncate(address)}</span>
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
