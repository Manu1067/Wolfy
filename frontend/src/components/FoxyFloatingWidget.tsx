import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Send, Sparkles, Trash2, X } from 'lucide-react'
import { sendFoxyChat } from '../api/authApi'
import { useAuthStore } from '../store/authStore'
import { useWolfyStore } from '../store/wolfyStore'
import { answerFoxyLocally, type FoxyLocalReply } from '../utils/foxyEngine'
import { WOLFY_EASE } from './ui/MotionPrimitives'

interface ChatEntry {
  id: string
  role: 'user' | 'assistant'
  text: string
  suggestions?: FoxyLocalReply['suggestions']
  followUps?: string[]
  source?: 'GEMINI' | 'LIVE_FALLBACK'
}

export function FoxyFloatingWidget({
  open,
  onSetOpen,
  onOpenRestaurant,
}: {
  open: boolean
  onSetOpen: (v: boolean) => void
  onOpenRestaurant: (restaurantId: string) => void
}) {
  const colleges = useWolfyStore((s) => s.colleges)
  const selectedCollegeId = useWolfyStore((s) => s.selectedCollegeId)
  const restaurants = useWolfyStore((s) => s.restaurants)
  const menuItems = useWolfyStore((s) => s.menuItems)
  const batches = useWolfyStore((s) => s.batches)
  const deliverySlots = useWolfyStore((s) => s.deliverySlots)
  const coupons = useWolfyStore((s) => s.coupons)
  const orders = useWolfyStore((s) => s.orders)
  const expressConfig = useWolfyStore((s) => s.expressConfig)

  const backendToken = useAuthStore((s) => s.accessToken)
  const backendUser = useAuthStore((s) => s.user)

  const college = colleges.find((c) => c.id === selectedCollegeId) ?? colleges[0]
  const dinnerBatch = batches.find((b) => b.collegeId === college.id && b.slotName === 'Dinner')

  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [messages, setMessages] = useState<ChatEntry[]>([])
  const bodyRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight
  }, [messages, sending, open])

  const sendPrompt = async (raw: string) => {
    const q = raw.trim()
    if (!q || sending) return
    const userMsg: ChatEntry = { id: `u-${Date.now()}`, role: 'user', text: q }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setSending(true)

    // Try real Spring Boot Gemini backend only when student is authenticated against backend
    if (backendToken && backendUser?.role === 'STUDENT') {
      try {
        const res = await sendFoxyChat(
          backendToken,
          q,
          messages.slice(-6).map((m) => ({
            role: m.role === 'user' ? 'user' : 'model',
            text: m.text,
          })),
        )
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: res.answer,
            followUps: res.suggestedFollowUps,
            source: 'GEMINI',
          },
        ])
        setSending(false)
        return
      } catch {
        // Gracefully fall back to live app-state grounded engine
      }
    }

    window.setTimeout(() => {
      const local = answerFoxyLocally(q, {
        college,
        restaurants,
        menuItems,
        batches,
        slots: deliverySlots,
        coupons,
        orders,
        expressConfig,
      })
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: local.text,
          suggestions: local.suggestions,
          followUps: local.followUps,
          source: 'LIVE_FALLBACK',
        },
      ])
      setSending(false)
    }, 320)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void sendPrompt(input)
  }

  const renderRichText = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*)/g)
    return parts.map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={i} className="font-bold text-[#17233D]">
          {part.slice(2, -2)}
        </strong>
      ) : (
        <span key={i}>{part}</span>
      ),
    )
  }

  if (!open) {
    return (
      <motion.button
        type="button"
        onClick={() => onSetOpen(true)}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        aria-label="Open FOXY AI assistant"
        className="wolfy-foxy-idle fixed bottom-20 right-4 z-40 flex items-center gap-2.5 rounded-full border border-white/15 bg-[#17233D] py-2 pl-2 pr-4 text-white shadow-2xl transition-colors hover:bg-[#223254] md:bottom-6 md:right-6"
      >
        <img
          src="/brand/foxy-ai-logo.jpg"
          alt="FOXY"
          className="h-9 w-9 rounded-full object-cover ring-2 ring-[#FC8019]"
        />
        <div className="text-left leading-tight">
          <span className="flex items-center gap-1 text-xs font-extrabold">
            FOXY AI <Sparkles className="h-3 w-3 text-[#FC8019]" />
          </span>
          <span className="block text-[10px] text-slate-300">Ask about food & batch</span>
        </div>
      </motion.button>
    )
  }

  const starterPrompts = [
    'I have ₹150. What can I order?',
    'Is biryani available tonight?',
    'How many more students are required?',
    'Show student offers',
  ]

  return (
    <AnimatePresence>
    <motion.aside
      key="foxy-panel"
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 14, scale: 0.96 }}
      transition={{ duration: 0.24, ease: WOLFY_EASE }}
      aria-label="FOXY AI Campus Food Assistant"
      className="fixed bottom-4 left-4 right-4 z-50 flex h-[min(540px,calc(100vh-32px))] flex-col overflow-hidden rounded-2xl border border-[#EAE2D8] bg-white shadow-[0_24px_52px_rgba(23,35,61,0.22)] sm:left-auto sm:right-6 sm:w-[380px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between bg-[#17233D] px-4 py-3 text-white">
        <div className="flex items-center gap-2.5">
          <img
            src="/brand/foxy-ai-logo.jpg"
            alt="FOXY"
            className="h-10 w-10 rounded-xl object-cover ring-2 ring-[#FC8019]/70"
          />
          <div>
            <p className="font-display flex items-center gap-1.5 text-sm font-bold">
              FOXY AI <span className="rounded bg-[#FC8019] px-1.5 py-0.5 text-[9px] uppercase">Beta</span>
            </p>
            <p className="text-[10px] text-emerald-300">
              ● Live: {college.campusCode} {dinnerBatch ? `(${dinnerBatch.participants.length}/${dinnerBatch.minParticipants})` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              aria-label="Clear chat"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onSetOpen(false)}
            aria-label="Close FOXY"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div ref={bodyRef} className="flex-1 space-y-3 overflow-y-auto bg-[#FFF9F3]/60 p-4">
        {messages.length === 0 && (
          <div className="space-y-3">
            <div className="rounded-2xl rounded-tl-sm border border-[#ECE6DE] bg-white p-3.5 text-xs leading-relaxed text-slate-700 shadow-2xs">
              Hey! I&apos;m <strong className="text-[#17233D]">FOXY</strong>, your campus food assistant for{' '}
              <strong className="text-[#FC8019]">{college.name}</strong>. I&apos;m connected to live menus, offers, and tonight&apos;s{' '}
              <strong>
                {dinnerBatch ? `${dinnerBatch.participants.length}/${dinnerBatch.minParticipants}` : 'active'}
              </strong>{' '}
              Dinner batch. What are you craving?
            </div>
            <div className="grid grid-cols-1 gap-2">
              {starterPrompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => void sendPrompt(p)}
                  className="flex items-center justify-between rounded-xl border border-[#ECE6DE] bg-white px-3 py-2 text-left text-xs font-semibold text-[#17233D] transition hover:border-[#FC8019] hover:text-[#FC8019]"
                >
                  <span>{p}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <motion.div
            key={m.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: WOLFY_EASE }}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                m.role === 'user'
                  ? 'rounded-tr-sm bg-[#FC8019] font-medium text-white'
                  : 'rounded-tl-sm border border-[#ECE6DE] bg-white text-slate-700'
              }`}
            >
              {m.role === 'user' ? m.text : renderRichText(m.text)}
            </div>

            {m.suggestions && m.suggestions.length > 0 && (
              <div className="mt-2 w-full space-y-1.5">
                {m.suggestions.map((sug, idx) => (
                  <motion.button
                    key={`${m.id}-${sug.title}`}
                    type="button"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.22, delay: idx * 0.06, ease: WOLFY_EASE }}
                    onClick={() => {
                      onSetOpen(false)
                      onOpenRestaurant(sug.restaurantId)
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-[#ECE6DE] bg-white px-3 py-2 text-left transition hover:border-[#FC8019]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#17233D]">{sug.title}</p>
                      <p className="truncate text-[10px] text-slate-500">{sug.subtitle}</p>
                    </div>
                    {sug.price ? (
                      <span className="ml-2 shrink-0 rounded-lg bg-[#FFF1E6] px-2 py-0.5 text-xs font-extrabold text-[#D9660A]">
                        ₹{sug.price}
                      </span>
                    ) : (
                      <ArrowRight className="ml-2 h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
                    )}
                  </motion.button>
                ))}
              </div>
            )}

            {m.followUps && m.followUps.length > 0 && !sending && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {m.followUps.slice(0, 3).map((fu) => (
                  <button
                    key={fu}
                    type="button"
                    onClick={() => void sendPrompt(fu)}
                    className="rounded-full border border-[#E5DDD2] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#17233D] hover:border-[#FC8019] hover:text-[#FC8019]"
                  >
                    {fu}
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        ))}

        {sending && (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-[#ECE6DE] bg-white px-3.5 py-2.5 text-xs text-slate-500">
            <span className="flex items-center gap-1" aria-label="FOXY is thinking">
              <span className="wolfy-thinking-dot h-1.5 w-1.5 rounded-full bg-[#FC8019]" style={{ animationDelay: '0ms' }} />
              <span className="wolfy-thinking-dot h-1.5 w-1.5 rounded-full bg-[#FC8019]" style={{ animationDelay: '160ms' }} />
              <span className="wolfy-thinking-dot h-1.5 w-1.5 rounded-full bg-[#FC8019]" style={{ animationDelay: '320ms' }} />
            </span>
            <span>FOXY is checking live data...</span>
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-[#ECE6DE] bg-white p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about budgets, biryani, batch status..."
          className="flex-1 rounded-xl border border-[#E5DDD2] bg-[#FFF9F3]/60 px-3.5 py-2.5 text-xs text-[#17233D] focus:border-[#FC8019] focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          aria-label="Send message"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FC8019] text-white transition hover:bg-[#E06B0A] active:scale-95 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </motion.aside>
    </AnimatePresence>
  )
}
