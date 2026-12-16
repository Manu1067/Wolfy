import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogIn,
  Minus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { ApiRequestError, confirmFoxyAction, fetchFoxyStatus, sendFoxyChat } from '../api/authApi'
import { useAuthStore } from '../store/authStore'
import type {
  AppView,
  FoxyConversationTurn,
  FoxyProposedActionView,
  FoxyStatusResponse,
} from '../types/auth'

interface ChatBubble {
  id: string
  role: 'user' | 'model'
  text: string
  intent?: string
  mockCatalogReferenced?: boolean
  followUps?: string[]
  proposedAction?: FoxyProposedActionView | null
  confirmedMessage?: string | null
  dismissed?: boolean
}

function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—'
  return `₹${amount.toFixed(amount % 1 === 0 ? 0 : 2)}`
}

export function FoxyAssistantPanel({ onNavigate }: { onNavigate?: (view: AppView) => void }) {
  const user = useAuthStore((s) => s.user)
  const accessToken = useAuthStore((s) => s.accessToken)

  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<FoxyStatusResponse | null>(null)
  const [statusLoading, setStatusLoading] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)

  const [message, setMessage] = useState('')
  const [bubbles, setBubbles] = useState<ChatBubble[]>([])
  const [sending, setSending] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [chatError, setChatError] = useState<string | null>(null)
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null)

  const statusInFlightRef = useRef<Promise<void> | null>(null)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const isStudent = user?.role === 'STUDENT' && Boolean(accessToken)

  const loadFoxyStatus = useCallback(async () => {
    if (!isStudent || !accessToken) return
    if (statusInFlightRef.current) return statusInFlightRef.current
    const run = (async () => {
      setStatusLoading(true)
      setStatusError(null)
      try {
        const res = await fetchFoxyStatus(accessToken)
        setStatus(res)
      } catch (err) {
        setStatusError(err instanceof ApiRequestError ? err.message : 'Unable to connect to Wolfy Foxy status.')
      } finally {
        setStatusLoading(false)
        statusInFlightRef.current = null
      }
    })()
    statusInFlightRef.current = run
    return run
  }, [accessToken, isStudent])

  useEffect(() => {
    if (open && isStudent) {
      void loadFoxyStatus()
    }
  }, [open, isStudent, loadFoxyStatus])

  useEffect(() => {
    if (!isStudent) {
      setStatus(null)
      setBubbles([])
      setChatError(null)
      setLastFailedPrompt(null)
    }
  }, [isStudent])

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight
    }
  }, [bubbles, sending])

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim()
    if (!trimmed || sending || !isStudent || !accessToken) return

    const historyPayload: FoxyConversationTurn[] = bubbles.slice(-8).map((b) => ({
      role: b.role,
      text: b.text,
    }))

    const userBubble: ChatBubble = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    }
    setBubbles((prev) => [...prev, userBubble])
    setMessage('')
    setChatError(null)
    setLastFailedPrompt(null)
    setSending(true)

    try {
      const reply = await sendFoxyChat(accessToken, trimmed, historyPayload)
      const assistantBubble: ChatBubble = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: reply.answer,
        intent: reply.intent,
        mockCatalogReferenced: reply.mockCatalogReferenced,
        followUps: reply.suggestedFollowUps,
        proposedAction: reply.proposedAction,
      }
      setBubbles((prev) => [...prev, assistantBubble])
    } catch (err) {
      const errMsg =
        err instanceof ApiRequestError
          ? err.message
          : 'Unable to reach Foxy AI right now. Check your connection and retry.'
      setChatError(errMsg)
      setLastFailedPrompt(trimmed)
    } finally {
      setSending(false)
    }
  }

  const handleConfirmProposal = async (bubbleId: string, proposal: FoxyProposedActionView) => {
    if (!accessToken || confirmingId) return
    setConfirmingId(bubbleId)
    setChatError(null)
    try {
      const result = await confirmFoxyAction(accessToken, proposal)
      setBubbles((prev) =>
        prev.map((b) => (b.id === bubbleId ? { ...b, confirmedMessage: result.message } : b)),
      )
      void loadFoxyStatus()
    } catch (err) {
      setChatError(
        err instanceof ApiRequestError ? err.message : 'Unable to execute confirmed action.',
      )
    } finally {
      setConfirmingId(null)
    }
  }

  const handleDismissProposal = (bubbleId: string) => {
    setBubbles((prev) => prev.map((b) => (b.id === bubbleId ? { ...b, dismissed: true } : b)))
  }

  const clearHistory = () => {
    setBubbles([])
    setChatError(null)
    setLastFailedPrompt(null)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void sendMessage(message)
  }

  if (!open) {
    return (
      <button className="foxy-launcher" type="button" aria-label="Open Foxy AI" onClick={() => setOpen(true)}>
        <img src="/brand/foxy-ai-logo.jpg" alt="" />
        <span>Foxy AI</span>
      </button>
    )
  }

  const quickPrompts = status?.quickPrompts ?? [
    'What food is available on my campus?',
    'When is the next delivery slot?',
    'Am I eligible for student discounts?',
    'What is happening with my order?',
  ]

  return (
    <aside className="foxy-chat foxy-chat-live" id="foxy" aria-label="Foxy AI campus assistant">
      <div className="chat-header">
        <img src="/brand/foxy-ai-logo.jpg" alt="Foxy AI" />
        <div>
          <strong>Foxy AI</strong>
          <span>
            {isStudent
              ? status?.geminiConfigured
                ? `${status.campusCode} · Gemini (${status.model})`
                : statusLoading
                  ? 'Connecting to Wolfy campus context...'
                  : 'Gemini offline / not configured on backend'
              : 'Campus Food Assistant · Student Login Required'}
          </span>
        </div>
        {bubbles.length > 0 && (
          <button
            type="button"
            title="Clear conversation history"
            aria-label="Clear Foxy history"
            onClick={clearHistory}
          >
            <Trash2 size={15} />
          </button>
        )}
        <button type="button" aria-label="Minimize Foxy" onClick={() => setOpen(false)}>
          <Minus size={16} />
        </button>
        <button type="button" aria-label="Close Foxy" onClick={() => setOpen(false)}>
          <X size={16} />
        </button>
      </div>

      <div className="chat-body" ref={bodyRef}>
        {!isStudent ? (
          <div className="foxy-auth-gate">
            <p className="chat-greeting">
              <b>Hi! I&apos;m Foxy.</b> Sign in as a Student to ask live questions about your college&apos;s food
              catalog, Lunch/Evening schedules, pickup points, verified benefits, and your orders.
            </p>
            <span className="demo-label">
              {user
                ? `Signed in as ${user.role}. Student role required for personal campus AI queries.`
                : 'Campus-grounded AI requires authenticated student access.'}
            </span>
            {onNavigate && (
              <div className="foxy-gate-actions">
                <button
                  type="button"
                  className="primary-cta small"
                  onClick={() => {
                    setOpen(false)
                    onNavigate(user ? 'dashboard' : 'login')
                  }}
                >
                  <LogIn size={14} /> {user ? 'Open Dashboard' : 'Student Sign In'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {status && (
              <div className={status.geminiConfigured ? 'foxy-status-pill ok' : 'foxy-status-pill warn'}>
                <Sparkles size={13} />
                <span>
                  {status.collegeName} · {status.geminiConfigured ? 'Gemini Ready' : 'Gemini Unavailable'} ·{' '}
                  {status.mockCatalogActive ? 'MOCK_DEV Catalog' : 'Live Catalog'}
                </span>
              </div>
            )}

            {statusError && (
              <div className="foxy-error-box" role="alert">
                <AlertCircle size={15} />
                <span>{statusError}</span>
              </div>
            )}

            {bubbles.length === 0 && (
              <>
                <p className="chat-greeting">
                  <b>Hi! I&apos;m Foxy.</b> Ask me about today&apos;s food catalog, scheduled Lunch/Evening slots (no
                  minimums required), pickup locations, verified student benefits, flexible off-slot requests, or your
                  orders.
                </p>
                <div className="chat-actions">
                  {quickPrompts.slice(0, 4).map((q) => (
                    <button key={q} type="button" disabled={sending} onClick={() => void sendMessage(q)}>
                      {q}
                    </button>
                  ))}
                </div>
              </>
            )}

            {bubbles.map((b) => (
              <div key={b.id} className={b.role === 'user' ? 'foxy-turn user' : 'foxy-turn model'}>
                <p className={b.role === 'user' ? 'chat-message' : 'chat-reply'}>{b.text}</p>

                {b.mockCatalogReferenced && b.role === 'model' && (
                  <small className="foxy-meta-note">Grounded in Wolfy campus context (includes MOCK_DEV sample items)</small>
                )}

                {b.proposedAction && b.proposedAction.actionType !== 'NONE' && !b.dismissed && (
                  <div className="foxy-proposal-card">
                    <div className="foxy-proposal-head">
                      <ShieldCheck size={15} />
                      <strong>Explicit Confirmation Required</strong>
                    </div>
                    <p>{b.proposedAction.summary}</p>
                    {b.proposedAction.quotedTotalInr > 0 && (
                      <div className="foxy-proposal-total">
                        <span>Server Quote: {formatInr(b.proposedAction.quotedTotalInr)}</span>
                        <small>
                          Subtotal {formatInr(b.proposedAction.quotedSubtotalInr)} · Delivery{' '}
                          {formatInr(b.proposedAction.quotedDeliveryFeeInr)}
                        </small>
                      </div>
                    )}
                    {b.proposedAction.disclosureNote && (
                      <small className="foxy-meta-note">{b.proposedAction.disclosureNote}</small>
                    )}

                    {b.confirmedMessage ? (
                      <div className="foxy-confirmed-banner">
                        <CheckCircle2 size={14} />
                        <span>{b.confirmedMessage}</span>
                      </div>
                    ) : (
                      <div className="foxy-proposal-buttons">
                        <button
                          type="button"
                          className="primary-cta small"
                          disabled={Boolean(confirmingId)}
                          onClick={() => void handleConfirmProposal(b.id, b.proposedAction!)}
                        >
                          {confirmingId === b.id ? 'Executing...' : 'Confirm & Execute'}
                        </button>
                        <button
                          type="button"
                          className="secondary-dark-action small"
                          disabled={Boolean(confirmingId)}
                          onClick={() => handleDismissProposal(b.id)}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {b.followUps && b.followUps.length > 0 && !sending && (
                  <div className="foxy-followups">
                    {b.followUps.map((f) => (
                      <button key={f} type="button" onClick={() => void sendMessage(f)}>
                        {f}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="foxy-loading-row">
                <Loader2 size={14} className="spin" /> <span>Foxy is checking your Wolfy campus context...</span>
              </div>
            )}

            {chatError && (
              <div className="foxy-error-box" role="alert">
                <AlertCircle size={15} />
                <div>
                  <span>{chatError}</span>
                  {lastFailedPrompt && (
                    <button
                      type="button"
                      className="foxy-retry-btn"
                      onClick={() => void sendMessage(lastFailedPrompt)}
                    >
                      <RotateCcw size={12} /> Retry
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <form className="chat-input" onSubmit={handleSubmit}>
        <input
          value={message}
          disabled={!isStudent || sending}
          maxLength={600}
          onChange={(event) => setMessage(event.target.value)}
          aria-label="Ask Foxy"
          placeholder={isStudent ? 'Ask Foxy about food, slots, benefits, or orders...' : 'Sign in as Student to chat'}
        />
        <button type="submit" disabled={!isStudent || sending || !message.trim()} aria-label="Send message">
          <Send size={17} />
        </button>
      </form>
    </aside>
  )
}
