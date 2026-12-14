import { create } from 'zustand'
import { ApiRequestError, fetchCurrentUser, logoutAllSessions, logoutCurrentSession, refreshTokens } from '../api/authApi'
import type { AuthTokenResponse, UserProfile } from '../types/auth'

const STORAGE_KEY = 'wolfy_auth_session_v1'

interface StoredSession {
  accessToken: string
  refreshToken: string
  sessionId: string
  user: UserProfile
}

function loadStoredSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as StoredSession
  } catch {
    return null
  }
}

function persistSession(session: StoredSession | null) {
  try {
    if (!session) {
      window.localStorage.removeItem(STORAGE_KEY)
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function isSameUser(a: UserProfile | null, b: UserProfile | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return JSON.stringify(a) === JSON.stringify(b)
}

// Module-level single-flight promises prevent concurrent /me or /refresh calls (including StrictMode mounts).
let inFlightInitPromise: Promise<string | null> | null = null
let inFlightRefreshPromise: Promise<string | null> | null = null

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  sessionId: string | null
  user: UserProfile | null
  sessionInitialized: boolean
  setAuthSession: (response: AuthTokenResponse) => void
  setUser: (user: UserProfile) => void
  clearSession: () => void
  refreshAccessTokenOnce: () => Promise<string | null>
  ensureFreshAccessToken: () => Promise<string | null>
  syncCurrentUser: (force?: boolean) => Promise<void>
  logout: () => Promise<void>
  logoutAll: () => Promise<void>
}

const initial = typeof window !== 'undefined' ? loadStoredSession() : null

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: initial?.accessToken ?? null,
  refreshToken: initial?.refreshToken ?? null,
  sessionId: initial?.sessionId ?? null,
  user: initial?.user ?? null,
  sessionInitialized: false,

  setAuthSession: (response) => {
    const next: StoredSession = {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
      sessionId: response.sessionId,
      user: response.user,
    }
    persistSession(next)
    set({ ...next, sessionInitialized: true })
  },

  setUser: (user) => {
    const { accessToken, refreshToken, sessionId, user: currentUser } = get()
    if (isSameUser(currentUser, user)) {
      return
    }
    if (accessToken && refreshToken && sessionId) {
      persistSession({ accessToken, refreshToken, sessionId, user })
    }
    set({ user })
  },

  clearSession: () => {
    inFlightInitPromise = null
    inFlightRefreshPromise = null
    persistSession(null)
    set({ accessToken: null, refreshToken: null, sessionId: null, user: null, sessionInitialized: false })
  },

  refreshAccessTokenOnce: async () => {
    if (inFlightRefreshPromise) {
      return inFlightRefreshPromise
    }
    const { refreshToken, setAuthSession, clearSession } = get()
    if (!refreshToken) {
      clearSession()
      return null
    }
    inFlightRefreshPromise = (async () => {
      try {
        const refreshed = await refreshTokens(refreshToken)
        setAuthSession(refreshed)
        return refreshed.accessToken
      } catch {
        clearSession()
        return null
      } finally {
        inFlightRefreshPromise = null
      }
    })()
    return inFlightRefreshPromise
  },

  ensureFreshAccessToken: async () => {
    const { accessToken, refreshToken, sessionInitialized } = get()
    if (!accessToken || !refreshToken) {
      return null
    }
    // Avoid re-calling /api/v1/auth/me on every component mount once the session is initialized.
    if (sessionInitialized) {
      return accessToken
    }
    if (inFlightInitPromise) {
      return inFlightInitPromise
    }

    inFlightInitPromise = (async () => {
      try {
        const fetchedUser = await fetchCurrentUser(accessToken)
        get().setUser(fetchedUser)
        set({ sessionInitialized: true })
        return accessToken
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          return await get().refreshAccessTokenOnce()
        }
        // Mark initialized so transient 5xx/network errors do not cause an infinite retry loop.
        set({ sessionInitialized: true })
        return accessToken
      } finally {
        inFlightInitPromise = null
      }
    })()

    return inFlightInitPromise
  },

  syncCurrentUser: async (force = false) => {
    if (force) {
      set({ sessionInitialized: false })
    }
    await get().ensureFreshAccessToken()
  },

  logout: async () => {
    const { accessToken, clearSession } = get()
    if (accessToken) {
      try {
        await logoutCurrentSession(accessToken)
      } catch {
        // Clear local session regardless of server response
      }
    }
    clearSession()
  },

  logoutAll: async () => {
    const { accessToken, clearSession } = get()
    if (accessToken) {
      try {
        await logoutAllSessions(accessToken)
      } catch {
        // Clear local session regardless of server response
      }
    }
    clearSession()
  },
}))
